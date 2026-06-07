const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { aiLimitCheck } = require('../middleware/aiLimitMiddleware');
const recruitmentService = require('../services/recruitmentService');
const aiMatchingService = require('../services/aiMatchingService');

/**
 * @route   GET /api/v1/recruitment/profile
 * @desc    Get current user's recruitment profile
 * @access  Protected
 */
router.get('/profile', protect, async (req, res, next) => {
    try {
        const profile = await recruitmentService.getProfileByUserId(req.user._id);
        if (!profile) {
            return res.status(404).json({ message: 'Recruitment profile not found for this user.' });
        }
        res.status(200).json(profile);
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/v1/recruitment/profile
 * @desc    Create or update player recruitment profile
 * @access  Protected
 */
router.post('/profile', protect, async (req, res, next) => {
    try {
        const profile = await recruitmentService.upsertProfile(req.user._id, req.body);
        res.status(200).json({
            success: true,
            message: 'Recruitment profile updated successfully.',
            profile
        });
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/v1/recruitment/players
 * @desc    Search players looking for a team
 * @access  Protected
 */
router.get('/players', protect, async (req, res, next) => {
    try {
        const players = await recruitmentService.searchPlayers(req.query);
        res.status(200).json(players);
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/v1/recruitment/ai-matches
 * @desc    Find compatible teammates using Gemini AI matching suggestions
 * @access  Protected
 */
router.get('/ai-matches', protect, aiLimitCheck, async (req, res, next) => {
    try {
        const customApiKey = req.user ? req.user.getDecryptedApiKey() : null;
        const matchingReport = await aiMatchingService.findMatchingTeammates(req.user._id, customApiKey);
        res.status(200).json(matchingReport);
    } catch (err) {
        next(err);
    }
});

/**
 * @route   POST /api/v1/recruitment/posts
 * @desc    Create a recruitment post for a team
 * @access  Protected
 */
router.post('/posts', protect, async (req, res, next) => {
    try {
        const { teamId, title, description, gameId, rolesRequired } = req.body;
        if (!teamId) {
            return res.status(400).json({ message: 'teamId is required.' });
        }

        const post = await recruitmentService.createPost(req.user._id, teamId, {
            title,
            description,
            gameId,
            rolesRequired
        });

        res.status(201).json({
            success: true,
            message: 'Recruitment post created successfully.',
            post
        });
    } catch (err) {
        if (err.message.includes('Unauthorized') || err.message.includes('Only the team captain')) {
            return res.status(403).json({ message: err.message });
        }
        if (err.message.includes('not found') || err.message.includes('required')) {
            return res.status(400).json({ message: err.message });
        }
        next(err);
    }
});

/**
 * @route   PUT /api/v1/recruitment/posts/:id
 * @desc    Update a team recruitment post
 * @access  Protected
 */
router.put('/posts/:id', protect, async (req, res, next) => {
    try {
        const post = await recruitmentService.updatePost(req.user._id, req.params.id, req.body);
        res.status(200).json({
            success: true,
            message: 'Recruitment post updated successfully.',
            post
        });
    } catch (err) {
        if (err.message.includes('Unauthorized')) {
            return res.status(403).json({ message: err.message });
        }
        if (err.message.includes('not found')) {
            return res.status(404).json({ message: err.message });
        }
        next(err);
    }
});

/**
 * @route   DELETE /api/v1/recruitment/posts/:id
 * @desc    Delete a team recruitment post
 * @access  Protected
 */
router.delete('/posts/:id', protect, async (req, res, next) => {
    try {
        const result = await recruitmentService.deletePost(req.user._id, req.params.id);
        res.status(200).json(result);
    } catch (err) {
        if (err.message.includes('Unauthorized')) {
            return res.status(403).json({ message: err.message });
        }
        if (err.message.includes('not found')) {
            return res.status(404).json({ message: err.message });
        }
        next(err);
    }
});

/**
 * @route   GET /api/v1/recruitment/posts
 * @desc    Get open recruitment posts with filters
 * @access  Protected
 */
router.get('/posts', protect, async (req, res, next) => {
    try {
        const posts = await recruitmentService.getPosts(req.query);
        res.status(200).json(posts);
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/v1/recruitment/posts/:id
 * @desc    Get single recruitment post details
 * @access  Protected
 */
router.get('/posts/:id', protect, async (req, res, next) => {
    try {
        const post = await recruitmentService.getPostById(req.params.id);
        if (!post) {
            return res.status(404).json({ message: 'Recruitment post not found.' });
        }
        res.status(200).json(post);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
