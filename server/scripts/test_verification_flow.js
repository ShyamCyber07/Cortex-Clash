const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key-verification-flow';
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

// Mock email sending
let lastEmailOptions = null;
const sendEmailPath = require.resolve('../utils/sendEmail');
require.cache[sendEmailPath] = {
    id: sendEmailPath,
    filename: sendEmailPath,
    loaded: true,
    exports: async (options) => {
        lastEmailOptions = options;
        console.log(`[MOCK EMAIL] Sent to: ${options.email}, Subject: ${options.subject}`);
        return Promise.resolve();
    }
};

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING EMAIL VERIFICATION & PROFILE TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // Clear users
    await User.deleteMany({});

    // Start Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/users', userRoutes);

    const port = 5012;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/users`;

    try {
        // --- Test 1: User Registration ---
        console.log('\n--- Test 1: Registering User (Initial State is Unverified) ---');
        const resReg = await fetch(`${apiBase}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: 'verify_tester',
                email: 'tester@cortexclash.com',
                password: 'password123'
            })
        });

        console.log('Registration status:', resReg.status);
        if (resReg.status !== 201) {
            throw new Error(`Expected 201, got: ${resReg.status}`);
        }

        const dataReg = await resReg.json();
        console.log('Registration body:', dataReg);
        if (dataReg.isVerified !== false || dataReg.isProfileComplete !== false) {
            throw new Error(`Expected verified/complete to be false, got: verified=${dataReg.isVerified}, complete=${dataReg.isProfileComplete}`);
        }
        
        // Promote tester to admin in database to satisfy /flagged role check
        await User.updateOne({ _id: dataReg._id }, { role: 'admin' });
        
        console.log('SUCCESS: User registered in unverified/incomplete state.');

        const userToken = dataReg.token;

        // --- Test 2: Accessing Protected Routes Fails with 403 ---
        console.log('\n--- Test 2: Accessing Protected Routes Fails (Unverified Block) ---');
        const resFlagged = await fetch(`${apiBase}/flagged`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        console.log('Protected route access status:', resFlagged.status);
        if (resFlagged.status !== 403) {
            throw new Error(`Expected 403 Forbidden, got: ${resFlagged.status}`);
        }
        const dataFlagged = await resFlagged.json();
        console.log('Block message:', dataFlagged.message);
        if (!dataFlagged.message.includes('verify your email')) {
            throw new Error(`Unexpected block message: ${dataFlagged.message}`);
        }
        console.log('SUCCESS: Access blocked correctly for unverified user.');

        // --- Test 3: OTP Verification ---
        console.log('\n--- Test 3: Verifying Email Verification OTP ---');
        // Retrieve code from mock email options
        if (!lastEmailOptions) {
            throw new Error('Email not sent or captured!');
        }
        const otpMatch = lastEmailOptions.message.match(/OTP is: (\d{6})/);
        if (!otpMatch) {
            throw new Error(`OTP not found in message text: "${lastEmailOptions.message}"`);
        }
        const otp = otpMatch[1];
        console.log(`Captured OTP from email mock: ${otp}`);

        // Submit correct OTP to verification endpoint
        const resVerify = await fetch(`${apiBase}/verify-email`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userToken}`
            },
            body: JSON.stringify({ otp })
        });
        console.log('Verify OTP status:', resVerify.status);
        if (resVerify.status !== 200) {
            throw new Error(`Expected 200, got: ${resVerify.status}`);
        }
        const dataVerify = await resVerify.json();
        console.log('Verify OTP body:', dataVerify);
        if (dataVerify.user.isVerified !== true) {
            throw new Error('User isVerified boolean was not updated to true.');
        }
        console.log('SUCCESS: OTP verified successfully and isVerified is true.');

        // --- Test 4: Accessing Protected Routes Fails with 403 (Incomplete Profile Block) ---
        console.log('\n--- Test 4: Accessing Protected Routes Fails (Profile Incomplete Block) ---');
        const resFlagged2 = await fetch(`${apiBase}/flagged`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        console.log('Protected route access status (verified, incomplete):', resFlagged2.status);
        if (resFlagged2.status !== 403) {
            throw new Error(`Expected 403 Forbidden, got: ${resFlagged2.status}`);
        }
        const dataFlagged2 = await resFlagged2.json();
        console.log('Block message:', dataFlagged2.message);
        if (!dataFlagged2.message.includes('complete your profile details')) {
            throw new Error(`Unexpected block message: ${dataFlagged2.message}`);
        }
        console.log('SUCCESS: Access blocked correctly for verified but incomplete user.');

        // --- Test 5: Profile Completion ---
        console.log('\n--- Test 5: Completing Profile Details ---');
        const resProfile = await fetch(`${apiBase}/profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${userToken}`
            },
            body: JSON.stringify({
                fullName: 'Verification Tester',
                phoneNumber: '+15555551234',
                bio: 'An elite tester account.'
            })
        });

        console.log('Profile completion status:', resProfile.status);
        if (resProfile.status !== 200) {
            throw new Error(`Expected 200, got: ${resProfile.status}`);
        }
        const dataProfile = await resProfile.json();
        console.log('Profile completion body:', dataProfile);
        if (dataProfile.user.isProfileComplete !== true || dataProfile.user.fullName !== 'Verification Tester') {
            throw new Error('Profile properties were not updated successfully.');
        }
        console.log('SUCCESS: Profile completed successfully.');

        // --- Test 6: Accessing Protected Routes Succeeds ---
        console.log('\n--- Test 6: Accessing Protected Routes Succeeds (All Verification Complete) ---');
        const resFlagged3 = await fetch(`${apiBase}/flagged`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        console.log('Protected route access status (verified & complete):', resFlagged3.status);
        if (resFlagged3.status !== 200) {
            throw new Error(`Expected 200 OK, got: ${resFlagged3.status}`);
        }
        console.log('SUCCESS: Full verification and profile completion system operates successfully!');

        console.log('\n======================================================');
        console.log('ALL VERIFICATION FLOW SYSTEM TESTS PASSED SUCCESSFULLY! 📧✨');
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
