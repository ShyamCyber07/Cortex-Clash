const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables early from server/.env
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Shared MockIORedis class defined at the file scope
class MockIORedis {
    constructor() {
        this.get = async () => null;
        this.set = async () => 'OK';
    }
    on() {}
    connect() { return Promise.resolve(); }
}

// Set necessary environment variables
process.env.NODE_ENV = 'development';
// Local-only admin for the in-memory dev database (never used in production)
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@cortexclash.local';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin12345';
process.env.PORT = process.env.PORT || '5000';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'dev-only-insecure-secret-change-me';
process.env.ML_SERVICE_URL = 'http://localhost:8000';
process.env.CLIENT_URL = 'http://localhost:5174'; // Matching the port Vite used
process.env.REDIS_URL = 'redis://localhost:6379'; // Dummy value to pass check

// Passport Google OAuth credentials (dummies)
process.env.GOOGLE_CLIENT_ID = 'dummy-client-id';
process.env.GOOGLE_CLIENT_SECRET = 'dummy-client-secret';
process.env.GOOGLE_CALLBACK_URL = 'http://localhost:5000/api/v1/auth/google/callback';

// Mock sendEmail to log emails to console AND send real emails if SMTP is available
const sendEmailPath = path.resolve(__dirname, '../utils/sendEmail.js');
const realSendEmail = require(sendEmailPath);
require.cache[sendEmailPath] = {
    id: sendEmailPath,
    filename: sendEmailPath,
    loaded: true,
    exports: async (options) => {
        console.log('\n=============================================');
        console.log('--- [DEVELOPMENT MOCK EMAIL] ---');
        console.log(`To: ${options.email}`);
        console.log(`Subject: ${options.subject}`);
        console.log(`Message: ${options.message}`);
        console.log('=============================================\n');
        
        try {
            await realSendEmail(options);
            console.log('[DEVELOPMENT] Real email sent successfully.');
        } catch (err) {
            console.error('[DEVELOPMENT] Failed to send real email:', err.message);
        }
        return Promise.resolve();
    }
};


// Mock IORedis and BullMQ
const ioredisPath = require.resolve('ioredis', { paths: [path.resolve(__dirname, '..')] });
require.cache[ioredisPath] = {
    id: ioredisPath,
    filename: ioredisPath,
    loaded: true,
    exports: MockIORedis
};

const bullmqPath = require.resolve('bullmq', { paths: [path.resolve(__dirname, '..')] });
require.cache[bullmqPath] = {
    id: bullmqPath,
    filename: bullmqPath,
    loaded: true,
    exports: {
        Queue: class MockQueue {
            constructor(name) {
                this.name = name;
            }
            async add(name, data, opts) {
                console.log(`[MOCK QUEUE] Added job "${name}" to queue "${this.name}"`);
                return { id: 'mock-job-id' };
            }
            get client() {
                return new MockIORedis();
            }
        },
        Worker: class MockWorker {
            constructor(name, processor, opts) {
                this.name = name;
                this.processor = processor;
                this.opts = opts;
                console.log(`[MOCK WORKER] Started worker for queue "${name}"`);
            }
            on() {}
            close() {}
        }
    }
};

// Mock redis client in server/index.js
const redisPath = require.resolve('redis', { paths: [path.resolve(__dirname, '..')] });
require.cache[redisPath] = {
    id: redisPath,
    filename: redisPath,
    loaded: true,
    exports: {
        createClient: () => {
            return {
                on: () => {},
                connect: async () => {},
                isReady: false,
                sendCommand: async () => {}
            };
        }
    }
};

// Mock rate-limit-redis to fallback to in-memory rate limiting
const rateLimitRedisPath = require.resolve('rate-limit-redis', { paths: [path.resolve(__dirname, '..')] });
require.cache[rateLimitRedisPath] = {
    id: rateLimitRedisPath,
    filename: rateLimitRedisPath,
    loaded: true,
    exports: {
        RedisStore: class DummyRedisStore {
            constructor() {
                throw new Error('Fallback to memory store');
            }
        }
    }
};

async function start() {
    console.log('Starting MongoMemoryServer for development...');
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mongoServer = await MongoMemoryServer.create({
        instance: {
            port: 27017,
            dbName: 'cortex_clash'
        }
    });
    const mongoUri = mongoServer.getUri();
    process.env.MONGO_URI = mongoUri;
    console.log(`In-memory database started at: ${mongoUri}`);

    // Now start the actual server
    console.log('Starting server...');
    require('../index.js');
}

start().catch(err => {
    console.error('Failed to start development server with memory db:', err);
    process.exit(1);
});
