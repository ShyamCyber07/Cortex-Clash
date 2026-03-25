const express = require('express');
const router = express.Router();
const AIPerformance = require('../models/AIPerformance');
const { protect, admin } = require('../middleware/authMiddleware');




router.get('/metrics', protect, admin, async (req, res, next) => {
    try {
        const historyLimit = 100;
        const recentPerformances = await AIPerformance.find({})
            .sort({ createdAt: -1 })
            .limit(historyLimit);

        if (recentPerformances.length === 0) {
            return res.json({
                totalAnalyzed: 0,
                accuracy: 0,
                avgBrierScore: 0,
                avgConfidence: 0,
                history: []
            });
        }

        let correctPredictions = 0;
        let totalBrierScore = 0;
        let totalWinProbability = 0;

        recentPerformances.forEach(p => {
            if (p.isCorrect) correctPredictions++;
            totalBrierScore += p.brierScore;
            totalWinProbability += p.winProbability;
        });

        const totalAnalyzed = recentPerformances.length;
        const accuracy = (correctPredictions / totalAnalyzed) * 100;
        const avgBrierScore = totalBrierScore / totalAnalyzed;
        const avgConfidence = (totalWinProbability / totalAnalyzed) * 100;

        res.json({
            totalAnalyzed,
            accuracy: accuracy.toFixed(2),
            avgBrierScore: avgBrierScore.toFixed(4),
            avgConfidence: avgConfidence.toFixed(2),
            history: recentPerformances
        });

    } catch (err) {
        console.error(`[AI ROUTES] Error fetching metrics: ${err.message}`);
        next(err);
    }
});

// POST /api/v1/ai/chat
router.post('/chat', async (req, res, next) => {
    try {
        const { message } = req.body;
        if (!message) {
            return res.status(400).json({ reply: "I need a message to process." });
        }

        const lowerMsg = message.toLowerCase();
        let reply = "I'm a little unsure about that. Try asking me about 'teams', 'tournaments', or 'register' instead.";

        if (lowerMsg.includes('team')) {
            reply = "To manage teams, navigate to the Team Dashboard on the sidebar. You can create a new team to become a Captain, or join an existing team via an invite code.";
        } else if (lowerMsg.includes('tournament')) {
            reply = "Tournaments are the prime events within Cortex Clash! Visit the Tournaments tab to join upcoming events or view match details. Only organizers and admins can create new tournaments.";
        } else if (lowerMsg.includes('register') || lowerMsg.includes('signup')) {
            reply = "Ready to join the arena? Navigate to the Sign Up page. Provide a unique username, your email, and a secure password.";
        }

        // Add a slight delay to simulate processing, improving UI feel
        setTimeout(() => {
            res.json({ reply });
        }, 600);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
