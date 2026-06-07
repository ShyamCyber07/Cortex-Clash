const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.ML_SERVICE_URL = 'http://localhost:8000'; // dummy value to pass config check

// Mock cache files to satisfy startup checks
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

const User = require('../models/User');
const Team = require('../models/Team');
const Game = require('../models/Game');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const AIPrediction = require('../models/AIPrediction');
const Achievement = require('../models/Achievement');

// Mock Gemini Service direct prediction generation to verify schema parsing and routes
const geminiService = require('../services/geminiService');
geminiService.generatePredictionText = async (prompt, systemInstruction) => {
    console.log('[MOCK GEMINI] Intercepted prediction prompt. Returning custom prediction details...');
    if (prompt.includes('tournament winner prediction')) {
        return JSON.stringify({
            predictedWinner: 'Elite Squad',
            confidence: 85,
            powerRankings: [
                { teamName: 'Elite Squad', probability: 85, elo: 1200, rank: 1 },
                { teamName: 'Noob Squad', probability: 15, elo: 900, rank: 2 }
            ],
            explanation: 'Elite Squad has a significantly higher average player ELO and win rate compared to Noob Squad, making them the clear favorite.'
        });
    } else {
        return JSON.stringify({
            predictedWinner: 'Elite Squad',
            confidence: 75,
            strengthsA: ['High ELO rating', 'Excellent ELO history'],
            vulnerabilitiesA: ['Slightly lower consistency'],
            strengthsB: ['Decent consistency'],
            vulnerabilitiesB: ['Weak average ELO rating'],
            explanation: 'Competitor A (Elite Squad) is expected to dominate because of the ELO gap.'
        });
    }
};

