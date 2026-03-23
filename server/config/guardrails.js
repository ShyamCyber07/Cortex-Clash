



const GUARDRAILS = {
    ECONOMY: {
        MAX_ENTRY_FEE: 10000,           
        MAX_PRIZE_PAYOUT: 500000,       
        MAX_DAILY_TRANSFER: 20000       
    },
    TOURNAMENT: {
        MAX_PARTICIPANTS: 1024,         
        MIN_PARTICIPANTS: 2
    },
    INTEGRITY: {
        MAX_SUSPICION_DELTA: 30         
    },
    QUEUES: {
        MAX_RETRIES: 5,                 
        ALERT_BACKLOG_DEPTH: 500,       
        ALERT_FAILED_COUNT: 20          
    },
    SYSTEM: {
        WORKER_HEARTBEAT_TIMEOUT_MS: 300000, 
        MAX_503_ERROR_RATE_PERCENT: 5        
    },
    PROTECTION: {
        
        DEGRADED_QUEUE_DEPTH_ENTER: 500,
        NORMAL_QUEUE_DEPTH_RETURN: 350,
        CRITICAL_FAILED_JOBS_ENTER: 50,
        DEGRADED_FAILED_JOBS_RETURN: 20,

        
        DEGRADED_SUSPICION_SPIKE: 5,
        CRITICAL_SUSPICION_SPIKE: 15,
        DEGRADED_LEDGER_CONFLICTS: 2,
        CRITICAL_LEDGER_CONFLICTS: 10,
        DEGRADED_FAILED_PAYOUTS: 1,
        CRITICAL_FAILED_PAYOUTS: 5
    }
};

module.exports = GUARDRAILS;
