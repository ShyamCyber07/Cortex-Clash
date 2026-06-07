const config = require('../config');

// A simple memory-safe LRU store to track user conversation history.
class MemoryHistoryStore {
    constructor(maxSessions = 1000, maxHistoryPerSession = 20) {
        this.store = new Map();
        this.maxSessions = maxSessions;
        this.maxHistoryPerSession = maxHistoryPerSession;
    }

    get(key) {
        if (!this.store.has(key)) return [];
        const value = this.store.get(key);
        this.store.delete(key);
        this.store.set(key, value);
        return value;
    }

    set(key, history) {
        if (this.store.has(key)) {
            this.store.delete(key);
        } else if (this.store.size >= this.maxSessions) {
            const oldestKey = this.store.keys().next().value;
            this.store.delete(oldestKey);
        }

        if (history.length > this.maxHistoryPerSession) {
            history = history.slice(history.length - this.maxHistoryPerSession);
        }

        this.store.set(key, history);
    }

    clear(key) {
        this.store.delete(key);
    }
}

const historyStore = new MemoryHistoryStore();

const SYSTEM_INSTRUCTION = `You are the CortexClash Support Assistant. CortexClash is an esports tournament management application.
You are helping users manage teams (captains, players, invites), tournaments (single/double elimination brackets, round robin, scheduling), season leaderboards, and account registrations.
Follow these rules:
1. Always be helpful, polite, and professional.
2. Keep your answers concise, clear, and focused on esports tournament concepts.
3. If users ask about platform rules or features, reference teams, brackets, or registration.
4. If you don't know the answer, politely guide them to contact the platform administrators.`;

/**
 * Call the Google Gemini API to generate a chat response with multi-turn history,
 * featuring automatic failover retry loops for high-demand models.
 * @param {string} sessionKey - Unique session key (typically req.ip).
 * @param {string} userMessage - User input message.
 * @returns {Promise<string>} - Model's text response.
 */
const generateChatReply = async (sessionKey, userMessage, customHistory = null, customApiKey = null) => {
    const apiKey = customApiKey || config.geminiApiKey;
    if (!apiKey) {
        throw new Error('Gemini API key is not configured on the server.');
    }

    const history = customHistory !== null ? customHistory : historyStore.get(sessionKey);
    const userTurn = {
        role: 'user',
        parts: [{ text: userMessage }]
    };
    const contents = [...history, userTurn];

    // Priority list of models to try in case of high demand / transient errors
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-flash'];
    let lastError = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const payload = {
            contents: contents,
            systemInstruction: {
                parts: [{ text: SYSTEM_INSTRUCTION }]
            },
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 1000
            }
        };

        try {
            console.log(`[GeminiService] Attempting call with model: ${model} (session: ${sessionKey})`);
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errText = await response.text();
                console.warn(`[GeminiService] Model ${model} returned error status ${response.status}: ${errText}`);
                lastError = new Error(`Gemini API Error (status ${response.status})`);
                
                // If it is a bad request, do not retry other models
                if (response.status === 400) {
                    throw lastError;
                }
                continue; // Retry with next fallback model
            }

            const data = await response.json();
            const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!replyText) {
                console.error('[GeminiService] Unexpected payload structure:', JSON.stringify(data));
                throw new Error('Unexpected response format.');
            }

            // Save the successful conversation turn to history
            if (customHistory === null) {
                const modelTurn = {
                    role: 'model',
                    parts: [{ text: replyText }]
                };
                historyStore.set(sessionKey, [...contents, modelTurn]);
            }

            return replyText;
        } catch (error) {
            lastError = error;
            console.error(`[GeminiService] Failed with model ${model}: ${error.message}`);
        }
    }

    throw lastError || new Error('All Gemini models failed to generate content.');
};

/**
 * Direct generation for structured prediction analysis prompts.
 * Uses fallback models and is optimized for low-temperature outputs.
 */
const generatePredictionText = async (prompt, systemInstruction = 'You are the CortexClash AI Predictor.', customApiKey = null) => {
    const apiKey = customApiKey || config.geminiApiKey;
    if (!apiKey) {
        throw new Error('Gemini API key is not configured on the server.');
    }

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.5-flash'];
    let lastError = null;

    for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const payload = {
            contents: [{
                role: 'user',
                parts: [{ text: prompt }]
            }],
            systemInstruction: {
                parts: [{ text: systemInstruction }]
            },
            generationConfig: {
                temperature: 0.3, // Lower temperature for more analytical/factual predictions
                maxOutputTokens: 1500
            }
        };

        try {
            console.log(`[GeminiService] Predictor attempting call with model: ${model}`);
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errText = await response.text();
                console.warn(`[GeminiService] Predictor model ${model} returned error status ${response.status}: ${errText}`);
                lastError = new Error(`Gemini API Error (status ${response.status})`);
                continue;
            }

            const data = await response.json();
            const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (replyText) {
                return replyText;
            }
        } catch (error) {
            lastError = error;
            console.error(`[GeminiService] Predictor failed with model ${model}: ${error.message}`);
        }
    }

    throw lastError || new Error('All Gemini models failed to generate prediction text.');
};

module.exports = {
    generateChatReply,
    generatePredictionText,
    historyStore
};
