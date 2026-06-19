const path = require('path');
const dotenv = require('dotenv');

// Load environment variables early
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const clientUrl = process.env.CLIENT_URL ? process.env.CLIENT_URL.replace(/\/$/, "") : "";
const frontendUrl = process.env.FRONTEND_URL ? process.env.FRONTEND_URL.replace(/\/$/, "") : "";

const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:3000",
    "https://www.cortexclash.in",
    "https://cortexclash.in",
    "https://shyamcyber07.github.io",
    clientUrl,
    frontendUrl
].filter(Boolean);

const originCheck = function (origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, postman, same-origin)
    if (!origin) return callback(null, true);

    const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

    if (process.env.NODE_ENV !== 'production' && isLocalhost) {
        console.log(`[CORS] Allowed Local Development Origin: ${origin}`);
        return callback(null, true);
    }

    if (allowedOrigins.includes(origin)) {
        console.log(`[CORS] Allowed Production Origin: ${origin}`);
        return callback(null, true);
    }

    console.warn(`[CORS] Blocked Unknown Origin: ${origin}`);
    return callback(new Error("Not allowed by CORS"));
};

module.exports = {
    allowedOrigins,
    originCheck
};
