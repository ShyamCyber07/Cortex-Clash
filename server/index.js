const express = require('express');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const cors = require('cors');
const http = require('http');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const mongoSanitize = require('mongo-sanitize');
const hpp = require('hpp');
const { RedisStore } = require('rate-limit-redis');
const { logger, requestLogger } = require('./utils/logger');
const mongoose = require('mongoose');
const passport = require('passport');

require('./config/passport');


const connectDB = require('./config/db');
const config = require('./config');
const socket = require('./socket');
const seedAdmin = require('./seedAdmin');
const { seasonQueue } = require('./config/queue');


const userRoutes = require('./routes/userRoutes');
const tournamentRoutes = require('./routes/tournamentRoutes');
const gameRoutes = require('./routes/gameRoutes');
const matchRoutes = require('./routes/matchRoutes');
const leaderboardRoutes = require('./routes/leaderboardRoutes');
const seasonRoutes = require('./routes/seasonRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const integrityRoutes = require('./routes/integrityRoutes');
const healthRoutes = require('./routes/healthRoutes');
const aiRoutes = require('./routes/aiRoutes');
const systemRoutes = require('./routes/systemRoutes');
const teamRoutes = require('./routes/teamRoutes');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const achievementRoutes = require('./routes/achievementRoutes');
const predictionRoutes = require('./routes/predictionRoutes');
const adminAnalyticsRoutes = require('./routes/adminAnalyticsRoutes');
const adminCheatRoutes = require('./routes/adminCheatRoutes');
const compareRoutes = require('./routes/compareRoutes');
const recruitmentRoutes = require('./routes/recruitmentRoutes');
const tournamentHighlightRoutes = require('./routes/tournamentHighlightRoutes');
const careerCoachRoutes = require('./routes/careerCoachRoutes');
const supportRoutes = require('./routes/supportRoutes');


const app = express();
const server = http.createServer(app);


app.set("trust proxy", 1);


app.use(helmet());


const { originCheck, allowedOrigins } = require('./config/cors');

app.use(
    cors({
        origin: originCheck,
        credentials: true,
        optionsSuccessStatus: 204
    })
);




app.use(requestLogger);
// Use 5mb limit globally to support base64 icon uploads in game settings
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));
app.use(passport.initialize());


app.use((req, res, next) => {
    const state = mongoose.connection.readyState;
    // 0=disconnected, 1=connected, 2=connecting, 3=disconnecting
    if (state === 0 || state === 3) {
        return res.status(503).json({ message: 'Service Unavailable: Database offline' });
    }
    next();
});


app.use((req, res, next) => {
    if (req.body) req.body = mongoSanitize(req.body);
    if (req.params) req.params = mongoSanitize(req.params);
    if (req.query) req.query = mongoSanitize(req.query);
    next();
});


app.use(hpp());


const redisClient = require('redis').createClient({
    url: process.env.REDIS_URL
});

redisClient.on('error', (err) => logger.warn('[REDIS LIMITER ERROR] Non-fatal fault: ' + err.message));
redisClient.connect().catch(err => logger.error('[REDIS LIMITER] Initial bind failed: ' + err.message));

// Fail-open rate limiter: if Redis is unavailable, skip limiting rather than crashing
const makeStore = () => {
    try {
        return new RedisStore({
            sendCommand: (...args) => redisClient.sendCommand(args),
        });
    } catch {
        return undefined;
    }
};

const limiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => redisClient.isReady === false,
    store: makeStore(),
});
app.use('/api', limiter);

const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    message: 'Too many attempts from this IP, please try again after an hour',
    skip: () => redisClient.isReady === false,
    store: makeStore(),
});
app.use('/api/v1/users/login', authLimiter);
app.use('/api/v1/users/register', authLimiter);


const io = socket.init(server);


const { globalMaintenanceCheck } = require('./middleware/protectionMiddleware');
app.use(globalMaintenanceCheck);


const apiPrefix = `/api/${config.apiVersion}`;

app.use(`${apiPrefix}`, healthRoutes);
app.use(`${apiPrefix}/users`, userRoutes);
app.use(`${apiPrefix}/tournaments`, tournamentRoutes);
app.use(`${apiPrefix}/games`, gameRoutes);
app.use(`${apiPrefix}/matches`, matchRoutes);
app.use(`${apiPrefix}/leaderboard`, leaderboardRoutes);
app.use(`${apiPrefix}/seasons`, seasonRoutes);
app.use(`${apiPrefix}/analytics`, analyticsRoutes);
app.use(`${apiPrefix}/integrity`, integrityRoutes);
app.use(`${apiPrefix}/ai`, aiRoutes);
app.use('/api/ai', aiRoutes);
app.use(`${apiPrefix}/system`, systemRoutes);
app.use(`${apiPrefix}/auth`, authRoutes);
app.use(`${apiPrefix}/admin`, adminRoutes);
app.use(`${apiPrefix}/admin/cheat-detections`, adminCheatRoutes);
app.use(`${apiPrefix}/notifications`, notificationRoutes);
app.use(`${apiPrefix}/achievements`, achievementRoutes);
app.use(`${apiPrefix}/predictions`, predictionRoutes);
app.use(`${apiPrefix}/analytics/admin`, adminAnalyticsRoutes);
app.use(`${apiPrefix}/compare`, compareRoutes);
app.use(`${apiPrefix}/recruitment`, recruitmentRoutes);
app.use(`${apiPrefix}/tournaments`, tournamentHighlightRoutes);
app.use(`${apiPrefix}/career-coach`, careerCoachRoutes);
app.use(`${apiPrefix}/support`, supportRoutes);
app.use('/api/v1/teams', teamRoutes);



app.get('/', (req, res) => {
    res.send(`Cortex Clash API ${config.apiVersion} running...`);
});


app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
});


app.use((err, req, res, next) => {
    console.error(err);
    // Respect status codes set by middleware (e.g. 401 from auth);
    // only unexpected errors become 500, without leaking internals in prod.
    const status = err.status || err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
    const message = status >= 500 && process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message;
    res.status(status).json({ message });
});


const PORT = config.port || 5000;

logger.info('Starting Cortex Clash API Container...');


process.on('unhandledRejection', (err) => {
    logger.error('UNHANDLED REJECTION! 💥 Shutting down...', { error: err.name, msg: err.message, stack: err.stack });
    server.close(() => {
        process.exit(1);
    });
});

process.on('uncaughtException', (err) => {
    logger.error('UNCAUGHT EXCEPTION! 💥 Shutting down...', { error: err.name, msg: err.message, stack: err.stack });
    process.exit(1);
});


connectDB()
    .then(async () => {

        try {
            await seedAdmin();
        } catch (error) {
            console.error('Warning: Seed Admin failed:', error.message);
        }

        server.listen(PORT, () => {
            logger.info(`Server running in ${config.env} mode on port ${PORT}`);
            logger.info(`API accessible at http://localhost:${PORT}${apiPrefix}`);
            logger.info(`Allowed Origins: ${allowedOrigins.join(', ')} (and dynamic localhost ports in development)`);
        });


        seasonQueue.add('check-seasons', {}, {
            repeat: {
                pattern: '0 * * * *'
            }
        });


        server.keepAliveTimeout = 120000;
        server.headersTimeout = 120000;
    })
    .catch((err) => {
        console.error("FATAL: Failed to connect to Database. Server startup aborted.");
        console.error(err);
        process.exit(1);
    });
