const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';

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
const Achievement = require('../models/Achievement');
const Notification = require('../models/Notification');
const socket = require('../socket');

// Collect socket event calls
global.emittedEvents = [];

// Mock socket.js getIO method
const mockIO = {
    to: (roomName) => {
        return {
            emit: (event, payload) => {
                global.emittedEvents.push({ type: 'room', room: roomName, event, payload });
            }
        };
    },
    emit: (event, payload) => {
        global.emittedEvents.push({ type: 'broadcast', event, payload });
    }
};
socket.getIO = () => mockIO;

const achievementRoutes = require('../routes/achievementRoutes');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
    console.log('--- STARTING GAMIFICATION ACHIEVEMENTS INTEGRATION TESTS ---');

    const mongoUri = 'mongodb://127.0.0.1:27017/cortex_clash_test';
    console.log('Connecting to MongoDB at:', mongoUri);
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Clear collections
    await User.deleteMany({});
    await Achievement.deleteMany({});
    await Notification.deleteMany({});

    // Seed achievements manually or using same seed script logic
    const defaultAchievements = [
        {
            key: 'first_win',
            name: 'First Win',
            description: 'First Win',
            icon: '🏆',
            criteria: 'Win your first match',
            points: 50
        },
        {
            key: 'wins_5',
            name: 'Veteran Competitor',
            description: 'Veteran Competitor (5 Wins)',
            icon: '⚔️',
            criteria: 'Win 5 matches',
            points: 100
        },
        {
            key: 'wins_10',
            name: 'Elite Champion',
            description: 'Elite Champion (10 Wins)',
            icon: '👑',
            criteria: 'Win 10 matches',
            points: 150
        },
        {
            key: 'tournament_winner',
            name: 'Tournament Winner',
            description: 'Tournament Winner',
            icon: '🎗️',
            criteria: 'Win a tournament championship',
            points: 200
        },
        {
            key: 'mvp',
            name: 'Most Valuable Player',
            description: 'Most Valuable Player (MVP)',
            icon: '⭐',
            criteria: 'Win 5 matches and maintain consistency >= 75%',
            points: 250
        },
        {
            key: 'top_ranked',
            name: 'Apex Leader',
            description: 'Apex Leader (Top Ranked)',
            icon: '🔥',
            criteria: 'Reach ELO rating >= 1200',
            points: 300
        }
    ];

    console.log('Seeding default achievements...');
    for (const ach of defaultAchievements) {
        await Achievement.create(ach);
    }
    console.log('Achievements seeded.');

    // Start Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/achievements', achievementRoutes);

    const port = 5005;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/achievements`;

    try {
        // Create user
        console.log('\n--- Test 1: Creating Player User ---');
        const player = new User({
            username: 'achiever_1',
            email: 'achiever1@cortexclash.com',
            password: 'password123',
            role: 'player'
        });
        await player.save();

        const token = jwt.sign({ id: player._id }, process.env.JWT_SECRET);
        console.log('Player created. ID:', player._id);

        // Verify that user starts with no unlocked achievements
        if (player.unlockedAchievements.length !== 0) {
            throw new Error(`Expected 0 unlocked achievements, got ${player.unlockedAchievements.length}`);
        }

        // --- Test 2: Trigger First Win (stats.wins = 1) ---
        console.log('\n--- Test 2: Triggering "First Win" Achievement ---');
        global.emittedEvents = [];
        player.stats.wins = 1;
        await player.save();

        // Wait a small amount of time for post-save notification triggers
        await sleep(150);

        // Check user model
        const updatedPlayer1 = await User.findById(player._id);
        console.log('Unlocked achievements count after 1 win:', updatedPlayer1.unlockedAchievements.length);
        if (updatedPlayer1.unlockedAchievements.length !== 1) {
            throw new Error(`Expected 1 unlocked achievement, got ${updatedPlayer1.unlockedAchievements.length}`);
        }
        
        // Check if badges array is populated
        if (updatedPlayer1.badges.length !== 1 || updatedPlayer1.badges[0].name !== 'First Win') {
            throw new Error(`Expected first win badge inside badges list, got: ${JSON.stringify(updatedPlayer1.badges)}`);
        }

        // Check if notification is persisted in database
        const notification = await Notification.findOne({ userId: player._id, type: 'achievement_unlocked' });
        if (!notification) {
            throw new Error('Expected "achievement_unlocked" notification in the DB');
        }
        console.log('Notification saved to DB:', notification.title, '-', notification.message);

        // Check if notification is emitted over sockets
        const socketEvent = global.emittedEvents.find(e => e.room === `user_${player._id}` && e.payload.type === 'achievement_unlocked');
        if (!socketEvent) {
            throw new Error('Expected socket event emit for achievement unlock');
        }
        console.log('Socket notification emitted successfully:', socketEvent.payload.message);

        // --- Test 3: Trigger Veteran, MVP and Apex Leader Achievements ---
        console.log('\n--- Test 3: Triggering Multiple Achievements (Veteran Competitor, MVP, Apex Leader) ---');
        global.emittedEvents = [];
        player.stats.wins = 5;
        player.stats.consistency = 80;
        player.stats.rankPoints = 1250;
        await player.save();

        await sleep(150);

        const updatedPlayer2 = await User.findById(player._id);
        console.log('Unlocked achievements count:', updatedPlayer2.unlockedAchievements.length);
        // Unlocked should be: first_win, wins_5, mvp, top_ranked = 4
        if (updatedPlayer2.unlockedAchievements.length !== 4) {
            throw new Error(`Expected 4 unlocked achievements, got ${updatedPlayer2.unlockedAchievements.length}`);
        }
        
        // Veteran, MVP, Top Ranked notifications should have been generated (3 notifications)
        const notifications = await Notification.find({ userId: player._id, type: 'achievement_unlocked' });
        console.log('List of achievement unlocked notifications in DB:');
        for (const notif of notifications) {
            console.log(`- [${notif.type}] ${notif.title}: ${notif.message}`);
        }
        const notificationsCount = notifications.length;
        console.log('Total achievement unlocked notifications in DB:', notificationsCount);
        if (notificationsCount !== 4) { // first_win + 3 new ones
            throw new Error(`Expected 4 notifications total in DB, found ${notificationsCount}`);
        }

        // --- Test 4: REST API Endpoints ---
        console.log('\n--- Test 4: Verifying Achievements API Endpoints ---');
        
        // GET /api/v1/achievements
        const resAll = await fetch(`${apiBase}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const allAchievementsList = await resAll.json();
        console.log('Total seeded achievements returned by endpoint:', allAchievementsList.length);
        if (allAchievementsList.length !== 6) {
            throw new Error(`Expected 6 platform achievements, got ${allAchievementsList.length}`);
        }

        // GET /api/v1/achievements/user
        const resUser = await fetch(`${apiBase}/user`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const userAchievementsList = await resUser.json();
        console.log('User unlocked achievements returned by endpoint:', userAchievementsList.length);
        if (userAchievementsList.length !== 4) {
            throw new Error(`Expected 4 user unlocked achievements, got ${userAchievementsList.length}`);
        }
        
        // Verify populated object references
        if (!userAchievementsList[0].achievementId || !userAchievementsList[0].achievementId.key) {
            throw new Error('Expected user achievements to be populated with Achievement detail object');
        }
        console.log('Sample populated achievement details:');
        console.log(`- Icon: ${userAchievementsList[0].achievementId.icon}, Name: ${userAchievementsList[0].achievementId.name}`);

        console.log('\n======================================================');
        console.log('ALL ACHIEVEMENTS INTEGRATION TESTS PASSED SUCCESSFULLY! 🏆');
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
