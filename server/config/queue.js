const { Queue } = require('bullmq');
const IORedis = require('ioredis');


if (!process.env.REDIS_URL) {
    if (process.env.NODE_ENV === 'production') {
        console.error('FATAL: REDIS_URL environment variable is missing in production!');
        process.exit(1);
    } else {
        console.warn('WARNING: REDIS_URL environment variable is missing.');
        console.warn('Defaulting to local Redis connection: redis://127.0.0.1:6379');
        console.warn('If you do not have a local Redis server running, the backend queues will not function properly.');
        console.warn('To start the server with a fully mocked memory database and mocked Redis for development, run: npm run dev:mem');
        process.env.REDIS_URL = 'redis://127.0.0.1:6379';
    }
}


const redisConnection = new IORedis(process.env.REDIS_URL, {
    maxRetriesPerRequest: null, 
});

let lastRedisErrorTime = 0;
redisConnection.on('error', (err) => {
    const now = Date.now();
    if (now - lastRedisErrorTime > 30000) {
        console.warn('[REDIS QUEUE WARNING] Connection failed:', err.message);
        lastRedisErrorTime = now;
    }
});


const rankingQueue = new Queue('ranking-updates', { connection: redisConnection, defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } } });
const integrityQueue = new Queue('integrity-analysis', { connection: redisConnection, defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } } });
const aiMetricsQueue = new Queue('ai-metrics', { connection: redisConnection, defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } } });
const seasonQueue = new Queue('season-rollover', { connection: redisConnection });
const tournamentQueue = new Queue('tournament-advancement', { connection: redisConnection, defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 2000 } } });
const systemQueue = new Queue('system-state', { connection: redisConnection });
const matchAnalysisQueue = new Queue('match-analysis', { connection: redisConnection, defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } } });

// Prevent unhandled Queue errors from logging stack traces when Redis is disconnected
const queues = [rankingQueue, integrityQueue, aiMetricsQueue, seasonQueue, tournamentQueue, systemQueue, matchAnalysisQueue];
queues.forEach(queue => {
    if (typeof queue.on === 'function') {
        queue.on('error', () => {
            // Fail silently as the connection warning is handled by redisConnection
        });
    }
});

module.exports = {
    redisConnection, 
    rankingQueue,
    integrityQueue,
    aiMetricsQueue,
    seasonQueue,
    tournamentQueue,
    systemQueue,
    matchAnalysisQueue
};
