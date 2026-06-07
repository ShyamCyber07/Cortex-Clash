const path = require('path');
const mongoose = require('mongoose');

// Define env variables for test environment
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.JWT_SECRET = 'test-secret-key-bracket-engine';
process.env.ML_SERVICE_URL = 'http://localhost:5005';

// Mock Redis connection & queue files to avoid running live Redis
const ioredisPath = require.resolve('ioredis');
require.cache[ioredisPath] = {
    id: ioredisPath,
    filename: ioredisPath,
    loaded: true,
    exports: class MockRedis {
        constructor() {}
        on() { return this; }
        connect() { return Promise.resolve(); }
    }
};

const bullmqPath = require.resolve('bullmq');
require.cache[bullmqPath] = {
    id: bullmqPath,
    filename: bullmqPath,
    loaded: true,
    exports: {
        Queue: class MockQueue {
            constructor() {}
            add() { return Promise.resolve(); }
        },
        Worker: class MockWorker {
            constructor() {}
            on() { return this; }
        }
    }
};

const lockPath = require.resolve('../config/lock');
require.cache[lockPath] = {
    id: lockPath,
    filename: lockPath,
    loaded: true,
    exports: {
        redlock: {
            acquire: async (resources, duration) => {
                return {
                    release: async () => {}
                };
            }
        }
    }
};

const socketPath = require.resolve('../socket');
require.cache[socketPath] = {
    id: socketPath,
    filename: socketPath,
    loaded: true,
    exports: {
        getIO: () => ({
            emit: (event, payload) => {
                console.log(`[SOCKET EMIT] ${event}`, payload);
            }
        })
    }
};

const escrowPath = require.resolve('../services/escrowService');
require.cache[escrowPath] = {
    id: escrowPath,
    filename: escrowPath,
    loaded: true,
    exports: {
        deductTournamentEntryFee: async (userId, tournamentId) => ({ success: true }),
        distributeTournamentPrize: async (tournamentId, winnerId) => {
            console.log(`[ESCROW MOCK] Prize distributed for tournament ${tournamentId} to winner ${winnerId}`);
            return { success: true, payout: 100 };
        }
    }
};

const notificationPath = require.resolve('../services/notificationService');
require.cache[notificationPath] = {
    id: notificationPath,
    filename: notificationPath,
    loaded: true,
    exports: {
        sendNotification: async (payload) => {
            console.log(`[NOTIFICATION MOCK] Sent notification to user ${payload.userId}: "${payload.title} - ${payload.message}"`);
        }
    }
};

const systemStatePath = require.resolve('../services/systemStateService');
require.cache[systemStatePath] = {
    id: systemStatePath,
    filename: systemStatePath,
    loaded: true,
    exports: {
        getSystemState: () => ({ state: 'HEALTHY' })
    }
};

// Register all models to prevent Mongoose schema errors
require('../models/Achievement');
require('../models/Transaction');
require('../models/Season');

const User = require('../models/User');
const Team = require('../models/Team');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const Game = require('../models/Game');

const bracketEngine = require('../services/bracketEngine');
const { advanceTournamentBracket } = require('../services/tournamentAutomator');

function assert(condition, message) {
    if (!condition) {
        throw new Error(`Assertion Failed: ${message}`);
    }
}

