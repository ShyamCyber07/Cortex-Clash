const express = require('express');
const router = express.Router();
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const { protect, organizer } = require('../middleware/authMiddleware');
const { updateRankings, getGameStats } = require('../services/rankingService');
const { getPrediction, recordMatchPredictionResult } = require('../services/aiService');
const AuditLog = require('../models/AuditLog');
const { integrityQueue, aiMetricsQueue, tournamentQueue, matchAnalysisQueue } = require('../config/queue');




router.get('/:id', async (req, res, next) => {
    try {
        const match = await Match.findById(req.params.id)
            .populate('participants', 'username avatar stats')
            .populate('winner', 'username')
            .populate({
                path: 'tournament',
                select: 'name game',
                populate: { path: 'game' }
            });

        if (!match) return res.status(404).json({ message: 'Match not found' });

        let responseObj = match.toJSON();

        
        if (responseObj.mlPrediction) {
            responseObj = {
                ...responseObj,
                win_probability: responseObj.mlPrediction.win_probability,
                confidence_score: responseObj.mlPrediction.confidence_score,
                predicted_winner: responseObj.mlPrediction.predicted_winner,
                risk_level: responseObj.mlPrediction.risk_level,
                is_fallback: responseObj.mlPrediction.is_fallback
            };
        }

        res.json(responseObj);
    } catch (err) {
        next(err);
    }
});




router.get('/:id/prediction', async (req, res, next) => {
    try {
        const match = await Match.findById(req.params.id)
            .populate('participants')
            .populate({
                path: 'tournament',
                populate: { path: 'game' }
            });

        if (!match) return res.status(404).json({ message: 'Match not found' });

        
        if (match.participants.length < 2) {
            return res.status(400).json({ message: 'Not enough players for prediction' });
        }

        const p1 = match.participants[0];
        const p2 = match.participants[1];
        const game = match.tournament?.game;

        if (!game) return res.status(400).json({ message: 'Game data not found' });

        const gameId = game._id.toString();

        if (match.mlPrediction && match.mlPrediction.win_probability !== undefined) {
            return res.json(match.mlPrediction);
        }

        const p1Stats = getGameStats(p1, gameId);
        const p2Stats = getGameStats(p2, gameId);

        const p1WinRate = (p1Stats.wins / (p1Stats.matchesPlayed || 1));
        const p2WinRate = (p2Stats.wins / (p2Stats.matchesPlayed || 1));

        
        const { getMLPredictionRaw } = require('../utils/mlService');
        const prediction = await getMLPredictionRaw(
            p1Stats.rankPoints || 1000,
            p2Stats.rankPoints || 1000,
            p1WinRate,
            p2WinRate
        );

        if (!prediction) {
            return res.status(500).json({ message: 'Prediction unresolvable' });
        }

        const predictionData = {
            win_probability: prediction.win_probability,
            confidence_score: prediction.confidence_score,
            predicted_winner: prediction.predicted_winner,
            risk_level: prediction.risk_level,
            is_fallback: prediction.is_fallback,
            playerA: { id: p1._id, winRate: p1WinRate, rating: p1Stats.rankPoints },
            playerB: { id: p2._id, winRate: p2WinRate, rating: p2Stats.rankPoints }
        };

        
        match.mlPrediction = predictionData;
        await match.save();

        
        if (req.user) {
            await AuditLog.create({
                user: req.user._id,
                action: 'MATCH_PREDICTION',
                resourceType: 'Match',
                resourceId: match._id,
                details: { prediction: predictionData },
                ip: req.ip
            });
        }

        res.json(predictionData);

    } catch (err) {
        console.error(`[PREDICTION ERROR] ${err.message}`);
        next(err);
    }
});


const { validateMatchResult } = require('../services/matchValidationService');




