const mongoose = require('mongoose');
const User = require('../models/User');
const Team = require('../models/Team');
const Game = require('../models/Game');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const AIPrediction = require('../models/AIPrediction');

const mongoUri = 'mongodb://127.0.0.1:27017/test'; // local memory server URI

async function main() {
  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB.');

    // Check if tournament already exists to avoid duplicate seeding
    const existingTour = await Tournament.findOne({ name: 'Cortex Championship 2026' });
    if (existingTour) {
      console.log('Dev data is already seeded.');
      return;
    }

    console.log('Seeding dev prediction data...');

    // 1. Create or Find Organizer/Admin User
    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      admin = new User({
        username: 'admin',
        email: 'cortexclashservice@gmail.com',
        password: 'password123',
        role: 'admin'
      });
      await admin.save();
    }

    // 2. Create Competitor Users
    const playerA1 = new User({ username: 'playera1', email: 'playera1@cortexclash.com', password: 'password123', stats: { rankPoints: 1320, wins: 15, matchesPlayed: 18, consistency: 88 } });
    const playerA2 = new User({ username: 'playera2', email: 'playera2@cortexclash.com', password: 'password123', stats: { rankPoints: 1150, wins: 8, matchesPlayed: 12, consistency: 78 } });
    const playerB1 = new User({ username: 'playerb1', email: 'playerb1@cortexclash.com', password: 'password123', stats: { rankPoints: 980, wins: 4, matchesPlayed: 14, consistency: 62 } });
    const playerB2 = new User({ username: 'playerb2', email: 'playerb2@cortexclash.com', password: 'password123', stats: { rankPoints: 890, wins: 2, matchesPlayed: 10, consistency: 52 } });
    
    await playerA1.save();
    await playerA2.save();
    await playerB1.save();
    await playerB2.save();

    // 3. Create Game
    let game = await Game.findOne({ slug: 'valorant' });
    if (!game) {
      game = new Game({ name: 'Valorant', slug: 'valorant', genre: 'FPS', description: '5v5 tactical shooter' });
      await game.save();
    }

    // 4. Create Teams
    const teamA = new Team({ name: 'Elite Squad', captain: playerA1._id, members: [playerA1._id, playerA2._id] });
    const teamB = new Team({ name: 'Noob Squad', captain: playerB1._id, members: [playerB1._id, playerB2._id] });
    await teamA.save();
    await teamB.save();

    // 5. Create Tournament
    const tournament = new Tournament({
      name: 'Cortex Championship 2026',
      organizer: admin._id,
      game: game._id,
      matchFormat: 'BO3',
      format: 'single-elimination',
      participants: [teamA._id, teamB._id],
      registrationOpenDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      registrationCloseDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      tournamentStartDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      tournamentEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
    });
    await tournament.save();

    // 6. Create Matches
    const match1 = new Match({
      tournamentId: tournament._id,
      round: 1,
      teamA: teamA._id,
      teamB: teamB._id,
      status: 'pending'
    });
    await match1.save();

    // Link match back to tournament
    tournament.matches.push(match1._id);
    await tournament.save();

    console.log('Successfully seeded dev prediction data.');
    console.log(`Tournament ID: ${tournament._id}`);
    console.log(`Match ID: ${match1._id}`);

  } catch (err) {
    console.error('Error seeding data:', err);
  } finally {
    await mongoose.disconnect();
  }
}

main();
