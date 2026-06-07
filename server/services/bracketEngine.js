const mongoose = require('mongoose');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const Team = require('../models/Team');

/**
 * Secures a power of 2 greater than or equal to N
 */
function nextPowerOfTwo(n) {
    let p = 1;
    while (p < n) {
        p *= 2;
    }
    return p;
}

/**
 * Core bracket generation logic.
 * 
 * @param {string} tournamentId - Target tournament ID
 * @returns {Promise<Array>} - Created matches
 */
async function generateTournamentBracket(tournamentId) {
    const tournament = await Tournament.findById(tournamentId);
    if (!tournament) throw new Error('Tournament not found');

    const teams = tournament.participants || [];
    if (teams.length < 2) {
        throw new Error('A tournament requires at least 2 teams to generate a bracket.');
    }

    // Clear any existing matches
    if (tournament.matches && tournament.matches.length > 0) {
        await Match.deleteMany({ _id: { $in: tournament.matches } });
        tournament.matches = [];
    }

    let generatedMatches = [];

    if (tournament.format === 'single-elimination') {
        generatedMatches = await buildSingleElimination(tournament, teams);
    } else if (tournament.format === 'double-elimination') {
        generatedMatches = await buildDoubleElimination(tournament, teams);
    } else if (tournament.format === 'round-robin') {
        generatedMatches = await buildRoundRobin(tournament, teams);
    } else {
        throw new Error(`Unsupported tournament format: ${tournament.format}`);
    }

    tournament.matches = generatedMatches.map(m => m._id);
    tournament.status = 'ongoing';
    await tournament.save();

    // Trigger tournament starting notifications for participants
    try {
        const { sendNotification } = require('./notificationService');
        const Team = require('../models/Team');
        const registeredTeams = await Team.find({ _id: { $in: tournament.participants } });
        const userIds = registeredTeams.flatMap(team => team.members);
        
        for (const uId of userIds) {
            sendNotification({
                userId: uId,
                title: 'Tournament Started!',
                message: `The tournament "${tournament.name}" has officially started! Check your round 1 matches.`,
                type: 'tournament_started',
                relatedId: tournament._id
            }).catch(e => console.error('[Tournament Started Notify Error]', e.message));
        }
    } catch (notifyErr) {
        console.error('[Tournament Started Notification Dispatch Error]', notifyErr.message);
    }

    return generatedMatches;
};

/**
 * Builds a Single Elimination bracket tree from final down to round 1.
 */
async function buildSingleElimination(tournament, teams) {
    const N = teams.length;
    const P = nextPowerOfTwo(N);
    const R = Math.log2(P);

    // roundMatches[round] holds array of matches in that round
    const roundMatches = {};

    // 1. Create all matches round-by-round from final down to round 1
    // Final round (Round R)
    const finalMatch = new Match({
        tournamentId: tournament._id,
        round: R,
        bracket: 'upper',
        status: 'pending'
    });
    await finalMatch.save();
    roundMatches[R] = [finalMatch];

    // Build intermediate rounds
    for (let r = R - 1; r >= 1; r--) {
        const matchesInRoundCount = P / Math.pow(2, r);
        const matchesInRound = [];

        for (let i = 0; i < matchesInRoundCount; i++) {
            const childMatch = roundMatches[r + 1][Math.floor(i / 2)];
            const slot = i % 2 === 0 ? 'teamA' : 'teamB';

            const match = new Match({
                tournamentId: tournament._id,
                round: r,
                bracket: 'upper',
                nextMatchId: childMatch._id,
                nextMatchSlot: slot,
                status: 'pending'
            });
            await match.save();
            matchesInRound.push(match);
        }
        roundMatches[r] = matchesInRound;
    }

    // 2. Distribute teams into Round 1 matches
    const round1Matches = roundMatches[1];
    const byesCount = P - N;

    // We pair teams sequentially, filling slots.
    // Bye teams will be null.
    let teamIndex = 0;
    for (let i = 0; i < round1Matches.length; i++) {
        const match = round1Matches[i];
        
        // Populate Team A
        match.teamA = teams[teamIndex++];
        
        // Populate Team B (if we have teams left and don't need a bye slot)
        // If we still have byes to distribute, we can assign a bye (null)
        const isBye = (byesCount > 0) && (i >= round1Matches.length - byesCount);
        if (!isBye && teamIndex < N) {
            match.teamB = teams[teamIndex++];
        } else {
            match.teamB = null; // Bye
        }

        await match.save();
    }

    // 3. Resolve byes immediately
    for (let i = 0; i < round1Matches.length; i++) {
        const match = round1Matches[i];
        if (match.teamA && !match.teamB) {
            match.winner = match.teamA;
            match.status = 'completed';
            match.score = 'Bye';
            await match.save();
            await advanceNodeWinner(match);
        }
    }

    // Return all created matches in chronological order
    const allMatches = [];
    for (let r = 1; r <= R; r++) {
        allMatches.push(...roundMatches[r]);
    }
    return allMatches;
};

