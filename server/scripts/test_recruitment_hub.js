const path = require('path');
const mongoose = require('mongoose');
const express = require('express');
const jwt = require('jsonwebtoken');

// Define env variables for test environment
process.env.REDIS_URL = 'redis://127.0.0.1:6379';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/cortex_clash_test';
process.env.JWT_SECRET = 'test-secret-key-recruitment';
process.env.ML_SERVICE_URL = 'http://localhost:5005';

// Mock Redis connection & queue files to avoid running live Redis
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
const Game = require('../models/Game');
const Team = require('../models/Team');
const Achievement = require('../models/Achievement');
const RecruitmentProfile = require('../models/RecruitmentProfile');
const RecruitmentPost = require('../models/RecruitmentPost');

const recruitmentService = require('../services/recruitmentService');
const recruitmentRoutes = require('../routes/recruitmentRoutes');

function assert(condition, message) {
    if (!condition) {
        throw new Error(`Assertion Failed: ${message}`);
    }
}

async function clearDatabase() {
    await User.deleteMany({});
    await Game.deleteMany({});
    await Team.deleteMany({});
    await RecruitmentProfile.deleteMany({});
    await RecruitmentPost.deleteMany({});
}

async function runTests() {
    console.log('======================================================');
    console.log('--- STARTING TEAM RECRUITMENT HUB BACKEND TESTS ---');
    console.log('======================================================');

    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB.');

    await clearDatabase();

    // 1. Seed Game
    const gameVal = new Game({
        name: 'Valorant',
        slug: 'valorant',
        description: 'Esports tactical shooter',
        icon: '🎯'
    });
    await gameVal.save();
    console.log('Seeded Game.');

    // 2. Create Users
    // Player A: Team Captain
    const captainUser = new User({
        username: 'captain_a',
        email: 'captain@cortex.com',
        password: 'password123',
        role: 'player'
    });
    await captainUser.save();

    // Player B: Recruit looking for team
    const recruitUser = new User({
        username: 'recruit_b',
        email: 'recruit@cortex.com',
        password: 'password123',
        role: 'player'
    });
    await recruitUser.save();
    console.log('Seeded Captain and Recruit.');

    // 3. Create Team
    const teamVal = new Team({
        name: 'Elite Valorant Squad',
        captain: captainUser._id,
        members: [captainUser._id]
    });
    await teamVal.save();
    console.log('Seeded Team.');

    // --- TEST 1: Player Recruitment Profile creation & retrieval ---
    console.log('\n--- Test 1: Player Recruitment Profile CRUD ---');
    
    // Upsert profile for recruit_b
    const profile = await recruitmentService.upsertProfile(recruitUser._id, {
        bio: 'Aspiring professional sniper looking to join a competitive roster.',
        roles: ['Sniper', 'Support'],
        games: [gameVal._id],
        availability: 'Weekends',
        experience: 'Competitive',
        lookingForTeam: true
    });
    
    assert(profile, 'Expected profile to be created');
    assert(profile.availability === 'Weekends', 'Expected availability to match');
    assert(profile.roles.includes('Sniper'), 'Expected Sniper role to exist');
    
    // Fetch profile
    const fetchedProfile = await recruitmentService.getProfileByUserId(recruitUser._id);
    assert(fetchedProfile, 'Expected fetched profile to exist');
    assert(fetchedProfile.userId.username === 'recruit_b', 'Expected populated username recruit_b');
    assert(fetchedProfile.games[0].slug === 'valorant', 'Expected populated game Valorant');
    console.log('SUCCESS: Player recruitment profile created and retrieved.');

    // --- TEST 2: Search/Filter Players ---
    console.log('\n--- Test 2: Search Players Looking For Team ---');
    
    const allPlayers = await recruitmentService.searchPlayers({
        gameId: gameVal._id,
        role: 'sniper'
    });
    
    assert(allPlayers.length === 1, 'Expected 1 player to match search filters');
    assert(allPlayers[0].userId.username === 'recruit_b', 'Expected recruit_b to be in the search results');
    console.log('SUCCESS: Search filter matches player profile.');

    // --- TEST 3: Team Recruitment Post Creation & Authorization ---
    console.log('\n--- Test 3: Team Recruitment Post Creation & Auth ---');
    
    // Create post as Captain (Success path)
    const postData = {
        title: 'Valorant Team Recruiting Sniper',
        description: 'Looking for a dedicated Sniper to fill our active tournament roster.',
        gameId: gameVal._id,
        rolesRequired: ['Sniper']
    };
    
    const post = await recruitmentService.createPost(captainUser._id, teamVal._id, postData);
    assert(post, 'Expected recruitment post to be created');
    assert(post.title === postData.title, 'Expected title to match');
    
    // Attempt to create post as Recruit B (Unauthorized path)
    try {
        await recruitmentService.createPost(recruitUser._id, teamVal._id, postData);
        assert(false, 'Expected unauthorized post creation to throw an error');
    } catch (err) {
        console.log('Expected error caught:', err.message);
        assert(err.message.includes('Unauthorized'), 'Expected unauthorized error code');
    }
    console.log('SUCCESS: Recruitment post authorization and creation verified.');

    // --- TEST 4: Post Update & Delete ---
    console.log('\n--- Test 4: Post Update and Delete ---');
    
    // Update post
    const updatedPost = await recruitmentService.updatePost(captainUser._id, post._id, {
        description: 'Looking for an experienced Sniper to participate in upcoming tournaments.'
    });
    assert(updatedPost.description.includes('experienced'), 'Expected description to be updated');
    
    // Delete post
    const deleteResult = await recruitmentService.deletePost(captainUser._id, post._id);
    assert(deleteResult.success, 'Expected delete to return success');
    
    const checkPost = await RecruitmentPost.findById(post._id);
    assert(!checkPost, 'Expected post to be deleted from database');
    console.log('SUCCESS: Post updates and deletion verified.');

    // --- TEST 5: REST API Route Handlers ---
    console.log('\n--- Test 5: API Route Handlers Verification ---');
    
    const app = express();
    app.use(express.json());
    app.use('/api/v1/recruitment', recruitmentRoutes);

    const port = 5014;
    const server = app.listen(port);
    const apiBase = `http://localhost:${port}/api/v1/recruitment`;

    try {
        const tokenRecruit = jwt.sign({ id: recruitUser._id }, process.env.JWT_SECRET);
        const tokenCaptain = jwt.sign({ id: captainUser._id }, process.env.JWT_SECRET);

        // API 1: Get profile
        const resProfile = await fetch(`${apiBase}/profile`, {
            headers: { 'Authorization': `Bearer ${tokenRecruit}` }
        });
        assert(resProfile.status === 200, `Expected status 200, got ${resProfile.status}`);
        const profileBody = await resProfile.json();
        assert(profileBody.availability === 'Weekends', 'Expected profile data to match');

        // API 2: Create a team post
        const newPostData = {
            teamId: teamVal._id,
            title: 'Recruiting entries',
            description: 'Entry fragger needed',
            gameId: gameVal._id,
            rolesRequired: ['Entry']
        };
        const resCreatePost = await fetch(`${apiBase}/posts`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${tokenCaptain}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newPostData)
        });
        assert(resCreatePost.status === 201, `Expected status 201, got ${resCreatePost.status}`);
        const postBody = await resCreatePost.json();
        assert(postBody.post.title === 'Recruiting entries', 'Expected post title to match');

        // API 3: Query posts list
        const resPostsList = await fetch(`${apiBase}/posts?gameId=${gameVal._id}`, {
            headers: { 'Authorization': `Bearer ${tokenRecruit}` }
        });
        assert(resPostsList.status === 200, `Expected status 200, got ${resPostsList.status}`);
        const postsList = await resPostsList.json();
        assert(postsList.length === 1, `Expected 1 post in list, got ${postsList.length}`);
        assert(postsList[0].teamId.name === 'Elite Valorant Squad', 'Expected populated team name');

        console.log('SUCCESS: API route endpoints validated.');

    } finally {
        server.close();
        console.log('API Test server stopped.');
    }

    console.log('\n======================================================');
    console.log('ALL RECRUITMENT HUB INTEGRATION TESTS PASSED SUCCESSFULLY! 🛡️💼');
    console.log('======================================================');
}

runTests()
    .catch(err => {
        console.error('TEST FAIL:', err);
        process.exitCode = 1;
    })
    .finally(() => {
        mongoose.connection.close();
        console.log('MongoDB connection closed.');
    });
