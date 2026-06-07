const Tournament = require('../models/Tournament');
const Match = require('../models/Match');
const Team = require('../models/Team');
const User = require('../models/User');
const TournamentHighlight = require('../models/TournamentHighlight');
const geminiService = require('./geminiService');
const PDFDocument = require('pdfkit');

/**
 * Parses Gemini JSON response securely, stripping markdown block tags if present.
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
 * Compiles a detailed summary of tournament statistics and player performances.
 * 
 * @param {string} tournamentId - Tournament ID
 * @returns {Promise<Object>} - Compiled stats object
 */
const compileTournamentStats = async (tournamentId) => {
    const tournament = await Tournament.findById(tournamentId).populate('game');
    if (!tournament) {
        throw new Error('Tournament not found.');
    }

    const matches = await Match.find({ tournamentId })
        .populate('teamA', 'name members')
        .populate('teamB', 'name members')
        .populate('winner', 'name members')
        .populate('participants', 'username stats badges');

    const teamsMap = {};
    const playersMap = {};

    // Initialize all participating teams
    for (const teamId of tournament.participants) {
        const teamObj = await Team.findById(teamId).populate('members', 'username stats');
        if (teamObj) {
            teamsMap[teamObj._id.toString()] = {
                id: teamObj._id.toString(),
                name: teamObj.name,
                wins: 0,
                losses: 0,
                roundsWon: 0,
                roundsLost: 0,
                matchesPlayed: 0,
                streak: 0,
                maxStreak: 0,
                members: teamObj.members.map(m => ({
                    id: m._id.toString(),
                    username: m.username,
                    elo: m.stats?.rankPoints || 1000
                }))
            };
        }
    }

    // Sort matches by round to compute win streaks accurately
    const sortedMatches = [...matches].sort((a, b) => (a.round || 1) - (b.round || 1));

    for (const match of sortedMatches) {
        if (match.status !== 'completed' || !match.winner) continue;

        const teamAId = match.teamA ? match.teamA._id.toString() : null;
        const teamBId = match.teamB ? match.teamB._id.toString() : null;
        const winnerId = match.winner._id.toString();
        const loserId = winnerId === teamAId ? teamBId : teamAId;

        // Record matches played
        if (teamAId && teamsMap[teamAId]) {
            teamsMap[teamAId].matchesPlayed += 1;
        }
        if (teamBId && teamsMap[teamBId]) {
            teamsMap[teamBId].matchesPlayed += 1;
        }

        // Winner team stats
        if (teamsMap[winnerId]) {
            teamsMap[winnerId].wins += 1;
            teamsMap[winnerId].streak += 1;
            if (teamsMap[winnerId].streak > teamsMap[winnerId].maxStreak) {
                teamsMap[winnerId].maxStreak = teamsMap[winnerId].streak;
            }
        }

        // Loser team stats
        if (loserId && teamsMap[loserId]) {
            teamsMap[loserId].losses += 1;
            teamsMap[loserId].streak = 0; // Reset streak
        }

        // Parse round-based scores (e.g. "13-7")
        if (match.score && match.score.includes('-')) {
            const parts = match.score.split('-').map(Number);
            if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                const scoreA = parts[0];
                const scoreB = parts[1];

                if (winnerId === teamAId) {
                    if (teamsMap[teamAId]) {
                        teamsMap[teamAId].roundsWon += scoreA;
                        teamsMap[teamAId].roundsLost += scoreB;
                    }
                    if (loserId && teamsMap[loserId]) {
                        teamsMap[loserId].roundsWon += scoreB;
                        teamsMap[loserId].roundsLost += scoreA;
                    }
                } else {
                    if (teamsMap[teamBId]) {
                        teamsMap[teamBId].roundsWon += scoreB;
                        teamsMap[teamBId].roundsLost += scoreA;
                    }
                    if (loserId && teamsMap[loserId]) {
                        teamsMap[loserId].roundsWon += scoreA;
                        teamsMap[loserId].roundsLost += scoreB;
                    }
                }
            }
        }

        // Player statistics calculation
        const matchWinnerObj = teamsMap[winnerId];
        if (matchWinnerObj && matchWinnerObj.members) {
            for (const p of matchWinnerObj.members) {
                if (!playersMap[p.id]) {
                    playersMap[p.id] = { id: p.id, username: p.username, elo: p.elo, wins: 0, losses: 0, matchesPlayed: 0, streak: 0, maxStreak: 0 };
                }
                playersMap[p.id].wins += 1;
                playersMap[p.id].matchesPlayed += 1;
                playersMap[p.id].streak += 1;
                if (playersMap[p.id].streak > playersMap[p.id].maxStreak) {
                    playersMap[p.id].maxStreak = playersMap[p.id].streak;
                }
            }
        }

        if (loserId && teamsMap[loserId] && teamsMap[loserId].members) {
            for (const p of teamsMap[loserId].members) {
                if (!playersMap[p.id]) {
                    playersMap[p.id] = { id: p.id, username: p.username, elo: p.elo, wins: 0, losses: 0, matchesPlayed: 0, streak: 0, maxStreak: 0 };
                }
                playersMap[p.id].losses += 1;
                playersMap[p.id].matchesPlayed += 1;
                playersMap[p.id].streak = 0;
            }
        }
    }

    const teamsList = Object.values(teamsMap);
    const playersList = Object.values(playersMap);

    // Top players list sorted by win rate and ELO points
    const rankedPlayers = playersList.map(p => {
        const total = p.wins + p.losses;
        const winRate = total > 0 ? parseFloat(((p.wins / total) * 100).toFixed(2)) : 0;
        return { ...p, winRate };
    }).sort((a, b) => b.winRate - a.winRate || b.elo - a.elo || b.wins - a.wins);

    // Resolve Winning Team (highest wins, then round differential)
    const sortedTeams = teamsList.sort((a, b) => b.wins - a.wins || (b.roundsWon - b.roundsLost) - (a.roundsWon - a.roundsLost));
    const winningTeam = sortedTeams[0] || null;

    // MVP Nominee: top player from the winning team
    let mvp = null;
    if (winningTeam && winningTeam.members && winningTeam.members.length > 0) {
        const winningMembersIds = winningTeam.members.map(m => m.id);
        const winningTeamRankedPlayers = rankedPlayers.filter(rp => winningMembersIds.includes(rp.id));
        mvp = winningTeamRankedPlayers[0] || null;
    }
    if (!mvp && rankedPlayers.length > 0) {
        mvp = rankedPlayers[0];
    }

    return {
        tournament: {
            id: tournament._id.toString(),
            name: tournament.name,
            format: tournament.format,
            game: tournament.game?.name || 'Esports Game',
            status: tournament.status
        },
        stats: {
            totalMatches: sortedMatches.length,
            completedMatches: sortedMatches.filter(m => m.status === 'completed').length,
            teamsCount: teamsList.length,
            playersCount: rankedPlayers.length
        },
        winningTeam: winningTeam ? { id: winningTeam.id, name: winningTeam.name, wins: winningTeam.wins } : null,
        mvp,
        topPlayers: rankedPlayers.slice(0, 5),
        streaks: teamsList.map(t => ({ name: t.name, streak: t.maxStreak })).sort((a, b) => b.streak - a.streak).slice(0, 3),
        recentOutcomes: sortedMatches.filter(m => m.status === 'completed' && m.winner).map(m => ({
            round: m.round || 1,
            teamA: m.teamA?.name || 'TBD',
            teamB: m.teamB?.name || 'TBD',
            winner: m.winner?.name || 'TBD',
            score: m.score || 'N/A'
        }))
    };
};