/**
 * Builds a Double Elimination bracket with upper, lower, and final brackets.
 */
async function buildDoubleElimination(tournament, teams) {
    const N = teams.length;
    const P = nextPowerOfTwo(N);
    const R_W = Math.log2(P);

    // Create Grand Final Match
    const grandFinal = new Match({
        tournamentId: tournament._id,
        round: R_W + 1,
        bracket: 'final',
        status: 'pending'
    });
    await grandFinal.save();

    // Winners Bracket Matches
    const winners = {};
    winners[R_W] = [
        new Match({
            tournamentId: tournament._id,
            round: R_W,
            bracket: 'upper',
            nextMatchId: grandFinal._id,
            nextMatchSlot: 'teamA',
            status: 'pending'
        })
    ];
    await winners[R_W][0].save();

    // Generate winners matches from winners final down to round 1
    for (let r = R_W - 1; r >= 1; r--) {
        const count = P / Math.pow(2, r);
        const roundMatches = [];
        for (let i = 0; i < count; i++) {
            const child = winners[r + 1][Math.floor(i / 2)];
            const slot = i % 2 === 0 ? 'teamA' : 'teamB';

            const m = new Match({
                tournamentId: tournament._id,
                round: r,
                bracket: 'upper',
                nextMatchId: child._id,
                nextMatchSlot: slot,
                status: 'pending'
            });
            await m.save();
            roundMatches.push(m);
        }
        winners[r] = roundMatches;
    }

    // Losers Bracket Matches
    const losers = {};
    const totalLosersRounds = 2 * R_W - 2;

    // Generate Losers Final (Round totalLosersRounds)
    const losersFinal = new Match({
        tournamentId: tournament._id,
        round: totalLosersRounds,
        bracket: 'lower',
        nextMatchId: grandFinal._id,
        nextMatchSlot: 'teamB',
        status: 'pending'
    });
    await losersFinal.save();
    losers[totalLosersRounds] = [losersFinal];

    // Link Winners Final loser to Losers Final
    winners[R_W][0].loserNextMatchId = losersFinal._id;
    winners[R_W][0].loserNextMatchSlot = 'teamB';
    await winners[R_W][0].save();

    // Generate lower rounds backwards
    for (let r = totalLosersRounds - 1; r >= 1; r--) {
        // Round 2k-1 and 2k have same number of matches: P / 2^(k+1)
        const k = Math.floor((r + 1) / 2);
        const count = P / Math.pow(2, k + 1);
        const roundMatches = [];

        for (let i = 0; i < count; i++) {
            const child = losers[r + 1][r % 2 === 0 ? Math.floor(i / 2) : i];
            const slot = r % 2 === 0 
                ? (i % 2 === 0 ? 'teamA' : 'teamB') 
                : 'teamA'; // For round 2k-1, the winners play in teamA; teamB is reserved for upper dropouts

            const m = new Match({
                tournamentId: tournament._id,
                round: r,
                bracket: 'lower',
                nextMatchId: child._id,
                nextMatchSlot: slot,
                status: 'pending'
            });
            await m.save();
            roundMatches.push(m);
        }
        losers[r] = roundMatches;
    }

    // Link upper bracket dropouts to lower matches
    for (let r = 1; r <= R_W - 1; r++) {
        const roundMatches = winners[r];
        if (r === 1) {
            // W1 losers drop to L1
            for (let i = 0; i < roundMatches.length; i++) {
                const wMatch = roundMatches[i];
                const lMatch = losers[1][Math.floor(i / 2)];
                wMatch.loserNextMatchId = lMatch._id;
                wMatch.loserNextMatchSlot = i % 2 === 0 ? 'teamA' : 'teamB';
                await wMatch.save();
            }
        } else {
            // W[r] losers drop to L[2r-2] slot teamB
            const lRound = 2 * r - 2;
            for (let i = 0; i < roundMatches.length; i++) {
                const wMatch = roundMatches[i];
                const lMatch = losers[lRound][i];
                wMatch.loserNextMatchId = lMatch._id;
                wMatch.loserNextMatchSlot = 'teamB';
                await wMatch.save();
            }
        }
    }

    // Populate winners round 1
    const round1Winners = winners[1];
    const byesCount = P - N;

    let teamIndex = 0;
    for (let i = 0; i < round1Winners.length; i++) {
        const m = round1Winners[i];
        m.teamA = teams[teamIndex++];
        const isBye = (byesCount > 0) && (i >= round1Winners.length - byesCount);
        if (!isBye && teamIndex < N) {
            m.teamB = teams[teamIndex++];
        } else {
            m.teamB = null; // Bye
        }
        await m.save();
    }

    // Resolve byes immediately in Winners round 1
    for (let i = 0; i < round1Winners.length; i++) {
        const m = round1Winners[i];
        if (m.teamA && !m.teamB) {
            m.winner = m.teamA;
            m.status = 'completed';
            m.score = 'Bye';
            await m.save();
            await advanceNodeWinner(m);
        }
    }

    // Compile list of all matches
    const allMatches = [];
    for (let r = 1; r <= R_W; r++) allMatches.push(...winners[r]);
    for (let r = 1; r <= totalLosersRounds; r++) allMatches.push(...losers[r]);
    allMatches.push(grandFinal);

    return allMatches;
};

