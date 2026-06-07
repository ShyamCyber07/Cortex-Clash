const User = require('../models/User');
const RecruitmentProfile = require('../models/RecruitmentProfile');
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
 * Finds compatible teammates for a player using Google Gemini AI,
 * falling back to rule-based heuristics if the API is offline.
 * 
 * @param {string} userId - Target User ID
 * @param {string} [customApiKey] - User connected API key
 * @returns {Promise<Object>} - Teammates suggestion report
 */
const findMatchingTeammates = async (userId, customApiKey = null) => {
    const targetUser = await User.findById(userId).populate('unlockedAchievements.achievementId');
    if (!targetUser) {
        throw new Error('User not found.');
    }

    let targetProfile = await RecruitmentProfile.findOne({ userId }).populate('games', 'name slug');
    if (!targetProfile) {
        // Fallback placeholder profile
        targetProfile = {
            bio: '',
            roles: [],
            games: [],
            availability: 'Flexible',
            experience: 'Casual',
            lookingForTeam: false
        };
    }

    const targetWins = targetUser.stats?.wins || 0;
    const targetLosses = targetUser.stats?.losses || 0;
    const targetWinRate = getWinRate(targetWins, targetLosses);
    const targetTournamentWins = getTournamentWins(targetUser.badges);

    // Format target player telemetry
    const targetData = {
        userId: targetUser._id,
        username: targetUser.username,
        elo: targetUser.stats?.rankPoints || 1000,
        wins: targetWins,
        losses: targetLosses,
        winRate: targetWinRate,
        consistency: targetUser.stats?.consistency || 0,
        tournamentWins: targetTournamentWins,
        roles: targetProfile.roles || [],
        games: (targetProfile.games || []).map(g => g.name),
        availability: targetProfile.availability,
        experience: targetProfile.experience,
        achievements: (targetUser.unlockedAchievements || []).map(ua => 
            ua.achievementId ? ua.achievementId.name : null
        ).filter(Boolean)
    };

    // Retrieve active candidates looking for a team
    const candidates = await RecruitmentProfile.find({
        lookingForTeam: true,
        userId: { $ne: userId }
    })
    .populate('userId', 'username stats unlockedAchievements badges')
    .populate('games', 'name slug');

    if (candidates.length === 0) {
        return {
            recommendations: [],
            explanation: "No other active players looking for teams are currently registered on the platform."
        };
    }

    // Format candidate lists
    const candidatesData = candidates.map(c => {
        if (!c.userId) return null;
        const cWins = c.userId.stats?.wins || 0;
        const cLosses = c.userId.stats?.losses || 0;
        const cWinRate = getWinRate(cWins, cLosses);
        const cTournamentWins = getTournamentWins(c.userId.badges);

        return {
            userId: c.userId._id,
            username: c.userId.username,
            elo: c.userId.stats?.rankPoints || 1000,
            wins: cWins,
            losses: cLosses,
            winRate: cWinRate,
            consistency: c.userId.stats?.consistency || 0,
            tournamentWins: cTournamentWins,
            roles: c.roles || [],
            games: (c.games || []).map(g => g.name),
            availability: c.availability,
            experience: c.experience,
            achievements: (c.userId.unlockedAchievements || []).map(ua => {
                // If it is populated, return name, else skip
                if (ua.achievementId && typeof ua.achievementId === 'object') {
                    return ua.achievementId.name;
                }
                return null;
            }).filter(Boolean)
        };
    }).filter(Boolean);

    let result;
    try {
        const prompt = `
Perform a competitive team matching evaluation suggesting compatible teammates.

Target Player Profile:
- Username: ${targetData.username}
- ELO Rank: ${targetData.elo}
- Win Rate: ${targetData.winRate}%
- Consistency index: ${targetData.consistency}%
- Tournament Wins: ${targetData.tournamentWins}
- Roles Played: ${targetData.roles.join(', ')}
- Shared Games: ${targetData.games.join(', ')}
- Availability: ${targetData.availability}
- Experience Level: ${targetData.experience}
- Achievements: ${targetData.achievements.join(', ')}

Active Candidate Competitors List:
${candidatesData.map((c, idx) => `
${idx + 1}. Username: ${c.username}
   - User ID: ${c.userId}
   - ELO Rank: ${c.elo}
   - Win Rate: ${c.winRate}%
   - Consistency: ${c.consistency}%
   - Tournament Wins: ${c.tournamentWins}
   - Roles Played: ${c.roles.join(', ')}
   - Games: ${c.games.join(', ')}
   - Availability: ${c.availability}
   - Experience: ${c.experience}
   - Achievements: ${c.achievements.join(', ')}
`).join('\n')}

Evaluate the ELO rank differences, complementary play roles (preferably different roles inside the same game), availability overlaps, and play experience to select the top 3 best compatible candidates.
Respond ONLY with a valid JSON object matching this structure (do not include any additional markdown, intro, or outro text outside the JSON object):
{
  "recommendations": [
    {
      "userId": "<Target User ID string from the candidates list>",
      "username": "<Target candidate username>",
      "matchPercentage": <integer between 0 and 100>,
      "compatibilityScore": <integer between 0 and 100>,
      "reason": "Provide a brief 1-2 sentence description explaining the chemistry, shared ELO tiers, and complimentary role synergy."
    }
  ],
  "explanation": "Provide a 3-4 sentence diagnostic overview detailing the best fits, roles matches, and team recommendations."
}
`;

        const systemInstruction = 'You are the CortexClash AI Team Matching Engine. You analyze player statistics and return strict JSON suggesting compatible teammates and compatibility rationales.';
        const replyText = await generatePredictionText(prompt, systemInstruction, customApiKey);
        result = parseGeminiJSON(replyText);
    } catch (err) {
        console.error('[aiMatchingService] Gemini matching failed, using rule-based fallback:', err.message);

        // Fallback calculations
        const scoredRecommendations = candidatesData.map(c => {
            const eloDiff = Math.abs(targetData.elo - c.elo);
            const wrDiff = Math.abs(targetData.winRate - c.winRate);
            
            // ELO alignment (40 points max)
            const eloScore = Math.max(40 - (eloDiff / 10), 10);
            
            // Win rate alignment (20 points max)
            const winRateScore = Math.max(20 - wrDiff, 5);
            
            // Games alignment (20 points max)
            const sharedGames = c.games.filter(g => targetData.games.includes(g));
            const gameScore = sharedGames.length > 0 ? 20 : 0;
            
            // Roles synergy: complementary roles in shared game is best (+20). Exact same roles is +10.
            let roleScore = 0;
            if (sharedGames.length > 0) {
                const hasComplementaryRole = c.roles.some(r => !targetData.roles.includes(r));
                roleScore = hasComplementaryRole ? 20 : 10;
            }
            
            const matchPercentage = Math.min(Math.round(eloScore + winRateScore + gameScore + roleScore), 100);
            const compatibilityScore = Math.min(Math.round(matchPercentage + (eloDiff <= 100 ? 10 : 0)), 100);

            return {
                userId: c.userId.toString(),
                username: c.username,
                matchPercentage,
                compatibilityScore,
                reason: `Complementary roles in shared games, combined with close ELO rating proximity of ${eloDiff} points, ensures excellent matchup stability.`
            };
        });

        // Sort descending and take top 3
        const sortedRecs = scoredRecommendations
            .sort((a, b) => b.matchPercentage - a.matchPercentage)
            .slice(0, 3);

        result = {
            recommendations: sortedRecs,
            explanation: "Rule-based team matching calculated potential fits based on active player statistics. Top options share ELO tier alignments and matching game categories."
        };
    }

    return result;
};

module.exports = {
    findMatchingTeammates
};