/**
 * Generates tournament highlights using Google Gemini, fallback heuristics,
 * and caches the results in the database.
 * 
 * @param {string} tournamentId - Tournament ID
 * @param {string} [customApiKey] - Private Gemini API Key
 * @returns {Promise<Object>} - The saved TournamentHighlight document
 */
const generateHighlights = async (tournamentId, customApiKey = null) => {
    const compiledStats = await compileTournamentStats(tournamentId);

    let report;
    try {
        const prompt = `
Perform a detailed Tournament Highlights and recap evaluation.

Tournament Info:
- Name: ${compiledStats.tournament.name}
- Game: ${compiledStats.tournament.game}
- Format: ${compiledStats.tournament.format}
- Status: ${compiledStats.tournament.status}

Statistics Summary:
- Total Matches: ${compiledStats.stats.totalMatches}
- Teams Competing: ${compiledStats.stats.teamsCount}
- Active Competitors: ${compiledStats.stats.playersCount}
- Championship Winning Team: ${compiledStats.winningTeam ? compiledStats.winningTeam.name : 'N/A'}

Top Players Ranked:
${compiledStats.topPlayers.map((p, idx) => `${idx + 1}. ${p.username} (Win Rate: ${p.winRate}%, ELO: ${p.elo}, Wins: ${p.wins})`).join('\n')}

MVP Nominee:
- Username: ${compiledStats.mvp ? compiledStats.mvp.username : 'N/A'} (Wins: ${compiledStats.mvp ? compiledStats.mvp.wins : 0}, ELO: ${compiledStats.mvp ? compiledStats.mvp.elo : 1000})

Best Team Win Streaks:
${compiledStats.streaks.map((s, idx) => `${idx + 1}. Team ${s.name} - Max Streak of ${s.streak} consecutive wins`).join('\n')}

Match Results Timeline:
${compiledStats.recentOutcomes.map(o => `- Round ${o.round}: ${o.teamA} vs ${o.teamB} | Winner: ${o.winner} | Score: ${o.score}`).join('\n')}

Evaluate the ELO differences, the winning team's performance, match score margins, player win rates, streaks, and tournament structure. Create a professional, highly readable highlights overview.
Respond ONLY with a valid JSON object matching this structure (do not include any additional markdown, intro, or outro text outside the JSON object):
{
  "recap": "Provide a detailed 3-4 sentence summary recap of the tournament flow, key team matches, and overall outcome.",
  "mvpAnalysis": "Provide a 2-3 sentence analysis of why the nominated MVP was key to their team success, highlighting ELO tier achievements and win ratios.",
  "bestPerformances": "Provide a 2-3 sentence review of the best player and team performances, outstanding stats, and ELO achievements.",
  "keyMoments": "Provide a list of 2-3 key moments or high-stakes matches (referencing round numbers and scores) that defined the tournament's narrative.",
  "futurePredictions": "Provide a 2-3 sentence forward-looking forecast about these top teams and MVP contenders in future seasons."
}
`;
        const systemInstruction = 'You are the CortexClash AI Highlights Engine. You analyze tournament results and return a strict JSON highlight report.';
        const rawReply = await geminiService.generatePredictionText(prompt, systemInstruction, customApiKey);
        report = parseGeminiJSON(rawReply);
    } catch (err) {
        console.error('[tournamentHighlightService] Gemini highlights query failed, using rule-based fallback:', err.message);

        // Fallback heuristics compilation
        report = {
            recap: `The ${compiledStats.tournament.name} tournament witnessed intense battles in the ${compiledStats.tournament.game} category under a ${compiledStats.tournament.format} format. A total of ${compiledStats.stats.totalMatches} matches were played, culminating in ${compiledStats.winningTeam ? compiledStats.winningTeam.name : 'TBD'} claiming the top spot with ${compiledStats.winningTeam ? compiledStats.winningTeam.wins : 0} wins.`,
            mvpAnalysis: compiledStats.mvp 
                ? `Player ${compiledStats.mvp.username} secured the MVP title, demonstrating supreme competence with a win rate of ${compiledStats.mvp.winRate}% and ELO points of ${compiledStats.mvp.elo} inside the bracket.`
                : "No MVP could be determined based on current match telemetry.",
            bestPerformances: compiledStats.winningTeam
                ? `Team ${compiledStats.winningTeam.name} dominated the rankings with ${compiledStats.winningTeam.wins} wins. Among individuals, ${compiledStats.topPlayers[0]?.username || 'N/A'} showed superior form.`
                : "Performances were balanced across all competing squads.",
            keyMoments: compiledStats.recentOutcomes.length > 0
                ? `High-stakes matchups like Round ${compiledStats.recentOutcomes[compiledStats.recentOutcomes.length - 1].round} where ${compiledStats.recentOutcomes[compiledStats.recentOutcomes.length - 1].winner} won with score ${compiledStats.recentOutcomes[compiledStats.recentOutcomes.length - 1].score} marked critical turning points.`
                : "No matches have registered scores to analyze key turning points.",
            futurePredictions: compiledStats.mvp
                ? `Expect MVP ${compiledStats.mvp.username} and top squads like ${compiledStats.winningTeam?.name || 'N/A'} to set the benchmark in upcoming seasons, pushing rank thresholds higher.`
                : "Top performing contenders are expected to dominate subsequent tournament seasons."
        };
    }

    // Save and cache to DB (upsert)
    const highlight = await TournamentHighlight.findOneAndUpdate(
        { tournamentId },
        { $set: { summaryData: compiledStats, report } },
        { new: true, upsert: true }
    );

    return highlight;
};