/**
 * Builds a Round Robin match list scheduling using the Circle Method.
 */
async function buildRoundRobin(tournament, teams) {
    const list = [...teams];
    const isOdd = list.length % 2 !== 0;
    if (isOdd) {
        list.push(null); // represent bye
    }

    const numTeams = list.length;
    const roundsCount = numTeams - 1;
    const halfSize = numTeams / 2;
    const createdMatches = [];

    for (let r = 0; r < roundsCount; r++) {
        for (let i = 0; i < halfSize; i++) {
            const teamA = list[i];
            const teamB = list[numTeams - 1 - i];

            // If neither team is null, it's a real match. Otherwise, it's a bye round.
            if (teamA !== null && teamB !== null) {
                const match = new Match({
                    tournamentId: tournament._id,
                    round: r + 1,
                    bracket: 'upper',
                    teamA,
                    teamB,
                    status: 'pending'
                });
                await match.save();
                createdMatches.push(match);
            }
        }
        // Rotate the list circle, keeping index 0 fixed
        list.splice(1, 0, list.pop());
    }

    return createdMatches;
};

/**
 * Helper to advance match winner to the child nextMatch node
 */
async function advanceNodeWinner(match) {
    if (!match.nextMatchId) return;

    const nextMatch = await Match.findById(match.nextMatchId);
    if (!nextMatch) return;

    const slot = match.nextMatchSlot || 'teamA';
    nextMatch[slot] = match.winner;
    
    // If next match is scheduled, make sure it is ready
    if (nextMatch.teamA && nextMatch.teamB) {
        nextMatch.status = 'pending';
    }

    await nextMatch.save();

    // Trigger recursive bye advancement if the slot was filled but opponent is not needed (this is a precaution)
    if (nextMatch.teamA && !nextMatch.teamB && nextMatch.status === 'completed') {
        nextMatch.winner = nextMatch.teamA;
        await nextMatch.save();
        await advanceNodeWinner(nextMatch);
    }
};

