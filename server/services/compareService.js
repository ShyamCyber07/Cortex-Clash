const User = require('../models/User');
const { generatePredictionText } = require('./geminiService');

/**
 * Calculates win rate percentage.
 */
const getWinRate = (wins, losses) => {
    const total = wins + losses;
    if (total === 0) return 0;
    return parseFloat(((wins / total) * 100).toFixed(2));
};

/**
 * Counts tournament wins based on champion badges.
 * Excludes "Elite Champion" badge which represents ELO milestone, not a tournament win.
 */
const getTournamentWins = (badges) => {
    if (!badges || !Array.isArray(badges)) return 0;
    return badges.filter(b => 
        b.name && 
        b.name.toLowerCase().includes('champion') && 
        b.name.toLowerCase() !== 'elite champion'
    ).length;
};

/**
 * Formats player statistics and achievements details.
 */
const formatPlayerData = (player) => {
    const wins = player.stats?.wins || 0;
    const losses = player.stats?.losses || 0;
    const winRate = getWinRate(wins, losses);
    const tournamentWins = getTournamentWins(player.badges);
    
    // Format achievements
    const achievements = (player.unlockedAchievements || []).map(ua => {
        if (ua.achievementId && typeof ua.achievementId === 'object') {
            return {
                name: ua.achievementId.name,
                description: ua.achievementId.description,
                icon: ua.achievementId.icon,
                unlockedAt: ua.unlockedAt
            };
        }
        return null;
    }).filter(Boolean);

    return {
        id: player._id,
        username: player.username,
        avatar: player.avatar || '',
        bio: player.bio || '',
        role: player.role,
        stats: {
            wins,
            losses,
            winRate,
            tournamentWins,
            rankPoints: player.stats?.rankPoints || 1000,
            matchesPlayed: player.stats?.matchesPlayed || 0,
            consistency: player.stats?.consistency || 0
        },
        achievementsCount: achievements.length,
        achievements,
        badges: player.badges || []
    };
};

/**
 * Parse JSON reply from Gemini securely, stripping markdown block tags if present.
 */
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
 * Compares two players and calculates H2H metrics.
 * 
 * @param {string} player1Id - First player User ID
 * @param {string} player2Id - Second player User ID
 * @param {string} [customApiKey] - Custom user API key if configured
 * @returns {Promise<Object>} - Comparison report
 */
