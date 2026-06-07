const path = require('path');
const express = require('express');
const mongoose = require('mongoose');

// Set dummy env variables required by the app
process.env.JWT_SECRET = 'test-secret-key-123456';
process.env.NODE_ENV = 'test';
process.env.ML_SERVICE_URL = 'http://localhost:8000'; // dummy value to avoid config crash

// 1. Intercept require and mock the email sender to capture OTP
const sendEmailPath = path.resolve(__dirname, '../server/utils/sendEmail.js');
global.lastSentEmail = null;
require.cache[sendEmailPath] = {
    id: sendEmailPath,
    filename: sendEmailPath,
    loaded: true,
    exports: async (options) => {
        console.log('\n--- [MOCK EMAIL SENDER] ---');
        console.log('To:', options.email);
        console.log('Subject:', options.subject);
        console.log('Message:', options.message);
        console.log('---------------------------\n');
        global.lastSentEmail = options;
        return { messageId: 'mock-message-id' };
    }
};

// Now import dependencies
const User = require('../server/models/User');
const authRoutes = require('../server/routes/authRoutes');

async function main() {
    let mongoServer;
    let mongoUri;

    try {
        console.log('Starting MongoMemoryServer...');
        const { MongoMemoryServer } = require('mongodb-memory-server');
        mongoServer = await MongoMemoryServer.create();
        mongoUri = mongoServer.getUri();
        console.log('MongoMemoryServer started at:', mongoUri);
    } catch (err) {
        console.warn('Could not start MongoMemoryServer. Falling back to local MongoDB...', err.message);
        mongoUri = 'mongodb://localhost:27017/cortex_clash_test';
    }

    // Connect mongoose
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Clear existing users
    await User.deleteMany({});

    // Create a test user
    const testUser = new User({
        username: 'testplayer',
        email: 'test@cortexclash.com',
        password: 'oldpassword123', // Will be hashed via pre-save middleware
        role: 'player'
    });
    await testUser.save();
    console.log('Test user created in DB.');

    // Setup Express Server
    const app = express();
    app.use(express.json());
    app.use('/api/v1/auth', authRoutes);

    // Global error handler to print error details
    app.use((err, req, res, next) => {
        console.error('Express Error Handler caught:', err);
        res.status(500).json({ message: err.message });
    });

    const port = 5001;
    const server = app.listen(port);
    console.log(`Test Express server listening on port ${port}.`);

    const apiBase = `http://localhost:${port}/api/v1/auth`;

    try {
        // --- TEST 1: Forgot Password (OTP Generation & Email sending) ---
        console.log('\n--- Running Test 1: POST /forgot-password ---');
        const forgotRes = await fetch(`${apiBase}/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'test@cortexclash.com' })
        });
        const forgotData = await forgotRes.json();
        console.log('Forgot Password response status:', forgotRes.status);
        console.log('Forgot Password response data:', forgotData);

        if (forgotRes.status !== 200) {
            throw new Error(`Test 1 Failed: Status is ${forgotRes.status}`);
        }

        // Capture OTP from email mock
        if (!global.lastSentEmail) {
            throw new Error('Test 1 Failed: Email was not sent/captured');
        }

        const emailText = global.lastSentEmail.message;
        const otpMatch = emailText.match(/OTP is: (\d{6})/);
        if (!otpMatch) {
            throw new Error(`Test 1 Failed: OTP not found in email text: "${emailText}"`);
        }
        const otp = otpMatch[1];
        console.log(`SUCCESS: Captured OTP from email: ${otp}`);

        // Verify that OTP hash is saved in DB
        const userInDb = await User.findOne({ email: 'test@cortexclash.com' });
        if (!userInDb.resetPasswordToken) {
            throw new Error('Test 1 Failed: resetPasswordToken not saved in DB');
        }
        if (!userInDb.resetPasswordExpire) {
            throw new Error('Test 1 Failed: resetPasswordExpire not set in DB');
        }
        console.log('Database verification: Hash and expiration date successfully set.');

        // --- TEST 2: Verify OTP (Invalid OTP) ---
        console.log('\n--- Running Test 2: POST /verify-otp (Invalid OTP) ---');
        const verifyFailRes = await fetch(`${apiBase}/verify-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'test@cortexclash.com', otp: '111111' })
        });
        const verifyFailData = await verifyFailRes.json();
        console.log('Verify OTP (Invalid) status:', verifyFailRes.status);
        console.log('Verify OTP (Invalid) data:', verifyFailData);
        if (verifyFailRes.status !== 400) {
            throw new Error(`Test 2 Failed: Status is ${verifyFailRes.status}, expected 400`);
        }
        console.log('SUCCESS: Invalid OTP rejected correctly.');

        // --- TEST 3: Verify OTP (Valid OTP) ---
        console.log('\n--- Running Test 3: POST /verify-otp (Valid OTP) ---');
        const verifyPassRes = await fetch(`${apiBase}/verify-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'test@cortexclash.com', otp })
        });
        const verifyPassData = await verifyPassRes.json();
        console.log('Verify OTP (Valid) status:', verifyPassRes.status);
        console.log('Verify OTP (Valid) data:', verifyPassData);
        if (verifyPassRes.status !== 200) {
            throw new Error(`Test 3 Failed: Status is ${verifyPassRes.status}, expected 200`);
        }
        console.log('SUCCESS: Valid OTP verified successfully.');

        // --- TEST 4: Reset Password (Valid OTP, matching passwords) ---
        console.log('\n--- Running Test 4: POST /reset-password ---');
        const resetRes = await fetch(`${apiBase}/reset-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'test@cortexclash.com', otp, password: 'newpassword123' })
        });
        const resetData = await resetRes.json();
        console.log('Reset Password status:', resetRes.status);
        console.log('Reset Password data:', resetData);
        if (resetRes.status !== 200) {
            throw new Error(`Test 4 Failed: Status is ${resetRes.status}, expected 200`);
        }

        // Verify in DB that reset fields are cleared and password is changed
        const updatedUser = await User.findOne({ email: 'test@cortexclash.com' });
        if (updatedUser.resetPasswordToken !== undefined || updatedUser.resetPasswordExpire !== undefined) {
            throw new Error('Test 4 Failed: resetPassword fields were not cleared after reset');
        }

        // Try to verify match password
        const isMatch = await updatedUser.matchPassword('newpassword123');
        if (!isMatch) {
            throw new Error('Test 4 Failed: New password does not authenticate successfully');
        }
        console.log('SUCCESS: Password reset complete. New password matches and reset fields cleared.');

        console.log('\n======================================');
        console.log('ALL TESTS COMPLETED SUCCESSFULLY! 🎉');
        console.log('======================================');

    } catch (e) {
        console.error('TESTING ERROR:', e);
        process.exitCode = 1;
    } finally {
        // Cleanup
        server.close();
        await mongoose.disconnect();
        if (mongoServer) {
            await mongoServer.stop();
        }
        console.log('Server and database connection stopped.');
    }
}

main();
