const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.JWT_SECRET = 'test-secret-key-byok-system-12345';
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

// Mock the geminiService generateChatReply function to avoid external network dependencies during route tests
const geminiServicePath = require.resolve('../services/geminiService');
require.cache[geminiServicePath] = {
    id: geminiServicePath,
    filename: geminiServicePath,
    loaded: true,
    exports: {
        generateChatReply: async () => 'Mocked chat response from support bot.',
        generatePredictionText: async () => 'Mocked prediction response.',
        googleAIModel: {}
    }
};

const User = require('../models/User');
const { encryptApiKey, decryptApiKey } = require('../utils/cryptoUtils');
const aiRoutes = require('../routes/aiRoutes');

// Mock global fetch for key validation
const originalFetch = global.fetch;
global.fetch = async (url, options) => {
    if (url.includes('generativelanguage.googleapis.com')) {
        // Mock success if key matches 'valid-key', otherwise fail
        if (url.includes('key=valid-key')) {
            return {
                ok: true,
                status: 200,
                json: async () => ({ contents: [{ parts: [{ text: 'mock content' }] }] })
            };
        } else {
            return {
                ok: false,
                status: 400,
                json: async () => ({ error: { message: 'Invalid API Key' } })
            };
        }
    }
    return originalFetch(url, options);
};

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING BRING YOUR OWN GEMINI KEY (BYOK) TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // Clear user collection
    await User.deleteMany({});

    // Start Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/ai', aiRoutes);

    const port = 5009;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/ai`;

    try {
        // --- Test 1: Crypto Utils validation ---
        console.log('\n--- Test 1: Crypto Utils Verification ---');
        const testKey = 'AIzaSyTestApiKey12345';
        const encrypted = encryptApiKey(testKey);
        
        console.log('Plain text key:', testKey);
        console.log('Encrypted format:', encrypted);
        
        if (!encrypted || encrypted === testKey) {
            throw new Error('Encryption failed: Key was stored in plain text or empty.');
        }

        const decrypted = decryptApiKey(encrypted);
        console.log('Decrypted key:', decrypted);
        
        if (decrypted !== testKey) {
            throw new Error(`Decryption failed: Expected ${testKey}, got ${decrypted}`);
        }
        console.log('SUCCESS: Crypto encryption and decryption verified.');

        // --- Test 2: User schema methods ---
        console.log('\n--- Test 2: User Model Schema Methods Verification ---');
        const player = new User({
            username: 'test_byok_player',
            email: 'byok_player@cortexclash.com',
            password: 'password123',
            role: 'player'
        });
        
        player.encryptAndSetApiKey(testKey);
        await player.save();

        // Check DB representation
        const fetchedPlayer = await User.findById(player._id);
        console.log('Raw DB geminiApiKey representation:', fetchedPlayer.geminiApiKey);
        if (fetchedPlayer.geminiApiKey === testKey) {
            throw new Error('Database stored key in plain text instead of encrypted format!');
        }
        if (!fetchedPlayer.hasCustomGeminiKey) {
            throw new Error('hasCustomGeminiKey boolean not set to true after saving key.');
        }

        const decryptedFromUser = fetchedPlayer.getDecryptedApiKey();
        console.log('Decrypted key retrieved from User Model:', decryptedFromUser);
        if (decryptedFromUser !== testKey) {
            throw new Error('Decryption helper failed to extract original key.');
        }
        console.log('SUCCESS: User instance encryption and decryption methods verified.');

        const playerToken = jwt.sign({ id: player._id }, process.env.JWT_SECRET);

        // --- Test 3: Key Status Endpoint (Initial Status) ---
        console.log('\n--- Test 3: Route Status GET /key-status ---');
        const resStatus = await fetch(`${apiBase}/key-status`, {
            headers: { 'Authorization': `Bearer ${playerToken}` }
        });
        
        if (!resStatus.ok) {
            throw new Error(`GET /key-status failed with status: ${resStatus.status}`);
        }
        
        const statusData = await resStatus.json();
        console.log('Key status payload:', statusData);
        if (statusData.hasCustomGeminiKey !== true) {
            throw new Error('Expected hasCustomGeminiKey to be true.');
        }
        console.log('SUCCESS: key-status route returned correct indicators.');

        // --- Test 4: Key removal endpoint ---
        console.log('\n--- Test 4: Route DELETE /remove-key ---');
        const resRemove = await fetch(`${apiBase}/remove-key`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${playerToken}` }
        });

        if (!resRemove.ok) {
            throw new Error(`DELETE /remove-key failed with status: ${resRemove.status}`);
        }
        
        const removeData = await resRemove.json();
        console.log('Remove response message:', removeData.message);

        const checkAfterRemove = await User.findById(player._id);
        if (checkAfterRemove.geminiApiKey !== '' || checkAfterRemove.hasCustomGeminiKey !== false) {
            throw new Error('User schema key properties not cleared after removal.');
        }
        console.log('SUCCESS: API key removed cleanly.');

        // --- Test 5: Connect and Validate API Key (Valid and Invalid keys) ---
        console.log('\n--- Test 5: Route POST /connect-key ---');
        
        // 1. Try connecting an invalid key (mock validation fail)
        console.log('Testing invalid key connection...');
        const resConnectInvalid = await fetch(`${apiBase}/connect-key`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerToken}`
            },
            body: JSON.stringify({ geminiApiKey: 'invalid-fake-key' })
        });
        
        console.log('Invalid key response code:', resConnectInvalid.status);
        if (resConnectInvalid.status !== 400) {
            throw new Error(`Expected 400 Bad Request, got: ${resConnectInvalid.status}`);
        }
        const invalidData = await resConnectInvalid.json();
        console.log('Invalid key response details:', invalidData.message);

        // 2. Try connecting a valid key
        console.log('Testing valid key connection...');
        const resConnectValid = await fetch(`${apiBase}/connect-key`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerToken}`
            },
            body: JSON.stringify({ geminiApiKey: 'valid-key' })
        });

        console.log('Valid key response code:', resConnectValid.status);
        if (resConnectValid.status !== 200) {
            throw new Error(`Expected 200 OK, got: ${resConnectValid.status}`);
        }
        const validData = await resConnectValid.json();
        console.log('Valid key response details:', validData.message);

        const checkAfterConnect = await User.findById(player._id);
        if (checkAfterConnect.hasCustomGeminiKey !== true || checkAfterConnect.getDecryptedApiKey() !== 'valid-key') {
            throw new Error('Key connection failed to set user model custom API key properties.');
        }
        console.log('SUCCESS: connect-key endpoints validated, encrypted, and registered correctly.');

        // --- Test 6: Rate Limiting & Daily Limit Enforcements ---
        console.log('\n--- Test 6: Daily Rate Limiter and Bypassing Enforcements ---');
        
        // Clear custom key to fall back to platform limits
        await User.updateOne({ _id: player._id }, {
            geminiApiKey: '',
            hasCustomGeminiKey: false,
            aiRequestsToday: 19,
            aiRequestResetDate: new Date()
        });

        // 1. Request #20 (Allowed)
        console.log('Executing Request #20...');
        const resRequest20 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerToken}`
            },
            body: JSON.stringify({ message: 'Hello Support!' })
        });
        
        console.log('Request #20 status code:', resRequest20.status);
        if (resRequest20.status !== 200) {
            throw new Error(`Expected 200 OK for request #20, got: ${resRequest20.status}`);
        }
        const userAfter20 = await User.findById(player._id);
        console.log('aiRequestsToday count after request #20:', userAfter20.aiRequestsToday);
        if (userAfter20.aiRequestsToday !== 20) {
            throw new Error(`Expected aiRequestsToday to be 20, got: ${userAfter20.aiRequestsToday}`);
        }

        // 2. Request #21 (Blocked - 429)
        console.log('Executing Request #21...');
        const resRequest21 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerToken}`
            },
            body: JSON.stringify({ message: 'Hello again!' })
        });

        console.log('Request #21 status code:', resRequest21.status);
        if (resRequest21.status !== 429) {
            throw new Error(`Expected 429 Too Many Requests for request #21, got: ${resRequest21.status}`);
        }
        const errPayload = await resRequest21.json();
        console.log('429 payload details:', errPayload.message);
        console.log('SUCCESS: Platform key daily usage limit of 20 correctly enforced.');

        // 3. Connect Personal Key (Bypass verification limits)
        console.log('Enabling custom API key for unlimited bypass...');
        await User.updateOne({ _id: player._id }, {
            geminiApiKey: encryptApiKey('valid-key'),
            hasCustomGeminiKey: true
        });

        console.log('Executing Request #22 (BYOK bypass test)...');
        const resRequest22 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerToken}`
            },
            body: JSON.stringify({ message: 'Unlimited access bypass test' })
        });
        
        console.log('Request #22 status code:', resRequest22.status);
        if (resRequest22.status !== 200) {
            throw new Error(`Expected 200 OK for bypass test request, got: ${resRequest22.status}`);
        }
        console.log('SUCCESS: Unlimited personal key bypass verified.');

        // 4. Test Date Reset Behavior
        console.log('Testing rolling date reset behavior...');
        // Disable custom key and backdate the reset date
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        await User.updateOne({ _id: player._id }, {
            geminiApiKey: '',
            hasCustomGeminiKey: false,
            aiRequestsToday: 20,
            aiRequestResetDate: yesterday
        });

        console.log('Executing request after daily reset boundary...');
        const resResetRequest = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${playerToken}`
            },
            body: JSON.stringify({ message: 'Post reset request' })
        });
        
        console.log('Post-reset request status code:', resResetRequest.status);
        if (resResetRequest.status !== 200) {
            throw new Error(`Expected 200 OK after daily boundary reset, got: ${resResetRequest.status}`);
        }
        const userAfterReset = await User.findById(player._id);
        console.log('aiRequestsToday count after reset request:', userAfterReset.aiRequestsToday);
        if (userAfterReset.aiRequestsToday !== 1) {
            throw new Error(`Expected aiRequestsToday to reset to 1, got: ${userAfterReset.aiRequestsToday}`);
        }
        console.log('SUCCESS: Daily reset boundary works and resets counter automatically.');

        console.log('\n======================================================');
        console.log('ALL BYOK SECURITY & INTEGRATION TESTS PASSED SUCCESSFULLY! 🔑✨');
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
