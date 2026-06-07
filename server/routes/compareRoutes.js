const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { aiLimitCheck } = require('../middleware/aiLimitMiddleware');
const compareService = require('../services/compareService');

/**
 * @route   GET /api/v1/compare
 * @desc    Compare two players stats, rankings, and achievements H2H with AI analysis
 * @access  Protected
 */
router.get('/', protect, aiLimitCheck, async (req, res, next) => {
    try {
        const { playerA, playerB } = req.query;

        if (!playerA || !playerB) {
            return res.status(400).json({ message: 'Both playerA and playerB query parameters are required.' });
        }

        const customApiKey = req.user ? req.user.getDecryptedApiKey() : null;
        const report = await compareService.comparePlayers(playerA, playerB, customApiKey);
        res.status(200).json(report);
    } catch (err) {
        if (err.message.includes('could not be found')) {
            return res.status(404).json({ message: err.message });
        }
        next(err);
    }
});

module.exports = router;
