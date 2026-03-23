const validateMatchResult = (game, participants, submission) => {
    const { winnerId, score, result } = submission;

    if (!game) throw new Error('Game configuration not found');

    






    switch (game.scoringType) {
        case 'win-loss':
            if (!winnerId) throw new Error('Winner must be selected');
            if (!participants.includes(winnerId)) throw new Error('Invalid winner selected');
            return {
                winner: winnerId,
                score: 'Win', 
                result: { manualWinner: true }
            };

        case 'round-based':
            if (!result || !result.scores) throw new Error('Scores are required for round-based games');

            
            let highScore = -1;
            let computedWinner = null;
            let scoreStringParts = [];

            
            
            participants.forEach(pId => {
                const s = result.scores[pId];
                if (typeof s !== 'number' || s < 0) throw new Error('Invalid score value');
                scoreStringParts.push(s);

                if (s > highScore) {
                    highScore = s;
                    computedWinner = pId;
                } else if (s === highScore) {
                    computedWinner = null; 
                }
            });

            if (!computedWinner) throw new Error('Draws are not supported, play overtime');

            return {
                winner: computedWinner,
                score: scoreStringParts.join('-'),
                result: result 
            };

        case 'points-based':
            
            if (!result || !result.scores) throw new Error('Stats are required');

            let maxPoints = -1;
            let pointsWinner = null;

            participants.forEach(pId => {
                const stats = result.scores[pId]; 
                
                
                const finalScore = stats.score || (stats.kills * 1 + (20 - stats.rank)); 

                if (finalScore > maxPoints) {
                    maxPoints = finalScore;
                    pointsWinner = pId;
                }
            });

            return {
                winner: pointsWinner,
                score: `Points: ${maxPoints}`,
                result: result
            };

        default:
            
            if (!winnerId) throw new Error('Winner must be selected');
            return { winner: winnerId, score: 'Win', result: {} };
    }
};

module.exports = { validateMatchResult };
