const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key-roles-system';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';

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

const User = require('../models/User');
const userRoutes = require('../routes/userRoutes');

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING USER ROLE TRANSITION SYSTEM TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // Clear users
    await User.deleteMany({});

    // Start Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/users', userRoutes);

    const port = 5011;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/users`;

    try {
        // Create Admin user
        const adminUser = new User({
            username: 'admin_test_roles',
            email: 'cortexclashservice@gmail.com',
            password: 'password123',
            role: 'admin'
        });
        await adminUser.save();
        const adminToken = jwt.sign({ id: adminUser._id }, process.env.JWT_SECRET);

        // Create normal player
        const playerUser = new User({
            username: 'player_test_roles',
            email: 'player@cortexclash.com',
            password: 'password123',
            role: 'player'
        });
        await playerUser.save();
        const playerToken = jwt.sign({ id: playerUser._id }, process.env.JWT_SECRET);

        // Create Sub-Admin user
        const subAdminUser = new User({
            username: 'subadmin_test_roles',
            email: 'subadmin@cortexclash.com',
            password: 'password123',
            role: 'admin'
        });
        await subAdminUser.save();
        const subAdminToken = jwt.sign({ id: subAdminUser._id }, process.env.JWT_SECRET);

        console.log(`Player initially created with role: ${playerUser.role}`);

        // --- Test 1: Promote Player to Organizer ---
        console.log('\n--- Test 1: Promoting Player to Organizer ---');
        const resPromoteOrg = await fetch(`${apiBase}/${playerUser._id}/role`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({ role: 'organizer' })
        });

        console.log('Promotion status:', resPromoteOrg.status);
        if (resPromoteOrg.status !== 200) {
            throw new Error(`Expected 200, got: ${resPromoteOrg.status}`);
        }

        const dataOrg = await resPromoteOrg.json();
        console.log('Promotion body:', dataOrg);
        if (dataOrg.user.role !== 'organizer') {
            throw new Error(`Expected role organizer, got: ${dataOrg.user.role}`);
        }
        console.log('SUCCESS: Player promoted to Organizer.');

        // --- Test 2: Demote Organizer to Player ---
        console.log('\n--- Test 2: Demoting Organizer to Player ---');
        const resDemotePlayer = await fetch(`${apiBase}/${playerUser._id}/role`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({ role: 'player' })
        });

        console.log('Demotion status:', resDemotePlayer.status);
        if (resDemotePlayer.status !== 200) {
            throw new Error(`Expected 200, got: ${resDemotePlayer.status}`);
        }

        const dataPlayer = await resDemotePlayer.json();
        console.log('Demotion body:', dataPlayer);
        if (dataPlayer.user.role !== 'player') {
            throw new Error(`Expected role player, got: ${dataPlayer.user.role}`);
        }
        console.log('SUCCESS: Organizer demoted back to Player.');

        // --- Test 3: Unauthorized role change request ---
        console.log('\n--- Test 3: Verify role changes are blocked for non-admins ---');
        const resUnauthorized = await fetch(`${apiBase}/${playerUser._id}/role`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerToken}`
            },
            body: JSON.stringify({ role: 'organizer' })
        });

        console.log('Unauthorized request status:', resUnauthorized.status);
        if (resUnauthorized.status !== 403 && resUnauthorized.status !== 401) {
            throw new Error(`Expected 403/401 status code, got: ${resUnauthorized.status}`);
        }
        console.log('SUCCESS: Non-admin users are blocked from changing roles.');

        // --- Test 4: Admin self-demotion lockout ---
        console.log('\n--- Test 4: Verify admin cannot self-demote ---');
        const resSelfDemote = await fetch(`${apiBase}/${adminUser._id}/role`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({ role: 'player' })
        });

        console.log('Self-demotion status:', resSelfDemote.status);
        if (resSelfDemote.status !== 400) {
            throw new Error(`Expected 400 Bad Request status code, got: ${resSelfDemote.status}`);
        }
        const selfDemoteBody = await resSelfDemote.json();
        console.log('Self-demotion response message:', selfDemoteBody.message);
        if (!selfDemoteBody.message.includes('cannot modify your own admin role')) {
            throw new Error('Unexpected error message payload for self-demotion');
        }
        console.log('SUCCESS: Admins are prevented from self-demoting.');

        // --- Test 5: Sub-admin blocked from changing user roles ---
        console.log('\n--- Test 5: Verify sub-admins are blocked from changing user roles ---');
        const resSubAdminBlock = await fetch(`${apiBase}/${playerUser._id}/role`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${subAdminToken}`
            },
            body: JSON.stringify({ role: 'organizer' })
        });

        console.log('Sub-admin block status:', resSubAdminBlock.status);
        if (resSubAdminBlock.status !== 403) {
            throw new Error(`Expected 403 Forbidden status code, got: ${resSubAdminBlock.status}`);
        }
        const subAdminBlockBody = await resSubAdminBlock.json();
        console.log('Sub-admin block response message:', subAdminBlockBody.message);
        if (!subAdminBlockBody.message.includes('Only the main admin is authorized to modify user roles.')) {
            throw new Error('Unexpected error message payload for sub-admin role update block');
        }
        console.log('SUCCESS: Sub-admins are blocked from modifying roles.');

        console.log('\n======================================================');
        console.log('ALL ROLE TRANSITION SYSTEM TESTS PASSED SUCCESSFULLY! 🛡️✨');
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
