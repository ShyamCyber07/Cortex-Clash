const User = require('../models/User');

/**
 * Middleware to check and increment daily AI request limits for users using the platform key.
 * Personal key users bypass this limit checks.
 */
const aiLimitCheck = async (req, res, next) => {
    try {
        // Enforce only for authenticated routes. Guests bypass to IP rate limit checks.
        if (!req.user) {
            return next();
        }

        // Bypassed if personal key is active
        if (req.user.hasCustomGeminiKey) {
            return next();
        }

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        // Reset limit if reset date is not today
        const resetDate = req.user.aiRequestResetDate;
        if (!resetDate || new Date(resetDate) < startOfToday) {
            req.user.aiRequestsToday = 0;
            req.user.aiRequestResetDate = new Date();
        }

        // Enforce 20 limit
        if (req.user.aiRequestsToday >= 20) {
            return res.status(429).json({
                message: "Daily AI limit reached. Connect your own Gemini API key for unlimited access."
            });
        }

        // Increment count and save user doc
        req.user.aiRequestsToday += 1;
        await req.user.save();
        next();
    } catch (err) {
        console.error('[AI Limit Middleware Error]', err.message);
        next(err);
    }
};

module.exports = {
    aiLimitCheck
};