router.post('/:id/result', protect, async (req, res, next) => {
    try {
        const { winnerId } = req.body;

        const match = await Match.findById(req.params.id);
        if (!match) {
            return res.status(404).json({ message: 'Match not found' });
        }

        const teamAId = match.teamA ? match.teamA.toString() : null;
        const teamBId = match.teamB ? match.teamB.toString() : null;

        if (winnerId !== teamAId && winnerId !== teamBId) {
            return res.status(400).json({ message: 'winner must be teamA or teamB' });
        }

        match.status = 'completed';
        match.winner = winnerId;
        match.endTime = new Date();

        await match.save();

        // 1. Refresh rankings (both queue and synchronous local execution for safety/dev)
        try {
            await updateRankings(match._id);
            const { _runRankingsUpdate } = require('../services/rankingService');
            await _runRankingsUpdate(match._id);
        } catch (rankErr) {
            console.error('[MATCH RESULT] Failed to update rankings:', rankErr.message);
        }

        // 2. Advance tournament bracket
        try {
            const { advanceTournamentBracket } = require('../services/tournamentAutomator');
            await advanceTournamentBracket(match._id);
        } catch (bracketErr) {
            console.error('[MATCH RESULT] Failed to advance bracket:', bracketErr.message);
        }

        // Add additional background queue tasks
        try {
            await integrityQueue.add('analyze-match', { matchId: match._id });
            await aiMetricsQueue.add('record-prediction', { matchId: match._id });
            await matchAnalysisQueue.add('analyze-match-performance', { matchId: match._id });
        } catch (queueErr) {
            console.error('[MATCH RESULT] Failed to add integrity/prediction queue jobs:', queueErr.message);
        }

        // 3. Notify connected users via Socket.io
        const io = require('../socket').getIO();
        io.to(`match_${match._id}`).emit('match_update', match);
        io.emit('tournament_update', { tournamentId: match.tournamentId || match.tournament, matchId: match._id });
        io.emit('leaderboard_update', { type: 'match_ended', matchId: match._id });

        // Notify each participant their stats changed
        const updatedMatch = await Match.findById(match._id).populate('participants', '_id');
        if (updatedMatch?.participants) {
            for (const p of updatedMatch.participants) {
                io.emit('user_stats_update', { userId: p._id.toString() });
            }
        }

        res.status(200).json(match);
    } catch (err) {
        next(err);
    }
});




router.post('/:id/confirm', protect, async (req, res, next) => {
    const io = require('../socket').getIO();
    console.log(`[MATCH] Confirmation attempt for ${req.params.id} by ${req.user.username}`);

    try {
        const match = await Match.findById(req.params.id);
        if (!match) return res.status(404).json({ message: 'Match not found' });

        if (match.verificationStatus === 'verified' || match.status === 'completed') {
            return res.status(200).json(match); 
        }

        if (match.verificationStatus !== 'pending') {
            return res.status(400).json({ message: 'Match is not pending confirmation' });
        }

        
        const isOpponent = match.participants.includes(req.user._id) && String(match.submittedBy) !== String(req.user._id);
        const isOrganizer = req.user.role === 'organizer' || req.user.role === 'admin';

        if (!isOpponent && !isOrganizer) {
            console.warn(`[MATCH] Unauthorized confirmation attempt for ${req.params.id}`);
            return res.status(401).json({ message: 'Not authorized to confirm this result' });
        }

        match.verificationStatus = 'verified';
        match.status = 'completed';
        match.endTime = new Date();

        const AuditLog = require('../models/AuditLog');

        await match.save();

        // 1. Refresh rankings (both queue and synchronous local execution for safety/dev)
        try {
            await updateRankings(match._id);
            const { _runRankingsUpdate } = require('../services/rankingService');
            await _runRankingsUpdate(match._id);
        } catch (rankErr) {
            console.error('[MATCH CONFIRM] Failed to update rankings:', rankErr.message);
        }

        // 2. Advance tournament bracket
        try {
            const { advanceTournamentBracket } = require('../services/tournamentAutomator');
            await advanceTournamentBracket(match._id);
        } catch (bracketErr) {
            console.error('[MATCH CONFIRM] Failed to advance bracket:', bracketErr.message);
        }

        // Add additional background queue tasks
        try {
            await integrityQueue.add('analyze-match', { matchId: match._id });
            await aiMetricsQueue.add('record-prediction', { matchId: match._id });
            await tournamentQueue.add('advance-bracket', { matchId: match._id });
            await matchAnalysisQueue.add('analyze-match-performance', { matchId: match._id });
        } catch (queueErr) {
            console.error('[MATCH CONFIRM] Failed to add background queue jobs:', queueErr.message);
        }

        console.log(`[MATCH] Match ${match._id} verified and completed`);

        
        await AuditLog.create({
            user: req.user._id,
            action: 'MATCH_CONFIRMATION',
            resourceType: 'Match',
            resourceId: match._id,
            ip: req.ip
        });

        io.to(`match_${match._id}`).emit('match_update', match);
        io.emit('tournament_update', { tournamentId: match.tournamentId || match.tournament, matchId: match._id });
        io.emit('leaderboard_update', { type: 'match_ended', matchId: match._id });

        // Notify each participant their stats changed
        const updatedMatch = await Match.findById(match._id).populate('participants', '_id');
        if (updatedMatch?.participants) {
            for (const p of updatedMatch.participants) {
                io.emit('user_stats_update', { userId: p._id.toString() });
            }
        }

        res.json(match);
    } catch (err) {
        console.error(`[MATCH] Error in confirmation: ${err.message}`);
        next(err);
    }
});




router.post('/:id/dispute', protect, async (req, res, next) => {
    const io = require('../socket').getIO();
    try {
        const match = await Match.findById(req.params.id);
        if (!match) return res.status(404).json({ message: 'Match not found' });

        match.verificationStatus = 'disputed';
        match.status = 'disputed';
        await match.save();

        io.to(`match_${match._id}`).emit('match_update', match);

        res.json(match);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
