const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['player', 'organizer', 'admin'], default: 'player' },
    avatar: { type: String, default: '' },
    bio: { type: String, default: '' },
    walletBalance: { type: Number, default: 0 }, 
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
    
    integrity: {
        suspicionScore: { type: Number, default: 0, index: true },
        isFlagged: { type: Boolean, default: false },
        status: { type: String, enum: ['none', 'flagged', 'under_review', 'cleared'], default: 'none' },
        lastFlaggedAt: { type: Date },
        winStreak: { type: Number, default: 0 },
        lastSuspicionIncreaseAt: { type: Date, default: Date.now },
        lastSuspicionDecayAt: { type: Date, default: Date.now }
    }
}, { timestamps: true });

userSchema.index({ 'integrity.suspicionScore': -1 });


userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        next();
        return;
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
