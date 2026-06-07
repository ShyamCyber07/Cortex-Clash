// Convert Base64 VAPID Key to Uint8Array
function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

/**
 * Check if the browser supports push notifications and trigger automatic subscription check.
 */
export const initPushNotifications = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        console.log('[Push] Push notifications are not supported by this browser.');
        return;
    }

    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    let user = null;
    try {
        if (userStr) user = JSON.parse(userStr);
    } catch (e) {}

    if (!user?._id || !token) return;

    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();

        if (subscription) {
            // Already subscribed, verify with server in case it was modified
            await registerSubscriptionOnServer(subscription);
        } else if (Notification.permission === 'granted') {
            // Permission granted but no active subscription, subscribe user
            await subscribeUserToPush();
        }
    } catch (err) {
        console.error('[Push] Error initializing push notifications:', err);
    }
};

/**
 * Ask browser for notification permission and create a new push subscription.
 */
export const subscribeUserToPush = async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        throw new Error('Push notifications are not supported in this browser.');
    }

    try {
        const registration = await navigator.serviceWorker.ready;
        const permission = await Notification.requestPermission();
        
        if (permission !== 'granted') {
            throw new Error('Notification permission denied.');
        }

        const token = localStorage.getItem('token');
        const userStr = localStorage.getItem('user');
        let user = null;
        try {
            if (userStr) user = JSON.parse(userStr);
        } catch (e) {}

        if (!user?._id || !token) {
            throw new Error('User is not logged in.');
        }

        // 1. Fetch public VAPID Key from server
        const keyRes = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications/vapid-public-key`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!keyRes.ok) {
            throw new Error('Failed to retrieve VAPID Public Key');
        }
        const { publicKey } = await keyRes.json();

        // 2. Register subscription
        const applicationServerKey = urlBase64ToUint8Array(publicKey);
        const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey
        });

        // 3. Register subscription on server
        await registerSubscriptionOnServer(subscription);
        return true;
    } catch (err) {
        console.error('[Push] Subscription failed:', err);
        throw err;
    }
};

/**
 * Send subscription object details to backend database.
 */
const registerSubscriptionOnServer = async (subscription) => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    let user = null;
    try {
        if (userStr) user = JSON.parse(userStr);
    } catch (e) {}

    if (!user?._id || !token) return;

    try {
        const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications/subscribe`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ subscription })
        });
        if (!res.ok) {
            console.error('[Push] Failed to register subscription on server:', res.statusText);
        }
    } catch (err) {
        console.error('[Push] Error registering subscription on server:', err);
    }
};

/**
 * Unsubscribe user from push notification manager.
 */
export const unsubscribeUserFromPush = async () => {
    if (!('serviceWorker' in navigator)) return;

    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();

        if (subscription) {
            // Delete subscription on browser
            await subscription.unsubscribe();
            
            // Delete subscription on server
            const token = localStorage.getItem('token');
            if (token) {
                await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications/unsubscribe`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ endpoint: subscription.endpoint })
                });
            }
            console.log('[Push] User successfully unsubscribed.');
            return true;
        }
        return false;
    } catch (err) {
        console.error('[Push] Error during unsubscribe:', err);
        throw err;
    }
};
