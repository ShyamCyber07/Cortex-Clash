const { Worker } = require('bullmq');
const { redisConnection } = require('../config/queue');
const connectDB = require('../config/db');
require('dotenv').config();

const { _runRankingsUpdate } = require('../services/rankingService');
const { analyzeMatchIntegrity } = require('../services/integrityService');
const { recordMatchPredictionResult } = require('../services/aiService');
const { checkAndResetSeasons } = require('../services/seasonAutomator');
const { advanceTournamentBracket } = require('../services/tournamentAutomator');
const { generateMatchAnalysis } = require('../services/matchAnalysisService');

const Match = require('../models/Match');
const WorkerStatus = require('../models/WorkerStatus');
const os = require('os');
const mongoose = require('mongoose');


connectDB();

const workerId = `worker-${os.hostname()}-${process.pid}`;
console.log(`[BOOT] Spinning up Worker Node: ${workerId}`);

setInterval(async () => {
    try {
        if (mongoose.connection.readyState === 1) { 
            await WorkerStatus.findOneAndUpdate(
                { workerId },
                {
                    workerId,
                    queues: ['rankingQueue', 'integrityQueue', 'aiQueue', 'seasonQueue', 'tournamentQueue'],
                    memoryUsage: process.memoryUsage(),
                    lastSeen: Date.now()
                },
                { upsert: true, new: true }
            );
        }
    } catch (err) {
        console.error(`[WORKER HEARTBEAT FAULT] ${err.message}`);
    }
}, 30000); 




const bindWorkerEvents = (worker, name) => {
    worker.on('completed', job => {
        console.log(`[BULLMQ][${name}] Job ${job.id} completed successfully`);
    });

    worker.on('failed', (job, err) => {
        console.error(`[BULLMQ][${name}] Job ${job?.id} FAILED | Dead Letter Queue Action | Reason: ${err.message}`);
        
        
    });

    worker.on('error', err => {
        console.error(`[BULLMQ][${name}] Redis connection / runtime error:`, err);
    });
};


const rankingWorker = new Worker('ranking-updates', async job => {
    const { matchId } = job.data;
    try {
        await _runRankingsUpdate(matchId);
    } catch (err) {
        throw err; 
    }
}, { connection: redisConnection });
bindWorkerEvents(rankingWorker, 'Rankings');


const integrityWorker = new Worker('integrity-analysis', async job => {
    const { matchId } = job.data;
    try {
        await analyzeMatchIntegrity(matchId);
    } catch (err) {
        throw err;
    }
}, { connection: redisConnection });
bindWorkerEvents(integrityWorker, 'Integrity');


const aiMetricsWorker = new Worker('ai-metrics', async job => {
    const { matchId } = job.data;
    try {
        const match = await Match.findById(matchId).populate('participants').populate('winner');
        if (match) {
            await recordMatchPredictionResult(match);
        }
    } catch (err) {
        throw err;
    }
}, { connection: redisConnection });
bindWorkerEvents(aiMetricsWorker, 'AI Tracking');


const seasonWorker = new Worker('season-rollover', async job => {
    console.log(`[BULLMQ] Processing scheduled Season Rollover check...`);
    try {
        await checkAndResetSeasons();
    } catch (err) {
        throw err;
    }
}, { connection: redisConnection });
bindWorkerEvents(seasonWorker, 'Season');


const tournamentWorker = new Worker('tournament-advancement', async job => {
    const { matchId } = job.data;
    try {
        await advanceTournamentBracket(matchId);
    } catch (err) {
        throw err;
    }
}, { connection: redisConnection });
bindWorkerEvents(tournamentWorker, 'Tournament');

const matchAnalysisWorker = new Worker('match-analysis', async job => {
    const { matchId } = job.data;
    try {
        await generateMatchAnalysis(matchId);
    } catch (err) {
        throw err;
    }
}, { connection: redisConnection });
bindWorkerEvents(matchAnalysisWorker, 'Match Analysis');


console.log('✅ Scalable BullMQ Distributed Workers Initialized globally');


const shutdown = async () => {
    console.log('Shutting down BullMQ workers...');
    await Promise.all([
        rankingWorker.close(),
        integrityWorker.close(),
        aiMetricsWorker.close(),
        seasonWorker.close(),
        tournamentWorker.close(),
        matchAnalysisWorker.close()
    ]);
    console.log('BullMQ exited gracefully');
    process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
