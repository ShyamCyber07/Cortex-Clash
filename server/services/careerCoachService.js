const User = require('../models/User');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const Team = require('../models/Team');
const config = require('../config');
const { historyStore } = require('./geminiService');

const SYSTEM_INSTRUCTION_ANALYSIS = `You are the CortexClash AI Esports Career Coach.
You analyze an esports player's profile data (match history, wins, losses, ELO rankings, achievements, and badges) and provide a highly detailed, professional, structured diagnostics report.
You must output a valid JSON object matching the following structure:
{
  "summary": "A high-level professional evaluation of the player's current esports standing, competitive drive, and overall career trajectory.",
  "strengths": ["Strength 1 with stats context", "Strength 2 with stats context", "Strength 3 with stats context"],
  "weaknesses": ["Vulnerability 1 with metrics context", "Vulnerability 2 with metrics context", "Vulnerability 3 with metrics context"],
  "opportunities": ["Growth area 1 (e.g. game focus, team play, ELO boosting)", "Growth area 2", "Growth area 3"],
  "roadmap": [
    { "step": "Step 1 Title", "details": "Detailed instructions on what to practice, which drills to run, or how to address the vulnerability.", "priority": "High" },
    { "step": "Step 2 Title", "details": "Detailed instructions on what to focus on next...", "priority": "Medium" },
    { "step": "Step 3 Title", "details": "Detailed instructions on long term goals...", "priority": "Low" }
  ],
  "recommendations": ["Recommendation 1", "Recommendation 2", "Recommendation 3"],
  "tournamentsToJoin": ["Specific recommendation based on the upcoming tournaments list provided, or advice on tournament formats they should focus on."]
}
Do not include any markdown code blocks (like \`\`\`json) in your response. Return ONLY raw valid JSON text. Ensure the JSON is completely clean and parsable.`;

const SYSTEM_INSTRUCTION_CHAT = `You are the CortexClash AI Esports Career Coach.
You analyze player profile details (wins, losses, ELO rankings, achievements) and answer the player's questions in a motivating, professional, and coach-like tone.
Address the question specifically based on their statistics:
- Total Wins/Losses
- ELO rating
- Match outcomes
- Achievements/badges
- Upcoming Tournaments list
Keep your answer clear, tactical, and structured in Markdown.`;

/**
 * Compiles user's statistics, matches, and achievements into a readable text summary.
 */
const compileUserStatsContext = async (user) => {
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

    // Fetch game specific stats
    const gameStatsData = [];
    if (user.gameStats && typeof user.gameStats.forEach === 'function') {
        user.gameStats.forEach((gStats, gameId) => {
            gameStatsData.push({
                gameId,
                rankPoints: gStats.rankPoints || 1000,
                wins: gStats.wins || 0,
                losses: gStats.losses || 0,
                matchesPlayed: gStats.matchesPlayed || 0,
                winStreak: gStats.winStreak || 0
            });
        });
    }

    // Fetch user matches
    const matches = await Match.find({ participants: user._id })
        .populate('tournamentId')
        .populate('teamA', 'name')
        .populate('teamB', 'name')
        .populate('winner', 'name')
        .sort({ createdAt: -1 })
        .limit(10);

    const userTeam = await Team.findOne({
        $or: [
            { captain: user._id },
            { members: user._id }
        ]
    });

    const recentMatchesData = matches.map(m => {
        let outcome = 'pending';
        if (m.status === 'completed' && m.winner) {
            if (userTeam && String(m.winner._id || m.winner) === String(userTeam._id)) {
                outcome = 'win';
            } else {
                outcome = 'loss';
            }
        }
        return {
            tournament: m.tournamentId?.name || 'Tournament Arena',
            format: m.tournamentId?.format || 'single-elimination',
            teamA: m.teamA?.name || 'Opponent A',
            teamB: m.teamB?.name || 'Opponent B',
            score: m.score || 'N/A',
            outcome
        };
    });

    // Fetch active/upcoming tournaments
    const now = new Date();
    const upcomingTournaments = await Tournament.find({
        tournamentStartDate: { $gt: now }
    })
        .populate('game')
        .limit(5);

    const tournamentsData = upcomingTournaments.map(t => ({
        id: t._id,
        name: t.name,
        gameName: t.game?.name || 'Esports title',
        format: t.format,
        entryFee: t.entryFee,
        prizePool: t.basePrizePool
    }));

    return {
        username: user.username,
        wins,
        losses,
        totalMatches: stats.matchesPlayed || totalMatches,
        winRate: winRate.toFixed(1),
        rankPoints,
        eloTrend,
        consistency,
        gameStats: gameStatsData,
        recentMatches: recentMatchesData,
        achievements: (user.unlockedAchievements || []).map(ua => ({
            name: ua.achievementId?.name || 'Unlocked Achievement',
            description: ua.achievementId?.description || ''
        })),
        badges: (user.badges || []).map(b => b.name),
        upcomingTournaments: tournamentsData
    };
};

/**
 * Generate Esports Career Coaching analysis report.
 */
