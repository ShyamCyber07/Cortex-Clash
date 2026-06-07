const Notification = require('../models/Notification');
const User = require('../models/User');
const socket = require('../socket');

/**
 * Creates and dispatches notifications via DB storage and real-time Socket.io events.
 * 
 * @param {object} params
 * @param {string} [params.userId] - Target user ID (optional). If null, broadcasts to all users.
 * @param {string} params.title - Notification header/title.
 * @param {string} params.message - Descriptive text body.
 * @param {string} [params.type] - Category code of the event.
 * @param {string} [params.relatedId] - Associated entity reference (Match, Tournament, etc.).
 * @returns {Promise<Array<object>>} - List of stored notification documents.
 */
const sendNotification = async ({ userId, title, message, type = 'info', relatedId }) => {
    try {
        const io = socket.getIO();
        const { sendWebPush } = require('./webPushService');

        if (userId) {
            // Personal targeted notification
            const notification = new Notification({
                userId,
                title,
                message,
                type,
                relatedId
            });
            await notification.save();

            // Emit to the user's specific socket room
            io.to(`user_${userId.toString()}`).emit('new_notification', notification);

            // Dispatch Web Push notification
            sendWebPush(userId, { title, body: message, data: { type, relatedId } })
                .catch(err => console.error('[WebPush Dispatch Error]', err.message));

            return [notification];
        } else {
            // Global broadcast notification for all users
            const allUsers = await User.find({}, '_id');
            if (allUsers.length === 0) return [];

            const notificationDocs = allUsers.map(user => ({
                userId: user._id,
                title,
                message,
                type,
                relatedId
            }));

            // Bulk save to DB
            const savedNotifications = await Notification.insertMany(notificationDocs);

            // Emit generic notification payload globally for any online client to intercept
            const baseNotification = {
                title,
                message,
                type,
                relatedId,
                createdAt: new Date()
            };
            io.emit('new_notification', baseNotification);

            // Send Web Push broadcast to all subscribed users
            const usersWithPush = await User.find({ pushSubscriptions: { $exists: true, $not: { $size: 0 } } }, '_id');
            for (const u of usersWithPush) {
                sendWebPush(u._id, { title, body: message, data: { type, relatedId } })
                    .catch(err => console.error('[WebPush Broadcast Error]', err.message));
            }

            return savedNotifications;
        }
    } catch (error) {
        console.error('[NotificationService] Error sending notification:', error);
        throw error;
    }
};

module.exports = {
    sendNotification
};
