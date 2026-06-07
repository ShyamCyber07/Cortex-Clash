const mongoose = require('mongoose');

const tournamentHighlightSchema = new mongoose.Schema({
    tournamentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Tournament',
        required: true,
        unique: true
    },
    summaryData: {
        type: mongoose.Schema.Types.Mixed,
        required: true
    },
    report: {
        recap: { type: String, required: true },
        mvpAnalysis: { type: String, required: true },
        bestPerformances: { type: String, required: true },
        keyMoments: { type: String, required: true },
        futurePredictions: { type: String, required: true }
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('TournamentHighlight', tournamentHighlightSchema);
