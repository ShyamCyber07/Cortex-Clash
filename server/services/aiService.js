const axios = require('axios');
const AuditLog = require('../models/AuditLog');
const AIPerformance = require('../models/AIPerformance');

const config = require('../config');

const ML_SERVICE_URL = config.mlServiceUrl;








const getPrediction = async (p1Data, p2Data, gameData = {}) => {
    try {
        const payload = {
            p1_rating: p1Data.rating,
            p2_rating: p2Data.rating,
            p1_win_rate: p1Data.winRate,
            p2_win_rate: p2Data.winRate
        };

        
        
        

        const response = await axios.post(ML_SERVICE_URL, payload, { timeout: 2000 });

        if (response.data) {
            
            
            
            
            return response.data;
        }
        return null;
    } catch (error) {
        console.error(`[AI SERVICE] Prediction failed: ${error.message}`);
        
        return null;
    }
};





const recordMatchPredictionResult = async (match) => {
    try {
        if (!match.prediction || !match.winner || match.participants.length < 2) return;

        const p1Id = String(match.participants[0]._id || match.participants[0]);
        const p2Id = String(match.participants[1]._id || match.participants[1]);
        const winnerId = String(match.winner._id || match.winner);

        const actualWinner = winnerId === p1Id ? 'p1' : (winnerId === p2Id ? 'p2' : null);
        if (!actualWinner) return;

        
        const { win_probability, predicted_winner, confidence_score } = match.prediction;
        if (win_probability === undefined || !predicted_winner) return;

        const isCorrect = (predicted_winner === actualWinner);

        
        
        
        
        
        
        const p1_win_prob = predicted_winner === 'p1' ? win_probability : (1 - win_probability);
        const actual_p1_outcome = actualWinner === 'p1' ? 1 : 0;

        const brierScore = Math.pow(p1_win_prob - actual_p1_outcome, 2);

        
        const confidenceDifference = isCorrect ? win_probability : -win_probability;

        await AIPerformance.create({
            match: match._id,
            predictedWinner,
            winProbability: p1_win_prob,
            actualWinner,
            isCorrect,
            brierScore,
            confidenceDifference
        });

        console.log(`[AI SERVICE] Tracked prediction for match ${match._id}: Brier=${brierScore.toFixed(3)}, Correct=${isCorrect}`);

    } catch (err) {
        if (err.code === 11000) return; 
        console.error(`[AI SERVICE] Failed to record prediction result:`, err);
    }
};

module.exports = {
    getPrediction,
    recordMatchPredictionResult
};
