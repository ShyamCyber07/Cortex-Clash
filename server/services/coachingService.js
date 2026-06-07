const Team = require('../models/Team');
const config = require('../config');
const { historyStore } = require('./geminiService');

const SYSTEM_INSTRUCTION = `You are the CortexClash AI Tournament Coach. You analyze esports player profile metrics (wins, losses, ELO/rankings, consistency, recent tournament matches) and generate professional, constructive, and highly motivating coaching feedback.
Structure your diagnosis report in clean Markdown with distinct headers:
1. **Performance Diagnostics**: Break down their win rate, rank points, and consistency score. Include a brief ELO trend overview.
2. **Key Strengths**: Highlight 2-3 specific areas where the player is excelling based on their stats.
3. **Core Vulnerabilities**: Identify 2-3 specific performance gaps or improvement areas (e.g. low consistency, recent losses, or score deficits).
4. **Actionable Roadmap**: Outline 3-4 specific tactical recommendations or training drills to implement before their next tournament bracket.

Keep your tone analytical, supportive, and professional, like a high-level esports coach.`;

/**
 * Generate personalized coaching feedback for a user based on their tournament history and stats.
 * @param {object} user - The populated User Mongoose document.
 * @returns {Promise<string>} - The coach's feedback in Markdown.
 */
const generateCoachingFeedback = async (user) => {
    const apiKey = user.getDecryptedApiKey() || config.geminiApiKey;
    if (!apiKey) {
        throw new Error('Gemini API key is not configured on the server.');
    }

    // Find user's team to determine win/loss outcomes
    const userTeam = await Team.findOne({
        $or: [
            { captain: user._id },
            { members: user._id }
        ]
    });

    const stats = user.stats || {};
    const wins = stats.wins || 0;
    const losses = stats.losses || 0;
    const totalMatches = wins + losses;
    const winRate = totalMatches > 0 ? (wins / totalMatches) * 100 : 0;
    const rankPoints = stats.rankPoints || 1000;
    const consistency = stats.consistency || 0;

    // ELO progression check
    let eloTrend = 'Stable';
    if (stats.eloHistory && stats.eloHistory.length > 1) {
        const history = stats.eloHistory;
        const currentElo = history[history.length - 1].rating;
        const previousElo = history[0].rating;
        const diff = currentElo - previousElo;
        if (diff > 50) eloTrend = `Uptrend (+${diff} pts)`;
        else if (diff < -50) eloTrend = `Downtrend (${diff} pts)`;
    }

    // Compile recent match details
    const matches = user.matchHistory || [];
    const recentMatchesData = matches.map(m => {
        let outcome = 'pending';
        if (m.status === 'completed' && m.winner) {
            if (userTeam && String(m.winner) === String(userTeam._id)) {
                outcome = 'win';
            } else {
                outcome = 'loss';
            }
        }
        return {
            tournament: m.tournamentId?.name || 'Cortex Tournament',
            format: m.tournamentId?.format || 'single-elimination',
            teamA: m.teamA?.name || 'Opponent A',
            teamB: m.teamB?.name || 'Opponent B',
            score: m.score || 'N/A',
            outcome: outcome
        };
    });

    // Build the diagnostic prompt
    const prompt = `Please generate my tournament performance report.
Here are my details:
- Username: ${user.username}
- Total Wins: ${wins}
- Total Losses: ${losses}
- Current Win Rate: ${winRate.toFixed(1)}%
- Total Matches Played: ${stats.matchesPlayed || totalMatches}
- Rank Points (Elo): ${rankPoints} (Trend: ${eloTrend})
- Consistency Score: ${consistency}%

Recent match history (last 10 matches):
${JSON.stringify(recentMatchesData, null, 2)}

Analyze this data and write my coaching diagnostic feedback report.`;

    const sessionKey = `coaching_${user._id}`;
    
    // Clear any previous coaching history to start a fresh diagnosis turn
    historyStore.clear(sessionKey);

    const userTurn = {
        role: 'user',
        parts: [{ text: prompt }]
    };

    // Priority failover model list
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-flash'];
    let lastError = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const payload = {
            contents: [userTurn],
            systemInstruction: {
                parts: [{ text: SYSTEM_INSTRUCTION }]
            },
            generationConfig: {
                temperature: 0.6,
                maxOutputTokens: 1500
            }
        };

        try {
            console.log(`[CoachingService] Requesting coaching analysis from model: ${model}`);
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errText = await response.text();
                console.warn(`[CoachingService] Model ${model} returned error status ${response.status}: ${errText}`);
                lastError = new Error(`Gemini API Error (status ${response.status})`);
                if (response.status === 400) throw lastError;
                continue;
            }

            const data = await response.json();
            const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!replyText) {
                throw new Error('Unexpected response format.');
            }

            // Save the diagnosis block in the user's coaching session history
            const modelTurn = {
                role: 'model',
                parts: [{ text: replyText }]
            };
            historyStore.set(sessionKey, [userTurn, modelTurn]);

            return replyText;
        } catch (error) {
            lastError = error;
            console.error(`[CoachingService] Model ${model} failed: ${error.message}`);
        }
    }

    throw lastError || new Error('All Gemini models failed to generate coaching feedback.');
};

module.exports = {
    generateCoachingFeedback
};
