const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema({
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament' },
    round: { type: Number },
    teamA: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
    teamB: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
    winner: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: false },
    score: { type: String }, 
    result: { type: mongoose.Schema.Types.Mixed }, 
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verificationStatus: { type: String, enum: ['pending', 'verified', 'disputed'], default: 'pending' },
    status: { type: String, enum: ['pending', 'completed'], default: 'pending' }, 
    replayLink: { type: String },
    prediction: { type: mongoose.Schema.Types.Mixed }, 
    mlPrediction: {
        win_probability: { type: Number },
        confidence_score: { type: Number },
        predicted_winner: { type: String, enum: ['p1', 'p2'] }, 
        risk_level: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'] },
        is_fallback: { type: Boolean, default: false }
    },
    startTime: { type: Date },
    endTime: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('Match', matchSchema);
