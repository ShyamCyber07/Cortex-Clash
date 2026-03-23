const { logger } = require('./logger');

let CHAOS_ENABLED = false;
let chaosTimeoutId = null;







const toggleChaos = (status, ttlMinutes = 10) => {
    CHAOS_ENABLED = status;

    
    if (chaosTimeoutId) {
        clearTimeout(chaosTimeoutId);
        chaosTimeoutId = null;
    }

    if (status) {
        logger.warn(`[CHAOS MODE] System chaos engineering is now ACTIVE. Will auto-disable in ${ttlMinutes}m.`);
        chaosTimeoutId = setTimeout(() => {
            CHAOS_ENABLED = false;
            logger.warn(`[CHAOS MODE] TTL expired. Chaos mode automagically DISABLED.`);
        }, ttlMinutes * 60 * 1000);
    } else {
        logger.warn(`[CHAOS MODE] System chaos engineering is now INACTIVE manually.`);
    }

    return CHAOS_ENABLED;
};

const getChaosStatus = () => CHAOS_ENABLED;







const injectChaos = async (context, correlationId = 'N/A') => {
    if (!CHAOS_ENABLED) return;

    
    if (Math.random() < 0.2) {
        const errorMsg = `[CHAOS EXCEPTION] Simulated fatal fault in ${context}`;
        logger.error(errorMsg, { correlationId, chaosContext: context });
        throw new Error(errorMsg);
    }

    
    if (Math.random() < 0.3) {
        const delay = Math.floor(Math.random() * 2900) + 100;
        logger.warn(`[CHAOS LATENCY] Inducing ${delay}ms delay in ${context}`, { correlationId, chaosContext: context });
        await new Promise(resolve => setTimeout(resolve, delay));
    }
};

module.exports = { toggleChaos, getChaosStatus, injectChaos };
