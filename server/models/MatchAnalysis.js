const mongoose = require('mongoose');

const matchAnalysisSchema = new mongoose.Schema({
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    winRate: { type: Number, required: true },
    lossRate: { type: Number, required: true },
    streak: { type: Number, required: true },
    tournamentPerformance: { type: String },
    summary: { type: String, required: true },
    insights: [{ type: String }],
    improvements: [{ type: String }]
}, { timestamps: true });

// Compound index to guarantee uniqueness per player per match
matchAnalysisSchema.index({ matchId: 1, playerId: 1 }, { unique: true });

module.exports = mongoose.model('MatchAnalysis', matchAnalysisSchema);
