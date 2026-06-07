const express = require('express');
const router = express.Router();
const User = require('../models/User');
const CheatDetection = require('../models/CheatDetection');
const { evaluatePlayerBehavior } = require('../services/cheatDetectionService');
const { protect, admin } = require('../middleware/authMiddleware');

// Ensure all routes are secured for admin-only access
router.use(protect);
router.use(admin);

/**
 * @route   GET /api/v1/admin/cheat-detections
 * @desc    Get all cheat detection reports with filters and sorting
 * @access  Private/Admin
 */
router.get('/', async (req, res, next) => {
    try {
        const { status, tournamentId, userId, page = 1, limit = 20 } = req.query;

        const filter = {};
        if (status) filter.status = status;
        if (tournamentId) filter.tournamentId = tournamentId;
        if (userId) filter.userId = userId;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [reports, total] = await Promise.all([
            CheatDetection.find(filter)
                .sort({ riskScore: -1, createdAt: -1 })
                .skip(skip)
                .limit(parseInt(limit))
                .populate('userId', 'username email integrity stats')
                .populate('tournamentId', 'name status game'),
            CheatDetection.countDocuments(filter)
        ]);

        res.json({
            success: true,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / parseInt(limit)),
            reports
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/v1/admin/cheat-detections/:id
 * @desc    Get detailed cheat detection report by ID
 * @access  Private/Admin
 */
router.get('/:id', async (req, res, next) => {
    try {
        const report = await CheatDetection.findById(req.params.id)
            .populate('userId', 'username email integrity stats')
            .populate('tournamentId', 'name status game')
            .populate('reviewedBy', 'username email');

        if (!report) {
            return res.status(404).json({ success: false, message: 'Report not found' });
        }

        res.json({ success: true, report });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   PUT /api/v1/admin/cheat-detections/:id/status
 * @desc    Update report status (flagged_cheater or cleared) and apply user sanctions
 * @access  Private/Admin
 */
router.put('/:id/status', async (req, res, next) => {
    try {
        const { status } = req.body;
        if (!['flagged_cheater', 'cleared', 'warning_issued'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid status transition' });
        }

        const report = await CheatDetection.findById(req.params.id);
        if (!report) {
            return res.status(404).json({ success: false, message: 'Report not found' });
        }

        const user = await User.findById(report.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'Associated player user not found' });
        }

        // Apply sanctions based on status update
        if (status === 'flagged_cheater') {
            user.integrity.isFlagged = true;
            user.integrity.status = 'flagged';
            user.integrity.lastFlaggedAt = new Date();
        } else if (status === 'cleared') {
            user.integrity.isFlagged = false;
            user.integrity.status = 'cleared';
            user.integrity.suspicionScore = 0; // reset suspicion
        } else if (status === 'warning_issued') {
            user.integrity.isFlagged = false;
            user.integrity.status = 'cleared';
            user.integrity.suspicionScore = Math.max(0, (user.integrity.suspicionScore || 0) - 10); // slightly decay suspicion but warn them
            
            // Send notification
            const { sendNotification } = require('../services/notificationService');
            await sendNotification({
                userId: user._id,
                title: '⚠️ Fair Play Warning',
                message: 'Your account has been flagged for suspicious behavior. Please adhere to the competitive integrity rules of the platform.',
                type: 'info'
            }).catch(e => console.error('[Anti-Cheat Warning Notification Error]', e.message));
        }

        await user.save();

        report.status = status;
        report.reviewedBy = req.user._id;
        report.reviewedAt = new Date();
        await report.save();

        res.json({
            success: true,
            message: `Report status updated to ${status} and user integrity profile adjusted.`,
            report
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/v1/admin/cheat-detections/scan
 * @desc    Manually trigger player behavior scanning for a tournament
 * @access  Private/Admin
 */
router.post('/scan', async (req, res, next) => {
    try {
        const { userId, tournamentId } = req.body;
        if (!userId || !tournamentId) {
            return res.status(400).json({ success: false, message: 'userId and tournamentId are required' });
        }

        const report = await evaluatePlayerBehavior(userId, tournamentId);

        res.json({
            success: true,
            message: report 
                ? 'Scan complete. Suspicious activity flagged.' 
                : 'Scan complete. No high-risk behavior detected.',
            report
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
