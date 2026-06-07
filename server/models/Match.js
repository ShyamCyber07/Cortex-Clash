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
    status: { type: String, enum: ['pending', 'completed', 'scheduled'], default: 'pending' }, 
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
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    bracket: { type: String, enum: ['upper', 'lower', 'final'], default: 'upper' },
    nextMatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    loserNextMatchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    nextMatchSlot: { type: String, enum: ['teamA', 'teamB'], default: 'teamA' },
    loserNextMatchSlot: { type: String, enum: ['teamA', 'teamB'], default: 'teamA' }
}, { timestamps: true });

matchSchema.pre('save', async function () {
    this._isNewMatch = this.isNew;
    this._statusChangedTo = this.isModified('status') ? this.status : null;
    this._matchAssigned = ((this.isModified('teamA') || this.isModified('teamB')) && this.teamA && this.teamB) || (this.isNew && this.teamA && this.teamB);

    if (this.isModified('teamA') || this.isModified('teamB') || this.isNew) {
        try {
            const Team = mongoose.model('Team');
            const membersList = [];
            if (this.teamA) {
                const teamAObj = await Team.findById(this.teamA);
                if (teamAObj && teamAObj.members) {
                    membersList.push(...teamAObj.members);
                }
            }
            if (this.teamB) {
                const teamBObj = await Team.findById(this.teamB);
                if (teamBObj && teamBObj.members) {
                    membersList.push(...teamBObj.members);
                }
            }
            if (this.teamA || this.teamB) {
                const uniqueIds = Array.from(new Set(membersList.map(id => String(id)))).map(idStr => new mongoose.Types.ObjectId(idStr));
                this.participants = uniqueIds;
            } else if (this.isModified('teamA') || this.isModified('teamB')) {
                this.participants = [];
            }
        } catch (err) {
            console.error('[MATCH SCHEMA PRE-SAVE ERROR] Could not automatically populate participants:', err.message);
        }
    }
});

matchSchema.post('save', async function (doc) {
    try {
        const { sendNotification } = require('../services/notificationService');

        // Send Match Assigned notification
        if (doc._matchAssigned && doc.participants && doc.participants.length > 0) {
            for (const participantId of doc.participants) {
                sendNotification({
                    userId: participantId,
                    title: 'Match Assigned!',
                    message: `Your team has been assigned a new match in round ${doc.round || 1}!`,
                    type: 'match_assigned',
                    relatedId: doc._id
                }).catch(err => console.error('[Match Assigned Notification Error]', err.message));
            }
        }

        // Send Match Started notification to all participants
        if (doc._isNewMatch && doc.participants && doc.participants.length > 0) {
            for (const participantId of doc.participants) {
                sendNotification({
                    userId: participantId,
                    title: 'Match Started',
                    message: `Your match in round ${doc.round || 1} has started!`,
                    type: 'match_started',
                    relatedId: doc._id
                }).catch(err => console.error('[Match Started Notification Error]', err.message));
            }
        }

        // Send Match Completed notification to all participants
        if (doc._statusChangedTo === 'completed' && doc.participants && doc.participants.length > 0) {
            for (const participantId of doc.participants) {
                sendNotification({
                    userId: participantId,
                    title: 'Match Completed',
                    message: `Your match in round ${doc.round || 1} has completed.`,
                    type: 'match_completed',
                    relatedId: doc._id
                }).catch(err => console.error('[Match Completed Notification Error]', err.message));
            }
        }
    } catch (err) {
        console.error('[MATCH SCHEMA POST-SAVE ERROR] Failed to dispatch notifications:', err.message);
    }
});

module.exports = mongoose.model('Match', matchSchema);

