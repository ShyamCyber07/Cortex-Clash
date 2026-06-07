const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Set dummy/testing environment variables
process.env.JWT_SECRET = 'test-secret-key-123456';
process.env.NODE_ENV = 'test';
process.env.ML_SERVICE_URL = 'http://localhost:8000';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/dummy_test';

const config = require('../config');
config.jwtSecret = 'test-secret-key-123456';
config.geminiApiKey = 'test-mock-gemini-key-assistant';

const User = require('../models/User');
const Team = require('../models/Team');
const Tournament = require('../models/Tournament');
const Game = require('../models/Game');
const Achievement = require('../models/Achievement');
const AIAssistantChat = require('../models/AIAssistantChat');
const aiRoutes = require('../routes/aiRoutes');

// Capture native fetch reference
const nativeFetch = global.fetch;

// Mock streaming Gemini API
global.fetch = async (url, options) => {
    if (url.includes('googleapis.com') && url.includes('streamGenerateContent')) {
        const stream = new ReadableStream({
            start(controller) {
                const encoder = new TextEncoder();
                
                // Enqueue leading JSON array brace
                controller.enqueue(encoder.encode('[\n'));
                
                // Send Chunk 1
                const chunk1 = {
                    candidates: [{
                        content: {
                            parts: [{ text: "Hello! I am your " }]
                        }
                    }]
                };
                controller.enqueue(encoder.encode(JSON.stringify(chunk1) + '\n,\n'));
                
                // Send Chunk 2
                const chunk2 = {
                    candidates: [{
                        content: {
                            parts: [{ text: "Cortex Clash AI Assistant. Let's analyze your stats." }]
                        }
                    }]
                };
                controller.enqueue(encoder.encode(JSON.stringify(chunk2) + '\n]\n'));
                
                controller.close();
            }
        });

        return {
            ok: true,
            status: 200,
            body: stream
        };
    }

    return nativeFetch(url, options);
};

