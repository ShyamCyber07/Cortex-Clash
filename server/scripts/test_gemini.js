const express = require('express');
const mongoose = require('mongoose');

// Set dummy env variables
process.env.JWT_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';
process.env.ML_SERVICE_URL = 'http://localhost:8000';
process.env.MONGO_URI = 'mongodb://localhost:27017/dummy_test'; // Satisfies configuration exits

const config = require('../config');
const { historyStore } = require('../services/geminiService');
const aiRoutes = require('../routes/aiRoutes');

// Capture the native fetch reference before mocking
const nativeFetch = global.fetch;

// Mock global fetch to ONLY intercept external Gemini API calls
global.lastFetchCall = null;
global.mockFetchResponse = {
    candidates: [
        {
            content: {
                parts: [{ text: "Mock response from Gemini support assistant." }]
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
    // Forward local test calls to local Express server using native fetch
    return nativeFetch(url, options);
};

async function runTests() {
    console.log('--- STARTING GEMINI INTEGRATION TESTS ---');

    const app = express();
    app.use(express.json());
    app.use('/api/v1/ai', aiRoutes);

    const port = 5002;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/ai`;

    try {
        // --- TEST 1: Missing API Key Configuration ---
        console.log('\n--- Running Test 1: Missing API Key ---');
        config.geminiApiKey = ''; // Clear key
        historyStore.store.clear();

        const res1 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Hi there' })
        });
        const data1 = await res1.json();
        console.log('Response Status:', res1.status);
        console.log('Response Data:', data1);

        if (res1.status !== 503) {
            throw new Error(`Test 1 Failed: expected 503 status, got ${res1.status}`);
        }
        console.log('SUCCESS: Missing API key handled with graceful 503 response.');

        // --- TEST 2: Valid Chat flow with History context ---
        console.log('\n--- Running Test 2: Multi-turn Chat Context ---');
        config.geminiApiKey = 'test-gemini-key-9999';
        historyStore.store.clear();
        global.lastFetchCall = null;

        // Turn 1
        console.log('Sending message 1...');
        const res2 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Hello, I am Player A' })
        });
        const data2 = await res2.json();
        console.log('Message 1 response:', data2);

        if (res2.status !== 200) {
            throw new Error(`Test 2 (Turn 1) Failed: got status ${res2.status}`);
        }

        // Verify payload format sent to Gemini
        let lastPayload = global.lastFetchCall.options;
        console.log('Gemini Payload contains contents length:', lastPayload.contents.length);
        if (lastPayload.contents.length !== 1 || lastPayload.contents[0].parts[0].text !== 'Hello, I am Player A') {
            throw new Error('Test 2 (Turn 1) Failed: Unexpected payload formatting');
        }

        // Turn 2
        console.log('Sending message 2...');
        const res3 = await fetch(`${apiBase}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'What is my name?' })
        });
        const data3 = await res3.json();
        console.log('Message 2 response:', data3);

        lastPayload = global.lastFetchCall.options;
        console.log('Gemini Payload contents for Turn 2 length:', lastPayload.contents.length);
        
        // History should contain: [User Msg 1, Bot Msg 1, User Msg 2]
        if (lastPayload.contents.length !== 3) {
            throw new Error(`Test 2 (Turn 2) Failed: expected history of 3 contents turns, got ${lastPayload.contents.length}`);
        }
        if (lastPayload.contents[1].role !== 'model' || lastPayload.contents[2].parts[0].text !== 'What is my name?') {
            throw new Error('Test 2 (Turn 2) Failed: Context did not track correctly');
        }
        console.log('SUCCESS: Multi-turn chat context tracked and sent correctly.');

        // --- TEST 3: Rate Limiting ---
        console.log('\n--- Running Test 3: Rate Limiting ---');
        let gotRateLimited = false;

        // Route handler has max 30 per minute. Let's send 35 requests.
        for (let i = 0; i < 35; i++) {
            const res = await fetch(`${apiBase}/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: 'Rate limit spam test' })
            });

            if (res.status === 429) {
                gotRateLimited = true;
                const limitData = await res.json();
                console.log(`Rate limit triggered at request #${i + 1}. Response:`, limitData);
                break;
            }
        }

        if (!gotRateLimited) {
            throw new Error('Test 3 Failed: Rate limiter did not trigger after 30+ requests');
        }
        console.log('SUCCESS: Rate limiting correctly blocked excess chat spam.');

        console.log('\n=============================================');
        console.log('ALL CHATBOT GEMINI TESTS PASSED SUCCESSFULLY! 🎉');
        console.log('=============================================');

    } catch (err) {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    } finally {
        server.close();
        console.log('Test Express server stopped.');
    }
}

runTests();
