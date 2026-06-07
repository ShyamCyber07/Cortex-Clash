const webpush = require('web-push');
const User = require('../models/User');

let publicKey = process.env.VAPID_PUBLIC_KEY;
let privateKey = process.env.VAPID_PRIVATE_KEY;

if (!publicKey || !privateKey) {
    console.log('[WebPush] 🔑 VAPID keys missing in env. Generating temporary keys for local development...');
    try {
        const temporaryKeys = webpush.generateVAPIDKeys();
        publicKey = temporaryKeys.publicKey;
        privateKey = temporaryKeys.privateKey;
        console.log('[WebPush] Temporary VAPID Public Key:', publicKey);
    } catch (err) {
        console.error('[WebPush] Error generating VAPID keys:', err);
    }
}

if (publicKey && privateKey) {
    webpush.setVapidDetails(
        'mailto:support@cortexclash.com',
        publicKey,
        privateKey
    );
    console.log('✅ WebPush Service VAPID credentials configured successfully.');
}

/**
 * Dispatch web push notification payload to user's registered browser subscriptions.
 * @param {string} userId - Target user ID string.
 * @param {object} payload - Notification payload { title, body, data }.
 */
const sendWebPush = async (userId, payload) => {
    try {
        const user = await User.findById(userId).select('pushSubscriptions');
        if (!user || !user.pushSubscriptions || user.pushSubscriptions.length === 0) {
            return;
        }

        const payloadString = JSON.stringify(payload);
        
        const sendPromises = user.pushSubscriptions.map(async (sub) => {
            try {
                // Ensure correct structure for webpush send
                const pushSubscription = {
                    endpoint: sub.endpoint,
                    keys: {
                        p256dh: sub.keys.p256dh,
                        auth: sub.keys.auth
                    }
                };
                await webpush.sendNotification(pushSubscription, payloadString);
            } catch (err) {
                // If subscription expired or was revoked (Gone 410 or Not Found 404)
                if (err.statusCode === 410 || err.statusCode === 404) {
                    console.log(`[WebPush] Pruning expired push subscription endpoint for user ${userId}`);
                    await User.updateOne(
                        { _id: userId },
                        { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } }
                    );
                } else {
                    console.error(`[WebPush] Non-fatal notification error: ${err.message}`);
                }
            }
        });

        await Promise.all(sendPromises);
    } catch (err) {
        console.error(`[WebPush] Failed to dispatch push notifications for user ${userId}:`, err);
    }
};

const getVapidPublicKey = () => {
    return publicKey;
};

module.exports = {
    sendWebPush,
    getVapidPublicKey
};