const generateCareerCoachingAnalysis = async (userId) => {
    const user = await User.findById(userId)
        .populate('unlockedAchievements.achievementId');

    if (!user) {
        throw new Error('User not found');
    }

    const apiKey = user.getDecryptedApiKey() || config.geminiApiKey;
    if (!apiKey) {
        throw new Error('Gemini API key is not configured on the server.');
    }

    const context = await compileUserStatsContext(user);

    const prompt = `Please generate my comprehensive Esports Career diagnostics report.
Here are my career statistics:
- Username: ${context.username}
- Overall Wins: ${context.wins}
- Overall Losses: ${context.losses}
- Current Win Rate: ${context.winRate}%
- ELO Points: ${context.rankPoints} (Trend: ${context.eloTrend})
- Consistency: ${context.consistency}%

Game-Specific Ratings:
${JSON.stringify(context.gameStats, null, 2)}

Recent Match Outcomes (Last 10 matches):
${JSON.stringify(context.recentMatches, null, 2)}

Achievements & Badges earned:
- Achievements: ${JSON.stringify(context.achievements)}
- Badges: ${JSON.stringify(context.badges)}

Available upcoming tournaments on the platform:
${JSON.stringify(context.upcomingTournaments, null, 2)}

Analyze this data and return my career diagnostics report in JSON format. Ensure it follows the exact JSON schema defined in system instructions.`;

    const userTurn = {
        role: 'user',
        parts: [{ text: prompt }]
    };

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-flash'];
    let lastError = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const payload = {
            contents: [userTurn],
            systemInstruction: {
                parts: [{ text: SYSTEM_INSTRUCTION_ANALYSIS }]
            },
            generationConfig: {
                temperature: 0.2, // Lower temperature to ensure strict JSON formatting
                maxOutputTokens: 1500
            }
        };

        try {
            console.log(`[CareerCoachService] Requesting career diagnosis from model: ${model}`);
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errText = await response.text();
                console.warn(`[CareerCoachService] Model ${model} returned error status ${response.status}: ${errText}`);
                lastError = new Error(`Gemini API Error (status ${response.status})`);
                if (response.status === 400) throw lastError;
                continue;
            }

            const data = await response.json();
            const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!replyText) {
                throw new Error('Unexpected response format.');
            }

            // Sanitization: Strip out any markdown code blocks
            let cleanText = replyText.trim();
            if (cleanText.startsWith('```json')) {
                cleanText = cleanText.substring(7);
            }
            if (cleanText.startsWith('```')) {
                cleanText = cleanText.substring(3);
            }
            if (cleanText.endsWith('```')) {
                cleanText = cleanText.substring(0, cleanText.length - 3);
            }
            cleanText = cleanText.trim();

            const parsedJson = JSON.parse(cleanText);
            return parsedJson;

        } catch (error) {
            lastError = error;
            console.error(`[CareerCoachService] Model ${model} failed: ${error.message}`);
        }
    }

    throw lastError || new Error('All Gemini models failed to generate career coaching analysis.');
};

/**
 * Handle user Q&A interactions with the AI Career Coach.
 */
const askCareerCoach = async (userId, question) => {
    const user = await User.findById(userId)
        .populate('unlockedAchievements.achievementId');

    if (!user) {
        throw new Error('User not found');
    }

    const apiKey = user.getDecryptedApiKey() || config.geminiApiKey;
    if (!apiKey) {
        throw new Error('Gemini API key is not configured on the server.');
    }

    const context = await compileUserStatsContext(user);
    const sessionKey = `career_coach_${userId}`;

    // Get current chat history from store
    let history = historyStore.get(sessionKey);
    
    // If history is empty, seed it with the player statistics context
    if (history.length === 0) {
        const statsSummary = `Player Stats Summary:
- Username: ${context.username}
- Total Wins/Losses: ${context.wins} wins, ${context.losses} losses
- Current ELO Rating: ${context.rankPoints} (Trend: ${context.eloTrend})
- Consistency Score: ${context.consistency}%
- Badges: ${context.badges.join(', ') || 'None'}
- Recent Matches: ${JSON.stringify(context.recentMatches)}
- Upcoming Tournaments: ${JSON.stringify(context.upcomingTournaments)}`;

        history.push({
            role: 'user',
            parts: [{ text: `Hello coach. Here is my profile info for reference: \n${statsSummary}` }]
        });
        history.push({
            role: 'model',
            parts: [{ text: `Hello ${context.username}! I am your AI Esports Career Coach. I've analyzed your stats, match history, and achievements. Ask me anything about how to improve, weaknesses to patch, upcoming tournaments to join, or your growth roadmap!` }]
        });
    }

    const userTurn = {
        role: 'user',
        parts: [{ text: question }]
    };

    const contents = [...history, userTurn];

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-flash'];
    let lastError = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const payload = {
            contents: contents,
            systemInstruction: {
                parts: [{ text: SYSTEM_INSTRUCTION_CHAT }]
            },
            generationConfig: {
                temperature: 0.6,
                maxOutputTokens: 1000
            }
        };

        try {
            console.log(`[CareerCoachService] Requesting Q&A from model: ${model}`);
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errText = await response.text();
                console.warn(`[CareerCoachService] Model ${model} returned error status ${response.status}: ${errText}`);
                lastError = new Error(`Gemini API Error (status ${response.status})`);
                if (response.status === 400) throw lastError;
                continue;
            }

            const data = await response.json();
            const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!replyText) {
                throw new Error('Unexpected response format.');
            }

            // Save conversation turn back to history store
            const modelTurn = {
                role: 'model',
                parts: [{ text: replyText }]
            };
            historyStore.set(sessionKey, [...contents, modelTurn]);

            return replyText;

        } catch (error) {
            lastError = error;
            console.error(`[CareerCoachService] Chat model ${model} failed: ${error.message}`);
        }
    }

    throw lastError || new Error('All Gemini models failed to generate chat reply.');
};

module.exports = {
    generateCareerCoachingAnalysis,
    askCareerCoach
};
