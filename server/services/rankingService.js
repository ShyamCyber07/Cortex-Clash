const User = require('../models/User');
const Match = require('../models/Match');
const Season = require('../models/Season');
const RankingLedger = require('../models/RankingLedger');
const { injectChaos } = require('../utils/chaos');
const config = require('../config');
const { rankingQueue } = require('../config/queue');

const BASE_K_FACTOR = 32;

const getGameStats = (user, gameId) => {
    
    const stats = user.gameStats?.get(gameId.toString()) || {
        rankPoints: 1000,
        wins: 0,
        losses: 0,
        matchesPlayed: 0
    };
    return stats;
};

const _runRankingsUpdate = async (matchId) => {
    
    const match = await Match.findById(matchId)
        .populate('participants')
        .populate('winner')
        .populate({
            path: 'tournament',
            populate: { path: 'game season' } 
        });

    if (!match || !match.tournament?.game) return;

    
    let seasonId = match.tournament.season?._id;
    if (!seasonId) {
        const activeSeason = await Season.findOne({ isActive: true });
        seasonId = activeSeason?._id;
    }

    const game = match.tournament.game;
    const participants = match.participants;

    
    if (participants.length < 2) return;

    

    
    if (game.scoringType === 'points-based' && participants.length > 2) {
        await processMultiplayerRanking(match, game, participants, seasonId);
    }
    
    else {
        await processDuelRanking(match, game, participants, seasonId);
    }

    try {
        const socket = require('../socket');
        socket.getIO().emit('leaderboard_update', { type: 'match_ended', matchId });
    } catch (err) {
        // Safe to ignore if socket is not initialized (e.g. background worker)
    }
};

const updateRankings = async (matchId) => {
    
    await rankingQueue.add('rank-update', { matchId });
    console.log(`[BULLMQ] Dispatched match ${matchId} to rankingQueue`);
};


const processDuelRanking = async (match, game, participants, seasonId) => {
    const winner = participants.find(p => p._id.equals(match.winner._id));
    const loser = participants.find(p => !p._id.equals(match.winner._id));

    if (!winner || !loser) return;

    
    try {
        await RankingLedger.create([
            { user: winner._id, match: match._id },
            { user: loser._id, match: match._id }
        ]);
    } catch (err) {
        if (err.code === 11000) {
            console.warn(`[RANKING] Idempotency block hit: Match ${match._id} ratings already processed.`);
            return;
        }
        throw err;
    }

    
    
    const gameId = game._id.toString();
    const wGameStats = getGameStats(winner, gameId);
    const lGameStats = getGameStats(loser, gameId);

    const Ra = wGameStats.rankPoints;
    const Rb = lGameStats.rankPoints;

    await injectChaos('Ranking: Elo Duel', match._id.toString());

    
    let kMultiplier = 1;

    if (game.scoringType === 'round-based' && match.result?.scores) {
        
        
        const wScore = match.result.scores[winner._id] || 0;
        const lScore = match.result.scores[loser._id] || 0;
        const diff = Math.abs(wScore - lScore);

        
        kMultiplier = 1 + (diff / 26); 
    }

    const currentK = BASE_K_FACTOR * kMultiplier;

    
    let Ea, Eb;

    try {
        const axios = require('axios');
        
        const p1WinRate = wGameStats.wins / (wGameStats.matchesPlayed || 1);
        const p2WinRate = lGameStats.wins / (lGameStats.matchesPlayed || 1);

        const response = await axios.post(config.mlServiceUrl, {
            p1_rating: Ra,
            p2_rating: Rb,
            p1_win_rate: p1WinRate,
            p2_win_rate: p2WinRate
        }, { timeout: 1000 }); 

        if (response.data) {
            Ea = response.data.win_probability;
            Eb = 1 - Ea;
            console.log(`[ML PREDICTION] P1 Win Prob: ${Ea.toFixed(2)} vs Actual: ${Sa}`);
        }
    } catch (error) {
        
        console.warn("[ML SERVICE] Unavailable, using standard Elo");
        Ea = 1 / (1 + Math.pow(10, (Rb - Ra) / 400));
        Eb = 1 / (1 + Math.pow(10, (Ra - Rb) / 400));
    }

    
    if (Ea === undefined) {
        Ea = 1 / (1 + Math.pow(10, (Rb - Ra) / 400));
        Eb = 1 / (1 + Math.pow(10, (Ra - Rb) / 400));
    }

    
    const Sa = 1;
    const Sb = 0;

    const deltaA = Math.round(currentK * (Sa - Ea));
    const deltaB = Math.round(currentK * (Sb - Eb));

    const newRa = Ra + deltaA;
    const newRb = Rb + deltaB;

    
    updateUserStats(winner, gameId, newRa, true, deltaA, seasonId);

    
    updateUserStats(loser, gameId, newRb, false, deltaB, seasonId);

    await winner.save();
    await loser.save();
};


