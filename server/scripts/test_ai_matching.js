const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');

// Define env variables for test environment
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.JWT_SECRET = 'test-secret-key-ai-matching';
process.env.ML_SERVICE_URL = 'http://localhost:5005';
process.env.GEMINI_API_KEY = 'test-gemini-key-ai-matching';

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

// Mock Socket.io
const socketPath = require.resolve('../socket');
require.cache[socketPath] = {
    id: socketPath,
    filename: socketPath,
    loaded: true,
    exports: {
        init: () => ({ emit: () => {} }),
        getIO: () => ({
            to: () => ({ emit: () => {} }),
            emit: () => {}
        })
    }
};

// Mock fetch to intercept Google Gemini API calls
const nativeFetch = global.fetch;
global.mockFetchResponse = null;
global.shouldMockGeminiFail = false;

global.fetch = async (url, options) => {
    if (url.includes('googleapis.com')) {
        if (global.shouldMockGeminiFail) {
            return {
                ok: false,
                status: 503,
                text: async () => 'Service Unavailable',
                json: async () => ({ error: 'Service Unavailable' })
            };
        }
        return {
            ok: true,
            status: 200,
            json: async () => global.mockFetchResponse,
            text: async () => JSON.stringify(global.mockFetchResponse)
        };
    }
    return nativeFetch(url, options);
};

const User = require('../models/User');
const Game = require('../models/Game');
const Achievement = require('../models/Achievement');
const RecruitmentProfile = require('../models/RecruitmentProfile');

const aiMatchingService = require('../services/aiMatchingService');
const recruitmentRoutes = require('../routes/recruitmentRoutes');

function assert(condition, message) {
    if (!condition) {
        throw new Error(`Assertion Failed: ${message}`);
    }
}

