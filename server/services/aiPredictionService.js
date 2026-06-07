const mongoose = require('mongoose');
const AIPrediction = require('../models/AIPrediction');
const Match = require('../models/Match');
const Tournament = require('../models/Tournament');
const User = require('../models/User');
const Team = require('../models/Team');
const { generatePredictionText } = require('./geminiService');

/**
 * Resolves statistics for a team, aggregated from its members' profiles.
 */
const getTeamStats = async (teamId) => {
    try {
        const team = await Team.findById(teamId).populate('members');
        if (!team) return null;

        const members = team.members || [];
        if (members.length === 0) {
            return {
                id: team._id,
                name: team.name,
                avgElo: 1000,
                avgConsistency: 0,
                totalWins: 0,
                totalMatches: 0,
                winRate: 0
            };
        }

        let sumElo = 0;
        let sumConsistency = 0;
        let sumWins = 0;
        let sumMatches = 0;

        for (const member of members) {
            sumElo += member.stats?.rankPoints ?? 1000;
            sumConsistency += member.stats?.consistency ?? 0;
            sumWins += member.stats?.wins ?? 0;
            sumMatches += member.stats?.matchesPlayed ?? 0;
        }

        return {
            id: team._id,
            name: team.name,
            avgElo: Math.round(sumElo / members.length),
            avgConsistency: Math.round(sumConsistency / members.length),
            totalWins: sumWins,
            totalMatches: sumMatches,
            winRate: sumMatches > 0 ? Math.round((sumWins / sumMatches) * 100) : 0
        };
    } catch (err) {
        console.error(`[aiPredictionService] Error resolving stats for team ${teamId}:`, err.message);
        return null;
    }
};

/**
 * Resolves statistics for an individual player.
 */