const comparePlayers = async (player1Id, player2Id, customApiKey = null) => {
    const playerA = await User.findById(player1Id).populate('unlockedAchievements.achievementId');
    const playerB = await User.findById(player2Id).populate('unlockedAchievements.achievementId');

    if (!playerA || !playerB) {
        throw new Error('One or both players could not be found.');
    }

    const dataA = formatPlayerData(playerA);
    const dataB = formatPlayerData(playerB);

    // Run Comparison Calculations
    const comparison = {
        higherRank: dataA.stats.rankPoints > dataB.stats.rankPoints 
            ? 'playerA' 
            : dataB.stats.rankPoints > dataA.stats.rankPoints 
                ? 'playerB' 
                : 'draw',
        higherWinRate: dataA.stats.winRate > dataB.stats.winRate 
            ? 'playerA' 
            : dataB.stats.winRate > dataA.stats.winRate 
                ? 'playerB' 
                : 'draw',
        moreWins: dataA.stats.wins > dataB.stats.wins 
            ? 'playerA' 
            : dataB.stats.wins > dataA.stats.wins 
                ? 'playerB' 
                : 'draw',
        moreTournamentWins: dataA.stats.tournamentWins > dataB.stats.tournamentWins 
            ? 'playerA' 
            : dataB.stats.tournamentWins > dataA.stats.tournamentWins 
                ? 'playerB' 
                : 'draw',
        moreAchievements: dataA.achievementsCount > dataB.achievementsCount 
            ? 'playerA' 
            : dataB.achievementsCount > dataA.achievementsCount 
                ? 'playerB' 
                : 'draw'
    };

    // Run AI analysis
    let aiAnalysis;
    try {
        const prompt = `
Perform a head-to-head competitive analysis between two players.

Player A:
- Username: ${dataA.username}
- ELO Rating: ${dataA.stats.rankPoints}
- Wins: ${dataA.stats.wins}
- Losses: ${dataA.stats.losses}
- Win Rate: ${dataA.stats.winRate}%
- Consistency Score: ${dataA.stats.consistency}%
- Matches Played: ${dataA.stats.matchesPlayed}
- Tournament Wins: ${dataA.stats.tournamentWins}
- Achievements Count: ${dataA.achievementsCount}
- Achievements: ${dataA.achievements.map(a => `${a.name} (${a.description})`).join(', ')}

Player B:
- Username: ${dataB.username}
- ELO Rating: ${dataB.stats.rankPoints}
- Wins: ${dataB.stats.wins}
- Losses: ${dataB.stats.losses}
- Win Rate: ${dataB.stats.winRate}%
- Consistency Score: ${dataB.stats.consistency}%
- Matches Played: ${dataB.stats.matchesPlayed}
- Tournament Wins: ${dataB.stats.tournamentWins}
- Achievements Count: ${dataB.achievementsCount}
- Achievements: ${dataB.achievements.map(a => `${a.name} (${a.description})`).join(', ')}

Compare their ELO ratings, consistency, win rates, achievements, and tournament wins.
Respond ONLY with a valid JSON object matching this structure (do not include any additional markdown, intro, or outro text outside the JSON object):
{
  "strengthComparison": {
    "playerA": ["strength 1", "strength 2"],
    "playerB": ["strength 1", "strength 2"]
  },
  "weaknessComparison": {
    "playerA": ["weakness 1", "weakness 2"],
    "playerB": ["weakness 1", "weakness 2"]
  },
  "headToHeadAnalysis": "A 3-4 sentence detailed analytical head-to-head breakdown explaining the competitive match-up.",
  "predictedWinner": "${dataA.username}" or "${dataB.username}" or "draw",
  "confidence": <integer percentage between 0 and 100>
}
`;

        const systemInstruction = 'You are the CortexClash Player Analyst AI. You compare two players and output strict JSON outlining their strengths, weaknesses, head-to-head comparisons, and predicted winner.';
        const replyText = await generatePredictionText(prompt, systemInstruction, customApiKey);
        aiAnalysis = parseGeminiJSON(replyText);
    } catch (err) {
        console.error('[compareService] Failed to generate AI analysis, using rule-based fallback:', err.message);

        // Fallback calculations
        const strengthsA = [];
        const strengthsB = [];
        const weaknessesA = [];
        const weaknessesB = [];

        if (dataA.stats.rankPoints > dataB.stats.rankPoints) {
            strengthsA.push("Higher ELO rating");
            weaknessesB.push("Lower ELO rating compared to opponent");
        } else if (dataB.stats.rankPoints > dataA.stats.rankPoints) {
            strengthsB.push("Higher ELO rating");
            weaknessesA.push("Lower ELO rating compared to opponent");
        }

        if (dataA.stats.winRate > dataB.stats.winRate) {
            strengthsA.push("Better match win rate");
            weaknessesB.push("Lower win rate compared to opponent");
        } else if (dataB.stats.winRate > dataA.stats.winRate) {
            strengthsB.push("Better match win rate");
            weaknessesA.push("Lower win rate compared to opponent");
        }

        if (dataA.stats.tournamentWins > dataB.stats.tournamentWins) {
            strengthsA.push("More tournament championships");
        } else if (dataB.stats.tournamentWins > dataA.stats.tournamentWins) {
            strengthsB.push("More tournament championships");
        }

        if (dataA.stats.consistency > dataB.stats.consistency) {
            strengthsA.push("More consistent match performance");
        } else if (dataB.stats.consistency > dataA.stats.consistency) {
            strengthsB.push("More consistent match performance");
        }

        // Add standard fallbacks if list is empty
        if (strengthsA.length === 0) strengthsA.push("Steady tournament competitor");
        if (strengthsB.length === 0) strengthsB.push("Steady tournament competitor");
        if (weaknessesA.length === 0) weaknessesA.push("Needs to convert close rounds to wins");
        if (weaknessesB.length === 0) weaknessesB.push("Needs to convert close rounds to wins");

        // Determine winner & confidence
        let predictedWinner = 'draw';
        let confidence = 50;

        const scoreA = dataA.stats.rankPoints * 0.5 + dataA.stats.winRate * 2.5 + dataA.stats.tournamentWins * 50;
        const scoreB = dataB.stats.rankPoints * 0.5 + dataB.stats.winRate * 2.5 + dataB.stats.tournamentWins * 50;
        const diff = Math.abs(scoreA - scoreB);

        if (scoreA > scoreB) {
            predictedWinner = dataA.username;
            confidence = Math.min(Math.round(50 + diff / 5), 90);
        } else if (scoreB > scoreA) {
            predictedWinner = dataB.username;
            confidence = Math.min(Math.round(50 + diff / 5), 90);
        }

        aiAnalysis = {
            strengthComparison: {
                playerA: strengthsA,
                playerB: strengthsB
            },
            weaknessComparison: {
                playerA: weaknessesA,
                playerB: weaknessesB
            },
            headToHeadAnalysis: `Analytical head-to-head comparison between ${dataA.username} and ${dataB.username}. ELO ratings show ${dataA.username} at ${dataA.stats.rankPoints} vs ${dataB.username} at ${dataB.stats.rankPoints}. ${dataA.username} holds a win rate of ${dataA.stats.winRate}% while ${dataB.username} has ${dataB.stats.winRate}%.`,
            predictedWinner,
            confidence
        };
    }

    return {
        playerA: dataA,
        playerB: dataB,
        comparison,
        aiAnalysis
    };
};

module.exports = {
    comparePlayers
};
