const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { protect } = require('../middleware/authMiddleware');

// GET /api/v1/notifications - Fetch user's notifications sorted chronologically
router.get('/', protect, async (req, res, next) => {
    try {
        const notifications = await Notification.find({ userId: req.user._id })
            .sort({ createdAt: -1 })
            .limit(100); // Sensible list limit for optimal loading
        res.json(notifications);
    } catch (err) {
        console.error('[NotificationRoutes] Error fetching notifications:', err);
        next(err);
    }
});

// GET /api/v1/notifications/unread-count - Count unread notifications
router.get('/unread-count', protect, async (req, res, next) => {
    try {
        const count = await Notification.countDocuments({ userId: req.user._id, read: false });
        res.json({ count });
    } catch (err) {
        console.error('[NotificationRoutes] Error fetching unread count:', err);
        next(err);
    }
});

// PUT /api/v1/notifications/read - Mark all of user's notifications as read
router.put('/read', protect, async (req, res, next) => {
    try {
        await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
        res.json({ message: 'All notifications marked as read.' });
    } catch (err) {
        console.error('[NotificationRoutes] Error marking all notifications as read:', err);
        next(err);
    }
});

// PUT /api/v1/notifications/:id/read - Mark a specific notification as read
router.put('/:id/read', protect, async (req, res, next) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, userId: req.user._id },
            { read: true },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found or unauthorized.' });
        }

        res.json(notification);
    } catch (err) {
        console.error('[NotificationRoutes] Error marking notification as read:', err);
        next(err);
    }
});

// GET /api/v1/notifications/vapid-public-key - Expose VAPID public key
router.get('/vapid-public-key', protect, async (req, res, next) => {
    try {
        const { getVapidPublicKey } = require('../services/webPushService');
        const publicKey = getVapidPublicKey();
        res.json({ publicKey });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/notifications/subscribe - Save push subscription details
router.post('/subscribe', protect, async (req, res, next) => {
    try {
        const { subscription } = req.body;
        if (!subscription || !subscription.endpoint) {
            return res.status(400).json({ message: 'Subscription details are required.' });
        }

        // Avoid duplicate subscriptions
        const exists = req.user.pushSubscriptions.some(
            sub => sub.endpoint === subscription.endpoint
        );

        if (!exists) {
            req.user.pushSubscriptions.push({
                endpoint: subscription.endpoint,
                expirationTime: subscription.expirationTime,
                keys: {
                    p256dh: subscription.keys.p256dh,
                    auth: subscription.keys.auth
                }
            });
            await req.user.save();
        }

        res.json({ success: true, message: 'Subscribed to push notifications successfully.' });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/notifications/unsubscribe - Delete subscription details
router.post('/unsubscribe', protect, async (req, res, next) => {
    try {
        const { endpoint } = req.body;
        if (!endpoint) {
            return res.status(400).json({ message: 'Subscription endpoint is required.' });
        }

        req.user.pushSubscriptions = req.user.pushSubscriptions.filter(
            sub => sub.endpoint !== endpoint
        );
        await req.user.save();

        res.json({ success: true, message: 'Unsubscribed from push notifications successfully.' });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
