const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: [
            'tournament_created', 
            'tournament_started',
            'match_assigned',
            'match_started', 
            'match_completed', 
            'participant_joined', 
            'achievement_unlocked', 
            'team_invitation',
            'info', 
            'cheat_flagged'
        ],
        default: 'info'
    },
    read: {
        type: Boolean,
        default: false
    },
    relatedId: {
        type: mongoose.Schema.Types.ObjectId,
        required: false
    }
}, {
    timestamps: true
});

// Create compound index for faster queries on unread items and chronological sorting
notificationSchema.index({ userId: 1, read: 1 });
notificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
