const mongoose = require('mongoose');

const recruitmentProfileSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    lookingForTeam: {
        type: Boolean,
        default: true
    },
    bio: {
        type: String,
        default: ""
    },
    roles: [{
        type: String
    }],
    games: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Game'
    }],
    availability: {
        type: String,
        default: "Flexible"
    },
    experience: {
        type: String,
        default: "Casual"
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('RecruitmentProfile', recruitmentProfileSchema);
