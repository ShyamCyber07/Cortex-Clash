const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

// Define env variables
process.env.JWT_SECRET = 'test-secret-key-highlights';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.ML_SERVICE_URL = 'http://127.0.0.1:8000';

// Mock Socket.io
const socketPath = require.resolve('../socket');
require.cache[socketPath] = {
    id: socketPath,
    filename: socketPath,
    loaded: true,
    exports: {
        init: () => ({ emit: () => {} }),
        getIO: () => ({
            to: () => ({ emit: () => {} }),
            emit: () => {}
        })
    }
};

const User = require('../models/User');
const Match = require('../models/Match');
const Team = require('../models/Team');
const Tournament = require('../models/Tournament');
const Game = require('../models/Game');
const TournamentHighlight = require('../models/TournamentHighlight');
const tournamentHighlightService = require('../services/tournamentHighlightService');
const tournamentHighlightRoutes = require('../routes/tournamentHighlightRoutes');

async function runTests() {
    console.log('--- STARTING AI TOURNAMENT HIGHLIGHTS SYSTEM INTEGRATION TESTS ---');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    // Clear collections
    await User.deleteMany({});
    await Match.deleteMany({});
    await Team.deleteMany({});
    await Tournament.deleteMany({});
    await Game.deleteMany({});
    await TournamentHighlight.deleteMany({});

    // Start Express app
    const app = express();
    app.use(express.json());
    app.use('/api/v1/tournaments', tournamentHighlightRoutes);

    const port = 5009;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/tournaments`;

    try {
        // Seed
        console.log('\n--- Seeding Game, Users, Teams, Tournament and Matches ---');
        const game = new Game({
            name: 'Valorant',
            slug: 'valorant',
            description: 'Tactical Shooter'
        });
        await game.save();

        const organizer = new User({
            username: 'organizer_test',
            email: 'org@cortexclash.com',
            password: 'password123',
            role: 'organizer'
        });
        await organizer.save();

        const playerA = new User({
            username: 'player_a',
            email: 'a@cortexclash.com',
            password: 'password123',
            stats: { rankPoints: 1800, wins: 10, losses: 2 }
        });
        await playerA.save();

        const playerB = new User({
            username: 'player_b',
            email: 'b@cortexclash.com',
            password: 'password123',
            stats: { rankPoints: 1600, wins: 8, losses: 4 }
        });
        await playerB.save();

        const playerC = new User({
            username: 'player_c',
            email: 'c@cortexclash.com',
            password: 'password123',
            stats: { rankPoints: 1200, wins: 4, losses: 8 }
        });
        await playerC.save();

        const teamA = new Team({
            name: 'Elite Squad',
            captain: playerA._id,
            members: [playerA._id, playerB._id]
        });
        await teamA.save();

        const teamB = new Team({
            name: 'Underdogs',
            captain: playerC._id,
            members: [playerC._id]
        });
        await teamB.save();

        const tournament = new Tournament({
            name: 'Valorant Cup 2026',
            description: 'Grand finals',
            organizer: organizer._id,
            game: game._id,
            matchFormat: 'Best of 3',
            format: 'single-elimination',
            status: 'completed',
            participants: [teamA._id, teamB._id]
        });
        await tournament.save();

        const match1 = new Match({
            tournamentId: tournament._id,
            round: 1,
            teamA: teamA._id,
            teamB: teamB._id,
            winner: teamA._id,
            score: '13-7',
            status: 'completed',
            participants: [playerA._id, playerB._id, playerC._id]
        });
        await match1.save();

        const match2 = new Match({
            tournamentId: tournament._id,
            round: 2,
            teamA: teamA._id,
            teamB: teamB._id,
            winner: teamA._id,
            score: '13-5',
            status: 'completed',
            participants: [playerA._id, playerB._id, playerC._id]
        });
        await match2.save();

        // 1. Test compileTournamentStats
        console.log('\n--- Test 1: Service Level Stats Compilation ---');
        const compiled = await tournamentHighlightService.compileTournamentStats(tournament._id);
        console.log('Compiled stats tournament name:', compiled.tournament.name);
        console.log('Championship winning team:', compiled.winningTeam?.name);
        console.log('MVP nominated:', compiled.mvp?.username);
        console.log('Completed matches count:', compiled.stats.completedMatches);
        
        if (compiled.winningTeam?.name !== 'Elite Squad') throw new Error('Incorrect winning team compiled.');
        if (compiled.mvp?.username !== 'player_a') throw new Error('Incorrect MVP compiled.');
        if (compiled.stats.completedMatches !== 2) throw new Error('Incorrect completed matches count.');
        console.log('SUCCESS: Service level compilation verified.');

        // 2. Test generateHighlights success path
        console.log('\n--- Test 2: AI Highlights Request (Success Path) ---');
        const geminiService = require('../services/geminiService');
        const originalGenerateText = geminiService.generatePredictionText;

        geminiService.generatePredictionText = async () => {
            return JSON.stringify({
                recap: 'Tournament recap text from Gemini.',
                mvpAnalysis: 'MVP analysis details from Gemini.',
                bestPerformances: 'Best performances details.',
                keyMoments: 'Key moments detailed list.',
                futurePredictions: 'Future predictions details.'
            });
        };

        const highlights = await tournamentHighlightService.generateHighlights(tournament._id);
        console.log('AI Recap:', highlights.report.recap);
        console.log('AI MVP Analysis:', highlights.report.mvpAnalysis);
        if (highlights.report.recap !== 'Tournament recap text from Gemini.') {
            throw new Error('Highlights response values do not match mocked Gemini replies.');
        }
        console.log('SUCCESS: Highlights generated via success path.');

        // 3. Test generateHighlights fallback path
        console.log('\n--- Test 3: Fallback Heuristic Path ---');
        geminiService.generatePredictionText = async () => {
            throw new Error('Gemini API Unavailable (503)');
        };

        // Clear cached document so it forces generation again
        await TournamentHighlight.deleteMany({});
        const fallbackHighlights = await tournamentHighlightService.generateHighlights(tournament._id);
        console.log('Fallback Recap:', fallbackHighlights.report.recap);
        console.log('Fallback MVP Analysis:', fallbackHighlights.report.mvpAnalysis);
        if (!fallbackHighlights.report.recap.includes('Valorant Cup 2026')) {
            throw new Error('Heuristic fallback recap is missing tournament details.');
        }
        console.log('SUCCESS: Heuristic fallback path executed successfully.');

        // 4. Test API GET Endpoint
        console.log('\n--- Test 4: API Endpoint GET /:id/highlights ---');
        const userToken = jwt.sign({ id: playerA._id }, process.env.JWT_SECRET);
        
        // Mock getDecryptedApiKey on req.user in middleware mock
        // Since we are mocking mongoose documents, let's seed getDecryptedApiKey on Player A
        playerA.getDecryptedApiKey = () => 'valid-mock-key';
        await playerA.save();

        const resGet = await fetch(`${apiBase}/${tournament._id}/highlights`, {
            headers: {
                Authorization: `Bearer ${userToken}`
            }
        });
        console.log('GET /highlights status:', resGet.status);
        if (resGet.status !== 200) {
            throw new Error(`Expected 200, got ${resGet.status}`);
        }
        const bodyGet = await resGet.json();
        console.log('Fetched recap:', bodyGet.report?.recap);
        if (!bodyGet.report?.recap) {
            throw new Error('Failed to retrieve recap report from API.');
        }
        console.log('SUCCESS: API highlights retrieval verified.');

        // 5. Test API Export Markdown
        console.log('\n--- Test 5: API Endpoint GET /:id/highlights/export?format=markdown ---');
        const resMd = await fetch(`${apiBase}/${tournament._id}/highlights/export?format=markdown`, {
            headers: {
                Authorization: `Bearer ${userToken}`
            }
        });
        console.log('Export Markdown status:', resMd.status);
        console.log('Content-Type:', resMd.headers.get('content-type'));
        console.log('Content-Disposition:', resMd.headers.get('content-disposition'));
        
        if (resMd.status !== 200) throw new Error(`Expected 200, got ${resMd.status}`);
        if (!resMd.headers.get('content-type').includes('text/markdown')) {
            throw new Error('Incorrect content-type for markdown export.');
        }

        const mdText = await resMd.text();
        console.log('Markdown Content Preview (first 100 chars):\n', mdText.substring(0, 100));
        if (!mdText.includes('# CortexClash AI Tournament Highlights')) {
            throw new Error('Markdown text does not contain correct header lines.');
        }
        console.log('SUCCESS: Markdown export verified.');

        // 6. Test API Export PDF
        console.log('\n--- Test 6: API Endpoint GET /:id/highlights/export?format=pdf ---');
        const resPdf = await fetch(`${apiBase}/${tournament._id}/highlights/export?format=pdf`, {
            headers: {
                Authorization: `Bearer ${userToken}`
            }
        });
        console.log('Export PDF status:', resPdf.status);
        console.log('Content-Type:', resPdf.headers.get('content-type'));
        console.log('Content-Disposition:', resPdf.headers.get('content-disposition'));
        
        if (resPdf.status !== 200) throw new Error(`Expected 200, got ${resPdf.status}`);
        if (!resPdf.headers.get('content-type').includes('application/pdf')) {
            throw new Error('Incorrect content-type for PDF export.');
        }

        const pdfBuffer = await resPdf.arrayBuffer();
        console.log('PDF byte length:', pdfBuffer.byteLength);
        
        // PDF magic signature validation
        const uint8 = new Uint8Array(pdfBuffer);
        const signature = String.fromCharCode(...uint8.slice(0, 4));
        console.log('PDF header bytes signature:', signature);
        if (signature !== '%PDF') {
            throw new Error('PDF output does not match binary signature (%PDF).');
        }
        console.log('SUCCESS: PDF binary export verified.');

        // Restore original service
        geminiService.generatePredictionText = originalGenerateText;

    } catch (err) {
        console.error('TEST FAIL:', err);
        process.exit(1);
    } finally {
        server.close();
        await mongoose.disconnect();
        console.log('\n============================================');
        console.log('ALL TOURNAMENT HIGHLIGHTS TESTS COMPLETED! 🎉');
        console.log('============================================');
        process.exit(0);
    }
}

runTests();
