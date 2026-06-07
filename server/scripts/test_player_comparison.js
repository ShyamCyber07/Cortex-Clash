const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');

// Define env variables for test environment
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.JWT_SECRET = 'test-secret-key-player-comparison';
process.env.ML_SERVICE_URL = 'http://localhost:5005';
process.env.GEMINI_API_KEY = 'test-gemini-key-comparison';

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

// Mock Socket.io to avoid initialization warnings/errors
const socketPath = require.resolve('../socket');
require.cache[socketPath] = {
    id: socketPath,
    filename: socketPath,
    loaded: true,
    exports: {
        init: () => ({ emit: () => {} }),
        getIO: () => ({
            to: () => ({
                emit: () => {}
            }),
            emit: () => {}
        })
    }
};

const nativeFetch = global.fetch;
global.mockFetchResponse = {
    candidates: [
        {
            content: {
                parts: [{ text: JSON.stringify({
                    strengthComparison: {
                        playerA: ["High consistency score", "Good win rate"],
                        playerB: ["Excellent ELO level"]
                    },
                    weaknessComparison: {
                        playerA: ["Relatively lower ELO rating"],
                        playerB: ["Lower win rate compared to opponent"]
                    },
                    headToHeadAnalysis: "This matchup features two skilled players. Player A has a higher win rate and better consistency, but Player B has a slightly higher overall ranking. Player A holds an advantage in achievements count.",
                    predictedWinner: "player_a",
                    confidence: 72
                }) }]
            }
        }
    ]
};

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
const Achievement = require('../models/Achievement');
const compareService = require('../services/compareService');
const compareRoutes = require('../routes/compareRoutes');

function assert(condition, message) {
    if (!condition) {
        throw new Error(`Assertion Failed: ${message}`);
    }
}

