const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const User = require('../models/User');
const { redlock } = require('../config/lock');
const { injectChaos } = require('../utils/chaos');





const advanceTournamentBracket = async (matchId) => {
    try {
        const match = await Match.findById(matchId);
        if (!match || !match.tournament) return;

        
        let lock;
        try {
            lock = await redlock.acquire([`lock:tournament:${match.tournament}`], 5000);
        } catch (lockError) {
            console.log(`[TOURNAMENT ${match.tournament}] Currently locked by another process adjusting the bracket.`);
            return;
        }

        try {
            const tournament = await Tournament.findById(match.tournament).populate('matches');
            if (!tournament) return;

            await injectChaos('Tournament: Bracket Advance', tournament._id.toString());

            
            const currentRound = match.round;
            const roundMatches = tournament.matches.filter(m => m.round === currentRound);

            
            const allCompleted = roundMatches.every(m => m.status === 'completed');
            if (!allCompleted) {
                console.log(`[TOURNAMENT ${tournament._id}] Round ${currentRound} still has pending matches.`);
                return;
            }

            console.log(`[TOURNAMENT ${tournament._id}] Round ${currentRound} is complete. Checking progression...`);

            
            if (roundMatches.length === 1) {
                console.log(`[TOURNAMENT ${tournament._id}] Final complete! Distributing rewards.`);
                await finalizeTournament(tournament, match.winner);
                return;
            }

            
            
            const sortedRoundMatches = roundMatches.sort((a, b) => a.createdAt - b.createdAt);

            const winners = sortedRoundMatches.map(m => m.winner);

            if (winners.includes(null) || winners.includes(undefined)) {
                console.error(`[TOURNAMENT ERROR] Missing winners in completed round ${currentRound}`);
                return;
            }

            const nextRound = currentRound + 1;
            const newMatches = [];
            const matchPromises = [];

            
            for (let i = 0; i < winners.length; i += 2) {
                const p1 = winners[i];
                const p2 = winners[i + 1];

                
                
                if (!p2) {
                    console.log(`[TOURNAMENT ${tournament._id}] Player ${p1} gets a bye in Round ${nextRound}`);
                    const nextRoundMatch = new Match({
                        tournament: tournament._id,
                        round: nextRound,
                        participants: [p1],
                        winner: p1, 
                        status: 'completed',
                        verificationStatus: 'verified',
                        score: 'Bye',
                        startTime: new Date(),
                        endTime: new Date()
                    });
                    newMatches.push(nextRoundMatch);
                    matchPromises.push(nextRoundMatch.save());

                    
                } else {
                    const { getPredictionForUsers } = require('../utils/mlService');
                    let mlPred = { win_probability: 0.5, confidence_score: 0.0, predicted_winner: 'p1', risk_level: 'LOW', is_fallback: true };

                    try {
                        mlPred = await getPredictionForUsers(p1, p2);
                    } catch (e) {
                        console.error(`[TOURNAMENT ${tournament._id}] ML Prediction failed during auto-advancement:`, e.message);
                    }

                    const nextRoundMatch = new Match({
                        tournament: tournament._id,
                        round: nextRound,
                        participants: [p1, p2],
                        status: 'scheduled',
                        startTime: new Date(),
                        mlPrediction: {
                            win_probability: mlPred.win_probability,
                            confidence_score: mlPred.confidence_score,
                            predicted_winner: mlPred.predicted_winner,
                            risk_level: mlPred.risk_level,
                            is_fallback: mlPred.is_fallback
                        }
                    });
                    newMatches.push(nextRoundMatch);
                    matchPromises.push(nextRoundMatch.save());
                }
            }

            const savedMatches = await Promise.all(matchPromises);
            tournament.matches.push(...savedMatches.map(m => m._id));
            await tournament.save();

            console.log(`[TOURNAMENT ${tournament._id}] Advanced to Round ${nextRound}. Created ${savedMatches.length} matches.`);

            
            const io = require('../socket').getIO();
            io.emit('tournament_update', { tournamentId: tournament._id, event: 'bracket_advanced', round: nextRound });

            
            const newlyCompletedMatches = savedMatches.filter(m => m.status === 'completed');
            if (newlyCompletedMatches.length > 0 && newMatches.length === 1) {
                
                await advanceTournamentBracket(newlyCompletedMatches[0]._id);
            }
        } finally {
            if (lock) await lock.release();
        }

    } catch (err) {
        console.error('[TOURNAMENT AUTOMATOR] Bracket advancement failed:', err);
    }
};




const finalizeTournament = async (tournament, winnerId) => {
    if (tournament.status === 'completed') return; 

    try {
        tournament.status = 'completed';
        tournament.endDate = new Date();
        await tournament.save();

        const winner = await User.findById(winnerId);
        if (winner) {
            
            const tournamentBadge = {
                name: `${tournament.name} Champion`,
                description: `Won the ${tournament.name} tournament playing ${tournament.game?.name || 'an esports title'}.`,
                icon: '👑', 
                date: new Date()
            };

            winner.badges.push(tournamentBadge);

            
            if (!winner.stats) winner.stats = {};
            winner.stats.rankPoints = (winner.stats.rankPoints || 1000) + 100;

            await winner.save();
            console.log(`[TOURNAMENT REWARDS] Distributed champion badge to ${winner.username} for ${tournament.name}`);
        }

        
        const { distributeTournamentPrize } = require('./escrowService');
        await distributeTournamentPrize(tournament._id, winnerId);

        await injectChaos('Tournament: Reward Finalization Payload', tournament._id.toString());

        
        const io = require('../socket').getIO();
        io.emit('tournament_update', { tournamentId: tournament._id, event: 'tournament_completed', winner: winnerId });

    } catch (err) {
        console.error('[TOURNAMENT AUTOMATOR] Finalization failed:', err);
    }
};

module.exports = {
    advanceTournamentBracket,
    finalizeTournament
};
