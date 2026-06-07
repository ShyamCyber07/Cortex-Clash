const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Set env variables
process.env.JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.ML_SERVICE_URL = 'http://localhost:8000'; // Default for test environment
process.env.REDIS_URL = 'redis://127.0.0.1:6379';

const config = require('../config');
const User = require('../models/User');
const Chat = require('../models/Chat');
const { historyStore } = require('../services/geminiService');
const aiRoutes = require('../routes/aiRoutes');

// Capture the native fetch reference before mocking
const nativeFetch = global.fetch;

// Mock fetch to intercept external Gemini API calls
global.lastFetchCall = null;
global.mockFetchResponse = {
    candidates: [
        {
            content: {
                parts: [{ text: "Mock response from Gemini persistent support assistant." }]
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

async function runTests() {
    console.log('--- STARTING CHAT PERSISTENCE INTEGRATION TESTS ---');

    const mongoUri = 'mongodb://127.0.0.1:27017/cortex_clash_test';
    console.log('Connecting to MongoDB at:', mongoUri);
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Clear collections
    await User.deleteMany({});
    await Chat.deleteMany({});

    // Create Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/ai', aiRoutes);

    const port = 5003;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/ai`;

    try {
        config.geminiApiKey = 'test-gemini-key-12345';
        historyStore.store.clear();

        // 1. Seed test user
        console.log('\n--- Test 1: Seeding Test User ---');
        const user = new User({
            username: 'chat_tester',
            email: 'tester@cortexclash.com',
            password: 'password123',
            role: 'player'
        });
        await user.save();
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
        console.log('User created:', user.username, 'ID:', user._id);

        // 2. Guest Chat (no Auth token)
        console.log('\n--- Test 2: Guest Chat Fallback ---');
        global.lastFetchCall = null;
        const resGuest = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Hello as a guest user' })
        });
        const dataGuest = await resGuest.json();
        console.log('Guest Response:', dataGuest);

        if (resGuest.status !== 200) {
            throw new Error(`Guest chat failed with status ${resGuest.status}`);
        }
        if (dataGuest.sessionId) {
            throw new Error('Guest response should NOT contain sessionId');
        }

        const guestChatsCount = await Chat.countDocuments({});
        if (guestChatsCount !== 0) {
            throw new Error(`Expected 0 chat sessions in DB for guests, found ${guestChatsCount}`);
        }
        console.log('SUCCESS: Guest chat fell back to memory LRU store successfully.');

        // 3. Authenticated Chat (Session Auto-creation & Title)
        console.log('\n--- Test 3: Authenticated Chat (Session Auto-creation) ---');
        global.lastFetchCall = null;
        const resAuth1 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ message: 'Welcome to Cortex Clash' })
        });
        const dataAuth1 = await resAuth1.json();
        console.log('Auth Chat 1 Response:', dataAuth1);

        if (resAuth1.status !== 200) {
            throw new Error(`Auth chat 1 failed with status ${resAuth1.status}`);
        }
        if (!dataAuth1.sessionId) {
            throw new Error('Authenticated chat response must return sessionId');
        }
        if (dataAuth1.title !== 'Welcome to Cortex Clash') {
            throw new Error(`Expected auto-generated title to be "Welcome to Cortex Clash", got "${dataAuth1.title}"`);
        }

        const activeSessionId = dataAuth1.sessionId;
        const chatInDb = await Chat.findById(activeSessionId);
        if (!chatInDb) {
            throw new Error(`Chat session ${activeSessionId} was not created in DB`);
        }
        if (chatInDb.messages.length !== 2) {
            throw new Error(`Expected 2 messages in DB chat session, got ${chatInDb.messages.length}`);
        }
        console.log('SUCCESS: Authenticated session auto-created with messages and correct title.');

        // 4. Continue Chat in existing session
        console.log('\n--- Test 4: Continuing Chat on Existing Session ---');
        global.lastFetchCall = null;
        const resAuth2 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ message: 'What is the schedule?', sessionId: activeSessionId })
        });
        const dataAuth2 = await resAuth2.json();
        console.log('Auth Chat 2 Response:', dataAuth2);

        const updatedChatInDb = await Chat.findById(activeSessionId);
        if (updatedChatInDb.messages.length !== 4) {
            throw new Error(`Expected 4 messages in DB chat session, got ${updatedChatInDb.messages.length}`);
        }

        // Verify context contents sent to Gemini
        const lastPayload = global.lastFetchCall.options;
        console.log('Gemini Payload contains contents length:', lastPayload.contents.length);
        // Turn history: User turn 1, Model reply 1, user turn 2 (total 3)
        if (lastPayload.contents.length !== 3) {
            throw new Error(`Expected 3 content turns in Gemini payload, got ${lastPayload.contents.length}`);
        }
        if (lastPayload.contents[0].parts[0].text !== 'Welcome to Cortex Clash' || lastPayload.contents[2].parts[0].text !== 'What is the schedule?') {
            throw new Error('Context not ordered or tracked correctly in Gemini payload');
        }
        console.log('SUCCESS: Multi-turn messages appended and correct context context sent to Gemini.');

        // 5. Test Context Slicing (Gemini receives max 10 messages as context)
        console.log('\n--- Test 5: context Limit Context Slicing (Max 10 messages) ---');
        // Let's add 12 more messages directly to the DB to simulate a long chat
        const longSession = await Chat.findById(activeSessionId);
        for (let i = 1; i <= 12; i++) {
            longSession.messages.push({
                role: i % 2 === 1 ? 'user' : 'model',
                text: `Message index ${i}`
            });
        }
        await longSession.save();
        console.log(`Pushed extra messages. Total messages in DB: ${longSession.messages.length}`); // 4 + 12 = 16 messages

        global.lastFetchCall = null;
        const resLong = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ message: 'New turn after long session', sessionId: activeSessionId })
        });
        await resLong.json();

        // Gemini should get exactly:
        // last 10 messages from DB + current turn = 11 total turns
        const longPayload = global.lastFetchCall.options;
        console.log('Gemini Payload for long chat contains contents length:', longPayload.contents.length);
        if (longPayload.contents.length !== 11) {
            throw new Error(`Expected exactly 11 turns (10 history + 1 current), got ${longPayload.contents.length}`);
        }
        // The first historical turn in context should correspond to message index 3 in our extra messages
        // (total 16, last 10 are messages from index 3 to index 12 in the array of length 16)
        if (longPayload.contents[0].parts[0].text !== 'Message index 3') {
            throw new Error(`Expected context slicing starting message to be "Message index 3", got "${longPayload.contents[0].parts[0].text}"`);
        }
        console.log('SUCCESS: Context correctly sliced to last 10 messages from database.');

        // 6. Get Sessions list
        console.log('\n--- Test 6: Retrieve Chat Sessions ---');
        const resGet = await fetch(`${apiBase}/chat/sessions`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const dataGet = await resGet.json();
        console.log('Get Sessions Response length:', dataGet.length);
        if (dataGet.length !== 1) {
            throw new Error(`Expected 1 session in list, got ${dataGet.length}`);
        }
        if (dataGet[0]._id !== activeSessionId) {
            throw new Error('Session ID in retrieved list does not match active session');
        }
        console.log('SUCCESS: Retrieve sessions returned correct session list.');

        // 7. Delete Chat Session
        console.log('\n--- Test 7: Delete Chat Session ---');
        const resDel = await fetch(`${apiBase}/chat/sessions/${activeSessionId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const dataDel = await resDel.json();
        console.log('Delete Response:', dataDel);

        if (resDel.status !== 200) {
            throw new Error(`Delete failed with status ${resDel.status}`);
        }

        const checkDeleted = await Chat.findById(activeSessionId);
        if (checkDeleted) {
            throw new Error('Chat session still exists in DB after deletion');
        }

        const resGetAfter = await fetch(`${apiBase}/chat/sessions`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const dataGetAfter = await resGetAfter.json();
        if (dataGetAfter.length !== 0) {
            throw new Error(`Expected 0 sessions after deletion, got ${dataGetAfter.length}`);
        }
        console.log('SUCCESS: Chat session deleted successfully.');

        console.log('\n=============================================');
        console.log('ALL CHAT PERSISTENCE TESTS PASSED SUCCESSFULLY! 🎉');
        console.log('=============================================');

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
