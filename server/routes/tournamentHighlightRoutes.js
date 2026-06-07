const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const tournamentHighlightService = require('../services/tournamentHighlightService');
const TournamentHighlight = require('../models/TournamentHighlight');
const Tournament = require('../models/Tournament');

/**
 * @route   GET /api/v1/tournaments/:id/highlights
 * @desc    Get tournament highlights (fetches cached or triggers AI generation)
 * @access  Protected
 */
router.get('/:id/highlights', protect, async (req, res, next) => {
    try {
        const tournamentId = req.params.id;
        const forceRefetch = req.query.forceRefetch === 'true';

        // Check if tournament exists
        const tournamentExists = await Tournament.exists({ _id: tournamentId });
        if (!tournamentExists) {
            return res.status(404).json({ message: 'Tournament not found.' });
        }

        const cached = await TournamentHighlight.findOne({ tournamentId });

        if (!cached || forceRefetch) {
            // Check daily request limit manually if not using custom key
            if (!req.user.hasCustomGeminiKey) {
                const startOfToday = new Date();
                startOfToday.setHours(0, 0, 0, 0);

                const resetDate = req.user.aiRequestResetDate;
                if (!resetDate || new Date(resetDate) < startOfToday) {
                    req.user.aiRequestsToday = 0;
                    req.user.aiRequestResetDate = new Date();
                }

                if (req.user.aiRequestsToday >= 20) {
                    return res.status(429).json({
                        message: "Daily AI limit reached. Connect your own Gemini API key for unlimited access."
                    });
                }

                req.user.aiRequestsToday += 1;
                await req.user.save();
            }

            const customApiKey = req.user ? req.user.getDecryptedApiKey() : null;
            const highlights = await tournamentHighlightService.generateHighlights(tournamentId, customApiKey);
            return res.status(200).json(highlights);
        }

        return res.status(200).json(cached);
    } catch (err) {
        next(err);
    }
});

/**
 * @route   GET /api/v1/tournaments/:id/highlights/export
 * @desc    Export tournament highlights as Markdown or PDF
 * @access  Protected
 */
router.get('/:id/highlights/export', protect, async (req, res, next) => {
    try {
        const tournamentId = req.params.id;
        const format = (req.query.format || 'markdown').toLowerCase();

        // Check if tournament exists
        const tournament = await Tournament.findById(tournamentId);
        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found.' });
        }

        // Fetch highlight record (we can auto-generate via fallback rules if not already cached)
        let highlight = await TournamentHighlight.findOne({ tournamentId });
        if (!highlight) {
            const customApiKey = req.user ? req.user.getDecryptedApiKey() : null;
            highlight = await tournamentHighlightService.generateHighlights(tournamentId, customApiKey);
        }

        if (format === 'markdown') {
            const mdContent = tournamentHighlightService.exportToMarkdown(highlight);
            res.setHeader('Content-Type', 'text/markdown');
            res.setHeader('Content-Disposition', `attachment; filename=tournament_${tournamentId}_highlights.md`);
            return res.status(200).send(mdContent);
        } else if (format === 'pdf') {
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `attachment; filename=tournament_${tournamentId}_highlights.pdf`);
            tournamentHighlightService.exportToPDF(highlight, res);
        } else {
            return res.status(400).json({ message: 'Invalid export format. Supported formats: pdf, markdown.' });
        }
    } catch (err) {
        next(err);
    }
});

module.exports = router;
