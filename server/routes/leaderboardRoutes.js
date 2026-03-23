const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Game = require('../models/Game');




router.get('/', async (req, res, next) => {
    try {
        const users = await User.find()
            .sort({ 'stats.rankPoints': -1 })
            .limit(100)
            .select('username avatar stats');

        const leaderboard = users.map((user, index) => ({
            rank: index + 1,
            _id: user._id,
            username: user.username,
            avatar: user.avatar,
            rating: user.stats.rankPoints,
            wins: user.stats.wins,
            losses: user.stats.losses,
            matchesPlayed: user.stats.matchesPlayed,
            winRate: user.stats.matchesPlayed > 0
                ? Math.round((user.stats.wins / user.stats.matchesPlayed) * 100)
                : 0
        }));

        res.json(leaderboard);
    } catch (err) {
        next(err);
    }
});




router.get('/:gameId', async (req, res, next) => {
    try {
        const { gameId } = req.params;
        const game = await Game.findById(gameId);

        if (!game) {
            return res.status(404).json({ message: 'Game not found' });
        }

        
        
        
        
        const users = await User.find({
            [`gameStats.${gameId}`]: { $exists: true }
        }).lean(); 

        
        
        

        const leaderboard = users
            .map(user => {
                const stats = user.gameStats[gameId];
                return {
                    _id: user._id,
                    username: user.username,
                    avatar: user.avatar,
                    rating: stats.rankPoints || 1000,
                    wins: stats.wins || 0,
                    losses: stats.losses || 0,
                    matchesPlayed: stats.matchesPlayed || 0,
                    winRate: (stats.matchesPlayed || 0) > 0
                        ? Math.round((stats.wins / stats.matchesPlayed) * 100)
                        : 0
                };
            })
            .sort((a, b) => b.rating - a.rating)
            .slice(0, 100) 
            .map((entry, index) => ({ ...entry, rank: index + 1 }));

        res.json({
            gameName: game.name,
            leaderboard
        });

    } catch (err) {
        next(err);
    }
});

module.exports = router;