async function clearDatabase() {
    await User.deleteMany({});
    await Team.deleteMany({});
    await Tournament.deleteMany({});
    await Match.deleteMany({});
    await Game.deleteMany({});
}

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING BRACKET ENGINE INTEGRATION TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    await clearDatabase();

    // 1. Seed global objects (Game, Organizer, Captains/Teams)
    const game = new Game({
        name: 'League of Legends Test',
        slug: 'lol-test',
        description: 'MOBA Title',
        supportedFormats: ['5v5'],
        scoringType: 'win-loss',
        maxPlayersPerTeam: 5
    });
    await game.save();

    const organizer = new User({
        username: 'organizer_test',
        email: 'organizer@cortex.com',
        password: 'password123',
        role: 'organizer'
    });
    await organizer.save();

    const teams = [];
    const captains = [];
    for (let i = 1; i <= 6; i++) {
        const captain = new User({
            username: `captain_t${i}`,
            email: `captain_t${i}@cortex.com`,
            password: 'password123',
            role: 'player',
            walletBalance: 1000
        });
        await captain.save();
        captains.push(captain);

        const team = new Team({
            name: `Team ${i}`,
            captain: captain._id,
            members: [captain._id]
        });
        await team.save();
        teams.push(team);
    }

    console.log('Seeded Game, Organizer, and 6 Teams.');

    // ==========================================
    // TEST 1: Single Elimination (6 Teams - Byes)
    // ==========================================
    console.log('\n--- TEST 1: Single Elimination Bracket Generation & Advancement ---');
    
    const singleTournament = new Tournament({
        name: 'Single Elim Test Cup',
        description: 'Single elimination cup',
        organizer: organizer._id,
        game: game._id,
        matchFormat: 'BO1',
        format: 'single-elimination',
        maxParticipants: 8,
        participants: teams.map(t => t._id)
    });
    await singleTournament.save();

    // Generate bracket
    let matches = await bracketEngine.generateTournamentBracket(singleTournament._id);
    assert(matches.length === 7, `Expected 7 matches, got ${matches.length}`);

    // Verify round structures
    const r1 = matches.filter(m => m.round === 1);
    const r2 = matches.filter(m => m.round === 2);
    const r3 = matches.filter(m => m.round === 3);

    assert(r1.length === 4, `Expected 4 matches in round 1, got ${r1.length}`);
    assert(r2.length === 2, `Expected 2 matches in round 2, got ${r2.length}`);
    assert(r3.length === 1, `Expected 1 match in round 3, got ${r3.length}`);

    // Validate that 2 matches are byes and completed
    const completedByes = r1.filter(m => m.status === 'completed' && m.score === 'Bye');
    assert(completedByes.length === 2, `Expected 2 byes in round 1, got ${completedByes.length}`);
    console.log('SUCCESS: Generated 7 matches. 2 byes successfully auto-resolved.');

    // Verify byes advanced to round 2
    // Semifinals should have at least one match where both slots are filled (by Team 5 and Team 6)
    const updatedR2 = await Match.find({ tournamentId: singleTournament._id, round: 2 });
    assert(updatedR2.some(m => m.teamA && m.teamB), 'Expected byes to advance to round 2');
    console.log('SUCCESS: Bye winners advanced to Semifinals.');

    // Simulate completion of round 1 pending matches
    const pendingR1 = r1.filter(m => m.status === 'pending');
    assert(pendingR1.length === 2, `Expected 2 pending matches in round 1, got ${pendingR1.length}`);

    for (const match of pendingR1) {
        match.winner = match.teamA;
        match.status = 'completed';
        match.score = '3-1';
        await match.save();
        await advanceTournamentBracket(match._id);
    }

    // Verify Semifinals (Round 2) are now fully scheduled
    const r2Scheduled = await Match.find({ tournamentId: singleTournament._id, round: 2 });
    assert(r2Scheduled.length === 2, 'Expected 2 Semifinals matches');
    for (const match of r2Scheduled) {
        assert(match.teamA && match.teamB, 'Expected Semifinals matches to have both teams');
        assert(match.status === 'pending' || match.status === 'scheduled', `Expected status pending/scheduled, got ${match.status}`);
    }
    console.log('SUCCESS: Semifinals matches successfully populated and opened.');

    // Simulate Semifinals completion
    for (const match of r2Scheduled) {
        match.winner = match.teamA;
        match.status = 'completed';
        match.score = '3-0';
        await match.save();
        await advanceTournamentBracket(match._id);
    }

    // Verify Final (Round 3) is scheduled
    const r3Scheduled = await Match.findOne({ tournamentId: singleTournament._id, round: 3 });
    assert(r3Scheduled !== null, 'Expected final match to exist');
    assert(r3Scheduled.teamA && r3Scheduled.teamB, 'Expected final match to have both finalists');
    console.log('SUCCESS: Final match successfully populated and opened.');

    // Simulate Final completion
    r3Scheduled.winner = r3Scheduled.teamA;
    r3Scheduled.status = 'completed';
    r3Scheduled.score = '3-2';
    await r3Scheduled.save();
    await advanceTournamentBracket(r3Scheduled._id);

    // Verify Tournament Completed
    const finalTournament = await Tournament.findById(singleTournament._id);
    assert(finalTournament.status === 'completed', `Expected tournament completed, got ${finalTournament.status}`);
    
    // Verify winner rewards
    const winningTeam = await Team.findById(r3Scheduled.teamA);
    const winningUser = await User.findById(winningTeam.captain);
    const badgeFound = winningUser.badges.some(b => b.name === `${singleTournament.name} Champion`);
    assert(badgeFound, 'Expected champion to have the tournament badge');
    console.log('SUCCESS: Tournament finalized. Champion crowned and badge distributed.');

    // ==========================================
    // TEST 2: Double Elimination (4 Teams)
    // ==========================================
    console.log('\n--- TEST 2: Double Elimination Bracket Generation & Loser Drops ---');

    const doubleTournament = new Tournament({
        name: 'Double Elim Test Cup',
        description: 'Double elimination cup',
        organizer: organizer._id,
        game: game._id,
        matchFormat: 'BO1',
        format: 'double-elimination',
        maxParticipants: 4,
        participants: teams.slice(0, 4).map(t => t._id) // Use first 4 teams
    });
    await doubleTournament.save();

    let dMatches = await bracketEngine.generateTournamentBracket(doubleTournament._id);
    // 4 teams double elimination has:
    // W1 (2 matches), W2/Winners Final (1 match), L1 (1 match), L2/Losers Final (1 match), Grand Final (1 match) -> Total 6 matches
    assert(dMatches.length === 6, `Expected 6 matches in Double Elimination, got ${dMatches.length}`);

    // Verify loser drop connections are properly structured
    const w1Matches = dMatches.filter(m => m.bracket === 'upper' && m.round === 1);
    assert(w1Matches.length === 2, `Expected 2 upper bracket matches in round 1, got ${w1Matches.length}`);
    
    for (let i = 0; i < w1Matches.length; i++) {
        const m = w1Matches[i];
        assert(m.loserNextMatchId !== null, 'Expected loserNextMatchId to be set');
        assert(m.loserNextMatchSlot === (i % 2 === 0 ? 'teamA' : 'teamB'), `Expected drop slot, got ${m.loserNextMatchSlot}`);
    }
    console.log('SUCCESS: Double Elimination bracket generated. Loser drop connections validated.');

    // Play W1[0] (Team 1 vs Team 2) - Team 1 wins, Team 2 drops
    const w1_0 = w1Matches[0];
    w1_0.winner = w1_0.teamA; // Team 1
    w1_0.status = 'completed';
    w1_0.score = '1-0';
    await w1_0.save();
    await advanceTournamentBracket(w1_0._id);

    // Play W1[1] (Team 3 vs Team 4) - Team 3 wins, Team 4 drops
    const w1_1 = w1Matches[1];
    w1_1.winner = w1_1.teamA; // Team 3
    w1_1.status = 'completed';
    w1_1.score = '1-0';
    await w1_1.save();
    await advanceTournamentBracket(w1_1._id);

    // Verify Losers Round 1 match (L1[0]) is now populated with dropouts Team 2 and Team 4
    const l1Matches = await Match.find({ tournamentId: doubleTournament._id, bracket: 'lower', round: 1 });
    assert(l1Matches.length === 1, 'Expected 1 lower round 1 match');
    const l1_0 = l1Matches[0];
    assert(l1_0.teamA.toString() === w1_0.teamB.toString(), 'Expected Team 2 (loser of W1[0]) in teamA');
    assert(l1_0.teamB.toString() === w1_1.teamB.toString(), 'Expected Team 4 (loser of W1[1]) in teamB');
    assert(l1_0.status === 'pending', 'Expected Losers Round 1 to be ready');
    console.log('SUCCESS: Losers Round 1 correctly populated by Upper Round 1 dropouts.');

    // Play Winners Final (W2[0]: Team 1 vs Team 3) - Team 1 wins, Team 3 drops to Losers Final
    const w2Matches = await Match.find({ tournamentId: doubleTournament._id, bracket: 'upper', round: 2 });
    assert(w2Matches.length === 1, 'Expected 1 Winners Final match');
    const winnersFinal = w2Matches[0];
    assert(winnersFinal.teamA.toString() === w1_0.winner.toString(), 'Expected Winner of W1[0] in teamA');
    assert(winnersFinal.teamB.toString() === w1_1.winner.toString(), 'Expected Winner of W1[1] in teamB');

    winnersFinal.winner = winnersFinal.teamA; // Team 1 wins
    winnersFinal.status = 'completed';
    winnersFinal.score = '1-0';
    await winnersFinal.save();
    await advanceTournamentBracket(winnersFinal._id);

    // Verify Grand Final teamA has Team 1
    const grandFinal = await Match.findOne({ tournamentId: doubleTournament._id, bracket: 'final' });
    assert(grandFinal.teamA.toString() === winnersFinal.winner.toString(), 'Expected Grand Final teamA to be Team 1');

    // Play Losers Round 1 (L1_0: Team 2 vs Team 4) - Team 2 wins
    l1_0.winner = l1_0.teamA;
    l1_0.status = 'completed';
    l1_0.score = '1-0';
    await l1_0.save();
    await advanceTournamentBracket(l1_0._id);

    // Verify Losers Final (L2_0) is scheduled: Winner of L1_0 (Team 2) vs Loser of Winners Final (Team 3)
    const l2Matches = await Match.find({ tournamentId: doubleTournament._id, bracket: 'lower', round: 2 });
    assert(l2Matches.length === 1, 'Expected 1 Losers Final match');
    const losersFinal = l2Matches[0];
    assert(losersFinal.teamA.toString() === l1_0.winner.toString(), 'Expected Winner of L1[0] in teamA');
    assert(losersFinal.teamB.toString() === winnersFinal.teamB.toString(), 'Expected Loser of Winners Final in teamB');
    console.log('SUCCESS: Losers Final correctly scheduled with correct slot dropouts.');

    // Play Losers Final (L2_0: Team 2 vs Team 3) - Team 3 wins
    losersFinal.winner = losersFinal.teamB; // Team 3
    losersFinal.status = 'completed';
    losersFinal.score = '1-0';
    await losersFinal.save();
    await advanceTournamentBracket(losersFinal._id);

    // Verify Grand Final teamB has Team 3
    const grandFinalUpdated = await Match.findOne({ tournamentId: doubleTournament._id, bracket: 'final' });
    assert(grandFinalUpdated.teamB.toString() === losersFinal.winner.toString(), 'Expected Grand Final teamB to be Team 3');
    assert(grandFinalUpdated.status === 'pending', 'Expected Grand Final to be pending');
    console.log('SUCCESS: Grand Final correctly populated and ready.');

    // Play Grand Final (Team 1 vs Team 3) - Team 1 wins
    grandFinalUpdated.winner = grandFinalUpdated.teamA;
    grandFinalUpdated.status = 'completed';
    grandFinalUpdated.score = '1-0';
    await grandFinalUpdated.save();
    await advanceTournamentBracket(grandFinalUpdated._id);

    // Verify Tournament Completed
    const finalDoubleTournament = await Tournament.findById(doubleTournament._id);
    assert(finalDoubleTournament.status === 'completed', 'Expected double elimination tournament completed');
    console.log('SUCCESS: Double Elimination tournament finalized.');

    // ==========================================
    // TEST 3: Round Robin (4 Teams)
    // ==========================================
    console.log('\n--- TEST 3: Round Robin Schedule Generation & Standings finalization ---');

    const rrTournament = new Tournament({
        name: 'Round Robin Test Cup',
        description: 'Round robin cup',
        organizer: organizer._id,
        game: game._id,
        matchFormat: 'BO1',
        format: 'round-robin',
        maxParticipants: 4,
        participants: teams.slice(0, 4).map(t => t._id)
    });
    await rrTournament.save();

    let rrMatches = await bracketEngine.generateTournamentBracket(rrTournament._id);
    // 4 teams scheduling has N*(N-1)/2 = 6 matches
    assert(rrMatches.length === 6, `Expected 6 matches, got ${rrMatches.length}`);

    // Verify rounds scheduling
    const roundCounts = {};
    for (const match of rrMatches) {
        roundCounts[match.round] = (roundCounts[match.round] || 0) + 1;
    }
    // With 4 teams, we rotate and have 3 rounds, 2 matches per round.
    assert(Object.keys(roundCounts).length === 3, 'Expected 3 rounds');
    for (const round of Object.keys(roundCounts)) {
        assert(roundCounts[round] === 2, `Expected 2 matches in round ${round}, got ${roundCounts[round]}`);
    }
    console.log('SUCCESS: Round Robin schedule generated with correct rounds and matches.');

    // Let's make Team 1 win all 3 of its matches, Team 2 win 2, Team 3 win 1, Team 4 win 0
    // Matches:
    // We iterate through all, set the winner according to win priorities
    const winTarget = {
        [teams[0]._id.toString()]: 3,
        [teams[1]._id.toString()]: 2,
        [teams[2]._id.toString()]: 1,
        [teams[3]._id.toString()]: 0
    };

    for (const match of rrMatches) {
        const tA = match.teamA.toString();
        const tB = match.teamB.toString();
        
        // Find which team has higher priority
        const priorityA = winTarget[tA];
        const priorityB = winTarget[tB];
        
        match.winner = priorityA > priorityB ? match.teamA : match.teamB;
        match.status = 'completed';
        match.score = '2-0';
        await match.save();
        await advanceTournamentBracket(match._id);
    }

    // Verify tournament is completed
    const finalRRTournament = await Tournament.findById(rrTournament._id);
    assert(finalRRTournament.status === 'completed', 'Expected Round Robin tournament completed');
    console.log('SUCCESS: Round Robin tournament finalized.');

    console.log('\n======================================================');
    console.log('ALL BRACKET ENGINE INTEGRATION TESTS PASSED SUCCESSFULLY! 🛡️🏆');
    console.log('======================================================');
}

runTests()
    .catch(err => {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    })
    .finally(() => {
        mongoose.connection.close();
        console.log('MongoDB connection closed.');
    });
