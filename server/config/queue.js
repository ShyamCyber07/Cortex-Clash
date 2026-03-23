const { Queue } = require('bullmq');
const IORedis = require('ioredis');


if (!process.env.REDIS_URL) {
    console.error('FATAL: REDIS_URL missing');
    process.exit(1);
}


const redisConnection = new IORedis(process.env.REDIS_URL, {
    maxRetriesPerRequest: null, 
});


const rankingQueue = new Queue('ranking-updates', { connection: redisConnection, defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } } });
const integrityQueue = new Queue('integrity-analysis', { connection: redisConnection, defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } } });
const aiMetricsQueue = new Queue('ai-metrics', { connection: redisConnection, defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 1000 } } });
const seasonQueue = new Queue('season-rollover', { connection: redisConnection });
const tournamentQueue = new Queue('tournament-advancement', { connection: redisConnection, defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 2000 } } });
const systemQueue = new Queue('system-state', { connection: redisConnection });

module.exports = {
    redisConnection, 
    rankingQueue,
    integrityQueue,
    aiMetricsQueue,
    seasonQueue,
    tournamentQueue,
    systemQueue
};
