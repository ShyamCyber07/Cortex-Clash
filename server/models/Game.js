const mongoose = require('mongoose');

const gameSchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String },
    icon: { type: String }, 
    banner: { type: String }, 
    supportedFormats: [{
        type: String
    }],
    scoringType: {
        type: String,
        enum: ['round-based', 'points-based', 'win-loss'],
        default: 'win-loss'
    },
    maxPlayersPerTeam: { type: Number, default: 1 },
    defaultRules: { type: String },
    enabled: { type: Boolean, default: true },
    status: {
        type: String,
        enum: ['active', 'upcoming', 'inactive'],
        default: 'active'
    }
}, { timestamps: true });

module.exports = mongoose.model('Game', gameSchema);
