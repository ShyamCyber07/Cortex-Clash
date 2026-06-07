const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Game = require('../models/Game');
const { getMonthlyEloGain, getTournamentWins } = require('../services/rankingService');

// @route   GET /api/v1/leaderboard
// @desc    Get paginated, filtered leaderboard with rankings
// @access  Public
router.get('/', async (req, res, next) => {
    try {
        const { type = 'global', gameId = 'global', search = '', page = 1, limit = 10 } = req.query;

        const parsedPage = Math.max(1, parseInt(page) || 1);
        const parsedLimit = Math.max(1, parseInt(limit) || 10);

        // 1. Build search and filter query
        let query = {};
        if (search) {
            query.username = { $regex: search, $options: 'i' };
        }

        // If gameId is specific (and not 'global'), only fetch players who have stats for that game
        if (gameId && gameId !== 'global') {
            query[`gameStats.${gameId}`] = { $exists: true };
        }

        // Fetch users matching the query
        const users = await User.find(query)
            .select('username avatar stats gameStats badges unlockedAchievements integrity')
            .lean();

        // 2. Compute metrics and mapping
        let leaderboard = users.map(user => {
            let rating = 1000;
            let wins = 0;
            let losses = 0;
            let matchesPlayed = 0;
            let streak = 0;
            let points = 0;

            const isSpecificGame = gameId && gameId !== 'global';
            
            // Resolve game-specific vs global stats
            if (isSpecificGame) {
                const gameStatsObj = user.gameStats && user.gameStats[gameId];
                if (gameStatsObj) {
                    rating = gameStatsObj.rankPoints || 1000;
                    wins = gameStatsObj.wins || 0;
                    losses = gameStatsObj.losses || 0;
                    matchesPlayed = gameStatsObj.matchesPlayed || 0;
                    streak = gameStatsObj.winStreak || 0;
                }
            } else {
                rating = user.stats?.rankPoints || 1000;
                wins = user.stats?.wins || 0;
                losses = user.stats?.losses || 0;
                matchesPlayed = user.stats?.matchesPlayed || 0;
                streak = user.integrity?.winStreak || 0;
            }

            const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;
            const achievementsCount = user.unlockedAchievements?.length || user.badges?.length || 0;
            const tournamentWins = getTournamentWins(user);
            const eloGain = getMonthlyEloGain(user);

            // Assign points based on leaderboard type
            if (type === 'global') {
                points = rating;
            } else if (type === 'tournament') {
                points = tournamentWins;
            } else if (type === 'monthly') {
                points = eloGain;
            } else if (type === 'streak') {
                points = streak;
            }

            return {
                _id: user._id,
                username: user.username,
                avatar: user.avatar,
                rating,
                wins,
                losses,
                matchesPlayed,
                winRate,
                streak,
                achievementsCount,
                badges: user.badges || [],
                points,
                tournamentWins,
                eloGain
            };
        });

        // 3. Sort leaderboard
        leaderboard.sort((a, b) => {
            // Sort by points descending
            if (b.points !== a.points) {
                return b.points - a.points;
            }
            // Secondary sort: ELO rating descending
            if (b.rating !== a.rating) {
                return b.rating - a.rating;
            }
            // Tertiary sort: Win rate descending
            if (b.winRate !== a.winRate) {
                return b.winRate - a.winRate;
            }
            // Alphabetical fallback
            return a.username.localeCompare(b.username);
        });

        // 4. Assign ranks (1-indexed based on absolute sorted array position)
        leaderboard = leaderboard.map((player, index) => ({
            ...player,
            rank: index + 1
        }));

        // 5. Paginate
        const total = leaderboard.length;
        const totalPages = Math.ceil(total / parsedLimit);
        const paginatedLeaderboard = leaderboard.slice((parsedPage - 1) * parsedLimit, parsedPage * parsedLimit);

        res.json({
            leaderboard: paginatedLeaderboard,
            pagination: {
                total,
                page: parsedPage,
                limit: parsedLimit,
                totalPages
            }
        });

    } catch (err) {
        next(err);
    }
});

// @route   GET /api/v1/leaderboard/:gameId
// @desc    Get legacy top 100 game-specific leaderboard
// @access  Public
router.get('/:gameId', async (req, res, next) => {
    try {
        const { gameId } = req.params;
        const game = await Game.findById(gameId);

        if (!game) {
            return res.status(404).json({ message: 'Game not found' });
        }

        const users = await User.find({
            [`gameStats.${gameId}`]: { $exists: true }
        }).select('username avatar stats gameStats badges unlockedAchievements integrity').lean();

        let leaderboard = users.map(user => {
            const gameStatsObj = user.gameStats && user.gameStats[gameId];
            const rating = gameStatsObj?.rankPoints || 1000;
            const wins = gameStatsObj?.wins || 0;
            const losses = gameStatsObj?.losses || 0;
            const matchesPlayed = gameStatsObj?.matchesPlayed || 0;
            const winRate = matchesPlayed > 0 ? Math.round((wins / matchesPlayed) * 100) : 0;
            
            return {
                _id: user._id,
                username: user.username,
                avatar: user.avatar,
                rating,
                wins,
                losses,
                matchesPlayed,
                winRate,
                badges: user.badges || [],
                achievementsCount: user.unlockedAchievements?.length || user.badges?.length || 0,
                streak: gameStatsObj?.winStreak || 0
            };
        });

        leaderboard.sort((a, b) => b.rating - a.rating);
        leaderboard = leaderboard.slice(0, 100).map((player, index) => ({
            ...player,
            rank: index + 1
        }));

        res.json({
            gameName: game.name,
            leaderboard
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
