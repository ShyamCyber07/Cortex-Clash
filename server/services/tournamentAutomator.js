const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const User = require('../models/User');
const { redlock } = require('../config/lock');
const { injectChaos } = require('../utils/chaos');





const advanceTournamentBracket = async (matchId) => {
    try {
        const match = await Match.findById(matchId);
        if (!match || !match.tournamentId) return;

        let lock;
        try {
            lock = await redlock.acquire([`lock:tournament:${match.tournamentId}`], 5000);
        } catch (lockError) {
            console.log(`[TOURNAMENT ${match.tournamentId}] Currently locked by another process adjusting the bracket.`);
            return;
        }

        try {
            const bracketEngine = require('./bracketEngine');
            await bracketEngine.advanceBracketNode(matchId);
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

            // Send Achievement Unlocked Notification
            const { sendNotification } = require('./notificationService');
            sendNotification({
                userId: winner._id,
                title: 'Achievement Unlocked!',
                message: `You unlocked the badge: "${tournamentBadge.name}"!`,
                type: 'achievement_unlocked',
                relatedId: tournament._id
            }).catch(err => console.error('[Achievement Notification Error]', err.message));
        }


        
        const { distributeTournamentPrize } = require('./escrowService');
        await distributeTournamentPrize(tournament._id, winnerId);

        await injectChaos('Tournament: Reward Finalization Payload', tournament._id.toString());

        
        const io = require('../socket').getIO();
        io.emit('tournament_update', { tournamentId: tournament._id, event: 'tournament_completed', winner: winnerId });
        io.emit('leaderboard_update', { type: 'tournament_completed', tournamentId: tournament._id });

    } catch (err) {
        console.error('[TOURNAMENT AUTOMATOR] Finalization failed:', err);
    }
};

module.exports = {
    advanceTournamentBracket,
    finalizeTournament
};