/**
 * Traverses node pathways and advances winner (and loser in double elimination).
 * 
 * @param {string} matchId - Target completed match
 */
async function advanceBracketNode(matchId) {
    try {
        const match = await Match.findById(matchId);
        if (!match || match.status !== 'completed') return;

        const tournament = await Tournament.findById(match.tournamentId).populate('matches');
        if (!tournament) return;

        // 1. Handle Round Robin advancement
        if (tournament.format === 'round-robin') {
            const allCompleted = tournament.matches.every(m => m.status === 'completed');
            if (allCompleted) {
                await finalizeRoundRobin(tournament);
            }
            return;
        }

        // 2. Handle Single/Double Elimination advancement
        // Advance Winner
        if (match.nextMatchId) {
            await advanceNodeWinner(match);
        }

        // Advance Loser (Double Elimination)
        if (match.loserNextMatchId) {
            const loser = (match.teamA && match.winner && match.teamA.equals(match.winner)) ? match.teamB : match.teamA;
            if (loser) {
                const loserMatch = await Match.findById(match.loserNextMatchId);
                if (loserMatch) {
                    const slot = match.loserNextMatchSlot || 'teamB';
                    loserMatch[slot] = loser;
                    
                    if (loserMatch.teamA && loserMatch.teamB) {
                        loserMatch.status = 'pending';
                    }
                    await loserMatch.save();
                }
            }
        }

        // Check if tournament is completely finalized (no more pending matches)
        const pendingMatches = await Match.find({
            tournamentId: tournament._id,
            status: { $in: ['pending', 'scheduled'] }
        });

        if (pendingMatches.length === 0) {
            // Find the ultimate champion (winner of the last completed match)
            // For Single/Double, the last match is the final round
            const sortedMatches = [...tournament.matches].sort((a, b) => b.round - a.round);
            const finalMatch = sortedMatches[0];
            if (finalMatch && finalMatch.winner) {
                let winnerUserId = finalMatch.winner;
                const team = await Team.findById(finalMatch.winner);
                if (team && team.captain) {
                    winnerUserId = team.captain;
                }
                const { finalizeTournament } = require('./tournamentAutomator');
                await finalizeTournament(tournament, winnerUserId);
            }
        }
    } catch (err) {
        console.error('[BRACKET ENGINE ADVANCEMENT ERROR]', err);
    }
};

/**
 * Finalizes Round Robin tournament, resolving standings and badge distribution.
 */
async function finalizeRoundRobin(tournament) {
    const winCounts = {};
    
    // Aggregate wins
    for (const matchId of tournament.matches) {
        const m = await Match.findById(matchId);
        if (m && m.winner) {
            winCounts[m.winner] = (winCounts[m.winner] || 0) + 1;
        }
    }

    // Find participant with most wins
    let championId = null;
    let maxWins = -1;

    for (const [teamId, wins] of Object.entries(winCounts)) {
        if (wins > maxWins) {
            maxWins = wins;
            championId = teamId;
        }
    }

    if (championId) {
        // Distribute champion badges to captain/members of the winning Team
        const team = await Team.findById(championId);
        const winnerUserId = team ? team.captain : null;

        if (winnerUserId) {
            const { finalizeTournament } = require('./tournamentAutomator');
            await finalizeTournament(tournament, winnerUserId);
        }
    }
};

module.exports = {
    generateTournamentBracket,
    advanceBracketNode
};
