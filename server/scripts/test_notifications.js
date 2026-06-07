const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Define Redis dummy URL to satisfy checks
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.ML_SERVICE_URL = 'http://localhost:8000';


// Mock ioredis and bullmq at cache level to prevent connection errors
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

// Mock escrowService to avoid transactions not supported in standalone local MongoDB
const escrowServicePath = require.resolve('../services/escrowService.js');
require.cache[escrowServicePath] = {
    id: escrowServicePath,
    filename: escrowServicePath,
    loaded: true,
    exports: {
        deductTournamentEntryFee: async () => ({ success: true }),
        distributeTournamentPrize: async () => ({ success: true })
    }
};

const User = require('../models/User');
const Team = require('../models/Team');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const Notification = require('../models/Notification');
const socket = require('../socket');

// Initialize list to collect socket calls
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

// Now import routes and services
const notificationRoutes = require('../routes/notificationRoutes');
const tournamentRoutes = require('../routes/tournamentRoutes');
const matchRoutes = require('../routes/matchRoutes');
const { sendNotification } = require('../services/notificationService');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
    console.log('--- STARTING REAL-TIME NOTIFICATION SYSTEM INTEGRATION TESTS ---');

    const mongoUri = 'mongodb://127.0.0.1:27017/cortex_clash_test';
    console.log('Connecting to MongoDB at:', mongoUri);
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Clear collections
    await User.deleteMany({});
    await Team.deleteMany({});
    await Match.deleteMany({});
    await Tournament.deleteMany({});
    await Notification.deleteMany({});

    // Create Express app
    const app = express();
    app.use(express.json());
    
    // Add lightweight req.ip property to mock
    app.use((req, res, next) => {
        req.ip = '127.0.0.1';
        next();
    });

    app.use('/api/v1/notifications', notificationRoutes);
    app.use('/api/v1/tournaments', tournamentRoutes);
    app.use('/api/v1/matches', matchRoutes);

    const port = 5004;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1`;

    try {
        // --- Test 1: Seed Data (Organizer, Captain/Player A, Player B) ---
        console.log('\n--- Test 1: Seeding Users & Team ---');
        const organizer = new User({
            username: 'org_test',
            email: 'org@cortexclash.com',
            password: 'password123',
            role: 'organizer'
        });
        await organizer.save();

        const playerA = new User({
            username: 'player_a',
            email: 'playera@cortexclash.com',
            password: 'password123',
            role: 'player'
        });
        await playerA.save();

        const playerB = new User({
            username: 'player_b',
            email: 'playerb@cortexclash.com',
            password: 'password123',
            role: 'player'
        });
        await playerB.save();

        const team = new Team({
            name: 'Elite Squad',
            captain: playerA._id,
            members: [playerA._id, playerB._id]
        });
        await team.save();

        const orgToken = jwt.sign({ id: organizer._id }, process.env.JWT_SECRET);
        const playerAToken = jwt.sign({ id: playerA._id }, process.env.JWT_SECRET);

        console.log('Seeded users and Elite Squad team.');

        // --- Test 2: Event - Tournament Created (Global Broadcast) ---
        console.log('\n--- Test 2: Triggering Tournament Created ---');
        global.emittedEvents = [];

        const resCreateTournament = await fetch(`${apiBase}/tournaments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${orgToken}`
            },
            body: JSON.stringify({
                name: 'Summer Cup 2026',
                description: 'Cortex Summer Tournament',
                game: new mongoose.Types.ObjectId(), // dummy
                matchFormat: 'BO3',
                format: 'single-elimination',
                startDate: new Date(),
                endDate: new Date(),
                rules: 'Play fair'
            })
        });
        const createdTournament = await resCreateTournament.json();
        
        if (resCreateTournament.status !== 201) {
            throw new Error(`Tournament creation failed with status ${resCreateTournament.status}: ${JSON.stringify(createdTournament)}`);
        }

        // Wait for asynchronous notification creation to finish in the background
        await sleep(150);

        // Verify global notifications exist in DB for all three users
        const tournamentNotifications = await Notification.find({ type: 'tournament_created' });
        console.log(`Found ${tournamentNotifications.length} "tournament_created" notifications in database.`);
        if (tournamentNotifications.length !== 3) {
            throw new Error(`Expected exactly 3 notifications (one per user), found ${tournamentNotifications.length}`);
        }

        // Verify socket broadcast event
        const broadcastEvent = global.emittedEvents.find(e => e.type === 'broadcast' && e.event === 'new_notification');
        if (!broadcastEvent || broadcastEvent.payload.type !== 'tournament_created') {
            throw new Error('Expected socket broadcast of tournament_created notification');
        }
        console.log('SUCCESS: Tournament created broadcasted globally & persisted for all users.');

        // --- Test 3: Event - Participant Joined (Targeted Notifications) ---
        console.log('\n--- Test 3: Triggering Participant Joined ---');
        global.emittedEvents = [];

        // Mock registering for the tournament
        const resRegister = await fetch(`${apiBase}/tournaments/${createdTournament._id}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerAToken}`
            }
        });
        
        if (resRegister.status !== 200) {
            const errText = await resRegister.text();
            throw new Error(`Registration failed with status ${resRegister.status}: ${errText}`);
        }

        const registerData = await resRegister.json();
        console.log('Registration response:', registerData);

        // Wait for async background jobs to complete
        await sleep(150);

        // Verify DB notifications
        // Organizer should have: 'New Participant Joined'
        const organizerNotifications = await Notification.find({ userId: organizer._id, type: 'participant_joined' });
        if (organizerNotifications.length !== 1 || !organizerNotifications[0].message.includes('Elite Squad')) {
            throw new Error('Expected organizer notification for participant joined');
        }

        // Team members (playerA and playerB) should have: 'Registered for Tournament'
        const playerANotifications = await Notification.find({ userId: playerA._id, type: 'participant_joined' });
        if (playerANotifications.length !== 1 || !playerANotifications[0].message.includes('Elite Squad')) {
            throw new Error('Expected Player A notification for successful registration');
        }
        const playerBNotifications = await Notification.find({ userId: playerB._id, type: 'participant_joined' });
        if (playerBNotifications.length !== 1) {
            throw new Error('Expected Player B notification for successful registration');
        }

        // Verify socket targeted room event emits
        const orgRoomEvent = global.emittedEvents.find(e => e.room === `user_${organizer._id}`);
        if (!orgRoomEvent || orgRoomEvent.event !== 'new_notification') {
            throw new Error('Expected socket emission to organizer room');
        }
        const playerARoomEvent = global.emittedEvents.find(e => e.room === `user_${playerA._id}`);
        if (!playerARoomEvent) {
            throw new Error('Expected socket emission to Player A room');
        }
        console.log('SUCCESS: Participant joined sent targeted notifications to organizer and team members.');

        // --- Test 4: Events - Match Started & Match Completed ---
        console.log('\n--- Test 4: Match Started & Match Completed hooks ---');
        global.emittedEvents = [];

        // Save a new match (starts automatically)
        const match = new Match({
            tournamentId: createdTournament._id,
            teamA: team._id,
            teamB: new mongoose.Types.ObjectId(), // dummy opponent team
            round: 1,
            status: 'pending'
        });
        await match.save();

        // Wait for post-save async hooks
        await sleep(150);

        // Check if "Match Started" notifications were created for participants
        // Player A and Player B should have "Match Started" notification
        const matchStartedA = await Notification.findOne({ userId: playerA._id, type: 'match_started' });
        if (!matchStartedA) {
            throw new Error('Expected Match Started notification in DB for Player A');
        }
        console.log('Match Started Notification:', matchStartedA.title, '-', matchStartedA.message);

        // Verify socket event
        const matchStartedSocket = global.emittedEvents.find(e => e.room === `user_${playerA._id}` && e.payload.type === 'match_started');
        if (!matchStartedSocket) {
            throw new Error('Expected socket emit for match_started');
        }

        // Now update match to completed
        global.emittedEvents = [];
        match.status = 'completed';
        await match.save();

        // Wait for post-save async hooks
        await sleep(150);

        // Check if "Match Completed" notification was created
        const matchCompletedA = await Notification.findOne({ userId: playerA._id, type: 'match_completed' });
        if (!matchCompletedA) {
            throw new Error('Expected Match Completed notification in DB for Player A');
        }
        console.log('Match Completed Notification:', matchCompletedA.title, '-', matchCompletedA.message);

        // Verify socket event
        const matchCompletedSocket = global.emittedEvents.find(e => e.room === `user_${playerA._id}` && e.payload.type === 'match_completed');
        if (!matchCompletedSocket) {
            throw new Error('Expected socket emit for match_completed');
        }
        console.log('SUCCESS: Match started & completed hooks triggered notifications successfully.');

        // --- Test 5: Event - Achievement Unlocked ---
        console.log('\n--- Test 5: Achievement Unlocked Trigger ---');
        global.emittedEvents = [];

        await sendNotification({
            userId: playerA._id,
            title: 'Achievement Unlocked!',
            message: 'You unlocked the badge: "Summer Cup 2026 Champion"!',
            type: 'achievement_unlocked',
            relatedId: createdTournament._id
        });

        const achievementNotif = await Notification.findOne({ userId: playerA._id, type: 'achievement_unlocked' });
        if (!achievementNotif) {
            throw new Error('Expected achievement unlocked notification in DB');
        }
        console.log('Achievement Notification:', achievementNotif.title, '-', achievementNotif.message);

        const achievementSocket = global.emittedEvents.find(e => e.room === `user_${playerA._id}` && e.payload.type === 'achievement_unlocked');
        if (!achievementSocket) {
            throw new Error('Expected socket emit for achievement_unlocked');
        }
        console.log('SUCCESS: Achievement unlocked notifications verified.');

        // --- Test 6: REST API Endpoints ---
        console.log('\n--- Test 6: REST Endpoints (Fetch, Count, Mark Read) ---');
        
        // GET /api/v1/notifications/unread-count
        const resCount = await fetch(`${apiBase}/notifications/unread-count`, {
            headers: { 'Authorization': `Bearer ${playerAToken}` }
        });
        const countData = await resCount.json();
        console.log('Player A Unread count:', countData.count);
        // Player A should have: 1 (tournament created) + 1 (participant joined) + 1 (match assigned) + 1 (match started) + 1 (match completed) + 1 (achievement unlocked) = 6 unread notifications
        if (countData.count !== 6) {
            throw new Error(`Expected 6 unread notifications, got ${countData.count}`);
        }

        // GET /api/v1/notifications
        const resList = await fetch(`${apiBase}/notifications`, {
            headers: { 'Authorization': `Bearer ${playerAToken}` }
        });
        const listData = await resList.json();
        console.log('Player A total notifications:', listData.length);
        if (listData.length !== 6) {
            throw new Error(`Expected 6 total notifications, got ${listData.length}`);
        }

        // PUT /api/v1/notifications/:id/read
        const singleNotif = listData[0];
        const resMarkSingle = await fetch(`${apiBase}/notifications/${singleNotif._id}/read`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${playerAToken}` }
        });
        const markSingleData = await resMarkSingle.json();
        if (markSingleData.read !== true) {
            throw new Error('Expected read state to be true after marking notification read');
        }

        const resCountAfterSingle = await fetch(`${apiBase}/notifications/unread-count`, {
            headers: { 'Authorization': `Bearer ${playerAToken}` }
        });
        const countDataAfterSingle = await resCountAfterSingle.json();
        console.log('Player A unread count after single read:', countDataAfterSingle.count);
        if (countDataAfterSingle.count !== 5) {
            throw new Error(`Expected 5 unread notifications, got ${countDataAfterSingle.count}`);
        }

        // PUT /api/v1/notifications/read
        const resMarkAll = await fetch(`${apiBase}/notifications/read`, {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${playerAToken}` }
        });
        const markAllData = await resMarkAll.json();
        console.log('Mark all read response:', markAllData.message);

        const resCountAfterAll = await fetch(`${apiBase}/notifications/unread-count`, {
            headers: { 'Authorization': `Bearer ${playerAToken}` }
        });
        const countDataAfterAll = await resCountAfterAll.json();
        console.log('Player A unread count after mark all read:', countDataAfterAll.count);
        if (countDataAfterAll.count !== 0) {
            throw new Error(`Expected 0 unread notifications, got ${countDataAfterAll.count}`);
        }
        console.log('SUCCESS: REST API endpoints returned correct counts and status updates.');

        console.log('\n======================================================');
        console.log('ALL NOTIFICATION INTEGRATION TESTS PASSED SUCCESSFULLY! 🎉');
        console.log('======================================================');

    } catch (err) {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    } finally {
        server.close();
        console.log('Test Express server stopped.');
        mongoose.connection.close();
        console.log('MongoDB connection closed.');
    }
}

runTests();
