const mongoose = require('mongoose');

const tournamentSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    game: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
    
    matchFormat: { type: String, required: true },
    format: { type: String, enum: ['single-elimination', 'round-robin', 'double-elimination'], default: 'single-elimination' },
    
    // Automated lifecycle fields
    registrationOpenDate: { type: Date, required: true },
    registrationCloseDate: { type: Date, required: true },
    tournamentStartDate: { type: Date, required: true },
    tournamentEndDate: { type: Date, required: true },

    maxParticipants: { type: Number, default: 64 },
    entryFee: { type: Number, default: 0 },
    basePrizePool: { type: Number, default: 0 },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Team' }],
    matches: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Match' }],
    season: { type: mongoose.Schema.Types.ObjectId, ref: 'Season' }, 
    rules: { type: String },
}, { timestamps: true });

// Dynamic status calculation virtual
tournamentSchema.virtual('status').get(function() {
    const now = new Date();
    
    // Backward compatibility fallbacks
    const tStart = this.tournamentStartDate || (this._doc && this._doc.startDate) || this.createdAt || now;
    const tEnd = this.tournamentEndDate || (this._doc && this._doc.endDate) || new Date(tStart.getTime() + 2 * 24 * 60 * 60 * 1000);
    const rOpen = this.registrationOpenDate || new Date(tStart.getTime() - 7 * 24 * 60 * 60 * 1000);
    const rClose = this.registrationCloseDate || tStart;

    if (now < rOpen) {
        return 'upcoming';
    }
    if (now >= rOpen && now < rClose) {
        return 'open';
    }
    if (now >= tStart && now <= tEnd) {
        return 'ongoing';
    }
    if (now > tEnd) {
        return 'completed';
    }
    // Gap: between registration close and tournament start
    return 'upcoming';
});

// Backward compatibility virtuals for client and queries
tournamentSchema.virtual('startDate').get(function() {
    return this.tournamentStartDate || (this._doc && this._doc.startDate);
});

tournamentSchema.virtual('endDate').get(function() {
    return this.tournamentEndDate || (this._doc && this._doc.endDate);
});

// Ensure virtual fields are included in serialized JSON and objects
tournamentSchema.set('toJSON', { virtuals: true });
tournamentSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Tournament', tournamentSchema);
