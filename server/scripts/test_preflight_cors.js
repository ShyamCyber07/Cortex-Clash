const cors = require('cors');
const { originCheck, allowedOrigins } = require('../config/cors');

const corsMiddleware = cors({
    origin: originCheck,
    credentials: true,
    optionsSuccessStatus: 204
});

function mockPreflight(origin, method, headers, callback) {
    const req = {
        method: 'OPTIONS',
        headers: {
            'origin': origin,
            'access-control-request-method': method,
            'access-control-request-headers': headers
        },
        get: function(name) {
            return this.headers[name.toLowerCase()];
        },
        header: function(name) {
            return this.headers[name.toLowerCase()];
        }
    };
    
    const res = {
        statusCode: 200, // default
        headers: {},
        setHeader: function(name, value) {
            this.headers[name.toLowerCase()] = value;
        },
        getHeader: function(name) {
            return this.headers[name.toLowerCase()];
        },
        status: function(code) {
            this.statusCode = code;
            return this;
        },
        send: function() {
            callback(this);
        },
        end: function() {
            callback(this);
        }
    };
    
    corsMiddleware(req, res, (err) => {
        if (err) {
            res.error = err;
        }
        callback(res);
    });
}

console.log('--- STARTING CORS PREFLIGHT DIRECT TESTS ---');
console.log('Allowed Origins:', allowedOrigins);

const testCases = [
    { origin: 'https://cortexclash.in', method: 'GET', allowed: true },
    { origin: 'https://www.cortexclash.in', method: 'POST', allowed: true },
    { origin: 'http://localhost:5173', method: 'PUT', allowed: true },
    { origin: 'http://localhost:3000', method: 'DELETE', allowed: true },
    { origin: 'https://malicious.com', method: 'GET', allowed: false }
];

let passed = 0;

testCases.forEach((tc, idx) => {
    mockPreflight(tc.origin, tc.method, 'content-type,authorization', (res) => {
        const hasOriginHeader = res.headers['access-control-allow-origin'] === tc.origin;
        const hasCredentialsHeader = res.headers['access-control-allow-credentials'] === 'true';
        
        // If allowed, status should be 204 (optionsSuccessStatus) and CORS headers present
        // If blocked, should return error or not set CORS headers
        const success = tc.allowed 
            ? (res.statusCode === 204 && hasOriginHeader && hasCredentialsHeader)
            : (res.error || !hasOriginHeader);

        if (success) {
            console.log(`[PASS] Case ${idx + 1} (${tc.origin}): Got expected CORS preflight behavior`);
            passed++;
        } else {
            console.error(`[FAIL] Case ${idx + 1} (${tc.origin}): Status=${res.statusCode}, Access-Control-Allow-Origin=${res.headers['access-control-allow-origin']}, Error=${res.error ? res.error.message : 'none'}`);
        }
        
        if (idx === testCases.length - 1) {
            console.log(`\nPreflight CORS summary: ${passed}/${testCases.length} passed.`);
            process.exit(passed === testCases.length ? 0 : 1);
        }
    });
});