async function runTests() {
    console.log('--- STARTING AI ASSISTANT INTEGRATION TESTS ---');

    let mongoServer;
    let server;

    try {
        // Start memory MongoDB server
        mongoServer = await MongoMemoryServer.create();
        const mongoUri = mongoServer.getUri();
        await mongoose.connect(mongoUri);
        console.log('Connected to Memory MongoDB.');

        // Seed default achievements
        await Achievement.create([
            { key: 'first_win', name: 'First Win', description: 'Unlock your first match victory!', icon: '🏆', criteria: 'Wins >= 1', points: 100 },
            { key: 'wins_5', name: 'Veteran Competitor', description: 'Win 5 matches.', icon: '⚔️', criteria: 'Wins >= 5', points: 200 }
        ]);

        // Seed a test user
        const testUser = await User.create({
            username: 'assistant_tester',
            email: 'tester@cortexclash.com',
            password: 'password123',
            role: 'player',
            stats: {
                wins: 6,
                losses: 4,
                rankPoints: 1150,
                matchesPlayed: 10,
                consistency: 82
            }
        });
        console.log('Test player seeded.');

        // Seed a team for the user
        const testTeam = await Team.create({
            name: 'Tester Squad',
            captain: testUser._id,
            members: [testUser._id]
        });
        console.log('Test team seeded.');

        // Generate JWT Token
        const token = jwt.sign({ id: testUser._id }, config.jwtSecret, { expiresIn: '1h' });

        // Start Express Test server
        const app = express();
        app.use(express.json());
        app.use('/api/v1/ai', aiRoutes);

        const port = 5003;
        server = app.listen(port);
        const apiBase = `http://localhost:${port}/api/v1/ai`;

        // --- TEST 1: Authentication Access Control ---
        console.log('\n--- Running Test 1: Access Control (Guest Blocked) ---');
        const res1 = await fetch(`${apiBase}/assistant/sessions`);
        console.log('Guest Call status:', res1.status);
        if (res1.status !== 401) {
            throw new Error(`Expected 401 Unauthorized for guest access, got ${res1.status}`);
        }
        console.log('SUCCESS: Guest access blocked (401).');

        // --- TEST 2: Retrieve Sessions ---
        console.log('\n--- Running Test 2: Retrieve Sessions ---');
        const res2 = await fetch(`${apiBase}/assistant/sessions`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const data2 = await res2.json();
        console.log('Sessions count (expected 0):', data2.length);
        if (res2.status !== 200 || !Array.isArray(data2)) {
            throw new Error(`Expected empty sessions array, got status ${res2.status}`);
        }
        console.log('SUCCESS: Sessions fetched successfully.');

        // --- TEST 3: Create Session ---
        console.log('\n--- Running Test 3: Create Session ---');
        const res3 = await fetch(`${apiBase}/assistant/sessions`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}` 
            }
        });
        const data3 = await res3.json();
        console.log('Created Session:', data3);
        if (res3.status !== 201 || !data3._id || data3.title !== 'New Conversation') {
            throw new Error('Test 3 Failed: Session creation output invalid.');
        }
        console.log('SUCCESS: Session created successfully.');

        // --- TEST 4: Streaming Chat SSE Endpoint ---
        console.log('\n--- Running Test 4: Streaming Chat SSE Endpoint ---');
        const res4 = await fetch(`${apiBase}/assistant/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                message: 'Analyze my statistics.',
                sessionId: data3._id
            })
        });

        console.log('SSE Stream status:', res4.status);
        console.log('Headers Content-Type:', res4.headers.get('content-type'));

        if (res4.status !== 200 || !res4.headers.get('content-type').includes('text/event-stream')) {
            throw new Error(`Expected SSE 200 response, got status ${res4.status} content-type ${res4.headers.get('content-type')}`);
        }

        const reader = res4.body.getReader();
        const decoder = new TextDecoder();
        let receivedText = '';
        let doneReading = false;

        while (!doneReading) {
            const { done, value } = await reader.read();
            if (done) {
                doneReading = true;
                break;
            }
            const chunk = decoder.decode(value, { stream: true });
            receivedText += chunk;
        }

        console.log('SSE Text received:\n', receivedText);

        // Verify content structures
        if (!receivedText.includes('Hello! I am your') || !receivedText.includes('Cortex Clash AI Assistant')) {
            throw new Error('Test 4 Failed: SSE stream does not contain expected reply parts.');
        }
        if (!receivedText.includes('[DONE]')) {
            throw new Error('Test 4 Failed: SSE stream does not end with [DONE] token.');
        }
        console.log('SUCCESS: SSE Stream output verified.');

        // --- TEST 5: Verify Saved History in DB ---
        console.log('\n--- Running Test 5: Verify Database Persistence ---');
        const dbSession = await AIAssistantChat.findById(data3._id);
        console.log('Saved messages count:', dbSession.messages.length);
        console.log('Messages detail:', JSON.stringify(dbSession.messages, null, 2));

        if (dbSession.messages.length !== 2) {
            throw new Error(`Expected 2 messages saved in DB, got ${dbSession.messages.length}`);
        }
        if (dbSession.messages[0].role !== 'user' || dbSession.messages[0].text !== 'Analyze my statistics.') {
            throw new Error('User message incorrect in database.');
        }
        if (dbSession.messages[1].role !== 'model' || !dbSession.messages[1].text.includes('Cortex Clash AI Assistant')) {
            throw new Error('Model reply message incorrect in database.');
        }
        console.log('SUCCESS: Chat turns successfully saved in database.');

        console.log('\n=================================================');
        console.log('ALL AI ASSISTANT INTEGRATION TESTS PASSED! 🎉 🤖');
        console.log('=================================================');

    } catch (err) {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    } finally {
        if (server) server.close();
        await mongoose.disconnect();
        if (mongoServer) await mongoServer.stop();
        console.log('Disconnected from MongoDB and stopped server.');
    }
}

runTests();
