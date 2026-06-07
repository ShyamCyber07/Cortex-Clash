const express = require('express');
const router = express.Router();
const AIPerformance = require('../models/AIPerformance');
const Chat = require('../models/Chat');
const AIAssistantChat = require('../models/AIAssistantChat');
const { protect, admin, optionalProtect } = require('../middleware/authMiddleware');
const { aiLimitCheck } = require('../middleware/aiLimitMiddleware');
const { generateChatReply } = require('../services/geminiService');
const { compileUserContext, fetchStreamingAssistantReply } = require('../services/aiAssistantService');
const rateLimit = require('express-rate-limit');

// Chat rate limiter: limit each IP to 30 requests per minute
const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    message: { reply: 'Too many chat requests from this IP. Please try again in a minute.' },
    standardHeaders: true,
    legacyHeaders: false
});

// POST /api/v1/ai/chat
router.post('/chat', optionalProtect, aiLimitCheck, chatLimiter, async (req, res, next) => {
    try {
        const { message, sessionId } = req.body;
        if (!message || !message.trim()) {
            return res.status(400).json({ reply: "I need a message to process." });
        }

        const trimmedMsg = message.trim();

        // If authenticated user, save/retrieve from DB
        if (req.user) {
            let chatSession;

            if (sessionId) {
                chatSession = await Chat.findOne({ _id: sessionId, userId: req.user._id });
                if (!chatSession) {
                    return res.status(404).json({ reply: "Chat session not found." });
                }
            } else {
                // Determine clean title from the message
                const title = trimmedMsg.length > 30 ? trimmedMsg.substring(0, 30) + '...' : trimmedMsg;
                chatSession = new Chat({
                    userId: req.user._id,
                    title,
                    messages: []
                });
            }

            // Extract last 10 messages before pushing the new one
            const lastTen = chatSession.messages.slice(-10);
            const customHistory = lastTen.map(msg => ({
                role: msg.role === 'assistant' ? 'model' : msg.role,
                parts: [{ text: msg.text }]
            }));

            // Push current user message
            chatSession.messages.push({ role: 'user', text: trimmedMsg });

            // Generate reply
            const customApiKey = req.user ? req.user.getDecryptedApiKey() : null;
            const reply = await generateChatReply(chatSession._id.toString(), trimmedMsg, customHistory, customApiKey);

            // Push model reply
            chatSession.messages.push({ role: 'model', text: reply });

            // Save to DB
            await chatSession.save();

            return res.json({
                reply,
                sessionId: chatSession._id,
                title: chatSession.title,
                messages: chatSession.messages
            });
        }

        // Guest fallback (original logic using memory LRU store by IP)
        const reply = await generateChatReply(req.ip, trimmedMsg);
        res.json({ reply });
    } catch (err) {
        console.error('ERROR IN AI CHAT ROUTE:', err);
        if (err.message && err.message.includes('not configured')) {
            return res.status(503).json({ reply: 'Chat Support is temporarily unavailable due to missing configurations.' });
        }
        res.status(500).json({ reply: 'Sorry, I encountered an error while processing your request.' });
    }
});

// GET /api/v1/ai/chat/sessions
router.get('/chat/sessions', protect, async (req, res, next) => {
    try {
        const sessions = await Chat.find({ userId: req.user._id }).sort({ updatedAt: -1 });
        res.json(sessions);
    } catch (err) {
        console.error('ERROR FETCHING CHAT SESSIONS:', err);
        next(err);
    }
});

// POST /api/v1/ai/chat/sessions
router.post('/chat/sessions', protect, async (req, res, next) => {
    try {
        const chatSession = new Chat({
            userId: req.user._id,
            title: 'New Conversation',
            messages: []
        });
        await chatSession.save();
        res.status(201).json(chatSession);
    } catch (err) {
        console.error('ERROR CREATING CHAT SESSION:', err);
        next(err);
    }
});

