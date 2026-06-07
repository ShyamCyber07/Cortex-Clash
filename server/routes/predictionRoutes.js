const express = require('express');
const router = express.Router();
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const { protect } = require('../middleware/authMiddleware');
const { aiLimitCheck } = require('../middleware/aiLimitMiddleware');
const { predictMatchOutcome, predictTournamentWinner } = require('../services/aiPredictionService');

// @desc Get tournaments available for AI predictions (tournaments with participants)
// @route GET /api/v1/predictions/tournaments
// @access Private
router.get('/tournaments', protect, async (req, res, next) => {
    try {
        const tournaments = await Tournament.find({
            participants: { $exists: true, $not: { $size: 0 } }
        })
        .populate('game')
        .sort({ createdAt: -1 });

        res.json(tournaments);
    } catch (err) {
        next(err);
    }
});

// @desc Get winner prediction and rankings for a tournament
// @route GET /api/v1/predictions/tournament/:id
// @access Private
router.get('/tournament/:id', protect, aiLimitCheck, async (req, res, next) => {
    try {
        const customApiKey = req.user.getDecryptedApiKey();
        const prediction = await predictTournamentWinner(req.params.id, customApiKey);
        res.json(prediction);
    } catch (err) {
        next(err);
    }
});

// @desc Get match outcome prediction
// @route GET /api/v1/predictions/match/:id
// @access Private
router.get('/match/:id', protect, aiLimitCheck, async (req, res, next) => {
    try {
        const customApiKey = req.user.getDecryptedApiKey();
        const prediction = await predictMatchOutcome(req.params.id, customApiKey);
        res.json(prediction);
    } catch (err) {
        next(err);
    }
});

// @desc Get predictions for all matches inside a tournament
// @route GET /api/v1/predictions/tournament/:id/matches
// @access Private
router.get('/tournament/:id/matches', protect, aiLimitCheck, async (req, res, next) => {
    try {
        const tournament = await Tournament.findById(req.params.id).populate('matches');
        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found' });
        }

        const matches = tournament.matches || [];
        const predictions = [];
        const customApiKey = req.user.getDecryptedApiKey();

        // Predict for each match in the tournament
        for (const match of matches) {
            try {
                const pred = await predictMatchOutcome(match._id, customApiKey);
                predictions.push(pred);
            } catch (err) {
                console.warn(`[Prediction Service Warning] Failed to predict outcome for match ${match._id}:`, err.message);
            }
        }

        res.json(predictions);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