/**
 * Formats a highlights report into a Markdown document.
 * 
 * @param {Object} highlightObj - Mongoose highlights document
 * @returns {string} - Formatted Markdown string
 */
const exportToMarkdown = (highlightObj) => {
    const { summaryData, report } = highlightObj;
    const tournamentName = summaryData.tournament.name;
    const stats = summaryData.stats;
    const winningTeam = summaryData.winningTeam;
    const mvp = summaryData.mvp;

    return `# CortexClash AI Tournament Highlights: ${tournamentName}

## 📊 Statistics Overview
- **Game Category**: ${summaryData.tournament.game}
- **Bracket Format**: ${summaryData.tournament.format}
- **Matches Completed**: ${stats.completedMatches} / ${stats.totalMatches}
- **Competing Teams**: ${stats.teamsCount}
- **Total Active Players**: ${stats.playersCount}
- **Championship Winning Team**: ${winningTeam ? winningTeam.name : 'N/A'}
- **Nominated Tournament MVP**: ${mvp ? mvp.username : 'N/A'}

---

## 🏆 Tournament Recap
${report.recap}

---

## ⭐ MVP Analysis
${report.mvpAnalysis}

---

## ⚡ Best Performances
${report.bestPerformances}

---

## 🎯 Key Moments
${report.keyMoments}

---

## 🔮 Future Predictions
${report.futurePredictions}
`;
};