// DELETE /api/v1/ai/chat/sessions/:sessionId
router.delete('/chat/sessions/:sessionId', protect, async (req, res, next) => {
    try {
        const deletedSession = await Chat.findOneAndDelete({
            _id: req.params.sessionId,
            userId: req.user._id
        });

        if (!deletedSession) {
            return res.status(404).json({ message: 'Chat session not found or unauthorized.' });
        }

        res.json({ message: 'Chat session deleted successfully.', sessionId: req.params.sessionId });
    } catch (err) {
        console.error('ERROR DELETING CHAT SESSION:', err);
        next(err);
    }
});


const { generateCoachingFeedback } = require('../services/coachingService');

// POST /api/v1/ai/coach
router.post('/coach', protect, aiLimitCheck, chatLimiter, async (req, res, next) => {
    try {
        const { message } = req.body;
        
        // If they ask to improve (or start empty), generate full diagnostic report
        if (!message || message.trim().toLowerCase() === 'how can i improve?') {
            const User = require('../models/User');
            const user = await User.findById(req.user._id).populate({
                path: 'matchHistory',
                options: { limit: 10, sort: { createdAt: -1 } },
                populate: [
                    { path: 'tournamentId', select: 'name format' },
                    { path: 'teamA', select: 'name' },
                    { path: 'teamB', select: 'name' }
                ]
            });

            if (!user) {
                return res.status(404).json({ reply: 'User not found' });
            }

            const feedback = await generateCoachingFeedback(user);
            return res.json({ reply: feedback });
        }

        // Otherwise, it's a follow-up conversation in the coaching context
        const sessionKey = `coaching_${req.user._id}`;
        const customApiKey = req.user.getDecryptedApiKey();
        const reply = await generateChatReply(sessionKey, message.trim(), null, customApiKey);
        res.json({ reply });
    } catch (err) {
        console.error('ERROR IN AI COACH ROUTE:', err);
        if (err.message && err.message.includes('not configured')) {
            return res.status(503).json({ reply: 'AI Coaching is temporarily unavailable due to missing configurations.' });
        }
        res.status(500).json({ reply: 'Sorry, I encountered an error while processing your request.' });
    }
});

const MatchAnalysis = require('../models/MatchAnalysis');

// GET /api/v1/ai/match/:matchId/analysis
router.get('/match/:matchId/analysis', protect, async (req, res, next) => {
    try {
        const analysis = await MatchAnalysis.findOne({
            matchId: req.params.matchId,
            playerId: req.user._id
        });

        if (!analysis) {
            return res.status(404).json({ message: 'Match analysis not found or not generated yet.' });
        }

        res.json(analysis);
    } catch (err) {
        console.error('[AI ROUTES] Error fetching match analysis:', err.message);
        next(err);
    }
});

router.get('/metrics', protect, admin, async (req, res, next) => {
    try {
        const historyLimit = 100;
        const recentPerformances = await AIPerformance.find({})
            .sort({ createdAt: -1 })
            .limit(historyLimit);

        if (recentPerformances.length === 0) {
            return res.json({
                totalAnalyzed: 0,
                accuracy: 0,
                avgBrierScore: 0,
                avgConfidence: 0,
                history: []
            });
        }

        let correctPredictions = 0;
        let totalBrierScore = 0;
        let totalWinProbability = 0;

        recentPerformances.forEach(p => {
            if (p.isCorrect) correctPredictions++;
            totalBrierScore += p.brierScore;
            totalWinProbability += p.winProbability;
        });

        const totalAnalyzed = recentPerformances.length;
        const accuracy = (correctPredictions / totalAnalyzed) * 100;
        const avgBrierScore = totalBrierScore / totalAnalyzed;
        const avgConfidence = (totalWinProbability / totalAnalyzed) * 100;

        res.json({
            totalAnalyzed,
            accuracy: accuracy.toFixed(2),
            avgBrierScore: avgBrierScore.toFixed(4),
            avgConfidence: avgConfidence.toFixed(2),
            history: recentPerformances
        });

    } catch (err) {
        console.error(`[AI ROUTES] Error fetching metrics: ${err.message}`);
        next(err);
    }
});

// GET /api/v1/ai/assistant/sessions - Retrieve all AI Assistant chat sessions for the player
router.get('/assistant/sessions', protect, async (req, res, next) => {
    try {
        const sessions = await AIAssistantChat.find({ userId: req.user._id }).sort({ updatedAt: -1 });
        res.json(sessions);
    } catch (err) {
        console.error('[AI ROUTES] Error fetching assistant sessions:', err);
        next(err);
    }
});

