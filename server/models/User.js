const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { encryptApiKey, decryptApiKey } = require('../utils/cryptoUtils');

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['player', 'organizer', 'admin'], default: 'player' },
    avatar: { type: String, default: '' },
    bio: { type: String, default: '' },
    walletBalance: { type: Number, default: 0 },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    stats: {
        wins: { type: Number, default: 0 },
        losses: { type: Number, default: 0 },
        rankPoints: { type: Number, default: 1000 },
        matchesPlayed: { type: Number, default: 0 },
        consistency: { type: Number, default: 0 },
        eloHistory: [{
            rating: Number,
            date: { type: Date, default: Date.now }
        }]
    },

    gameStats: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },

    seasonStats: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
    matchHistory: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Match' }],

    badges: [{
        name: String,
        description: String,
        icon: String,
        date: { type: Date, default: Date.now }
    }],

    unlockedAchievements: [{
        achievementId: { type: mongoose.Schema.Types.ObjectId, ref: 'Achievement', required: true },
        unlockedAt: { type: Date, default: Date.now }
    }],

    geminiApiKey: { type: String, default: '' },
    hasCustomGeminiKey: { type: Boolean, default: false },
    aiRequestsToday: { type: Number, default: 0 },
    aiRequestResetDate: { type: Date, default: Date.now },
    isVerified: { type: Boolean, default: true },
    verificationOTP: { type: String },
    verificationOTPExpires: { type: Date },
    isProfileComplete: { type: Boolean, default: true },
    fullName: { type: String, default: '' },
    phoneNumber: { type: String, default: '' },

    integrity: {
        suspicionScore: { type: Number, default: 0, index: true },
        isFlagged: { type: Boolean, default: false },
        status: { type: String, enum: ['none', 'flagged', 'under_review', 'cleared'], default: 'none' },
        lastFlaggedAt: { type: Date },
        winStreak: { type: Number, default: 0 },
        lastSuspicionIncreaseAt: { type: Date, default: Date.now },
        lastSuspicionDecayAt: { type: Date, default: Date.now }
    },
    pushSubscriptions: [{
        endpoint: String,
        expirationTime: Number,
        keys: {
            p256dh: String,
            auth: String
        }
    }]
}, { timestamps: true });

userSchema.index({ 'integrity.suspicionScore': -1 });


userSchema.pre('save', async function () {
    if (!this.isModified('password')) {
        return;
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

userSchema.pre('save', async function () {
    try {
        if (!this.stats) return;

        this._unlockedBadges = [];

        const Achievement = mongoose.model('Achievement');
        const allAchievements = await Achievement.find({});
        if (allAchievements.length === 0) return;

        const currentBadges = this.badges || [];
        const unlockedList = this.unlockedAchievements || [];

        const checkUnlock = (key, conditionMet) => {
            const ach = allAchievements.find(a => a.key === key);
            if (!ach) return;

            const alreadyUnlocked = unlockedList.some(ua => ua.achievementId.toString() === ach._id.toString());
            if (conditionMet && !alreadyUnlocked) {
                // Unlock achievement
                this.unlockedAchievements.push({
                    achievementId: ach._id,
                    unlockedAt: new Date()
                });

                // Also push to badges for compatibility
                this.badges.push({
                    name: ach.name,
                    description: ach.description,
                    icon: ach.icon,
                    date: new Date()
                });

                // Set flag for post-save notification triggers
                if (!this._unlockedBadges) this._unlockedBadges = [];
                this._unlockedBadges.push({ name: ach.name, icon: ach.icon });
            }
        };

        // 1. First Win
        checkUnlock('first_win', this.stats.wins >= 1);

        // 2. 5 Wins
        checkUnlock('wins_5', this.stats.wins >= 5);

        // 3. 10 Wins
        checkUnlock('wins_10', this.stats.wins >= 10);

        // 4. Tournament Winner (Unlocked if they have a badge with 'Champion' or if won a tournament)
        const hasChampionBadge = currentBadges.some(b => b.name.toLowerCase().includes('champion') && b.name !== 'Elite Champion');
        checkUnlock('tournament_winner', hasChampionBadge);

        // 5. MVP (wins >= 5 and consistency >= 75%)
        checkUnlock('mvp', this.stats.wins >= 5 && this.stats.consistency >= 75);

        // 6. Top Ranked (ELO rating >= 1200)
        checkUnlock('top_ranked', this.stats.rankPoints >= 1200);

    } catch (err) {
        console.error('[ACHIEVEMENT PRE-SAVE ERROR]:', err.message);
    }
});

userSchema.post('save', async function (doc) {
    if (doc._unlockedBadges && doc._unlockedBadges.length > 0) {
        try {
            const { sendNotification } = require('../services/notificationService');
            for (const badge of doc._unlockedBadges) {
                sendNotification({
                    userId: doc._id,
                    title: 'Achievement Unlocked!',
                    message: `You unlocked the badge: "${badge.name}" ${badge.icon}!`,
                    type: 'achievement_unlocked'
                }).catch(err => console.error('[Achievement Notification Dispatch Error]', err.message));
            }

            // Emit leaderboard update on achievement unlocked
            try {
                const socket = require('../socket');
                socket.getIO().emit('leaderboard_update', { type: 'achievement_unlocked', userId: doc._id });
            } catch (socketErr) {
                // Ignore if socket is not initialized
            }
        } catch (err) {
            console.error('[ACHIEVEMENT POST-SAVE ERROR]:', err.message);
        }
    }
});


userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

// Generate and hash password token
userSchema.methods.getResetPasswordToken = function () {
    // Generate token
    const resetToken = crypto.randomBytes(20).toString('hex');

    // Hash token and set to resetPasswordToken field
    this.resetPasswordToken = crypto
        .createHash('sha256')
        .update(resetToken)
        .digest('hex');

    // Set expire to 15 minutes
    this.resetPasswordExpire = Date.now() + 15 * 60 * 1000;

    return resetToken;
};

// Generate and hash 6-digit OTP
userSchema.methods.getResetPasswordOTP = function () {
    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Hash OTP and set to resetPasswordToken field
    this.resetPasswordToken = crypto
        .createHash('sha256')
        .update(otp)
        .digest('hex');

    // Set expire to 10 minutes
    this.resetPasswordExpire = Date.now() + 10 * 60 * 1000;

    return otp;
};

// Decrypt api key using crypto utils
userSchema.methods.getDecryptedApiKey = function () {
    if (!this.hasCustomGeminiKey || !this.geminiApiKey) return null;
    return decryptApiKey(this.geminiApiKey);
};

// Encrypt and set api key using crypto utils
userSchema.methods.encryptAndSetApiKey = function (plainKey) {
    if (!plainKey) return;
    this.geminiApiKey = encryptApiKey(plainKey);
    this.hasCustomGeminiKey = true;
};

// Generate and hash 6-digit email verification OTP
userSchema.methods.getEmailVerificationOTP = function () {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    this.verificationOTP = crypto
        .createHash('sha256')
        .update(otp)
        .digest('hex');
    this.verificationOTPExpires = Date.now() + 60 * 60 * 1000; // 1 hour
    return otp;
};

module.exports = mongoose.model('User', userSchema);
