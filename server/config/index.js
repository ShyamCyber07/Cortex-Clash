const dotenv = require('dotenv');
const path = require('path');


dotenv.config({ path: path.resolve(__dirname, '../.env') });

const config = {
    env: process.env.NODE_ENV || 'development',
    port: process.env.PORT || 5000,
    mongoUri: process.env.MONGO_URI,
    jwtSecret: process.env.JWT_SECRET,
    mlServiceUrl: process.env.ML_SERVICE_URL,
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    geminiApiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1'
};


if (!config.mongoUri) {
    console.error('FATAL: MONGO_URI is not defined.');
    process.exit(1);
}

if (!config.jwtSecret) {
    console.error('FATAL: JWT_SECRET is not defined.');
    process.exit(1);
}

// ML_SERVICE_URL is optional: prediction features degrade gracefully
// when the ML service is not deployed.
if (!config.mlServiceUrl) {
    console.warn('ML_SERVICE_URL is not defined - ML prediction features disabled.');
    config.mlServiceUrl = 'http://localhost:8000';
}

module.exports = config;