const processMultiplayerRanking = async (match, game, participants, seasonId) => {
    
    

    const gameId = game._id.toString();
    const totalPlayers = participants.length;

    for (const participant of participants) {
        
        try {
            await RankingLedger.create({ user: participant._id, match: match._id });
        } catch (err) {
            if (err.code === 11000) {
                continue; 
            }
            throw err;
        }

        await injectChaos('Ranking: BR Placement', match._id.toString());

        const pStats = getGameStats(participant, gameId);
        const currentRating = pStats.rankPoints;

        
        const pResult = match.result?.scores?.[participant._id] || {};
        const rank = pResult.rank || totalPlayers; 

        
        
        const actualScore = totalPlayers > 1 ? (totalPlayers - rank) / (totalPlayers - 1) : 1;

        
        
        
        
        const avgLobbyElo = participants.reduce((acc, p) => acc + (getGameStats(p, gameId).rankPoints), 0) / totalPlayers;

        const expectedScore = 1 / (1 + Math.pow(10, (avgLobbyElo - currentRating) / 400));

        
        
        const BR_K_FACTOR = 40;

        const delta = Math.round(BR_K_FACTOR * (actualScore - expectedScore));

        const newRating = currentRating + delta;
        const isWin = rank === 1; 

        updateUserStats(participant, gameId, newRating, isWin, delta, seasonId);
        await participant.save();
    }
};


const updateUserStats = (user, gameId, newRank, isWin, delta, seasonId) => {
    
    const existingGameStats = user.gameStats?.get(gameId) || {
        rankPoints: 1000, wins: 0, losses: 0, matchesPlayed: 0, winStreak: 0
    };

    existingGameStats.rankPoints = newRank;
    existingGameStats.matchesPlayed += 1;
    if (isWin) {
        existingGameStats.wins += 1;
        existingGameStats.winStreak = (existingGameStats.winStreak || 0) + 1;
    } else {
        existingGameStats.losses += 1;
        existingGameStats.winStreak = 0;
    }

    if (!user.gameStats) user.gameStats = new Map();
    user.gameStats.set(gameId, existingGameStats);

    
    if (seasonId) {
        const sId = seasonId.toString();
        
        
        
        

        let seasonData = user.seasonStats?.get(sId) || {};
        let sGameStats = seasonData[gameId] || {
            rankPoints: 1000, wins: 0, losses: 0, matchesPlayed: 0, winStreak: 0
        };

        
        sGameStats.rankPoints = (sGameStats.rankPoints || 1000) + delta;
        sGameStats.matchesPlayed = (sGameStats.matchesPlayed || 0) + 1;
        if (isWin) {
            sGameStats.wins = (sGameStats.wins || 0) + 1;
            sGameStats.winStreak = (sGameStats.winStreak || 0) + 1;
        } else {
            sGameStats.losses = (sGameStats.losses || 0) + 1;
            sGameStats.winStreak = 0;
        }

        seasonData[gameId] = sGameStats;

        if (!user.seasonStats) user.seasonStats = new Map();
        user.seasonStats.set(sId, seasonData);
        user.markModified('seasonStats');
    }

    
    user.stats.rankPoints += delta;
    user.stats.matchesPlayed += 1;
    if (isWin) user.stats.wins += 1;
    else user.stats.losses += 1;

    user.stats.eloHistory.push({ rating: user.stats.rankPoints });
    user.stats.consistency = Math.round((user.stats.wins / user.stats.matchesPlayed) * 100);

    user.markModified('gameStats');
};

const getMonthlyEloGain = (user) => {
    if (!user.stats) return 0;
    const currentElo = user.stats.rankPoints || 1000;
    const history = user.stats.eloHistory || [];
    if (history.length === 0) return 0;

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const priorEntries = history.filter(h => new Date(h.date) < startOfMonth);
    if (priorEntries.length > 0) {
        priorEntries.sort((a, b) => new Date(b.date) - new Date(a.date));
        return currentElo - priorEntries[0].rating;
    }

    const currentMonthEntries = [...history].sort((a, b) => new Date(a.date) - new Date(b.date));
    const firstEloOfThisMonth = currentMonthEntries[0].rating || 1000;
    return currentElo - firstEloOfThisMonth;
};

const getTournamentWins = (user) => {
    if (!user.badges || user.badges.length === 0) return 0;
    return user.badges.filter(badge => {
        const name = (badge.name || '').toLowerCase();
        return name.includes('champion') && !name.includes('elite champion');
    }).length;
};

module.exports = { updateRankings, _runRankingsUpdate, getGameStats, getMonthlyEloGain, getTournamentWins };
