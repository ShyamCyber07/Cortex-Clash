// Set mock variables for development
process.env.NODE_ENV = 'development';
process.env.CLIENT_URL = 'https://cortexclash.example.com';
process.env.FRONTEND_URL = 'https://cortexclash.frontend.com';

let { originCheck } = require('../config/cors');

const testOriginsDev = [
    { origin: 'http://localhost:5175', expected: true, label: 'Development alternate port' },
    { origin: 'http://localhost:5173', expected: true, label: 'Development port 5173' },
    { origin: 'http://localhost:3000', expected: true, label: 'Development port 3000' },
    { origin: 'https://www.cortexclash.in', expected: true, label: 'Development primary production domain' },
    { origin: 'https://cortexclash.in', expected: true, label: 'Development apex production domain' },
    { origin: 'https://shyamcyber07.github.io', expected: true, label: 'Development whitelisted production domain' },
    { origin: 'https://cortexclash.example.com', expected: true, label: 'Development CLIENT_URL' },
    { origin: 'https://malicious.com', expected: false, label: 'Development blocked domain' }
];

console.log('--- STARTING CORS DEV ORIGIN TESTS ---');
let passedTests = 0;
let completedTests = 0;

testOriginsDev.forEach(({ origin, expected, label }) => {
    originCheck(origin, (err, allowed) => {
        completedTests++;
        const isAllowed = !err && allowed === true;
        if (isAllowed === expected) {
            console.log(`[PASS] ${label} (${origin}): Got ${isAllowed ? 'Allowed' : 'Blocked'}`);
            passedTests++;
        } else {
            console.error(`[FAIL] ${label} (${origin}): Expected ${expected ? 'Allowed' : 'Blocked'}, but got ${isAllowed ? 'Allowed' : 'Blocked'}`);
        }
    });
});

// Switch to production environment and reload the config
process.env.NODE_ENV = 'production';
delete require.cache[require.resolve('../config/cors')];
({ originCheck } = require('../config/cors'));

const testOriginsProd = [
    { origin: 'http://localhost:5175', expected: false, label: 'Production localhost alternate port (should be blocked)' },
    { origin: 'http://localhost:5173', expected: true, label: 'Production port 5173 (should be allowed)' },
    { origin: 'http://localhost:3000', expected: true, label: 'Production port 3000 (should be allowed)' },
    { origin: 'https://www.cortexclash.in', expected: true, label: 'Production primary production domain' },
    { origin: 'https://cortexclash.in', expected: true, label: 'Production apex production domain' },
    { origin: 'https://shyamcyber07.github.io', expected: true, label: 'Production whitelisted domain' },
    { origin: 'https://cortexclash.example.com', expected: true, label: 'Production CLIENT_URL' },
    { origin: 'https://malicious.com', expected: false, label: 'Production blocked domain' }
];

console.log('\n--- STARTING CORS PRODUCTION ORIGIN TESTS ---');

testOriginsProd.forEach(({ origin, expected, label }) => {
    originCheck(origin, (err, allowed) => {
        completedTests++;
        const isAllowed = !err && allowed === true;
        if (isAllowed === expected) {
            console.log(`[PASS] ${label} (${origin}): Got ${isAllowed ? 'Allowed' : 'Blocked'}`);
            passedTests++;
        } else {
            console.error(`[FAIL] ${label} (${origin}): Expected ${expected ? 'Allowed' : 'Blocked'}, but got ${isAllowed ? 'Allowed' : 'Blocked'}`);
        }
    });
});

console.log(`\n--- Verification Summary: ${passedTests}/${completedTests} passed ---`);
if (passedTests !== completedTests) {
    process.exit(1);
} else {
    process.exit(0);
}
