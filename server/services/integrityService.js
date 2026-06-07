const User = require('../models/User');
const Match = require('../models/Match');
const IntegrityLog = require('../models/IntegrityLog');
const { getPrediction } = require('./aiService');
const { getGameStats } = require('./rankingService');
const { invalidateIntegrityCache } = require('../utils/cache');

const SUSPICION_THRESHOLD = 50;





const analyzeMatchIntegrity = async (matchId) => {
    try {
        const match = await Match.findById(matchId)
            .populate('participants')
            .populate('winner')
            .populate({
                path: 'tournament',
                populate: { path: 'game' }
            });

        if (!match || !match.winner || match.participants.length < 2) return;

        const winner = match.winner;
        const loser = match.participants.find(p => !p._id.equals(winner._id));

        if (!loser) return; 

        
        
        
        
        

        const game = match.tournament?.game;
        const gameId = game?._id.toString();

        const wStats = getGameStats(winner, gameId);
        const lStats = getGameStats(loser, gameId);

        const prediction = await getPrediction(
            { rating: wStats.rankPoints, winRate: (wStats.wins / (wStats.matchesPlayed || 1)), id: winner._id },
            { rating: lStats.rankPoints, winRate: (lStats.wins / (lStats.matchesPlayed || 1)), id: loser._id },
            { type: game?.name }
        );

        if (!prediction) return;

        
        const applyDecay = (user) => {
            const now = new Date();
            const lastIncrease = user.integrity.lastSuspicionIncreaseAt || user.createdAt || now;
            const lastDecay = user.integrity.lastSuspicionDecayAt || lastIncrease;

            
            const daysSinceIncrease = (now - lastIncrease) / (1000 * 60 * 60 * 24);
            if (daysSinceIncrease >= 7) {
                const daysSinceDecay = (now - lastDecay) / (1000 * 60 * 60 * 24);
                const periods = Math.floor(daysSinceDecay / 7);
                if (periods > 0) {
                    let score = user.integrity.suspicionScore || 0;
                    for (let i = 0; i < periods; i++) score *= 0.95;
                    user.integrity.suspicionScore = Math.max(0, parseFloat(score.toFixed(2)));
                    user.integrity.lastSuspicionDecayAt = new Date(lastDecay.getTime() + (periods * 7 * 24 * 60 * 60 * 1000));
                }
            }
        };

        applyDecay(winner);
        applyDecay(loser);

        

        let suspicionDelta = 0;
        let reasons = [];

        
        
        const winProb = prediction.predicted_winner === 'p1' ? prediction.win_probability : (1 - prediction.win_probability);
        
        
        
        
        

        
        
        const winnerProb = prediction.win_probability;

        if (winnerProb < 0.2) {
            suspicionDelta += 20; 
            reasons.push(`Extreme Upset (Win Chance: ${(winnerProb * 100).toFixed(1)}%)`);
        } else if (winnerProb < 0.35) {
            suspicionDelta += 10; 
            reasons.push(`Moderate Upset (Win Chance: ${(winnerProb * 100).toFixed(1)}%)`);
        }

        
        
        
        
        
        
        
        
        

        
        winner.integrity.winStreak = (winner.integrity.winStreak || 0) + 1;
        loser.integrity.winStreak = 0;

        if (winner.integrity.winStreak > 10) {
            suspicionDelta += 15; 
            reasons.push(`Unnatural Win Streak (${winner.integrity.winStreak})`);
        } else if (winner.integrity.winStreak > 5 && winnerProb < 0.4) {
            
            suspicionDelta += 20;
            reasons.push(`Streak of Upsets (${winner.integrity.winStreak})`);
        }

        
        
        if (match.result && typeof match.result === 'object') {
            
            
            
        }

        

        if (suspicionDelta > 0) {
            winner.integrity.suspicionScore = (winner.integrity.suspicionScore || 0) + suspicionDelta;
            winner.integrity.lastSuspicionIncreaseAt = new Date();

            
            if (winner.integrity.suspicionScore > SUSPICION_THRESHOLD && !winner.integrity.isFlagged) {
                winner.integrity.isFlagged = true;
                winner.integrity.lastFlaggedAt = new Date();
                reasons.push('SUSPICION THRESHOLD EXCEEDED');
            }

            
            await IntegrityLog.create({
                user: winner._id,
                match: match._id,
                reason: reasons.join(', '),
                scoreDelta: suspicionDelta,
                details: {
                    winnerProb,
                    prediction,
                    winStreak: winner.integrity.winStreak
                }
            });

            await winner.save();
            await loser.save(); 

            
            invalidateIntegrityCache();

            console.log(`[INTEGRITY] Flagged analysis for ${winner.username}: +${suspicionDelta} (Total: ${winner.integrity.suspicionScore})`);
        } else {
            
            if (winnerProb > 0.7) {
                winner.integrity.suspicionScore = Math.max(0, parseFloat(((winner.integrity.suspicionScore || 0) - 2).toFixed(2)));
                
                if (winner.integrity.suspicionScore < SUSPICION_THRESHOLD && winner.integrity.isFlagged) {
                    winner.integrity.isFlagged = false;
                }
                await winner.save();
                await loser.save(); 

                invalidateIntegrityCache();
            } else {
                await winner.save(); 
                await loser.save();
            }
        }

        // Trigger anti-cheat behavior scanner if this match is part of a tournament
        if (match.tournamentId) {
            const { triggerMatchAnalysisHook } = require('./cheatDetectionService');
            await triggerMatchAnalysisHook(match._id);
        }

    } catch (err) {
        console.error(`[INTEGRITY ERROR] Failed to analyze match ${matchId}:`, err);
    }
};

module.exports = {
    analyzeMatchIntegrity
};
