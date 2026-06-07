const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const Game = require('../models/Game');
const AIPrediction = require('../models/AIPrediction');
const MatchAnalysis = require('../models/MatchAnalysis');
const AIPerformance = require('../models/AIPerformance');
const Chat = require('../models/Chat');
const AIAssistantChat = require('../models/AIAssistantChat');
const { protect, admin } = require('../middleware/authMiddleware');

// Helper to fill in date ranges with zero counts if empty, for clean Recharts display
function fillDailyGaps(startDate, endDate, dataMapList) {
    const dates = [];
    let current = new Date(startDate);
    const end = new Date(endDate);
    
    while (current <= end) {
        const dateStr = current.toISOString().split('T')[0];
        dates.push(dateStr);
        current.setDate(current.getDate() + 1);
    }
    
    return dates.map(d => {
        const item = { date: d };
        dataMapList.forEach(src => {
            item[src.key] = src.map.get(d) || 0;
        });
        return item;
    });
}

// GET /api/v1/analytics/admin/summary
router.get('/summary', protect, admin, async (req, res, next) => {
    try {
        const { startDate: qStart, endDate: qEnd, gameId } = req.query;
        
        // Parse dates: default to last 30 days
        let endDate = qEnd ? new Date(qEnd) : new Date();
        let startDate = qStart ? new Date(qStart) : new Date();
        if (!qStart) {
            startDate.setDate(endDate.getDate() - 30);
        }
        
        // Normalize date bounds to cover entire days
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);

        // --- 1. USER METRICS ---
        const totalUsers = await User.countDocuments({ role: { $ne: 'admin' } });
        
        // Active Users: unique users in matches, chats, or registration updates in range
        const activeMatchPlayers = await Match.distinct('participants', {
            createdAt: { $gte: startDate, $lte: endDate }
        });
        const activeChatters = await Chat.distinct('userId', {
            updatedAt: { $gte: startDate, $lte: endDate }
        });
        
        // Merge lists and find size
        const activeUsersSet = new Set([
            ...activeMatchPlayers.map(id => id.toString()),
            ...activeChatters.map(id => id.toString())
        ]);
        const activeUsers = activeUsersSet.size;

        // --- 2. TOURNAMENTS & MATCHES ---
        const tournamentQuery = { createdAt: { $gte: startDate, $lte: endDate } };
        if (gameId) tournamentQuery.game = gameId;
        
        const tournamentsList = await Tournament.find(tournamentQuery).populate('game', 'name');
        const totalTournaments = tournamentsList.length;
        
        const tournamentsByStatus = { upcoming: 0, ongoing: 0, completed: 0 };
        const tournamentsByGame = {};
        
        tournamentsList.forEach(t => {
            tournamentsByStatus[t.status] = (tournamentsByStatus[t.status] || 0) + 1;
            const gName = t.game?.name || 'Unknown';
            tournamentsByGame[gName] = (tournamentsByGame[gName] || 0) + 1;
        });

        // Matches Query
        const matchQuery = { createdAt: { $gte: startDate, $lte: endDate } };
        if (gameId) {
            // Find tournaments of that game to filter matches
            const tIds = tournamentsList.map(t => t._id);
            matchQuery.tournamentId = { $in: tIds };
        }
        
        const matchesList = await Match.find(matchQuery);
        const totalMatches = matchesList.length;
        
        const matchesByStatus = { pending: 0, ongoing: 0, completed: 0 };
        matchesList.forEach(m => {
            matchesByStatus[m.status] = (matchesByStatus[m.status] || 0) + 1;
        });

        // --- 3. WIN/LOSS STATISTICS ---
        const userStats = await User.aggregate([
            { $match: { role: { $ne: 'admin' } } },
            { $group: {
                _id: null,
                totalWins: { $sum: '$stats.wins' },
                totalLosses: { $sum: '$stats.losses' }
            }}
        ]);
        const winLoss = userStats[0] || { totalWins: 0, totalLosses: 0 };

        // --- 4. AI USAGE STATISTICS ---
        // Support Chat queries
        const totalChats = await Chat.countDocuments({ updatedAt: { $gte: startDate, $lte: endDate } });
        
        // Sum total user messages
        const chatMsgs = await Chat.aggregate([
            { $match: { updatedAt: { $gte: startDate, $lte: endDate } } },
            { $project: {
                userMsgsCount: {
                    $size: {
                        $filter: {
                            input: "$messages",
                            as: "msg",
                            cond: { $eq: ["$$msg.role", "user"] }
                        }
                    }
                }
            }},
            { $group: { _id: null, total: { $sum: "$userMsgsCount" } } }
        ]);
        const chatbotMessages = chatMsgs[0]?.total || 0;

        // AIAssistantChat queries
        const totalAssistantChats = await AIAssistantChat.countDocuments({ updatedAt: { $gte: startDate, $lte: endDate } });
        const assistantMsgs = await AIAssistantChat.aggregate([
            { $match: { updatedAt: { $gte: startDate, $lte: endDate } } },
            { $project: {
                userMsgsCount: {
                    $size: {
                        $filter: {
                            input: "$messages",
                            as: "msg",
                            cond: { $eq: ["$$msg.role", "user"] }
                        }
                    }
                }
            }},
            { $group: { _id: null, total: { $sum: "$userMsgsCount" } } }
        ]);
        const assistantMessages = assistantMsgs[0]?.total || 0;

        // Predictions
        const matchPredictions = await AIPrediction.countDocuments({
            targetType: 'match',
            createdAt: { $gte: startDate, $lte: endDate }
        });
        const tournamentPredictions = await AIPrediction.countDocuments({
            targetType: 'tournament',
            createdAt: { $gte: startDate, $lte: endDate }
        });

        // Match Analyses
        const totalMatchAnalyses = await MatchAnalysis.countDocuments({
            createdAt: { $gte: startDate, $lte: endDate }
        });

        // BYOK Telemetries
        const customKeyUsers = await User.countDocuments({ hasCustomGeminiKey: true });
        const platformKeyUsers = await User.countDocuments({ hasCustomGeminiKey: false, role: { $ne: 'admin' } });

        const customUserIds = await User.find({ hasCustomGeminiKey: true }).distinct('_id');

        // Platform vs Custom Chat messages
        const platformChatMessages = await Chat.aggregate([
            { $match: { userId: { $nin: customUserIds }, updatedAt: { $gte: startDate, $lte: endDate } } },
            { $project: {
                userMsgsCount: {
                    $size: {
                        $filter: {
                            input: "$messages",
                            as: "msg",
                            cond: { $eq: ["$$msg.role", "user"] }
                        }
                    }
                }
            }},
            { $group: { _id: null, total: { $sum: "$userMsgsCount" } } }
        ]);
        const platformChatbotMessages = platformChatMessages[0]?.total || 0;

        const platformAssistantChatMessages = await AIAssistantChat.aggregate([
            { $match: { userId: { $nin: customUserIds }, updatedAt: { $gte: startDate, $lte: endDate } } },
            { $project: {
                userMsgsCount: {
                    $size: {
                        $filter: {
                            input: "$messages",
                            as: "msg",
                            cond: { $eq: ["$$msg.role", "user"] }
                        }
                    }
                }
            }},
            { $group: { _id: null, total: { $sum: "$userMsgsCount" } } }
        ]);
        const platformAssistantMessages = platformAssistantChatMessages[0]?.total || 0;

        // Custom chat messages
        const customChatbotMessages = chatbotMessages - platformChatbotMessages;
        const customAssistantMessages = assistantMessages - platformAssistantMessages;

        const platformMatchAnalyses = await MatchAnalysis.countDocuments({
            playerId: { $nin: customUserIds },
            createdAt: { $gte: startDate, $lte: endDate }
        });
        const customMatchAnalyses = totalMatchAnalyses - platformMatchAnalyses;

        // Apportion predictions based on user ratio
        const totalPreds = matchPredictions + tournamentPredictions;
        const ratio = (platformKeyUsers + customKeyUsers) > 0 ? platformKeyUsers / (platformKeyUsers + customKeyUsers) : 1;
        const platformPredictions = Math.round(totalPreds * ratio);
        const customPredictions = totalPreds - platformPredictions;

        const platformAiQueries = platformChatbotMessages + platformAssistantMessages + platformMatchAnalyses + platformPredictions;
        const customAiQueries = customChatbotMessages + customAssistantMessages + customMatchAnalyses + customPredictions;

        const estimatedCost = (platformAiQueries * 0.000075).toFixed(4);

        // ELO Accuracy
        const recentEloRuns = await AIPerformance.find({
            createdAt: { $gte: startDate, $lte: endDate }
        });
        const eloPredictionsCount = recentEloRuns.length;
        const correctEloCount = recentEloRuns.filter(p => p.isCorrect).length;
        const eloAccuracy = eloPredictionsCount > 0 ? ((correctEloCount / eloPredictionsCount) * 100).toFixed(1) : '0.0';

        // --- 5. TIMELINE DATA (CHARTS) ---
        // User registrations
        const regGrowth = await User.aggregate([
            { $match: { createdAt: { $gte: startDate, $lte: endDate }, role: { $ne: 'admin' } } },
            { $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                count: { $sum: 1 }
            }}
        ]);

        // Chat messages by day
        const chatByDay = await Chat.aggregate([
            { $match: { updatedAt: { $gte: startDate, $lte: endDate } } },
            { $unwind: "$messages" },
            { $match: { "messages.role": "user", "messages.timestamp": { $gte: startDate, $lte: endDate } } },
            { $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$messages.timestamp" } },
                count: { $sum: 1 }
            }}
        ]);

        // Predictions by day
        const predByDay = await AIPrediction.aggregate([
            { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
            { $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                count: { $sum: 1 }
            }}
        ]);

        // Convert lists to map
        const regMap = new Map(regGrowth.map(r => [r._id, r.count]));
        const chatMap = new Map(chatByDay.map(c => [c._id, c.count]));
        const predMap = new Map(predByDay.map(p => [p._id, p.count]));

        const timeline = fillDailyGaps(startDate, endDate, [
            { key: 'registrations', map: regMap },
            { key: 'chatbot', map: chatMap },
            { key: 'predictions', map: predMap }
        ]);

        res.json({
            kpi: {
                totalUsers,
                activeUsers,
                totalTournaments,
                totalMatches,
                totalAIQueries: chatbotMessages + assistantMessages + matchPredictions + tournamentPredictions + totalMatchAnalyses,
                customKeyUsers,
                platformKeyUsers,
                estimatedCost: parseFloat(estimatedCost)
            },
            winLoss: {
                wins: winLoss.totalWins,
                losses: winLoss.totalLosses
            },
            tournaments: {
                byStatus: tournamentsByStatus,
                byGame: tournamentsByGame
            },
            matches: {
                byStatus: matchesByStatus
            },
            aiUsage: {
                chatbotSessions: totalChats,
                chatbotMessages,
                assistantSessions: totalAssistantChats,
                assistantMessages,
                matchPredictions,
                tournamentPredictions,
                matchAnalyses: totalMatchAnalyses,
                eloPredictionsCount,
                eloAccuracy,
                customKeyUsers,
                platformKeyUsers,
                platformAiQueries,
                customAiQueries,
                estimatedCost: parseFloat(estimatedCost)
            },
            timeline
        });

    } catch (err) {
        next(err);
    }
});