const predictionRoutes = require('../routes/predictionRoutes');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
    console.log('--- STARTING AI PREDICTIONS SYSTEM INTEGRATION TESTS ---');

    const mongoUri = 'mongodb://127.0.0.1:27017/cortex_clash_test';
    console.log('Connecting to MongoDB at:', mongoUri);
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Clear collections
    await User.deleteMany({});
    await Team.deleteMany({});
    await Game.deleteMany({});
    await Match.deleteMany({});
    await Tournament.deleteMany({});
    await AIPrediction.deleteMany({});

    // Start Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/predictions', predictionRoutes);

    const port = 5006;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/predictions`;

    try {
        console.log('\n--- Test 1: Seeding Users, Game, Teams, Tournament & Matches ---');
        
        // Organizer
        const organizer = new User({
            username: 'org_test',
            email: 'org@cortexclash.com',
            password: 'password123',
            role: 'organizer'
        });
        await organizer.save();
        const token = jwt.sign({ id: organizer._id }, process.env.JWT_SECRET);

        // Competitors User A
        const playerA1 = new User({ username: 'playera1', email: 'playera1@cortexclash.com', password: 'password123', stats: { rankPoints: 1300, wins: 10, matchesPlayed: 12, consistency: 85 } });
        const playerA2 = new User({ username: 'playera2', email: 'playera2@cortexclash.com', password: 'password123', stats: { rankPoints: 1100, wins: 5, matchesPlayed: 8, consistency: 75 } });
        await playerA1.save();
        await playerA2.save();

        // Competitors User B
        const playerB1 = new User({ username: 'playerb1', email: 'playerb1@cortexclash.com', password: 'password123', stats: { rankPoints: 950, wins: 2, matchesPlayed: 10, consistency: 60 } });
        const playerB2 = new User({ username: 'playerb2', email: 'playerb2@cortexclash.com', password: 'password123', stats: { rankPoints: 850, wins: 1, matchesPlayed: 8, consistency: 50 } });
        await playerB1.save();
        await playerB2.save();

        // Game
        const game = new Game({ name: 'Valorant', slug: 'valorant', genre: 'FPS', description: '5v5 tactical shooter' });
        await game.save();

        // Teams
        const teamA = new Team({ name: 'Elite Squad', captain: playerA1._id, members: [playerA1._id, playerA2._id] });
        const teamB = new Team({ name: 'Noob Squad', captain: playerB1._id, members: [playerB1._id, playerB2._id] });
        await teamA.save();
        await teamB.save();

        // Tournament
        const tournament = new Tournament({
            name: 'Cortex Championship 2026',
            organizer: organizer._id,
            game: game._id,
            matchFormat: 'BO3',
            format: 'single-elimination',
            status: 'ongoing',
            participants: [teamA._id, teamB._id]
        });
        await tournament.save();

        // Match
        const match = new Match({
            tournamentId: tournament._id,
            round: 1,
            teamA: teamA._id,
            teamB: teamB._id,
            status: 'pending'
        });
        await match.save();

        // Link match back to tournament
        tournament.matches.push(match._id);
        await tournament.save();

        console.log('Seeded database with esports contenders and tournament schedule.');

        // --- Test 2: AI Match Outcome Predictor ---
        console.log('\n--- Test 2: Invoking Match Prediction Service ---');
        const { predictMatchOutcome } = require('../services/aiPredictionService');
        const matchPrediction = await predictMatchOutcome(match._id);

        console.log('Prediction generated. Winner:', matchPrediction.predictedWinner, 'Confidence:', matchPrediction.confidence, '%');
        if (matchPrediction.predictedWinner !== 'Elite Squad' || matchPrediction.confidence !== 75) {
            throw new Error(`Expected predictedWinner "Elite Squad" with 75% confidence, got ${JSON.stringify(matchPrediction)}`);
        }

        // Verify it was cached in DB
        const matchCache = await AIPrediction.findOne({ targetId: match._id, targetType: 'match' });
        if (!matchCache) {
            throw new Error('Match prediction failed to persist in Mongoose cache collection');
        }
        console.log('SUCCESS: Match prediction computed, parsed, and cached in DB.');

        // --- Test 3: AI Tournament Winner Predictor ---
        console.log('\n--- Test 3: Invoking Tournament Prediction Service ---');
        const { predictTournamentWinner } = require('../services/aiPredictionService');
        const tourPrediction = await predictTournamentWinner(tournament._id);

        console.log('Prediction generated. Champion:', tourPrediction.predictedWinner, 'Confidence:', tourPrediction.confidence, '%');
        if (tourPrediction.predictedWinner !== 'Elite Squad' || tourPrediction.confidence !== 85) {
            throw new Error(`Expected champion "Elite Squad" with 85% confidence, got ${JSON.stringify(tourPrediction)}`);
        }

        // Verify it was cached in DB
        const tourCache = await AIPrediction.findOne({ targetId: tournament._id, targetType: 'tournament' });
        if (!tourCache) {
            throw new Error('Tournament prediction failed to persist in Mongoose cache collection');
        }
        console.log('SUCCESS: Tournament prediction computed, power ranked, and cached in DB.');

        // --- Test 4: REST API Endpoints ---
        console.log('\n--- Test 4: Verifying Predictions REST API Endpoints ---');

        // 1. GET /api/v1/predictions/tournaments
        const resList = await fetch(`${apiBase}/tournaments`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const tourList = await resList.json();
        console.log('Tournaments available for prediction:', tourList.length);
        if (tourList.length !== 1 || tourList[0].name !== 'Cortex Championship 2026') {
            throw new Error(`Expected 1 tournament "Cortex Championship 2026", got: ${JSON.stringify(tourList)}`);
        }

        // 2. GET /api/v1/predictions/tournament/:id
        const resTourPred = await fetch(`${apiBase}/tournament/${tournament._id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const tourPredData = await resTourPred.json();
        console.log('API Tournament Predicted Winner:', tourPredData.predictedWinner);
        if (tourPredData.predictedWinner !== 'Elite Squad') {
            throw new Error('REST API failed to return tournament winner prediction');
        }

        // 3. GET /api/v1/predictions/match/:id
        const resMatchPred = await fetch(`${apiBase}/match/${match._id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const matchPredData = await resMatchPred.json();
        console.log('API Match Predicted Winner:', matchPredData.predictedWinner);
        if (matchPredData.predictedWinner !== 'Elite Squad') {
            throw new Error('REST API failed to return match outcome prediction');
        }

        // 4. GET /api/v1/predictions/tournament/:id/matches
        const resTourMatchesPred = await fetch(`${apiBase}/tournament/${tournament._id}/matches`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const tourMatchesPredData = await resTourMatchesPred.json();
        console.log('API Tournament Matches Predictions count:', tourMatchesPredData.length);
        if (tourMatchesPredData.length !== 1 || tourMatchesPredData[0].predictedWinner !== 'Elite Squad') {
            throw new Error(`Expected 1 match prediction for Elite Squad, got: ${JSON.stringify(tourMatchesPredData)}`);
        }

        console.log('\n======================================================');
        console.log('ALL AI PREDICTION INTEGRATION TESTS PASSED SUCCESSFULLY! 🧠');
        console.log('======================================================');

    } catch (err) {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    } finally {
        server.close();
        console.log('Test server stopped.');
        mongoose.connection.close();
        console.log('MongoDB connection closed.');
    }
}

runTests();
