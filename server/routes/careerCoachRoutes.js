const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { generateCareerCoachingAnalysis, askCareerCoach } = require('../services/careerCoachService');

// @route   GET /api/v1/career-coach/analysis
// @desc    Generate a structured career analysis JSON payload
// @access  Private
router.get('/analysis', protect, async (req, res, next) => {
    try {
        const analysis = await generateCareerCoachingAnalysis(req.user._id);
        res.json(analysis);
    } catch (err) {
        next(err);
    }
});

// @route   POST /api/v1/career-coach/ask
// @desc    Ask a follow-up question or get predefined guide answers
// @access  Private
router.post('/ask', protect, async (req, res, next) => {
    try {
        const { question } = req.body;
        if (!question || !question.trim()) {
            return res.status(400).json({ message: 'Question text is required.' });
        }
        
        const answer = await askCareerCoach(req.user._id, question);
        res.json({ answer });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