// GET /api/v1/ai/assistant/sessions/:sessionId - Retrieve specific session messages
router.get('/assistant/sessions/:sessionId', protect, async (req, res, next) => {
    try {
        const session = await AIAssistantChat.findOne({ _id: req.params.sessionId, userId: req.user._id });
        if (!session) {
            return res.status(404).json({ message: 'Session not found.' });
        }
        res.json(session);
    } catch (err) {
        console.error('[AI ROUTES] Error fetching assistant session:', err);
        next(err);
    }
});

// POST /api/v1/ai/assistant/sessions - Create new blank session
router.post('/assistant/sessions', protect, async (req, res, next) => {
    try {
        const chatSession = new AIAssistantChat({
            userId: req.user._id,
            title: 'New Conversation',
            messages: []
        });
        await chatSession.save();
        res.status(201).json(chatSession);
    } catch (err) {
        console.error('[AI ROUTES] Error creating assistant session:', err);
        next(err);
    }
});

// DELETE /api/v1/ai/assistant/sessions/:sessionId - Delete a session
router.delete('/assistant/sessions/:sessionId', protect, async (req, res, next) => {
    try {
        const deletedSession = await AIAssistantChat.findOneAndDelete({
            _id: req.params.sessionId,
            userId: req.user._id
        });

        if (!deletedSession) {
            return res.status(404).json({ message: 'Session not found or unauthorized.' });
        }

        res.json({ message: 'Session deleted successfully.', sessionId: req.params.sessionId });
    } catch (err) {
        console.error('[AI ROUTES] Error deleting assistant session:', err);
        next(err);
    }
});

// POST /api/v1/ai/assistant/chat - Stream chat reply from Gemini containing DB profile context
router.post('/assistant/chat', protect, aiLimitCheck, chatLimiter, async (req, res, next) => {
    try {
        const { message, sessionId } = req.body;
        if (!message || !message.trim()) {
            return res.status(400).json({ reply: 'I need a message to process.' });
        }

        const trimmedMsg = message.trim();
        let chatSession;

        if (sessionId) {
            chatSession = await AIAssistantChat.findOne({ _id: sessionId, userId: req.user._id });
            if (!chatSession) {
                return res.status(404).json({ reply: 'Session not found.' });
            }
        } else {
            const title = trimmedMsg.length > 30 ? trimmedMsg.substring(0, 30) + '...' : trimmedMsg;
            chatSession = new AIAssistantChat({
                userId: req.user._id,
                title,
                messages: []
            });
        }

        const lastTen = chatSession.messages.slice(-10);
        const contents = lastTen.map(msg => ({
            role: msg.role === 'model' ? 'model' : 'user',
            parts: [{ text: msg.text }]
        }));

        contents.push({
            role: 'user',
            parts: [{ text: trimmedMsg }]
        });

        const userContext = await compileUserContext(req.user._id);
        const customApiKey = req.user.getDecryptedApiKey();
        const { response } = await fetchStreamingAssistantReply(contents, userContext, customApiKey);

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders();

        res.write(`data: ${JSON.stringify({ sessionId: chatSession._id, title: chatSession.title })}\n\n`);

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let fullReply = '';

        let braceCount = 0;
        let startIndex = -1;
        let inString = false;
        let escapeNext = false;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            let lastEndIndex = -1;
            for (let i = 0; i < buffer.length; i++) {
                const char = buffer[i];

                if (escapeNext) {
                    escapeNext = false;
                    continue;
                }

                if (char === '\\') {
                    escapeNext = true;
                    continue;
                }

                if (char === '"') {
                    inString = !inString;
                    continue;
                }

                if (!inString) {
                    if (char === '{') {
                        if (braceCount === 0) {
                            startIndex = i;
                        }
                        braceCount++;
                    } else if (char === '}') {
                        braceCount--;
                        if (braceCount === 0 && startIndex !== -1) {
                            const jsonStr = buffer.substring(startIndex, i + 1);
                            lastEndIndex = i;
                            startIndex = -1;

                            try {
                                const parsed = JSON.parse(jsonStr);
                                const textVal = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
                                if (textVal) {
                                    fullReply += textVal;
                                    res.write(`data: ${JSON.stringify({ text: textVal })}\n\n`);
                                }
                            } catch (e) {
                                // Ignore parse errors on incomplete chunks
                            }
                        }
                    }
                }
            }

            if (lastEndIndex !== -1) {
                buffer = buffer.substring(lastEndIndex + 1);
            }
        }

        chatSession.messages.push({ role: 'user', text: trimmedMsg });
        chatSession.messages.push({ role: 'model', text: fullReply });
        await chatSession.save();

        res.write('data: [DONE]\n\n');
        res.end();

    } catch (err) {
        console.error('ERROR IN AI ASSISTANT CHAT STREAM:', err);
        if (res.headersSent) {
            res.write(`data: ${JSON.stringify({ error: 'Sorry, I encountered an error during stream transmission.' })}\n\n`);
            res.end();
        } else {
            if (err.message && err.message.includes('not configured')) {
                return res.status(503).json({ reply: 'AI Assistant is temporarily unavailable due to missing configurations.' });
            }
            res.status(500).json({ reply: 'Sorry, I encountered an error while processing your request.' });
        }
    }
});

