const mongoose = require('mongoose');

const aiPredictionSchema = new mongoose.Schema({
    targetId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },
    targetType: {
        type: String,
        enum: ['match', 'tournament'],
        required: true
    },
    prediction: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    expiresAt: {
        type: Date,
        required: true,
        index: { expires: 0 } // Auto-delete documents when expiresAt is reached
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('AIPrediction', aiPredictionSchema);
