const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key-analytics';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';

// Mock cache files to satisfy index.js startup check dependencies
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
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const AIPrediction = require('../models/AIPrediction');
const MatchAnalysis = require('../models/MatchAnalysis');
const Chat = require('../models/Chat');
const Game = require('../models/Game');
const Achievement = require('../models/Achievement');
const adminAnalyticsRoutes = require('../routes/adminAnalyticsRoutes');

async function runTests() {
    console.log('--- STARTING ADMIN ANALYTICS INTEGRATION TESTS ---');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // Clear collections
    await User.deleteMany({});
    await Match.deleteMany({});
    await Tournament.deleteMany({});
    await AIPrediction.deleteMany({});
    await MatchAnalysis.deleteMany({});
    await Chat.deleteMany({});
    await Game.deleteMany({});
    await Achievement.deleteMany({});

    // Start Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/analytics/admin', adminAnalyticsRoutes);

    const port = 5007;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/analytics/admin`;

    try {
        console.log('\n--- Test 1: Seeding Users, Game, Tournament, Matches, Predictions & Chat sessions ---');
        
        // 0. Seed a game
        const game = new Game({
            name: 'Valorant',
            slug: 'valorant',
            genre: 'FPS',
            description: 'Tactical Shooter'
        });
        await game.save();

        // 1. Admin
        const adminUser = new User({
            username: 'admin_test',
            email: 'cortexclashservice@gmail.com',
            password: 'password123',
            role: 'admin'
        });
        await adminUser.save();
        const adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET);

        // 2. Player
        const playerUser = new User({
            username: 'player_test',
            email: 'player@cortexclash.com',
            password: 'password123',
            role: 'player',
            stats: { wins: 5, losses: 3 }
        });
        await playerUser.save();
        const playerToken = jwt.sign({ id: playerUser._id }, process.env.JWT_SECRET);

        // 3. Tournament
        const tournament = new Tournament({
            name: 'Analytics Test Tournament',
            organizer: adminUser._id,
            game: game._id,
            matchFormat: 'BO1',
            status: 'ongoing'
        });
        await tournament.save();

        // 4. Match
        const match = new Match({
            tournamentId: tournament._id,
            round: 1,
            status: 'completed',
            participants: [playerUser._id]
        });
        await match.save();

        // 5. AI predictions & Match Analysis
        const prediction = new AIPrediction({
            targetId: match._id,
            targetType: 'match',
            prediction: { predictedWinner: 'Player Test', confidence: 80 },
            expiresAt: new Date(Date.now() + 3600 * 1000)
        });
        await prediction.save();

        const analysis = new MatchAnalysis({
            matchId: match._id,
            playerId: playerUser._id,
            winRate: 62.5,
            lossRate: 37.5,
            streak: 2,
            summary: 'Good performance'
        });
        await analysis.save();

        // 6. Chat Support messages
        const chatSession = new Chat({
            userId: playerUser._id,
            title: 'Need Help',
            messages: [
                { role: 'user', text: 'How do I invite members?' },
                { role: 'model', text: 'Go to Team panel.' }
            ]
        });
        await chatSession.save();

        console.log('Seeded database with analytical activity logs.');

        // --- Test 2: Access Control Verification ---
        console.log('\n--- Test 2: Verifying Access Control ---');
        
        // 1. Call by player -> should return 401 Unauthorized
        const resPlayer = await fetch(`${apiBase}/summary`, {
            headers: { 'Authorization': `Bearer ${playerToken}` }
        });
        console.log('Player call status:', resPlayer.status);
        if (resPlayer.status !== 401) {
            throw new Error(`Expected 401 status for player user, got: ${resPlayer.status}`);
        }
        console.log('SUCCESS: Player access blocked (401).');

        // 2. Call by admin -> should return 200 OK
        const resAdmin = await fetch(`${apiBase}/summary`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        console.log('Admin call status:', resAdmin.status);
        if (resAdmin.status !== 200) {
            throw new Error(`Expected 200 status for admin user, got: ${resAdmin.status}`);
        }
        const summary = await resAdmin.json();
        console.log('Admin KPI Stats:', summary.kpi);
        console.log('Admin AI Stats:', summary.aiUsage);

        // Verify summary fields
        if (summary.kpi.totalUsers !== 1) { // non-admin users = 1
            throw new Error(`Expected 1 total user, got: ${summary.kpi.totalUsers}`);
        }
        if (summary.kpi.totalMatches !== 1) {
            throw new Error(`Expected 1 match, got: ${summary.kpi.totalMatches}`);
        }
        if (summary.aiUsage.matchPredictions !== 1) {
            throw new Error(`Expected 1 match prediction, got: ${summary.aiUsage.matchPredictions}`);
        }
        if (summary.aiUsage.chatbotMessages !== 1) { // 1 user message
            throw new Error(`Expected 1 chatbot user message, got: ${summary.aiUsage.chatbotMessages}`);
        }
        console.log('SUCCESS: Admin call succeeded with valid statistics summaries.');

        // --- Test 3: Export CSV Endpoint ---
        console.log('\n--- Test 3: Verifying CSV Export Route ---');
        
        const resExport = await fetch(`${apiBase}/export`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        console.log('Export call status:', resExport.status);
        if (resExport.status !== 200) {
            throw new Error(`Expected 200 status for export, got: ${resExport.status}`);
        }
        const contentType = resExport.headers.get('content-type');
        const contentDisp = resExport.headers.get('content-disposition');
        console.log('Content-Type:', contentType);
        console.log('Content-Disposition:', contentDisp);

        if (!contentType || !contentType.includes('text/csv')) {
            throw new Error(`Expected text/csv content-type, got: ${contentType}`);
        }

        const csvText = await resExport.text();
        console.log('CSV Export output preview:\n', csvText.substring(0, 300));
        
        if (!csvText.includes('Cortex Clash Platform Admin Analytics Export')) {
            throw new Error('CSV text does not contain correct header lines');
        }
        if (!csvText.includes('Support Chat User Messages,1')) {
            throw new Error('CSV text does not contain correct AI chatbot usage counts');
        }
        console.log('SUCCESS: CSV Export endpoint streamed valid reports.');

        console.log('\n======================================================');
        console.log('ALL ADMIN ANALYTICS INTEGRATION TESTS PASSED SUCCESSFULLY! 📈');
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
