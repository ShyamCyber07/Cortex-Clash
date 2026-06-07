const User = require('../models/User');
const Match = require('../models/Match');
const IntegrityLog = require('../models/IntegrityLog');
const CheatDetection = require('../models/CheatDetection');
const { sendNotification } = require('./notificationService');

/**
 * Evaluates a player's behavior in a specific tournament, calculates risk scores,
 * populates suspicious activities list, and flags reports for administrative review.
 * 
 * @param {string} userId - Target player user ID
 * @param {string} tournamentId - Target tournament ID
 * @returns {Promise<object|null>} - Generated CheatDetection record or null
 */
const { generatePredictionText } = require('./geminiService');

const parseGeminiJSON = (rawText) => {
    let cleanedText = rawText.trim();
    if (cleanedText.startsWith('```')) {
        cleanedText = cleanedText
            .replace(/^```json\s*/i, '')
            .replace(/```\s*$/, '')
            .trim();
    }
    return JSON.parse(cleanedText);
};

/**
 * Evaluates a player's behavior in a specific tournament, calculates risk scores,
 * populates suspicious activities list, and flags reports for administrative review.
 * 
 * @param {string} userId - Target player user ID
 * @param {string} tournamentId - Target tournament ID
 * @returns {Promise<object|null>} - Generated CheatDetection record or null
 */
