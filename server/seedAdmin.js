const User = require('./models/User');
const Achievement = require('./models/Achievement');
const Game = require('./models/Game');
const Tournament = require('./models/Tournament');
const bcrypt = require('bcryptjs');

const defaultAchievements = [
    {
        key: 'first_win',
        name: 'First Win',
        description: 'First Win',
        icon: '🏆',
        criteria: 'Win your first match',
        points: 50
    },
    {
        key: 'wins_5',
        name: 'Veteran Competitor',
        description: 'Veteran Competitor (5 Wins)',
        icon: '⚔️',
        criteria: 'Win 5 matches',
        points: 100
    },
    {
        key: 'wins_10',
        name: 'Elite Champion',
        description: 'Elite Champion (10 Wins)',
        icon: '👑',
        criteria: 'Win 10 matches',
        points: 150
    },
    {
        key: 'tournament_winner',
        name: 'Tournament Winner',
        description: 'Tournament Winner',
        icon: '🎗️',
        criteria: 'Win a tournament championship',
        points: 200
    },
    {
        key: 'mvp',
        name: 'Most Valuable Player',
        description: 'Most Valuable Player (MVP)',
        icon: '⭐',
        criteria: 'Win 5 matches and maintain consistency >= 75%',
        points: 250
    },
    {
        key: 'top_ranked',
        name: 'Apex Leader',
        description: 'Apex Leader (Top Ranked)',
        icon: '🔥',
        criteria: 'Reach ELO rating >= 1200',
        points: 300
    }
];

const defaultGames = [
    { name: 'Valorant', slug: 'valorant', description: 'Tactical 5v5 character-based shooter.', supportedFormats: ['5v5'], maxPlayersPerTeam: 5, scoringType: 'round-based', defaultRules: 'Best of 24 rounds, first to 13 wins.' },
    { name: 'Counter-Strike 2', slug: 'cs2', description: 'Tactical shooter sequel to CS:GO.', supportedFormats: ['5v5', '1v1', '2v2'], maxPlayersPerTeam: 5, scoringType: 'round-based', defaultRules: 'MR12 setup.' },
    { name: 'PUBG Mobile', slug: 'pubg-mobile', description: 'Battle Royale mobile game.', supportedFormats: ['Battle Royale', 'Squad', 'Duo', 'Solo'], maxPlayersPerTeam: 4, scoringType: 'points-based', defaultRules: 'Survival + Kill Points.' },
    { name: 'Free Fire', slug: 'free-fire', description: 'Fast-paced battle royale.', supportedFormats: ['Battle Royale', 'Squad', 'Solo'], maxPlayersPerTeam: 4, scoringType: 'points-based', defaultRules: 'Points for placement and kills.' },
    { name: 'League of Legends', slug: 'lol', description: 'Multiplayer Online Battle Arena.', supportedFormats: ['5v5'], maxPlayersPerTeam: 5, scoringType: 'win-loss', defaultRules: 'Destroy the enemy nexus.' },
    { name: 'Dota 2', slug: 'dota2', description: 'Deep and complex MOBA.', supportedFormats: ['5v5'], maxPlayersPerTeam: 5, scoringType: 'win-loss', defaultRules: 'Destroy the Ancient.' },
];

const seedAdmin = async () => {
    try {
        // Admin account is created ONLY from environment variables.
        // (Previously hardcoded credentials were seeded on every boot -
        // rotate that password if it was ever used in production.)
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;
        let adminUser = null;

        if (email && password) {
            adminUser = await User.findOne({ email: email.toLowerCase() });
            if (!adminUser) {
                adminUser = await User.create({
                    username: process.env.ADMIN_USERNAME || 'admin',
                    email: email.toLowerCase(),
                    password,
                    role: 'admin',
                    isVerified: true,
                    isProfileComplete: true,
                    fullName: 'Main Admin',
                });
                console.log('Seed: Admin user created from ADMIN_EMAIL.');
            }
        } else {
            console.log('Seed: ADMIN_EMAIL/ADMIN_PASSWORD not set - skipping admin seed.');
            adminUser = await User.findOne({ role: 'admin' });
        }

        // Seed the six game titles (idempotent) so a fresh install is not empty.
        const gamesBySlug = {};
        for (const game of defaultGames) {
            gamesBySlug[game.slug] = await Game.findOneAndUpdate(
                { slug: game.slug }, game, { upsert: true, new: true }
            );
        }

        // Sample tournaments for local development only, so the
        // Tournaments page has real content on first run.
        if (process.env.NODE_ENV !== 'production' && adminUser) {
            const existing = await Tournament.countDocuments();
            if (existing === 0) {
                const now = Date.now();
                const day = 24 * 60 * 60 * 1000;
                const samples = [
                    { name: 'Volt Arena Valorant Clash', slug: 'valorant', format: '5v5', prize: 25000 },
                    { name: 'CS2 Weekend Showdown', slug: 'cs2', format: '5v5', prize: 15000 },
                    { name: 'PUBG Mobile Survival Series', slug: 'pubg-mobile', format: 'Squad', prize: 10000 },
                ];
                for (const [i, t] of samples.entries()) {
                    await Tournament.create({
                        name: t.name,
                        organizer: adminUser._id,
                        game: gamesBySlug[t.slug]._id,
                        matchFormat: t.format,
                        basePrizePool: t.prize,
                        registrationOpenDate: new Date(now - day),
                        registrationCloseDate: new Date(now + (5 + i * 2) * day),
                        tournamentStartDate: new Date(now + (7 + i * 2) * day),
                        tournamentEndDate: new Date(now + (9 + i * 2) * day),
                    });
                }
                console.log('Seed: Sample tournaments created (development only).');
            }
        }

        // Seed achievements
        for (const ach of defaultAchievements) {
            const exists = await Achievement.findOne({ key: ach.key });
            if (!exists) {
                await Achievement.create(ach);
                console.log(`Seed: Achievement created: ${ach.key}`);
            }
        }
    } catch (error) {
        console.error('Seed: Error seeding admin user/achievements:', error.message);
    }
};

module.exports = seedAdmin;
