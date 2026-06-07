const express = require('express');
const router = express.Router();
const Achievement = require('../models/Achievement');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');

// @desc Get all seeded achievements
// @route GET /api/v1/achievements
// @access Private
router.get('/', protect, async (req, res, next) => {
    try {
        const achievements = await Achievement.find({}).sort({ points: 1 });
        res.json(achievements);
    } catch (err) {
        next(err);
    }
});

// @desc Get current user's unlocked achievements
// @route GET /api/v1/achievements/user
// @access Private
router.get('/user', protect, async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id).populate('unlockedAchievements.achievementId');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user.unlockedAchievements);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
