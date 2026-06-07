const mongoose = require('mongoose');

const suspiciousActivitySchema = new mongoose.Schema({
    activityType: {
        type: String,
        required: true,
        enum: ['extreme_upset', 'moderate_upset', 'high_win_streak', 'unnatural_upset_streak', 'manual_report', 'impossible_statistics', 'impossible_frequency', 'performance_spike', 'domination_pattern']
    },
    description: {
        type: String,
        required: true
    },
    severity: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    matchId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Match',
        default: null
    }
});

const cheatDetectionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    tournamentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tournament',
        required: true
    },
    riskScore: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    suspiciousBehaviorSummary: {
        type: String,
        default: ''
    },
    recommendedAction: {
        type: String,
        default: ''
    },
    suspiciousActivities: [suspiciousActivitySchema],
    status: {
        type: String,
        enum: ['pending_review', 'flagged_cheater', 'cleared', 'warning_issued'],
        default: 'pending_review'
    },
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    reviewedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// Ensure a single consolidated detection report exists per player per tournament
cheatDetectionSchema.index({ userId: 1, tournamentId: 1 }, { unique: true });
cheatDetectionSchema.index({ riskScore: -1 });
cheatDetectionSchema.index({ status: 1 });

module.exports = mongoose.model('CheatDetection', cheatDetectionSchema);
