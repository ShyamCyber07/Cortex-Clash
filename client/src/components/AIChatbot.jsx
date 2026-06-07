import { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, History, Plus, Trash2 } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import UnlockAIModal from './UnlockAIModal';

const Typewriter = ({ text, delay = 8 }) => {
    const shouldReduceMotion = useReducedMotion();
    const [currentText, setCurrentText] = useState('');

    useEffect(() => {
        if (shouldReduceMotion) {
            setCurrentText(text);
            return;
        }
        setCurrentText('');
        let index = 0;
        const interval = setInterval(() => {
            setCurrentText((prev) => prev + (text[index] || ''));
            index++;
            if (index >= text.length) {
                clearInterval(interval);
            }
        }, delay);
        return () => clearInterval(interval);
    }, [text, delay, shouldReduceMotion]);

    return <>{currentText}</>;
};

const AIChatbot = () => {
    const { user } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [sessions, setSessions] = useState([]);
    const [activeSessionId, setActiveSessionId] = useState(null);
    const [messages, setMessages] = useState([
        { role: 'bot', text: 'Hi there! I am the Cortex Clash Support Bot. Ask me about teams, tournaments, or registration.' }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
    const messagesEndRef = useRef(null);
    const chatbotRef = useRef(null); // Ref to detect clicks outside chatbot window

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (isOpen) {
            scrollToBottom();
        }
    }, [messages, isOpen]);

    // Handle clicks outside the chatbot to close it
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (chatbotRef.current && !chatbotRef.current.contains(event.target)) {
                setIsOpen(false);
                setShowHistory(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    const fetchSessions = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!user?._id || !token) return;
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/ai/chat/sessions`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (response.ok) {
                const data = await response.json();
                setSessions(data);
                
                // If there's an active session, update messages from data to keep sync
                if (activeSessionId) {
                    const active = data.find(s => s._id === activeSessionId);
                    if (active && active.messages) {
                        const mapped = active.messages.map(m => ({
                            role: m.role === 'model' ? 'bot' : m.role,
                            text: m.text
                        }));
                        setMessages(mapped);
                    }
                } else if (data.length > 0 && messages.length === 1 && messages[0].role === 'bot') {
                    // Auto-load most recent session if user just opened and is in initial state
                    setActiveSessionId(data[0]._id);
                    if (data[0].messages && data[0].messages.length > 0) {
                        const mapped = data[0].messages.map(m => ({
                            role: m.role === 'model' ? 'bot' : m.role,
                            text: m.text
                        }));
                        setMessages(mapped);
                    }
                }
            }
        } catch (error) {
            console.error('Error fetching chat sessions:', error);
        }
    };

    // Fetch sessions when chat opens and user is logged in
    useEffect(() => {
        if (isOpen && user) {
            fetchSessions();
        }
    }, [isOpen, user?._id]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const token = localStorage.getItem('token');
        if (!user?._id || !token) return;

        const userMsg = input.trim();
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setInput('');
        setIsLoading(true);

        try {
            const headers = { 'Content-Type': 'application/json' };
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }

            const body = { message: userMsg };
            if (activeSessionId) {
                body.sessionId = activeSessionId;
            }

            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/ai/chat`, {
                method: 'POST',
                headers,
                body: JSON.stringify(body)
            });

            if (response.status === 429) {
                setIsLimitModalOpen(true);
                setMessages(prev => [...prev, { role: 'bot', text: 'Daily limit of 20 platform requests reached. Please connect a personal API key in Settings to enjoy unlimited AI access.' }]);
                setIsLoading(false);
                return;
            }

            const data = await response.json();
            if (response.ok) {
                setMessages(prev => [...prev, { role: 'bot', text: data.reply }]);
                if (data.sessionId) {
                    setActiveSessionId(data.sessionId);
                    if (user) {
                        fetchSessions();
                    }
                }
            } else {
                setMessages(prev => [...prev, { role: 'bot', text: data.reply || 'Error: Could not reach the server.' }]);
            }
        } catch (error) {
            setMessages(prev => [...prev, { role: 'bot', text: 'Sorry, I am offline right now.' }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSelectSession = (session) => {
        setActiveSessionId(session._id);
        if (session.messages && session.messages.length > 0) {
            const mapped = session.messages.map(m => ({
                role: m.role === 'model' ? 'bot' : m.role,
                text: m.text
            }));
            setMessages(mapped);
        } else {
            setMessages([
                { role: 'bot', text: 'Hi there! I am the Cortex Clash Support Bot. Ask me about teams, tournaments, or registration.' }
            ]);
        }
        setShowHistory(false);
    };

    const handleDeleteSession = async (sessionId) => {
        try {
            const token = localStorage.getItem('token');
            if (!user?._id || !token) return;
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/ai/chat/sessions/${sessionId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (response.ok) {
                setSessions(prev => prev.filter(s => s._id !== sessionId));
                if (activeSessionId === sessionId) {
                    setActiveSessionId(null);
                    setMessages([
                        { role: 'bot', text: 'Hi there! I am the Cortex Clash Support Bot. Ask me about teams, tournaments, or registration.' }
                    ]);
                }
            }
        } catch (error) {
            console.error('Error deleting session:', error);
        }
    };

    const handleNewChat = () => {
        setActiveSessionId(null);
        setMessages([
            { role: 'bot', text: 'Hi there! I am the Cortex Clash Support Bot. Ask me about teams, tournaments, or registration.' }
        ]);
        setShowHistory(false);
    };

    return (
        <>
            {/* Floating button */}
            <motion.button
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                onClick={() => setIsOpen(true)}
                style={{
                    bottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
                    right: 'calc(1.5rem + env(safe-area-inset-right))'
                }}
                className={`fixed p-4 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/30 transition-transform ${isOpen ? 'hidden' : 'flex'} items-center justify-center z-50`}
            >
                <MessageSquare className="h-6 w-6" />
            </motion.button>

            {/* Chat window */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={chatbotRef}
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 50, scale: 0.9 }}
                        transition={{ duration: 0.2 }}
                        style={{
                            bottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
                            right: 'calc(1.5rem + env(safe-area-inset-right))'
                        }}
                        className="fixed w-80 sm:w-96 h-[500px] max-h-[80vh] bg-slate-900 border border-slate-700/50 flex flex-col rounded-2xl shadow-2xl z-50 overflow-hidden"
                    >
                        {/* Header */}
                        <div className="bg-indigo-600 p-4 font-bold flex justify-between items-center text-white shrink-0">
                            <div className="flex items-center gap-2">
                                <Bot className="h-6 w-6" />
                                <span>Support AI</span>
                            </div>
                            <div className="flex items-center gap-2">
                                {user && (
                                    <button 
                                        type="button"
                                        onClick={() => setShowHistory(!showHistory)} 
                                        title="Chat History"
                                        className={`p-1.5 rounded-md transition-colors flex items-center justify-center ${showHistory ? 'bg-indigo-700' : 'hover:bg-indigo-500'}`}
                                    >
                                        <History className="h-5 w-5" />
                                    </button>
                                )}
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsOpen(false);
                                        setShowHistory(false);
                                    }} 
                                    className="hover:bg-indigo-500 p-1.5 rounded-md transition-colors flex items-center justify-center"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                        </div>

                        {/* Sliding History Drawer */}
                        <AnimatePresence>
                            {showHistory && user && (
                                <>
                                    {/* Backdrop */}
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 0.5 }}
                                        exit={{ opacity: 0 }}
                                        onClick={() => setShowHistory(false)}
                                        className="absolute inset-0 bg-black/60 z-30"
                                    />
                                    {/* Drawer Panel */}
                                    <motion.div
                                        initial={{ x: '-100%' }}
                                        animate={{ x: 0 }}
                                        exit={{ x: '-100%' }}
                                        transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                                        className="absolute top-0 left-0 bottom-0 w-[80%] bg-slate-950 border-r border-slate-800 flex flex-col z-40 p-4 shadow-2xl"
                                    >
                                        <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
                                            <h3 className="font-bold text-white text-sm">Chat History</h3>
                                            <button 
                                                type="button"
                                                onClick={() => setShowHistory(false)}
                                                className="text-gray-400 hover:text-white p-1 rounded transition-colors"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleNewChat}
                                            className="flex items-center justify-center gap-2 w-full py-2 px-3 mb-4 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 hover:text-indigo-300 font-bold rounded-xl border border-indigo-500/30 transition-all text-xs"
                                        >
                                            <Plus className="h-4 w-4" />
                                            New Chat
                                        </button>

                                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                                            {sessions.map((session) => (
                                                <div
                                                    key={session._id}
                                                    onClick={() => handleSelectSession(session)}
                                                    className={`group flex justify-between items-center p-2.5 rounded-xl border cursor-pointer transition-all ${
                                                        activeSessionId === session._id
                                                            ? 'bg-indigo-600/20 border-indigo-500/50 text-white'
                                                            : 'bg-slate-900 border-slate-800/80 hover:bg-slate-800 hover:border-slate-700 text-gray-300'
                                                    }`}
                                                >
                                                    <div className="flex-1 min-w-0 pr-2">
                                                        <p className="text-xs font-semibold truncate leading-tight">
                                                            {session.title || 'New Conversation'}
                                                        </p>
                                                        <span className="text-[10px] text-gray-500 block mt-0.5">
                                                            {new Date(session.updatedAt).toLocaleDateString(undefined, {
                                                                month: 'short',
                                                                day: 'numeric',
                                                                hour: '2-digit',
                                                                minute: '2-digit'
                                                            })}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteSession(session._id);
                                                        }}
                                                        className="opacity-0 group-hover:opacity-100 hover:text-red-400 text-gray-500 p-1.5 rounded transition-all"
                                                        title="Delete conversation"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                            {sessions.length === 0 && (
                                                <div className="text-center py-8 text-gray-500 text-xs font-medium">
                                                    No recent chats
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                </>
							)}
                        </AnimatePresence>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-900/50 custom-scrollbar">
                            {messages.map((msg, index) => (
                                <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-sm' : 'bg-slate-800 text-gray-200 border border-slate-700 rounded-tl-sm'}`}>
                                        <p className="text-sm leading-relaxed whitespace-pre-wrap">
                                            {msg.role === 'bot' && index === messages.length - 1 ? (
                                                <Typewriter text={msg.text} />
                                            ) : (
                                                msg.text
                                            )}
                                        </p>
                                    </div>
                                </div>
                            ))}
                            {isLoading && (
                                <div className="flex justify-start">
                                    <div className="max-w-[80%] rounded-2xl px-4 py-3 bg-slate-800 text-gray-200 border border-slate-700 rounded-tl-sm flex items-center gap-1">
                                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                                        <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input Area */}
                        <form onSubmit={handleSend} className="p-3 bg-slate-800 border-t border-slate-700 flex shrink-0 gap-2">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Type your message..."
                                className="flex-1 bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                            />
                            <button 
                                type="submit" 
                                disabled={!input.trim() || isLoading}
                                className="bg-indigo-600 text-white p-2 rounded-xl hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center min-w-[40px]"
                            >
                                <Send className="h-4 w-4" />
                            </button>
                        </form>
                    </motion.div>
                )}
            </AnimatePresence>
            <UnlockAIModal isOpen={isLimitModalOpen} onClose={() => setIsLimitModalOpen(false)} />
        </>
    );
};

export default AIChatbot;