// GET /api/v1/analytics/admin/export
router.get('/export', protect, admin, async (req, res, next) => {
    try {
        const { startDate: qStart, endDate: qEnd } = req.query;

        let endDate = qEnd ? new Date(qEnd) : new Date();
        let startDate = qStart ? new Date(qStart) : new Date();
        if (!qStart) {
            startDate.setDate(endDate.getDate() - 30);
        }
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);

        // Fetch counts and metrics to compile inside CSV
        const totalUsers = await User.countDocuments({ role: { $ne: 'admin' } });
        const tournamentsCount = await Tournament.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } });
        const matchesCount = await Match.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } });
        
        // Sum User Wins & Losses
        const winLossData = await User.aggregate([
            { $match: { role: { $ne: 'admin' } } },
            { $group: { _id: null, w: { $sum: '$stats.wins' }, l: { $sum: '$stats.losses' } } }
        ]);
        const wins = winLossData[0]?.w || 0;
        const losses = winLossData[0]?.l || 0;

        // AI counts
        const matchPredictions = await AIPrediction.countDocuments({ targetType: 'match', createdAt: { $gte: startDate, $lte: endDate } });
        const tourPredictions = await AIPrediction.countDocuments({ targetType: 'tournament', createdAt: { $gte: startDate, $lte: endDate } });
        const matchAnalyses = await MatchAnalysis.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } });
        
        // Chat count
        const chatMsgs = await Chat.aggregate([
            { $match: { updatedAt: { $gte: startDate, $lte: endDate } } },
            { $project: { c: { $size: { $filter: { input: "$messages", as: "m", cond: { $eq: ["$$m.role", "user"] } } } } } },
            { $group: { _id: null, total: { $sum: "$c" } } }
        ]);
        const chatCount = chatMsgs[0]?.total || 0;

        // Build CSV string
        let csvContent = 'Cortex Clash Platform Admin Analytics Export\n';
        csvContent += `Report Date Range,${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}\n\n`;
        
        csvContent += 'Metric,Value\n';
        csvContent += `Total Users (Cumulative),${totalUsers}\n`;
        csvContent += `New Tournaments in Range,${tournamentsCount}\n`;
        csvContent += `New Matches in Range,${matchesCount}\n`;
        csvContent += `Total Registered Wins,${wins}\n`;
        csvContent += `Total Registered Losses,${losses}\n\n`;

        csvContent += 'Gemini AI Feature Usage,Requests Count\n';
        csvContent += `Support Chat User Messages,${chatCount}\n`;
        csvContent += `AI Match Outcome Predictions,${matchPredictions}\n`;
        csvContent += `AI Tournament Winner Predictions,${tourPredictions}\n`;
        csvContent += `AI Post-Match Analyses,${matchAnalyses}\n`;
        csvContent += `Total AI System Requests,${chatCount + matchPredictions + tourPredictions + matchAnalyses}\n`;

        // Set response headers to force download CSV
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=cortex_platform_analytics.csv');
        res.status(200).send(csvContent);

    } catch (err) {
        next(err);
    }
});

module.exports = router;