const evaluatePlayerBehavior = async (userId, tournamentId) => {
    try {
        const user = await User.findById(userId);
        if (!user) return null;

        // Fetch completed matches in this tournament for the player
        const matches = await Match.find({
            tournamentId: tournamentId,
            participants: userId,
            status: 'completed'
        }).populate('winner');

        if (matches.length === 0) return null;

        const matchIds = matches.map(m => m._id);

        // Fetch user's integrity logs for these matches
        const integrityLogs = await IntegrityLog.find({
            user: userId,
            match: { $in: matchIds }
        });

        // Compile telemetry data
        const matchesTelemetry = matches.map(m => {
            const opponentId = m.participants.find(p => p.toString() !== userId.toString());
            return {
                matchId: m._id,
                round: m.round,
                winnerId: m.winner ? m.winner._id : null,
                score: m.score,
                status: m.status,
                startTime: m.startTime,
                endTime: m.endTime,
                mlPrediction: m.mlPrediction ? {
                    win_probability: m.mlPrediction.win_probability,
                    confidence_score: m.mlPrediction.confidence_score,
                    predicted_winner: m.mlPrediction.predicted_winner,
                    risk_level: m.mlPrediction.risk_level
                } : null
            };
        });

        const sortedMatches = [...matches].sort((a, b) => new Date(a.endTime || a.createdAt) - new Date(b.endTime || b.createdAt));
        const intervals = [];
        for (let i = 1; i < sortedMatches.length; i++) {
            const prev = sortedMatches[i - 1];
            const curr = sortedMatches[i];
            const prevEnd = prev.endTime || prev.createdAt;
            const currEnd = curr.endTime || curr.createdAt;
            const deltaMs = new Date(currEnd) - new Date(prevEnd);
            const deltaMins = Math.round(deltaMs / 1000 / 60 * 10) / 10;
            intervals.push({
                matchA: prev._id,
                matchB: curr._id,
                intervalMinutes: deltaMins
            });
        }

        const eloHistoryTelemetry = (user.stats?.eloHistory || []).map(h => ({
            rating: h.rating,
            date: h.date
        }));

        const logsTelemetry = integrityLogs.map(l => ({
            logId: l._id,
            matchId: l.match,
            reason: l.reason,
            scoreDelta: l.scoreDelta,
            createdAt: l.createdAt
        }));

        let aiReport;
        try {
            const prompt = `
You are the CortexClash Anti-Cheat AI Agent. Analyze the following player telemetry data to detect suspicious behavior, calculate a risk score (0-100), write a summary of findings, and recommend an action.

Player Profile:
- Username: ${user.username}
- Total Wins: ${user.stats?.wins || 0}
- Total Losses: ${user.stats?.losses || 0}
- ELO Rating: ${user.stats?.rankPoints || 1000}
- Performance Consistency: ${user.stats?.consistency || 0}
- ELO History: ${JSON.stringify(eloHistoryTelemetry)}

Tournament Matches Telemetry:
${JSON.stringify(matchesTelemetry)}

Consecutive Matches Time Intervals (Minutes):
${JSON.stringify(intervals)}

Integrity Logs Telemetry:
${JSON.stringify(logsTelemetry)}

You must analyze the data across these five vectors:
1. Win Streaks: Assess the plausibility of consecutive wins, particularly against higher ELO opponents.
2. Match Frequency: Examine match start/end times and consecutive match intervals. Intervals under 3 minutes are extremely suspicious for botting/win-trading.
3. Impossible Statistics: Check for anomalies such as a 100% win rate over multiple matches, zero losses, or extreme ELO changes.
4. Sudden Performance Spikes: Look for sudden rating changes in the ELO history or spikes in performance metrics.
5. Tournament Domination Patterns: Check if the player is dominating the bracket without dropping matches/rounds or displaying smurfing patterns.

Respond ONLY with a valid JSON object matching this structure (do not include any additional markdown, intro, or outro text outside the JSON object):
{
  "riskScore": <integer between 0 and 100>,
  "suspiciousBehaviorSummary": "A detailed 2-3 sentence paragraph summarizing your findings.",
  "recommendedAction": "Actionable recommendation for admins, e.g., 'None', 'Monitor player in next rounds', 'Temporary suspension', 'Immediate permanent ban'.",
  "suspiciousActivities": [
    {
      "activityType": "extreme_upset" | "moderate_upset" | "high_win_streak" | "unnatural_upset_streak" | "impossible_statistics" | "impossible_frequency" | "performance_spike" | "domination_pattern",
      "description": "Short explanation of this suspicious event.",
      "severity": <integer between 0 and 100>,
      "matchId": "<match ID string if associated with a match, else null>"
    }
  ]
}
`;

            const systemInstruction = 'You are the CortexClash Anti-Cheat AI Agent. You analyze player telemetry and return strict JSON containing cheat risk assessments.';
            const replyText = await generatePredictionText(prompt, systemInstruction);
            aiReport = parseGeminiJSON(replyText);
        } catch (err) {
            console.error('[Anti-Cheat AI Error] Failed to generate AI analysis. Falling back to rule-based evaluation:', err.message);

            // Fallback rule-based calculations
            const globalSuspicion = user.integrity?.suspicionScore || 0;
            const scoreA = Math.min(globalSuspicion, 40);
            const logsDeltaSum = integrityLogs.reduce((sum, log) => sum + (log.scoreDelta || 0), 0);
            const scoreB = Math.min(logsDeltaSum, 40);
            let scoreC = 0;
            const winStreak = user.integrity?.winStreak || 0;
            if (winStreak >= 10) {
                scoreC = 20;
            } else if (winStreak >= 5) {
                scoreC = 10;
            }
            let scoreD = 0;
            const matchesWon = matches.filter(m => m.winner && m.winner._id.equals(userId)).length;
            const winRate = matches.length > 0 ? matchesWon / matches.length : 0;
            if (matches.length >= 3 && winRate === 1) {
                scoreD = 10;
            }
            const riskScore = Math.min(Math.round(scoreA + scoreB + scoreC + scoreD), 100);

            const suspiciousActivities = [];
            integrityLogs.forEach(log => {
                const isExtreme = (log.scoreDelta || 0) >= 20;
                suspiciousActivities.push({
                    activityType: isExtreme ? 'extreme_upset' : 'moderate_upset',
                    description: log.reason || 'Suspicious match outcome / upset victory',
                    severity: log.scoreDelta || 10,
                    timestamp: log.createdAt || new Date(),
                    matchId: log.match
                });
            });

            if (winStreak >= 5) {
                suspiciousActivities.push({
                    activityType: 'high_win_streak',
                    description: `Player has an active win streak of ${winStreak} matches`,
                    severity: winStreak >= 10 ? 20 : 10,
                    timestamp: new Date()
                });
            }

            if (integrityLogs.length >= 2) {
                suspiciousActivities.push({
                    activityType: 'unnatural_upset_streak',
                    description: `Player triggered ${integrityLogs.length} distinct upset win events in this tournament`,
                    severity: 15,
                    timestamp: new Date()
                });
            }

            let summary = `Rule-based evaluation completed. Player has an active win streak of ${winStreak} and ELO of ${user.stats?.rankPoints || 1000}.`;
            let recommendedAction = 'None';
            if (riskScore >= 75) {
                recommendedAction = 'Immediate permanent ban';
                summary += ' Highly suspicious behavior flagged automatically.';
            } else if (riskScore >= 50) {
                recommendedAction = 'Monitor player in next rounds';
                summary += ' Elevated risk score detected.';
            }

            aiReport = {
                riskScore,
                suspiciousBehaviorSummary: summary,
                recommendedAction,
                suspiciousActivities
            };
        }

        const riskScore = aiReport.riskScore;
        const suspiciousBehaviorSummary = aiReport.suspiciousBehaviorSummary || '';
        const recommendedAction = aiReport.recommendedAction || 'None';
        const suspiciousActivities = aiReport.suspiciousActivities || [];

        // Only create/update report if riskScore is >= 50
        if (riskScore < 50) {
            return null;
        }

        // Find or create cheat detection record
        let report = await CheatDetection.findOne({ userId, tournamentId });

        if (report) {
            report.riskScore = riskScore;
            report.suspiciousBehaviorSummary = suspiciousBehaviorSummary;
            report.recommendedAction = recommendedAction;
            report.suspiciousActivities = suspiciousActivities;
            await report.save();
        } else {
            report = await CheatDetection.create({
                userId,
                tournamentId,
                riskScore,
                suspiciousBehaviorSummary,
                recommendedAction,
                suspiciousActivities,
                status: 'pending_review'
            });
        }

        // Auto-flagging logic for riskScore >= 75
        if (riskScore >= 75 && (!user.integrity?.isFlagged || user.integrity?.status !== 'under_review')) {
            // Update user status
            await User.updateOne(
                { _id: userId },
                {
                    $set: {
                        'integrity.isFlagged': true,
                        'integrity.status': 'under_review',
                        'integrity.lastFlaggedAt': new Date()
                    }
                }
            );

            // Fetch all admin users to notify
            const admins = await User.find({ role: 'admin' }, '_id');
            const notifyPromises = admins.map(adminUser => 
                sendNotification({
                    userId: adminUser._id,
                    title: '⚠️ Cheat Risk Flagged',
                    message: `Player "${user.username}" auto-flagged with a high risk score of ${riskScore} in tournament.`,
                    type: 'cheat_flagged',
                    relatedId: report._id
                }).catch(err => console.error('[AntiCheat Notification Error]', err.message))
            );
            await Promise.all(notifyPromises);
        }

        return report;
    } catch (err) {
        console.error(`[ANTI-CHEAT SERVICE ERROR] Failed to evaluate player behavior for ${userId}:`, err);
        throw err;
    }
};

/**
 * Hook to be called after a match's integrity has been analyzed.
 * Evaluates behavior for both winner and loser in the tournament context.
 * 
 * @param {string} matchId - Completed match ID
 */
const triggerMatchAnalysisHook = async (matchId) => {
    try {
        const match = await Match.findById(matchId);
        if (!match || !match.tournamentId) return;

        const promises = match.participants.map(playerId => 
            evaluatePlayerBehavior(playerId, match.tournamentId)
        );
        await Promise.all(promises);
    } catch (err) {
        console.error(`[ANTI-CHEAT HOOK ERROR] Failed to run match audit hook for ${matchId}:`, err);
    }
};

module.exports = {
    evaluatePlayerBehavior,
    triggerMatchAnalysisHook
};
