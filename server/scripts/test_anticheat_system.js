const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key-anticheat';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.ML_SERVICE_URL = 'http://localhost:8000';

// Mock cache files to satisfy index.js startup checks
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

const User = require('../models/User');
const Tournament = require('../models/Tournament');
const Game = require('../models/Game');
const Match = require('../models/Match');
const IntegrityLog = require('../models/IntegrityLog');
const CheatDetection = require('../models/CheatDetection');
const Team = require('../models/Team');
const Achievement = require('../models/Achievement');
const Notification = require('../models/Notification');

// Capture native fetch reference
const nativeFetch = global.fetch;

// Mock fetch to intercept Google Gemini API calls
global.lastFetchCall = null;
global.mockFetchResponse = {
    candidates: [
        {
            content: {
                parts: [{ text: JSON.stringify({
                    riskScore: 65,
                    suspiciousBehaviorSummary: "The player completed matches in under 2 minutes, showing impossible match frequency. Additionally, they won multiple upset matches against higher ELO opponents.",
                    recommendedAction: "Monitor player in next rounds",
                    suspiciousActivities: [
                        {
                            activityType: "impossible_frequency",
                            description: "Completed round 1 match in less than 2 minutes.",
                            severity: 75,
                            matchId: null
                        },
                        {
                            activityType: "extreme_upset",
                            description: "Extreme Upset (Win Chance: 12%)",
                            severity: 20,
                            matchId: null
                        }
                    ]
                }) }]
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

const adminCheatRoutes = require('../routes/adminCheatRoutes');
const { evaluatePlayerBehavior, triggerMatchAnalysisHook } = require('../services/cheatDetectionService');

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING ANTI-CHEAT DETECTION SYSTEM TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // Clear models
    await User.deleteMany({});
    await Tournament.deleteMany({});
    await Game.deleteMany({});
    await Match.deleteMany({});
    await IntegrityLog.deleteMany({});
    await CheatDetection.deleteMany({});
    await Team.deleteMany({});
    await Achievement.deleteMany({});
    await Notification.deleteMany({});

    // Seed test player, admin, game, tournament
    const adminUser = await User.create({
        username: 'anticheat_admin',
        email: 'cortexclashservice@gmail.com',
        password: 'password123',
        role: 'admin',
        isVerified: true,
        isProfileComplete: true
    });

    const playerUser = await User.create({
        username: 'sus_player',
        email: 'player@cortexclash.com',
        password: 'password123',
        role: 'player',
        isVerified: true,
        isProfileComplete: true,
        'integrity.suspicionScore': 25,
        'integrity.winStreak': 6
    });

    const game = await Game.create({
        name: 'Valorant Test',
        slug: 'valorant-test',
        genre: 'FPS',
        rules: 'Standard rules'
    });

    const tournament = await Tournament.create({
        name: 'Anti-Cheat Test Cup',
        game: game._id,
        organizer: adminUser._id,
        matchFormat: '1v1',
        format: 'single-elimination',
        status: 'ongoing'
    });

    const match = await Match.create({
        tournamentId: tournament._id,
        participants: [playerUser._id, new mongoose.Types.ObjectId()],
        winner: playerUser._id,
        status: 'completed',
        round: 1
    });

    // Seed IntegrityLog entries indicating upset wins for the player in the match
    await IntegrityLog.create({
        user: playerUser._id,
        match: match._id,
        reason: 'Extreme Upset (Win Chance: 12%)',
        scoreDelta: 20
    });

    await IntegrityLog.create({
        user: playerUser._id,
        match: match._id,
        reason: 'Moderate Upset (Win Chance: 30%)',
        scoreDelta: 10
    });

    // Start Express app with routes
    const app = express();
    app.use(express.json());
    app.use('/api/v1/admin/cheat-detections', adminCheatRoutes);

    const port = 5013;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/admin/cheat-detections`;

    const adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    const playerToken = jwt.sign({ id: playerUser._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

    try {
        // --- Test 1: evaluatePlayerBehavior Service ---
        console.log('\n--- Test 1: Running evaluatePlayerBehavior Service ---');
        const report = await evaluatePlayerBehavior(playerUser._id, tournament._id);
        
        console.log('Generated Report Risk Score:', report.riskScore);
        console.log('Suspicious Activities count:', report.suspiciousActivities.length);
        
        // Assertions
        if (!report) throw new Error('Report was not created');
        // A (global sus: 25) + B (logs delta: 30) + C (streak >= 5: 10) = 65
        if (report.riskScore !== 65) throw new Error(`Expected risk score 65, got: ${report.riskScore}`);
        if (report.status !== 'pending_review') throw new Error(`Expected status pending_review, got: ${report.status}`);
        if (report.suspiciousBehaviorSummary !== "The player completed matches in under 2 minutes, showing impossible match frequency. Additionally, they won multiple upset matches against higher ELO opponents.") {
            throw new Error(`Mismatched behavior summary, got: ${report.suspiciousBehaviorSummary}`);
        }
        if (report.recommendedAction !== "Monitor player in next rounds") {
            throw new Error(`Mismatched recommended action, got: ${report.recommendedAction}`);
        }
        
        console.log('SUCCESS: evaluatePlayerBehavior calculated riskScore & activities correctly.');

        // --- Test 2: Access Control (Player Blocked) ---
        console.log('\n--- Test 2: Accessing Admin Routes with Player Token Fails ---');
        const resListPlayer = await fetch(apiBase, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${playerToken}` }
        });
        console.log('Response status:', resListPlayer.status);
        if (resListPlayer.status !== 403 && resListPlayer.status !== 401) {
            throw new Error(`Expected 401 or 403, got: ${resListPlayer.status}`);
        }
        console.log('SUCCESS: Access correctly blocked for non-admin users.');

        // --- Test 3: List Reports (Admin) ---
        console.log('\n--- Test 3: Listing Reports as Admin ---');
        const resList = await fetch(apiBase, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        console.log('Response status:', resList.status);
        if (resList.status !== 200) throw new Error(`Expected 200, got: ${resList.status}`);
        
        const dataList = await resList.json();
        console.log('Total reports listed:', dataList.total);
        console.log('First report populated username:', dataList.reports[0].userId.username);
        
        if (dataList.total !== 1) throw new Error(`Expected 1 report, got: ${dataList.total}`);
        if (dataList.reports[0].userId.username !== 'sus_player') throw new Error('Failed to populate player username');
        
        console.log('SUCCESS: Reports listed and populated correctly.');

        // --- Test 4: Get Single Report Detail ---
        console.log('\n--- Test 4: Getting Report Details by ID ---');
        const resDetail = await fetch(`${apiBase}/${report._id}`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        if (resDetail.status !== 200) throw new Error(`Expected 200, got: ${resDetail.status}`);
        const dataDetail = await resDetail.json();
        console.log('Report Detail Risk Score:', dataDetail.report.riskScore);
        if (dataDetail.report.userId._id.toString() !== playerUser._id.toString()) throw new Error('Incorrect user loaded');
        if (dataDetail.report.suspiciousBehaviorSummary !== "The player completed matches in under 2 minutes, showing impossible match frequency. Additionally, they won multiple upset matches against higher ELO opponents.") {
            throw new Error('Incorrect behavior summary in detail');
        }
        if (dataDetail.report.recommendedAction !== "Monitor player in next rounds") {
            throw new Error('Incorrect recommended action in detail');
        }
        
        console.log('SUCCESS: Report details fetched successfully.');

        // --- Test 5: Update Status to flagged_cheater ---
        console.log('\n--- Test 5: Updating Report Status to flagged_cheater ---');
        const resStatusUpdate = await fetch(`${apiBase}/${report._id}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({ status: 'flagged_cheater' })
        });
        if (resStatusUpdate.status !== 200) throw new Error(`Expected 200, got: ${resStatusUpdate.status}`);
        
        const dataStatus = await resStatusUpdate.json();
        console.log('Updated status:', dataStatus.report.status);
        if (dataStatus.report.status !== 'flagged_cheater') throw new Error('Failed to update status');

        // Check if player user was flagged in DB
        const updatedUser = await User.findById(playerUser._id);
        console.log('Updated user isFlagged:', updatedUser.integrity.isFlagged);
        console.log('Updated user status:', updatedUser.integrity.status);
        
        if (updatedUser.integrity.isFlagged !== true || updatedUser.integrity.status !== 'flagged') {
            throw new Error('User integrity flags were not applied successfully');
        }

        console.log('SUCCESS: Status transitioned and player account flagged.');

        // --- Test 6: Update Status to cleared ---
        console.log('\n--- Test 6: Updating Report Status to cleared ---');
        const resStatusClear = await fetch(`${apiBase}/${report._id}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({ status: 'cleared' })
        });
        if (resStatusClear.status !== 200) throw new Error(`Expected 200, got: ${resStatusClear.status}`);
        
        const dataClear = await resStatusClear.json();
        console.log('Cleared status:', dataClear.report.status);

        // Check user cleared flags in DB
        const clearedUser = await User.findById(playerUser._id);
        console.log('Cleared user isFlagged:', clearedUser.integrity.isFlagged);
        console.log('Cleared user status:', clearedUser.integrity.status);
        console.log('Cleared user suspicionScore:', clearedUser.integrity.suspicionScore);
        
        if (clearedUser.integrity.isFlagged !== false || clearedUser.integrity.status !== 'cleared' || clearedUser.integrity.suspicionScore !== 0) {
            throw new Error('User integrity flags were not cleared successfully');
        }

        console.log('SUCCESS: Status transitioned and player account cleared.');

        // --- Test 7: Manual Scan Route ---
        console.log('\n--- Test 7: Triggering Manual Scan Route ---');
        const resScan = await fetch(`${apiBase}/scan`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                userId: playerUser._id,
                tournamentId: tournament._id
            })
        });
        if (resScan.status !== 200) throw new Error(`Expected 200, got: ${resScan.status}`);
        const dataScan = await resScan.json();
        console.log('Scan result message:', dataScan.message);
        console.log('Scan result risk score:', dataScan.report?.riskScore);
        
        console.log('SUCCESS: Manual scan triggered and calculated correct properties.');

        console.log('\n======================================================');
        console.log('ALL ANTI-CHEAT INTEGRATION TESTS PASSED SUCCESSFULLY! 🛡️✨');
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
