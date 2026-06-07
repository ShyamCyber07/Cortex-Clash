const mongoose = require('mongoose');
const Match = require('../models/Match');
const User = require('../models/User');
const Team = require('../models/Team');
const MatchAnalysis = require('../models/MatchAnalysis');
const config = require('../config');

const SYSTEM_INSTRUCTION = `You are the CortexClash AI Match Analyst. You analyze a player's individual performance statistics alongside a completed match's outcomes and details.
You must output a raw, valid JSON object with the following schema:
{
  "summary": "A concise, professional 2-3 sentence summary of how the player performed and the match outcome.",
  "insights": [
    "Insight 1 (highlighting a key trend or strength from their stats/match results)",
    "Insight 2 (discussing their ELO points impact or performance consistency)"
  ],
  "improvements": [
    "Improvement 1 (actionable tactical advice on how they can improve before their next round)",
    "Improvement 2 (training focus or playstyle tip)"
  ]
}
Do not include any markdown backticks, raw text wrapping, or preamble. Return ONLY the JSON object.`;

/**
 * Generate post-match AI analysis for all participants in a match.
 * @param {string} matchId - The Match ID.
 */
const generateMatchAnalysis = async (matchId) => {
    const apiKey = config.geminiApiKey;
    if (!apiKey) {
        throw new Error('Gemini API key is not configured.');
    }

    const match = await Match.findById(matchId)
        .populate('participants')
        .populate('winner')
        .populate({
            path: 'tournamentId',
            select: 'name format matchFormat',
            populate: { path: 'game' }
        });

    if (!match) {
        throw new Error(`Match not found: ${matchId}`);
    }

    const game = match.tournamentId?.game;
    const gameName = game?.name || 'an esports title';
    const tournamentName = match.tournamentId?.name || 'Cortex Tournament';
    const tournamentFormat = match.tournamentId?.format || 'single-elimination';
    const roundNumber = match.round || 1;

    const winnerId = match.winner?._id || match.winner;
    const scoreText = match.score || 'N/A';

    console.log(`[AI Match Analysis] Starting analysis for match ${matchId} with ${match.participants.length} players...`);

    for (const player of match.participants) {
        try {
            // Find player's team to check if they won or lost
            const playerTeam = await Team.findOne({
                $or: [
                    { captain: player._id },
                    { members: player._id }
                ]
            });

            const isWin = playerTeam && winnerId && String(playerTeam._id) === String(winnerId);
            const playerOutcome = isWin ? 'WON' : 'LOST';

            // Calculate historical stats
            const stats = player.stats || {};
            const wins = stats.wins || 0;
            const losses = stats.losses || 0;
            const totalMatches = wins + losses;
            const winRate = totalMatches > 0 ? (wins / totalMatches) * 100 : 0;
            const lossRate = totalMatches > 0 ? (losses / totalMatches) * 100 : 0;
            const streak = player.integrity?.winStreak || 0;
            const rankPoints = stats.rankPoints || 1000;
            const tournamentPerformance = `Round ${roundNumber} (${tournamentFormat})`;

            // Construct prompt
            const prompt = `Please generate post-match AI analysis for me.
Here are the match details:
- Game: ${gameName}
- Tournament: ${tournamentName}
- Format: ${tournamentFormat}
- Round: ${roundNumber}
- Match Score: ${scoreText}
- Winner Team ID: ${winnerId || 'Bye / Unknown'}
- My Team ID: ${playerTeam?._id || 'N/A'}
- My Outcome: I ${playerOutcome} this match.

Here are my player profile metrics:
- Username: ${player.username}
- Current ELO Rank Points: ${rankPoints}
- My Win Rate: ${winRate.toFixed(1)}%
- My Loss Rate: ${lossRate.toFixed(1)}%
- Current Streak: ${streak} matches

Analyze my performance and generate the JSON report.`;

            // Failover model retry list
            const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-flash'];
            let lastError = null;
            let analysisJson = null;

            for (const model of models) {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
                const payload = {
                    contents: [
                        {
                            role: 'user',
                            parts: [{ text: prompt }]
                        }
                    ],
                    systemInstruction: {
                        parts: [{ text: SYSTEM_INSTRUCTION }]
                    },
                    generationConfig: {
                        temperature: 0.5,
                        maxOutputTokens: 1000,
                        responseMimeType: 'application/json'
                    }
                };

                try {
                    console.log(`[AI Match Analysis] Requesting analysis for ${player.username} using model: ${model}`);
                    const response = await fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    if (!response.ok) {
                        const errText = await response.text();
                        console.warn(`[AI Match Analysis] Model ${model} failed with status ${response.status}: ${errText}`);
                        lastError = new Error(`API error ${response.status}`);
                        if (response.status === 400) throw lastError;
                        continue;
                    }

                    const resData = await response.json();
                    let replyText = resData.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (!replyText) {
                        throw new Error('Empty response content');
                    }

                    // Strip backticks if any were returned (though responseMimeType is set)
                    replyText = replyText.replace(/```json/g, '').replace(/```/g, '').trim();
                    analysisJson = JSON.parse(replyText);
                    break; // Success
                } catch (err) {
                    lastError = err;
                    console.error(`[AI Match Analysis] Model ${model} error: ${err.message}`);
                }
            }

            if (!analysisJson) {
                throw lastError || new Error('All models failed to analyze match performance.');
            }

            // Save to database
            await MatchAnalysis.findOneAndUpdate(
                { matchId: match._id, playerId: player._id },
                {
                    matchId: match._id,
                    playerId: player._id,
                    winRate: parseFloat(winRate.toFixed(1)),
                    lossRate: parseFloat(lossRate.toFixed(1)),
                    streak,
                    tournamentPerformance,
                    summary: analysisJson.summary,
                    insights: analysisJson.insights || [],
                    improvements: analysisJson.improvements || []
                },
                { upsert: true, new: true }
            );

            console.log(`[AI Match Analysis] Analysis successfully saved for player ${player.username}`);
        } catch (playerErr) {
            console.error(`[AI Match Analysis] Failed to process analysis for player ${player.username}:`, playerErr.message);
        }
    }
};

module.exports = {
    generateMatchAnalysis
};
