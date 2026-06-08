// Define env variables for config checks
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash';
process.env.JWT_SECRET = 'dev-secret-key-12345';
process.env.ML_SERVICE_URL = 'http://localhost:8000';

const mongoose = require('mongoose');

// Define connection to the active dev DB
const MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash';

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

async function seed() {
    console.log('Connecting to MongoDB at:', MONGO_URI);
    await mongoose.connect(MONGO_URI);
    console.log('Connected.');

    // Clear existing demo tournaments and matches to avoid duplicates
    await Tournament.deleteMany({ name: 'Championship Cup' });
    await Match.deleteMany({}); // Clear matches to ensure fresh start
    
    // Find or create a Game
    let game = await Game.findOne({ slug: 'lol-test' });
    if (!game) {
        game = new Game({
            name: 'League of Legends Test',
            slug: 'lol-test',
            description: 'MOBA Title',
            supportedFormats: ['5v5'],
            scoringType: 'win-loss',
            maxPlayersPerTeam: 5
        });
        await game.save();
    }

    // Find or create admin/organizer
    let organizer = await User.findOne({ email: 'cortexclashservice@gmail.com' });
    if (!organizer) {
        organizer = new User({
            username: 'admin',
            email: 'cortexclashservice@gmail.com',
            password: 'password123',
            role: 'admin',
            isVerified: true,
            isProfileComplete: true
        });
        await organizer.save();
    }

    // Seed 6 Teams if they don't exist
    const teams = [];
    for (let i = 1; i <= 6; i++) {
        let captain = await User.findOne({ username: `captain_t${i}` });
        if (!captain) {
            captain = new User({
                username: `captain_t${i}`,
                email: `captain_t${i}@cortex.com`,
                password: 'password123',
                role: 'player',
                walletBalance: 1000
            });
            await captain.save();
        }

        let team = await Team.findOne({ name: `Team ${i}` });
        if (!team) {
            team = new Team({
                name: `Team ${i}`,
                captain: captain._id,
                members: [captain._id]
            });
            await team.save();
        }
        teams.push(team);
    }

    // Create Tournament
    const tournament = new Tournament({
        name: 'Championship Cup',
        description: 'A premium competitive championship event visualizing standard bracket advancement and progression paths.',
        organizer: organizer._id,
        game: game._id,
        matchFormat: 'BO1',
        format: 'single-elimination',
        maxParticipants: 8,
        registrationOpenDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        registrationCloseDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        tournamentStartDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        tournamentEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        participants: teams.map(t => t._id)
    });
    await tournament.save();

    console.log(`Tournament "Championship Cup" created with ID: ${tournament._id}`);

    // Generate bracket matches
    console.log('Generating bracket...');
    const matches = await bracketEngine.generateTournamentBracket(tournament._id);
    console.log(`Successfully generated ${matches.length} matches.`);

    // Find a pending round 1 match to simulate a completion
    const pendingRound1 = matches.find(m => m.round === 1 && m.status === 'pending');
    if (pendingRound1) {
        console.log(`Completing Match ID ${pendingRound1._id} (Team A wins)...`);
        pendingRound1.winner = pendingRound1.teamA;
        pendingRound1.status = 'completed';
        pendingRound1.score = '3-1';
        await pendingRound1.save();
        
        // Advance bracket node
        await bracketEngine.advanceBracketNode(pendingRound1._id);
        console.log('Match completed and bracket advanced.');
    }

    console.log('\n=======================================');
    console.log('SEEDING SUCCESSFUL!');
    console.log(`Open in browser: http://localhost:5173/#/tournaments/${tournament._id}`);
    console.log('=======================================\n');
}

seed()
    .catch(err => console.error('Seeding failed:', err))
    .finally(() => mongoose.connection.close());
