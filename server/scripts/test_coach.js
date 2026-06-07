const path = require('path');
const express = require('express');
const mongoose = require('mongoose');

// Set dummy env variables
process.env.JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';
process.env.ML_SERVICE_URL = 'http://localhost:8000';
process.env.MONGO_URI = 'mongodb://localhost:27017/dummy_test'; // Satisfies configuration exits

// Mock the Auth Middleware before loading routes to bypass JWT check in tests
const authMiddlewarePath = path.resolve(__dirname, '../middleware/authMiddleware.js');
global.testUser = null;
require.cache[authMiddlewarePath] = {
    id: authMiddlewarePath,
    filename: authMiddlewarePath,
    loaded: true,
    exports: {
        protect: (req, res, next) => {
            req.user = global.testUser;
            next();
        },
        optionalProtect: (req, res, next) => {
            req.user = global.testUser;
            next();
        },
        admin: (req, res, next) => {
            next();
        }
    }
};

const config = require('../config');
const User = require('../models/User');
const Team = require('../models/Team');
const Match = require('../models/Match'); // Registers Match schema with mongoose
const Tournament = require('../models/Tournament'); // Registers Tournament schema with mongoose
const { historyStore } = require('../services/geminiService');

// Capture native fetch reference
const nativeFetch = global.fetch;

// Mock fetch to intercept Google Gemini API calls
global.lastFetchCall = null;
global.mockFetchResponse = {
    candidates: [
        {
            content: {
                parts: [{ text: "### Performance Diagnostics\nWin rate is 60%.\n### Key Strengths\n- Strong ELO tier.\n### Core Vulnerabilities\n- Consistency score is 75%.\n### Actionable Roadmap\n1. Focus on stability." }]
            }
        }
    ]
};

global.fetch = async (url, options) => {
    if (url.includes('googleapis.com')) {
        global.lastFetchCall = { url, options: JSON.parse(options.body) };
        return {
            ok: true,
            status: 200,
            json: async () => global.mockFetchResponse,
            text: async () => JSON.stringify(global.mockFetchResponse)
        };
    }
    return nativeFetch(url, options);
};

// Now import routes
const aiRoutes = require('../routes/aiRoutes');

async function runTests() {
    console.log('--- STARTING AI COACH INTEGRATION TESTS ---');

    let mongoServer;
    let mongoUri = 'mongodb://127.0.0.1:27017/cortex_clash_test';
    console.log('Connecting directly to local MongoDB at:', mongoUri);

    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Clear models
    await User.deleteMany({});
    await Team.deleteMany({});

    // Create a mock user loaded with tournament stats
    const user = new User({
        username: 'championship_pro',
        email: 'pro@cortexclash.com',
        password: 'password123',
        role: 'player',
        stats: {
            wins: 6,
            losses: 4,
            rankPoints: 1250, // ELO
            matchesPlayed: 10,
            consistency: 75,
            eloHistory: [
                { rating: 1100, date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
                { rating: 1250, date: new Date() }
            ]
        }
    });
    await user.save();
    global.testUser = user;
    console.log('Test player profile seeded in DB.');

    // Seed User Team to let CoachingService map results
    const team = new Team({
        name: 'Alpha Squad',
        captain: user._id,
        members: [user._id]
    });
    await team.save();
    console.log('Player team seeded in DB.');

    const app = express();
    app.use(express.json());
    app.use('/api/v1/ai', aiRoutes);

    const port = 5003;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/ai`;

    try {
        // --- TEST 1: Initial Coaching Diagnosis ("How can I improve?") ---
        console.log('\n--- Running Test 1: POST /coach (Diagnostic) ---');
        config.geminiApiKey = 'test-gemini-key-8888';
        historyStore.store.clear();
        global.lastFetchCall = null;

        const res1 = await fetch(`${apiBase}/coach`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'How can I improve?' })
        });

        const data1 = await res1.json();
        console.log('Response Status:', res1.status);
        console.log('Coach Response:', data1);

        if (res1.status !== 200) {
            throw new Error(`Test 1 Failed: status is ${res1.status}, expected 200`);
        }

        // Verify that stats were passed into the Gemini prompt correctly
        const lastPayload = global.lastFetchCall.options;
        const promptText = lastPayload.contents[0].parts[0].text;
        console.log('Verifying prompt details...');
        
        if (!promptText.includes('championship_pro') || !promptText.includes('1250') || !promptText.includes('60.0%') || !promptText.includes('75%')) {
            throw new Error('Test 1 Failed: Prompt did not contain correct user stats metrics');
        }
        console.log('SUCCESS: Diagnostic prompt contains all wins, losses, winRate, ELO, and consistency.');

        // --- TEST 2: Follow-up chat context ---
        console.log('\n--- Running Test 2: POST /coach (Follow-up) ---');
        global.lastFetchCall = null;

        const res2 = await fetch(`${apiBase}/coach`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Explain recommendation #1 in detail' })
        });

        const data2 = await res2.json();
        console.log('Follow-up Response:', data2);

        if (res2.status !== 200) {
            throw new Error(`Test 2 Failed: status is ${res2.status}`);
        }

        const lastPayload2 = global.lastFetchCall.options;
        console.log('Gemini Follow-up Payload contents length:', lastPayload2.contents.length);
        
        // History should keep: [Initial Prompt, Diagnostic Report, Follow-up Msg]
        if (lastPayload2.contents.length !== 3) {
            throw new Error(`Test 2 Failed: expected context of length 3, got ${lastPayload2.contents.length}`);
        }
        if (lastPayload2.contents[2].parts[0].text !== 'Explain recommendation #1 in detail') {
            throw new Error('Test 2 Failed: Wrong user message sent in follow-up');
        }
        console.log('SUCCESS: Follow-up question preserves ELO coaching diagnostic context.');

        console.log('\n=============================================');
        console.log('ALL AI COACH INTEGRATION TESTS PASSED! 🎉');
        console.log('=============================================');

    } catch (err) {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    } finally {
        server.close();
        await mongoose.disconnect();
        if (mongoServer) {
            await mongoServer.stop();
        }
        console.log('Express and DB stopped.');
    }
}

runTests();