// POST /api/v1/ai/connect-key
router.post('/connect-key', protect, async (req, res, next) => {
    try {
        const { geminiApiKey } = req.body;
        if (!geminiApiKey || !geminiApiKey.trim()) {
            return res.status(400).json({ message: 'Gemini API key is required.' });
        }

        const cleanKey = geminiApiKey.trim();

        // Validate API Key against Gemini
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${cleanKey}`;
        const validationRes = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: 'validation ping' }] }]
            })
        });

        if (!validationRes.ok) {
            return res.status(400).json({ message: 'Invalid Gemini API Key. Please verify key credentials and permissions.' });
        }

        req.user.encryptAndSetApiKey(cleanKey);
        await req.user.save();

        res.json({ message: 'Gemini API key connected successfully.' });
    } catch (err) {
        console.error('[AI ROUTES] Error connecting API key:', err.message);
        next(err);
    }
});

// PUT /api/v1/ai/update-key
router.put('/update-key', protect, async (req, res, next) => {
    try {
        const { geminiApiKey } = req.body;
        if (!geminiApiKey || !geminiApiKey.trim()) {
            return res.status(400).json({ message: 'Gemini API key is required.' });
        }

        const cleanKey = geminiApiKey.trim();

        // Validate API Key against Gemini
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${cleanKey}`;
        const validationRes = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: 'validation ping' }] }]
            })
        });

        if (!validationRes.ok) {
            return res.status(400).json({ message: 'Invalid Gemini API Key. Please verify key credentials and permissions.' });
        }

        req.user.encryptAndSetApiKey(cleanKey);
        await req.user.save();

        res.json({ message: 'Gemini API key updated successfully.' });
    } catch (err) {
        console.error('[AI ROUTES] Error updating API key:', err.message);
        next(err);
    }
});

// DELETE /api/v1/ai/remove-key
router.delete('/remove-key', protect, async (req, res, next) => {
    try {
        req.user.geminiApiKey = '';
        req.user.hasCustomGeminiKey = false;
        await req.user.save();
        res.json({ message: 'Gemini API key removed successfully.' });
    } catch (err) {
        console.error('[AI ROUTES] Error removing API key:', err.message);
        next(err);
    }
});

// GET /api/v1/ai/key-status
router.get('/key-status', protect, async (req, res, next) => {
    try {
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const resetDate = req.user.aiRequestResetDate;
        if (!resetDate || new Date(resetDate) < startOfToday) {
            req.user.aiRequestsToday = 0;
            req.user.aiRequestResetDate = new Date();
            await req.user.save();
        }

        res.json({
            hasCustomGeminiKey: req.user.hasCustomGeminiKey,
            aiRequestsToday: req.user.aiRequestsToday,
            aiRequestResetDate: req.user.aiRequestResetDate
        });
    } catch (err) {
        console.error('[AI ROUTES] Error checking API key status:', err.message);
        next(err);
    }
});

module.exports = router;