async function clearDatabase() {
    await User.deleteMany({});
    await Achievement.deleteMany({});
}

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING PLAYER COMPARISON SYSTEM TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    await clearDatabase();

    // 1. Seed achievements
    const achFirstWin = new Achievement({
        key: 'first_win',
        name: 'First Win',
        description: 'Won your first match',
        icon: '🏆',
        criteria: 'wins:1',
        points: 50
    });
    await achFirstWin.save();

    const achWins5 = new Achievement({
        key: 'wins_5',
        name: 'Veteran Competitor',
        description: 'Won 5 matches',
        icon: '⚔️',
        criteria: 'wins:5',
        points: 100
    });
    await achWins5.save();

    const achWins10 = new Achievement({
        key: 'wins_10',
        name: 'Master Competitor',
        description: 'Won 10 matches',
        icon: '🥇',
        criteria: 'wins:10',
        points: 150
    });
    await achWins10.save();

    console.log('Seeded Achievements.');

    // 2. Create Players
    // Player A: 10 wins, 5 losses, 1200 ELO (Apex Leader), 2 tournament wins, 2 achievements
    const playerA = new User({
        username: 'player_a',
        email: 'playera@cortex.com',
        password: 'password123',
        role: 'player',
        stats: {
            wins: 10,
            losses: 5,
            rankPoints: 1200,
            matchesPlayed: 15,
            consistency: 67
        },
        badges: [
            { name: 'Summer Cup Champion', description: 'Won summer cup', icon: '👑' },
            { name: 'Fall Open Champion', description: 'Won fall open', icon: '👑' }
        ],
        unlockedAchievements: [
            { achievementId: achFirstWin._id },
            { achievementId: achWins5._id }
        ]
    });
    await playerA.save();

    // Player B: 8 wins, 2 losses, 1100 ELO, 0 tournament wins, 1 achievement
    const playerB = new User({
        username: 'player_b',
        email: 'playerb@cortex.com',
        password: 'password123',
        role: 'player',
        stats: {
            wins: 8,
            losses: 2,
            rankPoints: 1100,
            matchesPlayed: 10,
            consistency: 80
        },
        badges: [
            { name: 'Participant Badge', description: 'Participated', icon: '🎗️' }
        ],
        unlockedAchievements: [
            { achievementId: achFirstWin._id }
        ]
    });
    await playerB.save();

    console.log('Seeded Player A and Player B.');

    // 3. Test Service Layer comparison calculations (Success Path with Mock Gemini API)
    console.log('\n--- Test 1: Service Comparison Calculations (AI Path) ---');
    global.shouldMockGeminiFail = false;
    const result = await compareService.comparePlayers(playerA._id, playerB._id);

    console.log('Comparison calculations results:');
    console.log(`Player A Rank Points: ${result.playerA.stats.rankPoints} | Player B: ${result.playerB.stats.rankPoints}`);
    console.log(`Player A Win Rate: ${result.playerA.stats.winRate}% | Player B: ${result.playerB.stats.winRate}%`);
    console.log(`Player A Tournament Wins: ${result.playerA.stats.tournamentWins} | Player B: ${result.playerB.stats.tournamentWins}`);
    console.log(`Player A Achievements Count: ${result.playerA.achievementsCount} | Player B: ${result.playerB.achievementsCount}`);
    
    // Assert comparisons
    assert(result.comparison.higherRank === 'playerA', 'Expected Player A to have higher rank points');
    assert(result.comparison.higherWinRate === 'playerB', 'Expected Player B to have higher win rate');
    assert(result.comparison.moreWins === 'playerA', 'Expected Player A to have more wins');
    assert(result.comparison.moreTournamentWins === 'playerA', 'Expected Player A to have more tournament wins');
    assert(result.comparison.moreAchievements === 'playerA', 'Expected Player A to have more achievements');

    // Assert AI analysis values (mocked)
    assert(result.aiAnalysis, 'Expected AI analysis field to exist');
    assert(result.aiAnalysis.predictedWinner === 'player_a', 'Expected predicted winner to be player_a');
    assert(result.aiAnalysis.confidence === 72, 'Expected confidence to match mock (72)');
    assert(result.aiAnalysis.strengthComparison.playerA.includes("High consistency score"), 'Expected Player A strengths to exist');
    assert(result.aiAnalysis.weaknessComparison.playerB.includes("Lower win rate compared to opponent"), 'Expected Player B weaknesses to exist');
    
    console.log('SUCCESS: Service comparison calculations verified.');

    // 4. Test Service Layer comparison calculations (Error Path - Rule-based Fallback)
    console.log('\n--- Test 2: Service Comparison Calculations (Rule-based Fallback Path) ---');
    global.shouldMockGeminiFail = true;
    const resultFallback = await compareService.comparePlayers(playerA._id, playerB._id);

    // Assert fallback analysis values
    assert(resultFallback.aiAnalysis, 'Expected fallback AI analysis field to exist');
    assert(resultFallback.aiAnalysis.predictedWinner === 'player_a', 'Expected fallback predicted winner to be player_a');
    assert(resultFallback.aiAnalysis.strengthComparison.playerA.includes("Higher ELO rating"), 'Expected fallback Player A strengths to exist');
    assert(resultFallback.aiAnalysis.weaknessComparison.playerB.includes("Lower ELO rating compared to opponent"), 'Expected fallback Player B weaknesses to exist');
    assert(resultFallback.aiAnalysis.headToHeadAnalysis.includes("ELO ratings show player_a"), 'Expected fallback H2H analysis text');
    
    console.log('SUCCESS: Fallback calculations verified.');

    // 5. Test API routing and middleware
    console.log('\n--- Test 3: API Routing Verification (AI Endpoint) ---');
    global.shouldMockGeminiFail = false;
    const app = express();
    app.use(express.json());
    app.use('/api/v1/compare', compareRoutes);

    const port = 5013;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/compare`;

    try {
        const token = jwt.sign({ id: playerA._id }, process.env.JWT_SECRET);

        // Fetch H2H comparison report
        const res = await fetch(`${apiBase}?playerA=${playerA._id}&playerB=${playerB._id}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        console.log('API response status:', res.status);
        assert(res.status === 200, `Expected status 200, got ${res.status}`);

        const body = await res.json();
        assert(body.playerA.username === 'player_a', 'Expected playerA name mapping');
        assert(body.playerB.username === 'player_b', 'Expected playerB name mapping');
        assert(body.comparison.higherRank === 'playerA', 'Expected correct API comparison calculation');
        assert(body.aiAnalysis.predictedWinner === 'player_a', 'Expected correct API AI predicted winner');
        
        console.log('SUCCESS: API comparison response parsed and validated.');

        // Test Query Parameter Validation (missing parameters)
        console.log('\n--- Test 4: API Query Parameters Validation ---');
        const resInvalid = await fetch(`${apiBase}?playerA=${playerA._id}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        console.log('Invalid request response status:', resInvalid.status);
        assert(resInvalid.status === 400, `Expected status 400, got ${resInvalid.status}`);
        const invalidBody = await resInvalid.json();
        console.log('Invalid request message:', invalidBody.message);
        assert(invalidBody.message.includes('required'), 'Expected validation error message');
        
        console.log('SUCCESS: API correctly validates missing query parameters.');

    } finally {
        server.close();
        console.log('API Test server stopped.');
    }

    console.log('\n======================================================');
    console.log('ALL PLAYER COMPARISON SYSTEM TESTS PASSED SUCCESSFULLY! 🛡️📊');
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
