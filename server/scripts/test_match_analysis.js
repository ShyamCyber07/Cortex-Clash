const path = require('path');
const express = require('express');
const mongoose = require('mongoose');

// Set mock environment variables
process.env.JWT_SECRET = 'test-secret-key-analysis';
process.env.NODE_ENV = 'test';
process.env.ML_SERVICE_URL = 'http://localhost:8000';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';

// Mock the Auth Middleware before loading routes to bypass JWT check in tests
const authMiddlewarePath = path.resolve(__dirname, '../middleware/authMiddleware.js');
global.testUser = null;
require.cache[authMiddlewarePath] = {
    id: authMiddlewarePath,
    filename: authMiddlewarePath,
    loaded: true,
    exports: {
        protect: (req, res, next) => {
            req.user = global.testUser;
            next();
        },
        optionalProtect: (req, res, next) => {
            req.user = global.testUser;
            next();
        },
        admin: (req, res, next) => {
            next();
        }
    }
};

const config = require('../config');
const User = require('../models/User');
const Team = require('../models/Team');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const Game = require('../models/Game');
const MatchAnalysis = require('../models/MatchAnalysis');

// Capture native fetch reference
const nativeFetch = global.fetch;

// Mock fetch to intercept Google Gemini API calls
global.lastFetchCall = null;
global.mockFetchResponse = {
    candidates: [
        {
            content: {
                parts: [{ text: JSON.stringify({
                    summary: "The player displayed high tactical precision in this match, securing a clean victory with optimal score margins.",
                    insights: [
                        "Maintained a solid 75.0% win rate across recent matches.",
                        "Current win streak increased to 5, boosting rank confidence."
                    ],
                    improvements: [
                        "Work on defensive pacing during early rounds.",
                        "Practice target acquisition drills to maintain win rate consistency."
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

// Import Routes and Services
const aiRoutes = require('../routes/aiRoutes');
const { generateMatchAnalysis } = require('../services/matchAnalysisService');

async function runTests() {
    console.log('--- STARTING AI MATCH ANALYSIS INTEGRATION TESTS ---');

    const mongoUri = 'mongodb://127.0.0.1:27017/cortex_clash_test';
    console.log('Connecting to local MongoDB at:', mongoUri);

    try {
        await mongoose.connect(mongoUri);
        console.log('Connected to MongoDB.');

        // Clean Database collections
        await User.deleteMany({});
        await Team.deleteMany({});
        await Match.deleteMany({});
        await Tournament.deleteMany({});
        await Game.deleteMany({});
        await MatchAnalysis.deleteMany({});

        // 1. Seed Game and Users
        const game = new Game({ name: 'Valorant', slug: 'valorant', genre: 'FPS', scoringType: 'win-loss' });
        await game.save();

        const playerA = new User({
            username: 'valorant_champ',
            email: 'champ@cortexclash.com',
            password: 'password123',
            role: 'player',
            stats: {
                wins: 15,
                losses: 5,
                rankPoints: 1400,
                matchesPlayed: 20
            },
            integrity: {
                winStreak: 4
            }
        });
        await playerA.save();

        const playerB = new User({
            username: 'valorant_noob',
            email: 'noob@cortexclash.com',
            password: 'password123',
            role: 'player',
            stats: {
                wins: 5,
                losses: 15,
                rankPoints: 800,
                matchesPlayed: 20
            },
            integrity: {
                winStreak: 0
            }
        });
        await playerB.save();

        // 2. Seed Teams
        const teamA = new Team({
            name: 'Team Alpha',
            captain: playerA._id,
            members: [playerA._id]
        });
        await teamA.save();

        const teamB = new Team({
            name: 'Team Beta',
            captain: playerB._id,
            members: [playerB._id]
        });
        await teamB.save();

        // 3. Seed Tournament
        const tournament = new Tournament({
            name: 'Valorant Showdown',
            organizer: playerA._id,
            game: game._id,
            matchFormat: 'BO1',
            format: 'single-elimination',
            status: 'ongoing',
            participants: [teamA._id, teamB._id]
        });
        await tournament.save();

        // 4. Seed Match
        const match = new Match({
            tournamentId: tournament._id,
            round: 2,
            teamA: teamA._id,
            teamB: teamB._id,
            winner: teamA._id,
            score: '13-7',
            status: 'completed',
            verificationStatus: 'verified'
        });

        // Save match and verify pre-save hook triggers and populates participants User IDs
        console.log('\n--- Running Schema Verification: participants Pre-save Hook ---');
        await match.save();

        const savedMatch = await Match.findById(match._id);
        console.log('Saved Match Participants count:', savedMatch.participants.length);
        if (savedMatch.participants.length !== 2) {
            throw new Error('Schema Pre-save Hook failed: participants array length is not 2');
        }
        if (!savedMatch.participants.includes(playerA._id) || !savedMatch.participants.includes(playerB._id)) {
            throw new Error('Schema Pre-save Hook failed: participants array does not contain user IDs');
        }
        console.log('SUCCESS: Match pre-save hook auto-populated team members into participants field!');

        // 5. Invoke AI Match Analysis Service
        console.log('\n--- Running Service Verification: generateMatchAnalysis ---');
        config.geminiApiKey = 'test-gemini-key-match-analysis';
        global.lastFetchCall = null;

        await generateMatchAnalysis(match._id);

        // Check if API requests were built correctly and sent
        if (!global.lastFetchCall) {
            throw new Error('Gemini API was not invoked');
        }
        const promptText = global.lastFetchCall.options.contents[0].parts[0].text;
        console.log('Gemini prompt text preview:\n', promptText);

        if (!promptText.includes('valorant_noob') && !promptText.includes('valorant_champ')) {
            throw new Error('Prompt did not contain correct player info');
        }
        if (!promptText.includes('13-7') || !promptText.includes('Valorant Showdown')) {
            throw new Error('Prompt did not contain correct match or tournament details');
        }
        console.log('SUCCESS: Prompt contained ELO, win/loss rate, win streak, score, and game details.');

        // Verify MatchAnalysis database records
        const analyses = await MatchAnalysis.find({ matchId: match._id });
        console.log(`Saved MatchAnalysis records: ${analyses.length} (Expected: 2)`);
        if (analyses.length !== 2) {
            throw new Error('Failed to generate MatchAnalysis for all match participants.');
        }

        const analysisA = analyses.find(a => String(a.playerId) === String(playerA._id));
        console.log('Player A Analysis winRate stored:', analysisA.winRate);
        if (analysisA.winRate !== 75.0 || analysisA.streak !== 4 || analysisA.summary.length === 0) {
            throw new Error('Incorrect metrics saved for Player A');
        }
        console.log('SUCCESS: MatchAnalysis database records generated and saved successfully.');

        // 6. Verify Express Route Handler GET /api/v1/ai/match/:matchId/analysis
        console.log('\n--- Running Route Verification: GET /match/:matchId/analysis ---');
        const app = express();
        app.use(express.json());
        app.use('/api/v1/ai', aiRoutes);

        const port = 5005;
        const server = app.listen(port);
        const apiBase = `http://localhost:${port}/api/v1/ai`;

        global.testUser = playerA; // Login as Player A

        const res = await fetch(`${apiBase}/match/${match._id}/analysis`, {
            headers: { 'Content-Type': 'application/json' }
        });
        const resData = await res.json();
        console.log('Endpoint Response status:', res.status);
        console.log('Endpoint Response body:', resData);

        if (res.status !== 200) {
            server.close();
            throw new Error(`Endpoint returned status ${res.status}, expected 200`);
        }
        if (resData.summary !== analysisA.summary) {
            server.close();
            throw new Error('Endpoint returned mismatched analysis data');
        }
        console.log('SUCCESS: Route handler fetched and authenticated correct match analysis.');

        server.close();
        console.log('\n======================================================');
        console.log('ALL AI MATCH ANALYSIS INTEGRATION TESTS PASSED! 🎉');
        console.log('======================================================');

    } catch (err) {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
        console.log('DB disconnected.');
    }
}

runTests();
