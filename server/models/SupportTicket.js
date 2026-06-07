const mongoose = require('mongoose');

const supportTicketSchema = new mongoose.Schema({
    ticketId: {
        type: String,
        unique: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    category: {
        type: String,
        enum: ['Tournament', 'Billing', 'Bug Report', 'Account', 'Other'],
        required: true
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
    },
    subject: {
        type: String,
        required: true,
        trim: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    status: {
        type: String,
        enum: ['open', 'in_progress', 'resolved', 'closed'],
        default: 'open'
    },
    adminReply: {
        type: String,
        default: ''
    }
}, {
    timestamps: true
});

// Pre-save hook to generate unique readable ticketId
supportTicketSchema.pre('save', async function () {
    if (!this.ticketId) {
        let isUnique = false;
        let generatedId = '';
        while (!isUnique) {
            const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
            generatedId = `TK-${rand}`;
            const existing = await mongoose.models.SupportTicket.findOne({ ticketId: generatedId });
            if (!existing) {
                isUnique = true;
            }
        }
        this.ticketId = generatedId;
    }
});

// Index for chronological querying and user grouping
supportTicketSchema.index({ userId: 1, createdAt: -1 });
supportTicketSchema.index({ ticketId: 1 });

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
