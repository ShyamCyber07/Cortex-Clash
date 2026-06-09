const express = require('express');
const router = express.Router();
const SupportTicket = require('../models/SupportTicket');
const { protect, admin } = require('../middleware/authMiddleware');
const { sendNotification } = require('../services/notificationService');

// POST /api/v1/support/tickets - Submit a new support ticket
router.post('/tickets', protect, async (req, res, next) => {
    try {
        const { category, priority, subject, message } = req.body;

        if (!category || !subject || !message) {
            return res.status(400).json({ message: 'Category, subject, and message are required.' });
        }

        const ticket = new SupportTicket({
            userId: req.user._id,
            category,
            priority: priority || 'medium',
            subject,
            message
        });

        await ticket.save();
        res.status(201).json(ticket);
    } catch (err) {
        console.error('[SupportRoutes] Error creating support ticket:', err);
        next(err);
    }
});

// GET /api/v1/support/tickets - Fetch user's ticket history
router.get('/tickets', protect, async (req, res, next) => {
    try {
        const tickets = await SupportTicket.find({ userId: req.user._id })
            .sort({ createdAt: -1 });
        res.json(tickets);
    } catch (err) {
        console.error('[SupportRoutes] Error fetching tickets:', err);
        next(err);
    }
});

// GET /api/v1/support/admin/tickets - Fetch all tickets (Admin only)
router.get('/admin/tickets', protect, admin, async (req, res, next) => {
    try {
        const query = {};

        if (req.query.category && req.query.category !== 'all') {
            query.category = req.query.category;
        }

        if (req.query.status && req.query.status !== 'all') {
            query.status = req.query.status;
        }

        if (req.query.priority && req.query.priority !== 'all') {
            query.priority = req.query.priority;
        }

        if (req.query.search) {
            const searchRegex = new RegExp(req.query.search, 'i');
            query.$or = [
                { ticketId: searchRegex },
                { subject: searchRegex }
            ];
        }

        const tickets = await SupportTicket.find(query)
            .populate('userId', 'username email')
            .sort({ createdAt: -1 });

        res.json(tickets);
    } catch (err) {
        console.error('[SupportRoutes] Admin error fetching tickets:', err);
        next(err);
    }
});

// GET /api/v1/support/admin/tickets/:id - Fetch a single ticket (Admin only)
router.get('/admin/tickets/:id', protect, admin, async (req, res, next) => {
    try {
        const ticket = await SupportTicket.findById(req.params.id)
            .populate('userId', 'username email');
        if (!ticket) {
            return res.status(404).json({ message: 'Support ticket not found.' });
        }
        res.json(ticket);
    } catch (err) {
        console.error('[SupportRoutes] Admin error fetching single ticket:', err);
        next(err);
    }
});

// PUT /api/v1/support/admin/tickets/:id/reply - Add a reply & update status (Admin only)
router.put('/admin/tickets/:id/reply', protect, admin, async (req, res, next) => {
    try {
        const { adminReply, status } = req.body;

        const ticket = await SupportTicket.findById(req.params.id);
        if (!ticket) {
            return res.status(404).json({ message: 'Support ticket not found.' });
        }

        if (status) {
            ticket.status = status;
        }

        if (adminReply !== undefined) {
            ticket.adminReply = adminReply;
        }

        await ticket.save();

        // Send real-time socket and push notification to the user
        try {
            await sendNotification({
                userId: ticket.userId,
                title: 'Support Ticket Reply',
                message: `Admin replied to ticket ${ticket.ticketId}: "${ticket.subject.substring(0, 25)}${ticket.subject.length > 25 ? '...' : ''}"`,
                type: 'info',
                relatedId: ticket._id
            });
        } catch (notifErr) {
            console.error('[SupportRoutes] Failed to send socket notification:', notifErr.message);
        }

        // Return populated ticket
        const updatedTicket = await SupportTicket.findById(ticket._id).populate('userId', 'username email');
        res.json(updatedTicket);
    } catch (err) {
        console.error('[SupportRoutes] Admin error updating ticket reply:', err);
        next(err);
    }
});

module.exports = router;
