const User = require('./models/User');
const Achievement = require('./models/Achievement');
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

const seedAdmin = async () => {
    try {
        const email = 'cortexclashservice@gmail.com';
        const password = 'password123';

        const userExists = await User.findOne({ email });

        if (!userExists) {
            console.log('Seed: Admin user not found. Creating...');
            
            await User.create({
                username: 'admin',
                email: email,
                password: password,
                role: 'admin',
                isVerified: true,
                isProfileComplete: true,
                fullName: 'Main Admin',
                phoneNumber: '1234567890'
            });
            console.log('Seed: Admin user created successfully.');
            console.log(`Seed: Login with ${email} / ${password}`);
        } else {
            console.log('Seed: Admin user already exists.');
            let updated = false;
            if (userExists.role !== 'admin') {
                userExists.role = 'admin';
                updated = true;
            }
            if (!userExists.isVerified) {
                userExists.isVerified = true;
                updated = true;
            }
            if (!userExists.isProfileComplete) {
                userExists.isProfileComplete = true;
                userExists.fullName = userExists.fullName || 'Main Admin';
                userExists.phoneNumber = userExists.phoneNumber || '1234567890';
                updated = true;
            }
            if (updated) {
                await userExists.save();
                console.log('Seed: Admin user properties updated.');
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
