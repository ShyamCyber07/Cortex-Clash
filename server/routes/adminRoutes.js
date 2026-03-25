const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Tournament = require('../models/Tournament');
const { protect, admin } = require('../middleware/authMiddleware');

// DELETE /api/v1/admin/users/:id
router.delete('/users/:id', protect, admin, async (req, res, next) => {
    try {
        if (req.user._id.toString() === req.params.id) {
            return res.status(400).json({ message: 'You cannot delete yourself' });
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        await user.deleteOne();
        res.status(200).json({ message: 'User deleted successfully' });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/admin/tournaments/:id
router.delete('/tournaments/:id', protect, admin, async (req, res, next) => {
    try {
        const tournament = await Tournament.findById(req.params.id);
        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found' });
        }

        await tournament.deleteOne();
        res.status(200).json({ message: 'Tournament deleted successfully' });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