/**
 * Formats a highlights report into a PDF document and pipes it into the stream.
 * 
 * @param {Object} highlightObj - Mongoose highlights document
 * @param {WritableStream} resStream - Target writable stream (HTTP Response)
 */
const exportToPDF = (highlightObj, resStream) => {
    try {
        const { summaryData, report } = highlightObj;
        const tournamentName = summaryData.tournament.name;
        const stats = summaryData.stats;
        const winningTeam = summaryData.winningTeam;
        const mvp = summaryData.mvp;

        const doc = new PDFDocument({ margin: 50 });
        doc.pipe(resStream);

        // Title / Brand
        doc.fontSize(24).font('Helvetica-Bold').fillColor('#4f46e5').text('CORTEXCLASH');
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#64748b').text('AI TOURNAMENT HIGHLIGHT REPORT');
        doc.moveDown(1);

        // Tournament Name Header
        doc.fontSize(18).font('Helvetica-Bold').fillColor('#0f172a').text(tournamentName);
        doc.moveDown(0.2);

        // Divider Line
        doc.strokeColor('#e2e8f0');
        doc.lineWidth(1.5);
        doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke();
        doc.moveDown(1.5);

        // Stats Grid
        doc.fontSize(14).font('Helvetica-Bold').fillColor('#4f46e5').text('1. Statistics Overview');
        doc.moveDown(0.5);
        doc.fontSize(10).font('Helvetica').fillColor('#334155');
        doc.text(`• Game Category: ${summaryData.tournament.game}`);
        doc.text(`• Bracket Format: ${summaryData.tournament.format}`);
        doc.text(`• Matches Completed: ${stats.completedMatches} / ${stats.totalMatches}`);
        doc.text(`• Competing Teams: ${stats.teamsCount}`);
        doc.text(`• Total Active Players: ${stats.playersCount}`);
        doc.text(`• Champion Team: ${winningTeam ? winningTeam.name : 'N/A'}`);
        doc.text(`• Tournament MVP: ${mvp ? mvp.username : 'N/A'}`);
        doc.moveDown(1.5);

        // Content drawer helper
        const drawSection = (title, content) => {
            doc.fontSize(14).font('Helvetica-Bold').fillColor('#4f46e5').text(title);
            doc.moveDown(0.5);
            doc.fontSize(10).font('Helvetica').fillColor('#334155').text(content, { align: 'justify', lineGap: 3 });
            doc.moveDown(1.5);
        };

        drawSection('2. Tournament Recap', report.recap);
        drawSection('3. MVP Analysis', report.mvpAnalysis);
        drawSection('4. Best Performances', report.bestPerformances);
        drawSection('5. Key Moments', report.keyMoments);
        drawSection('6. Future Predictions', report.futurePredictions);

        doc.end();
    } catch (err) {
        console.error('PDFKit rendering crash:', err);
        resStream.write('Error generating PDF report.');
        resStream.end();
    }
};

module.exports = {
    compileTournamentStats,
    generateHighlights,
    exportToMarkdown,
    exportToPDF
};
