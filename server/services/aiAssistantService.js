const User = require('../models/User');
const Team = require('../models/Team');
const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const config = require('../config');

const SYSTEM_INSTRUCTION = `You are the CortexClash AI Assistant, a helpful and premium intelligence system on the CortexClash esports tournament platform.
Analyze the player's stats, tournament records, achievements, and answer their questions professionally.

Rules:
1. Speak directly and address the user by their username.
2. Structure your replies using clean and professional Markdown (bullet points, bold highlights, tables).
3. If they ask about performance, statistics, or improvements, use their compiled context below to provide detailed numbers.
4. If they ask "Which tournament should I join?", review the "ACTIVE OPEN TOURNAMENTS" list and recommend a good match based on their ELO and entry fees.
5. Maintain a premium, executive, gaming-focused SaaS tone. Keep answers structured, insightful, and motivating.`;

/**
 * Compile a player's complete platform context to enrich Gemini prompts.
 * @param {string} userId - User ID to query.
 * @returns {Promise<string>} - Context details.
 */
const compileUserContext = async (userId) => {
    const user = await User.findById(userId);
    if (!user) return '';

    // 1. Stats and Winrate
    const stats = user.stats || {};
    const wins = stats.wins || 0;
    const losses = stats.losses || 0;
    const totalMatches = wins + losses;
    const winRate = totalMatches > 0 ? (wins / totalMatches) * 100 : 0;
    const rankPoints = stats.rankPoints || 1000;
    const consistency = stats.consistency || 0;

    // Global ELO Rank
    const globalRank = await User.countDocuments({ 'stats.rankPoints': { $gt: rankPoints }, role: { $ne: 'admin' } }) + 1;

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

    // 2. Unlocked Achievements
    const populatedUser = await User.findById(userId).populate({
        path: 'unlockedAchievements.achievementId',
        model: 'Achievement'
    });
    const achievements = (populatedUser.unlockedAchievements || []).map(ua => {
        const a = ua.achievementId;
        if (!a) return null;
        return `- ${a.icon} **${a.name}**: ${a.description} (Criteria: ${a.criteria}, Points: ${a.points}, Unlocked: ${ua.unlockedAt.toISOString().split('T')[0]})`;
    }).filter(Boolean);

    const achievementsText = achievements.length > 0 
        ? achievements.join('\n')
        : 'No achievements unlocked yet.';

    // 3. Teams
    const userTeams = await Team.find({
        $or: [
            { captain: userId },
            { members: userId }
        ]
    });
    const teamIds = userTeams.map(t => t._id);
    const teamsText = userTeams.length > 0
        ? userTeams.map(t => `- **${t.name}** (Captain: ${t.captain.toString() === userId.toString() ? 'You' : 'Other'}, Members: ${t.members.length}/${t.maxMembers})`).join('\n')
        : 'Not registered in any teams.';

    // 4. Tournament history
    const tournaments = await Tournament.find({
        participants: { $in: teamIds }
    }).populate('game', 'name');

    const tournamentsText = tournaments.length > 0
        ? tournaments.map(t => `- **${t.name}** (${t.game?.name || 'Esports'}, Format: ${t.format}, Status: ${t.status})`).join('\n')
        : 'No tournament participation history.';

    // 5. Recent match performance (last 10 matches)
    const recentMatches = await Match.find({
        participants: userId
    }).populate('tournamentId', 'name')
      .populate('teamA', 'name')
      .populate('teamB', 'name')
      .sort({ createdAt: -1 })
      .limit(10);

    const matchesText = recentMatches.length > 0
        ? recentMatches.map(m => {
            let outcome = 'pending';
            if (m.status === 'completed' && m.winner) {
                const isUserTeamWinner = teamIds.some(tid => String(tid) === String(m.winner));
                outcome = isUserTeamWinner ? 'WIN' : 'LOSS';
            }
            return `- ${m.tournamentId?.name || 'Tournament'}: **${m.teamA?.name || 'Team A'}** vs **${m.teamB?.name || 'Team B'}** | Score: ${m.score || 'N/A'} | Outcome: ${outcome} (Round: ${m.round || 1})`;
        }).join('\n')
        : 'No match history recorded.';

    // 6. Active Open Tournaments user can join
    const now = new Date();
    const openTournaments = await Tournament.find({
        registrationOpenDate: { $lte: now },
        registrationCloseDate: { $gt: now }
    }).populate('game', 'name').limit(5);

    const openTournamentsText = openTournaments.length > 0
        ? openTournaments.map(t => `- **${t.name}** (${t.game?.name || 'Game'}, Entry Fee: $${t.entryFee}, Format: ${t.format}, Max Contenders: ${t.maxParticipants})`).join('\n')
        : 'No open tournaments available for registration at this moment.';

    return `PLAYER PROFILE CONTEXT:
Username: ${user.username}
Bio: ${user.bio || 'None'}
Role: ${user.role}
Wallet Balance: $${user.walletBalance}

--- STATS ---
Global ELO/Rank Points: ${rankPoints} (Global Rank Placement: #${globalRank})
Total Wins: ${wins}
Total Losses: ${losses}
Win Rate: ${winRate.toFixed(1)}%
Matches Played: ${stats.matchesPlayed || totalMatches}
Consistency Score: ${consistency}%
Current Win Streak: ${user.integrity?.winStreak || 0} matches
ELO Trend: ${eloTrend}

--- ACHIEVEMENTS UNLOCKED ---
${achievementsText}

--- REGISTERED TEAMS ---
${teamsText}

--- TOURNAMENT HISTORY ---
${tournamentsText}

--- RECENT MATCH DETAILS ---
${matchesText}

--- ACTIVE OPEN TOURNAMENTS (THEY CAN REGISTER/JOIN) ---
${openTournamentsText}
`;
};

/**
 * Initiates a streaming call to Google Gemini with prioritized model fallback.
 * @param {Array} contents - Conversation messages context.
 * @param {string} userContext - Aggregated database statistics context.
 * @returns {Promise<{response: Response, model: string}>} - The fetch Response streaming handle.
 */
const fetchStreamingAssistantReply = async (contents, userContext, customApiKey = null) => {
    const apiKey = customApiKey || config.geminiApiKey;
    if (!apiKey) {
        throw new Error('Gemini API key is not configured.');
    }

    const systemText = `${SYSTEM_INSTRUCTION}\n\n${userContext}`;
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-flash'];
    let lastError = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?key=${apiKey}`;
        const payload = {
            contents,
            systemInstruction: {
                parts: [{ text: systemText }]
            },
            generationConfig: {
                temperature: 0.6,
                maxOutputTokens: 2000
            }
        };

        try {
            console.log(`[aiAssistantService] Requesting streaming content from model: ${model}`);
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errText = await response.text();
                console.warn(`[aiAssistantService] Model ${model} returned error status ${response.status}: ${errText}`);
                lastError = new Error(`Gemini Streaming Error (status ${response.status})`);
                if (response.status === 400) throw lastError;
                continue; // Try next model
            }

            return { response, model };
        } catch (err) {
            lastError = err;
            console.error(`[aiAssistantService] Model ${model} failed to connect/initiate stream: ${err.message}`);
        }
    }

    throw lastError || new Error('All Gemini models failed to start streaming.');
};

module.exports = {
    compileUserContext,
    fetchStreamingAssistantReply
};
