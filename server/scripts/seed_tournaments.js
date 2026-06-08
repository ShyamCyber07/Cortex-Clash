const mongoose = require('mongoose');
const path = require('path');

const Game = require('../models/Game');
const User = require('../models/User');
const Tournament = require('../models/Tournament');

async function seed() {
    console.log('Connecting to database...');
    await mongoose.connect('mongodb://127.0.0.1:27017/test');
    console.log('Connected.');

    // 1. Find or create Game
    let game = await Game.findOne({ slug: 'valorant' });
    if (!game) {
        console.log('Creating game Valorant...');
        game = new Game({
            name: 'Valorant',
            slug: 'valorant',
            description: '5v5 tactical shooter',
            icon: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=60',
            supportedFormats: ['5v5'],
            scoringType: 'round-based'
        });
        await game.save();
    }

    // 2. Find Organizer
    const user = await User.findOne({ email: 'cortexclashservice@gmail.com' });
    if (!user) {
        console.error('Seed Admin User not found! Make sure dev_with_mem_db.js is running.');
        process.exit(1);
    }

    // 3. Clear existing tournaments
    await Tournament.deleteMany({});

    // 4. Create Tournaments
    const tournaments = [
        {
            name: 'Supreme Esports Championship 2026 Season 1 Grand Finals',
            description: 'This is a super long championship description to test layout wrapping and overflow issues on mobile screens under 320px width.',
            organizer: user._id,
            game: game._id,
            matchFormat: '5v5',
            format: 'single-elimination',
            maxParticipants: 16,
            entryFee: 50,
            basePrizePool: 10000,
            registrationOpenDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
            registrationCloseDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
            tournamentStartDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
            tournamentEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
        },
        {
            name: 'Valorant Open Challenge',
            description: 'Join the weekly challenge and earn CRX tokens.',
            organizer: user._id,
            game: game._id,
            matchFormat: '5v5',
            format: 'single-elimination',
            maxParticipants: 32,
            entryFee: 0,
            basePrizePool: 500,
            registrationOpenDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
            registrationCloseDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            tournamentStartDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
            tournamentEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
        },
        {
            name: 'Completed Retro Brawl',
            description: 'The inaugural retro tournament has concluded.',
            organizer: user._id,
            game: game._id,
            matchFormat: '5v5',
            format: 'round-robin',
            maxParticipants: 8,
            entryFee: 10,
            basePrizePool: 250,
            registrationOpenDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
            registrationCloseDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
            tournamentStartDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
            tournamentEndDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
        },
        {
            name: 'Upcoming Academy Trials',
            description: 'A trial tournament for new players starting next week.',
            organizer: user._id,
            game: game._id,
            matchFormat: '5v5',
            format: 'single-elimination',
            maxParticipants: 16,
            entryFee: 0,
            basePrizePool: 100,
            registrationOpenDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            registrationCloseDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
            tournamentStartDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
            tournamentEndDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
    ];

    console.log('Inserting tournaments...');
    await Tournament.insertMany(tournaments);
    console.log('Done!');
    process.exit(0);
}

seed().catch(err => {
    console.error(err);
    process.exit(1);
});