const getUserStats = (user) => {
    return {
        id: user._id,
        name: user.username,
        avgElo: user.stats?.rankPoints ?? 1000,
        avgConsistency: user.stats?.consistency ?? 0,
        totalWins: user.stats?.wins ?? 0,
        totalMatches: user.stats?.matchesPlayed ?? 0,
        winRate: user.stats?.matchesPlayed > 0 ? Math.round((user.stats.wins / user.stats.matchesPlayed) * 100) : 0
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
 * Predict match outcome between sideA and sideB.
 */
const predictMatchOutcome = async (matchId, customApiKey = null) => {
    // 1. Check Cache
    const cached = await AIPrediction.findOne({ targetId: matchId, targetType: 'match' });
    if (cached && cached.expiresAt > new Date()) {
        return cached.prediction;
    }

    // 2. Fetch Match
    const match = await Match.findById(matchId)
        .populate('teamA')
        .populate('teamB')
        .populate('participants');

    if (!match) {
        throw new Error('Match not found');
    }

    let sideA = null;
    let sideB = null;

    if (match.teamA || match.teamB) {
        if (match.teamA) sideA = await getTeamStats(match.teamA._id);
        if (match.teamB) sideB = await getTeamStats(match.teamB._id);
    } else if (match.participants && match.participants.length >= 2) {
        sideA = getUserStats(match.participants[0]);
        sideB = getUserStats(match.participants[1]);
    }

    // Fallbacks if stats cannot be resolved
    if (!sideA) {
        sideA = { name: 'Competitor A', avgElo: 1000, avgConsistency: 50, totalWins: 0, totalMatches: 0, winRate: 0 };
    }
    if (!sideB) {
        sideB = { name: 'Competitor B', avgElo: 1000, avgConsistency: 50, totalWins: 0, totalMatches: 0, winRate: 0 };
    }

    // Generate prompt
    const prompt = `
Perform a match outcome prediction between two competitors in a tournament match.

Competitor A:
- Name: ${sideA.name}
- Average ELO Rating: ${sideA.avgElo}
- Win Rate: ${sideA.winRate}%
- Performance Consistency: ${sideA.avgConsistency}
- Matches Played: ${sideA.totalMatches}

Competitor B:
- Name: ${sideB.name}
- Average ELO Rating: ${sideB.avgElo}
- Win Rate: ${sideB.winRate}%
- Performance Consistency: ${sideB.avgConsistency}
- Matches Played: ${sideB.totalMatches}

Compare their ELO ratings, consistency scores, and general win rates.
Respond ONLY with a valid JSON object matching this structure (do not include any additional markdown, intro, or outro text outside the JSON object):
{
  "predictedWinner": "${sideA.name}" or "${sideB.name}",
  "confidence": <integer percentage between 0 and 100>,
  "strengthsA": ["strength 1", "strength 2"],
  "vulnerabilitiesA": ["vuln 1", "vuln 2"],
  "strengthsB": ["strength 1", "strength 2"],
  "vulnerabilitiesB": ["vuln 1", "vuln 2"],
  "explanation": "Provide a 3-4 sentence detailed analytical breakdown explaining this match prediction."
}
`;

    const systemInstruction = 'You are the CortexClash Match Predictor AI. You output strict JSON containing match winner predictions, probabilities, and analytical rationales.';
    const replyText = await generatePredictionText(prompt, systemInstruction, customApiKey);
    const predictionData = parseGeminiJSON(replyText);

    // Add extra details
    predictionData.sideA = sideA;
    predictionData.sideB = sideB;
    predictionData.matchId = matchId;

    // Cache prediction
    const isCompleted = match.status === 'completed';
    // Expire in 1 hour if ongoing/pending, otherwise lock permanently (10 years)
    const expiresAt = isCompleted 
        ? new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000) 
        : new Date(Date.now() + 60 * 60 * 1000);

    await AIPrediction.findOneAndUpdate(
        { targetId: matchId, targetType: 'match' },
        { targetId: matchId, targetType: 'match', prediction: predictionData, expiresAt },
        { upsert: true, new: true }
    );

    return predictionData;
};

/**
 * Predict tournament winner.
 */
const predictTournamentWinner = async (tournamentId, customApiKey = null) => {
    // 1. Check Cache
    const cached = await AIPrediction.findOne({ targetId: tournamentId, targetType: 'tournament' });
    if (cached && cached.expiresAt > new Date()) {
        return cached.prediction;
    }

    // 2. Fetch Tournament
    const tournament = await Tournament.findById(tournamentId).populate('participants');
    if (!tournament) {
        throw new Error('Tournament not found');
    }

    // Fetch team stats
    const teamsData = [];
    if (tournament.participants && tournament.participants.length > 0) {
        for (const teamId of tournament.participants) {
            const stats = await getTeamStats(teamId);
            if (stats) teamsData.push(stats);
        }
    }

    // If no participants, return empty prediction skeleton
    if (teamsData.length === 0) {
        return {
            predictedWinner: 'No Competitors',
            confidence: 0,
            powerRankings: [],
            explanation: 'No registered teams found in the tournament to generate a winner prediction.'
        };
    }

    // Generate prompt
    const prompt = `
Perform a tournament winner prediction for the following esports tournament:
Tournament: ${tournament.name}
Format: ${tournament.format}

Participants List:
${teamsData.map((t, idx) => `
${idx + 1}. Team Name: ${t.name}
   - Average Player ELO: ${t.avgElo}
   - Aggregate Win Rate: ${t.winRate}%
   - Consistency Index: ${t.avgConsistency}
   - Total Matches Competed: ${t.totalMatches}
`).join('\n')}

Analyze all participants, compare their competitive metrics (ELO rank, consistency index, win rates), and determine who is most likely to win the tournament championship.
Respond ONLY with a valid JSON object matching this structure (do not include any additional markdown, intro, or outro text outside the JSON object):
{
  "predictedWinner": "<One of the Team Names listed above>",
  "confidence": <integer percentage between 0 and 100>,
  "powerRankings": [
    { "teamName": "<Team Name 1>", "probability": <integer percentage>, "elo": <average elo>, "rank": 1 },
    { "teamName": "<Team Name 2>", "probability": <integer percentage>, "elo": <average elo>, "rank": 2 }
  ],
  "explanation": "Provide a 4-5 sentence strategic tournament overview justifying the prediction, detailing top contenders, and highlighting potential dark horses or upsets."
}
`;

    const systemInstruction = 'You are the CortexClash Tournament Predictor AI. You output strict JSON containing overall champion predictions, probability tables, power rankings, and strategic rationales.';
    const replyText = await generatePredictionText(prompt, systemInstruction, customApiKey);
    const predictionData = parseGeminiJSON(replyText);

    // Cache prediction
    const isCompleted = tournament.status === 'completed';
    // Expire in 1 hour if open/ongoing, otherwise cache permanently (10 years)
    const expiresAt = isCompleted
        ? new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + 60 * 60 * 1000);

    await AIPrediction.findOneAndUpdate(
        { targetId: tournamentId, targetType: 'tournament' },
        { targetId: tournamentId, targetType: 'tournament', prediction: predictionData, expiresAt },
        { upsert: true, new: true }
    );

    return predictionData;
};

module.exports = {
    predictMatchOutcome,
    predictTournamentWinner
};
