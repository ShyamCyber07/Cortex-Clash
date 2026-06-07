// Set mock variables for development
process.env.NODE_ENV = 'development';
process.env.CLIENT_URL = 'https://cortexclash.example.com';
process.env.FRONTEND_URL = 'https://cortexclash.frontend.com';

let { originCheck } = require('../config/cors');

const testOriginsDev = [
    { origin: 'http://localhost:5175', expected: true, label: 'Development alternate port' },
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
    { origin: 'http://localhost:5175', expected: false, label: 'Production localhost (should be blocked)' },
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