async function clearDatabase() {
    await User.deleteMany({});
    await Game.deleteMany({});
    await Achievement.deleteMany({});
    await RecruitmentProfile.deleteMany({});
}

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING AI TEAM MATCHING INTEGRATION TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    await clearDatabase();

    // 1. Seed Game & Achievements
    const gameVal = new Game({
        name: 'Valorant',
        slug: 'valorant',
        description: 'Esports shooter',
        icon: '🎯'
    });
    await gameVal.save();

    const achMaster = new Achievement({
        key: 'first_win',
        name: 'First Win',
        description: 'Won your first match',
        icon: '🏆',
        criteria: 'wins:1',
        points: 50
    });
    await achMaster.save();
    console.log('Seeded Game & Achievements.');

    // 2. Create Users
    // User A: Target player (IGL, ELO 1200, win rate 60%)
    const userTarget = new User({
        username: 'igl_captain',
        email: 'captain@match.com',
        password: 'password123',
        role: 'player',
        stats: { wins: 6, losses: 4, rankPoints: 1200, matchesPlayed: 10, consistency: 80 }
    });
    await userTarget.save();

    // User B: Candidate 1 (Sniper, ELO 1150, win rate 70%)
    const candidate1 = new User({
        username: 'sniper_pro',
        email: 'sniper@match.com',
        password: 'password123',
        role: 'player',
        stats: { wins: 7, losses: 3, rankPoints: 1150, matchesPlayed: 10, consistency: 85 }
    });
    await candidate1.save();

    // User C: Candidate 2 (Entry, ELO 900, win rate 40%)
    const candidate2 = new User({
        username: 'entry_noob',
        email: 'entry@match.com',
        password: 'password123',
        role: 'player',
        stats: { wins: 4, losses: 6, rankPoints: 900, matchesPlayed: 10, consistency: 50 }
    });
    await candidate2.save();
    console.log('Seeded target and candidate users.');

    // 3. Create Recruitment Profiles
    // Target profile
    await new RecruitmentProfile({
        userId: userTarget._id,
        bio: 'Tactical IGL looking for synergistic teammates.',
        roles: ['IGL'],
        games: [gameVal._id],
        availability: 'Flexible',
        experience: 'Competitive',
        lookingForTeam: false
    }).save();

    // Candidate 1 profile (looking for team)
    await new RecruitmentProfile({
        userId: candidate1._id,
        bio: 'Experienced sniper looking for competitive match team.',
        roles: ['Sniper'],
        games: [gameVal._id],
        availability: 'Flexible',
        experience: 'Competitive',
        lookingForTeam: true
    }).save();

    // Candidate 2 profile (looking for team)
    await new RecruitmentProfile({
        userId: candidate2._id,
        bio: 'Learning entry fragger looking for group.',
        roles: ['Entry'],
        games: [gameVal._id],
        availability: 'Weekends',
        experience: 'Casual',
        lookingForTeam: true
    }).save();
    console.log('Seeded recruitment profiles.');

    // 4. Set Mock response for Gemini matching API
    global.mockFetchResponse = {
        candidates: [
            {
                content: {
                    parts: [{ text: JSON.stringify({
                        recommendations: [
                            {
                                userId: candidate1._id.toString(),
                                username: 'sniper_pro',
                                matchPercentage: 92,
                                compatibilityScore: 95,
                                reason: 'Excellent synergy: sniper_pro plays the Sniper role which complements your IGL role perfectly, and shares your competitive experience tier.'
                            },
                            {
                                userId: candidate2._id.toString(),
                                username: 'entry_noob',
                                matchPercentage: 65,
                                compatibilityScore: 70,
                                reason: 'Entry fragger entry_noob plays Entry, but has lower ELO and casual experience.'
                            }
                        ],
                        explanation: 'Highly recommended to recruit sniper_pro as they share similar Gold-level ELO parameters and provide required back-line cover. entry_noob is a secondary choice.'
                    }) }]
                }
            }
        ]
    };

    // --- TEST 1: Service level AI Matching Success Path ---
    console.log('\n--- Test 1: Service Level AI Matching (Success Path) ---');
    global.shouldMockGeminiFail = false;
    const reportAI = await aiMatchingService.findMatchingTeammates(userTarget._id);
    
    assert(reportAI.recommendations.length === 2, 'Expected 2 suggestions');
    assert(reportAI.recommendations[0].username === 'sniper_pro', 'Expected sniper_pro to be top fit');
    assert(reportAI.recommendations[0].matchPercentage === 92, 'Expected matchPercentage 92');
    assert(reportAI.explanation.includes('sniper_pro'), 'Expected explanation summary context');
    console.log('SUCCESS: Service layer AI suggestion matched successfully.');

    // --- TEST 2: Service level AI Matching Fallback Path ---
    console.log('\n--- Test 2: Service Level AI Matching (Fallback Path) ---');
    global.shouldMockGeminiFail = true;
    const reportFallback = await aiMatchingService.findMatchingTeammates(userTarget._id);
    
    assert(reportFallback.recommendations.length === 2, 'Expected fallback to find 2 players');
    assert(reportFallback.recommendations[0].username === 'sniper_pro', 'Expected sniper_pro as top fallback');
    assert(reportFallback.recommendations[0].matchPercentage >= 80, 'Expected high fallback score for sniper_pro');
    assert(reportFallback.explanation.includes('Rule-based'), 'Expected fallback explanation indicator');
    console.log('SUCCESS: Heuristic fallback calculations successfully executed.');

    // --- TEST 3: REST API endpoint checks ---
    console.log('\n--- Test 3: GET /ai-matches REST API ---');
    global.shouldMockGeminiFail = false;
    
    const app = express();
    app.use(express.json());
    app.use('/api/v1/recruitment', recruitmentRoutes);

    const port = 5015;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/recruitment`;

    try {
        const token = jwt.sign({ id: userTarget._id }, process.env.JWT_SECRET);

        const res = await fetch(`${apiBase}/ai-matches`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        assert(res.status === 200, `Expected status 200, got ${res.status}`);
        const body = await res.json();
        assert(body.recommendations.length === 2, 'Expected 2 matching candidates in API response');
        assert(body.recommendations[0].username === 'sniper_pro', 'Expected correct matching player returned');
        
        // Assert rate limit middleware incremented usage
        const updatedUser = await User.findById(userTarget._id);
        assert(updatedUser.aiRequestsToday === 1, 'Expected AI request counter to increment');

        console.log('SUCCESS: API route handles and limits verified correctly.');

    } finally {
        server.close();
        console.log('API Test server stopped.');
    }

    console.log('\n======================================================');
    console.log('ALL AI MATCHING SYSTEM TESTS PASSED SUCCESSFULLY! 🛡️⚡');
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
