import { useState, useRef, useEffect } from 'react';
import { 
    MessageSquare, X, Send, Bot, History, Plus, Trash2, 
    ArrowLeft, HelpCircle, FileText, ChevronRight, 
    AlertCircle, Clock, CheckCircle2, ShieldAlert,
    LifeBuoy, Tag, AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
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

const FAQ_ITEMS = [
    {
        q: "How do I register for a tournament?",
        a: "Navigate to the 'Tournaments' section from the sidebar/navbar, click on an active tournament card to open details, and press the 'Register' or 'Join Team' button. Ensure you have the required MMR or team members if applicable."
    },
    {
        q: "What is CRX and how can I earn it?",
        a: "CRX is the platform utility token of Cortex Clash. You can earn CRX by winning matches in registered tournaments, completing specific achievements, or ranking high in active seasons."
    },
    {
        q: "What is the AI Integrity System?",
        a: "Our system analyzes match data in real time to detect abnormalities, aim assist indicators, or scripting behaviors. If flagged, matches are put under review by administrators to maintain esports integrity."
    },
    {
        q: "How do I dispute a match outcome?",
        a: "If a match result is incorrect or disputed, go to the Match Room page and select 'Dispute'. Alternatively, submit a Support Ticket here under the 'Tournament' category with a replay link or screenshots."
    },
    {
        q: "How do I change my team profile?",
        a: "Head to the 'Team Dashboard' page. If you are the team owner or captain, click 'Edit Team' to modify the team name, logo, or invite/kick members."
    }
];

const SupportWidget = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const shouldReduceMotion = useReducedMotion();

    // Hide floating support button on chat-heavy sub-pages to prevent interface clashing
    const hiddenPaths = ['/ai-assistant', '/ai-coach', '/career-coach', '/admin/support'];
    if (hiddenPaths.includes(location.pathname) || location.pathname.startsWith('/matches/')) {
        return null;
    }
    
    // UI states
    const [isOpen, setIsOpen] = useState(false);
    const [currentView, setCurrentView] = useState('HUB'); // HUB, AI_CHAT, CREATE_TICKET, MY_TICKETS, FAQ
    
    // FAQ state
    const [openFaqIndex, setOpenFaqIndex] = useState(null);

    // AI chatbot states (reused from AIChatbot.jsx)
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
    const widgetRef = useRef(null);

    // Support ticket states
    const [tickets, setTickets] = useState([]);
    const [ticketsLoading, setTicketsLoading] = useState(false);
    const [selectedTicket, setSelectedTicket] = useState(null);
    
    // Create Ticket form states
    const [ticketCategory, setTicketCategory] = useState('Tournament');
    const [ticketPriority, setTicketPriority] = useState('medium');
    const [ticketSubject, setTicketSubject] = useState('');
    const [ticketMessage, setTicketMessage] = useState('');
    const [submittingTicket, setSubmittingTicket] = useState(false);
    const [ticketSuccess, setTicketSuccess] = useState(false);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        if (isOpen && currentView === 'AI_CHAT') {
            scrollToBottom();
        }
    }, [messages, isOpen, currentView]);

    // Handle clicks outside the widget container to close it
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (widgetRef.current && !widgetRef.current.contains(event.target)) {
                // If limit modal is open, don't close widget
                if (document.getElementById('unlock-ai-modal')) return;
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

    // Fetch AI chat sessions
    const fetchSessions = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!user?._id || !token) return;
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/ai/chat/sessions`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const data = await response.json();
                setSessions(data);
                
                if (activeSessionId) {
                    const active = data.find(s => s._id === activeSessionId);
                    if (active && active.messages) {
                        setMessages(active.messages.map(m => ({
                            role: m.role === 'model' ? 'bot' : m.role,
                            text: m.text
                        })));
                    }
                } else if (data.length > 0 && messages.length === 1 && messages[0].role === 'bot') {
                    setActiveSessionId(data[0]._id);
                    if (data[0].messages && data[0].messages.length > 0) {
                        setMessages(data[0].messages.map(m => ({
                            role: m.role === 'model' ? 'bot' : m.role,
                            text: m.text
                        })));
                    }
                }
            }
        } catch (error) {
            console.error('Error fetching chat sessions:', error);
        }
    };

    // Fetch support tickets
    const fetchTickets = async () => {
        const token = localStorage.getItem('token');
        if (!user?._id || !token) return;
        setTicketsLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/support/tickets`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const data = await response.json();
                setTickets(data);
            }
        } catch (error) {
            console.error('Error fetching tickets:', error);
        } finally {
            setTicketsLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            if (user) {
                fetchSessions();
                fetchTickets();
            }
        }
    }, [isOpen, user?._id]);

    // Handle sending message in AI chat
    const handleSendAIChat = async (e) => {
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
            setMessages(session.messages.map(m => ({
                role: m.role === 'model' ? 'bot' : m.role,
                text: m.text
            })));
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
                headers: { 'Authorization': `Bearer ${token}` }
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

    // Submit a support ticket
    const handleSubmitTicket = async (e) => {
        e.preventDefault();
        if (!ticketSubject.trim() || !ticketMessage.trim()) return;

        const token = localStorage.getItem('token');
        if (!user?._id || !token) return;

        setSubmittingTicket(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/support/tickets`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    category: ticketCategory,
                    priority: ticketPriority,
                    subject: ticketSubject,
                    message: ticketMessage
                })
            });

            if (response.ok) {
                setTicketSuccess(true);
                setTicketSubject('');
                setTicketMessage('');
                fetchTickets();
                setTimeout(() => {
                    setTicketSuccess(false);
                    setCurrentView('MY_TICKETS');
                }, 1800);
            }
        } catch (err) {
            console.error('Error submitting ticket:', err);
        } finally {
            setSubmittingTicket(false);
        }
    };

    const handleBack = () => {
        if (selectedTicket) {
            setSelectedTicket(null);
        } else {
            setCurrentView('HUB');
        }
    };

    return (
        <>
            {/* Floating button */}
            <motion.button
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                onClick={() => {
                    setIsOpen(true);
                    setCurrentView('HUB');
                }}
                style={{
                    bottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
                    right: 'calc(1.5rem + env(safe-area-inset-right))'
                }}
                className={`fixed p-4 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/30 transition-transform ${isOpen ? 'hidden' : 'flex'} items-center justify-center z-50 cursor-pointer`}
            >
                <LifeBuoy className="h-6 w-6 animate-pulse" />
            </motion.button>

            {/* Support Center Widget Window */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={widgetRef}
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 50, scale: 0.9 }}
                        transition={{ duration: 0.2 }}
                        style={{
                            bottom: 'calc(1.5rem + env(safe-area-inset-bottom))',
                            right: 'calc(1.5rem + env(safe-area-inset-right))'
                        }}
                        className="fixed w-80 sm:w-96 h-[520px] max-h-[85vh] bg-slate-900 border border-slate-700/50 flex flex-col rounded-2xl shadow-2xl z-50 overflow-hidden"
                    >
                        {/* Header */}
                        <div className="bg-indigo-600 p-4 font-bold flex justify-between items-center text-white shrink-0">
                            <div className="flex items-center gap-2">
                                {currentView !== 'HUB' && (
                                    <button 
                                        onClick={handleBack} 
                                        className="mr-1 hover:bg-indigo-500 p-1 rounded transition-colors cursor-pointer"
                                        title="Back"
                                    >
                                        <ArrowLeft className="h-4 w-4" />
                                    </button>
                                )}
                                <LifeBuoy className="h-5 w-5" />
                                <span>
                                    {currentView === 'HUB' && 'Support Center'}
                                    {currentView === 'AI_CHAT' && 'AI Assistant'}
                                    {currentView === 'CREATE_TICKET' && 'Create Ticket'}
                                    {currentView === 'MY_TICKETS' && (selectedTicket ? 'Ticket Details' : 'My Tickets')}
                                    {currentView === 'FAQ' && 'Help Center'}
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                {currentView === 'AI_CHAT' && user && (
                                    <button 
                                        type="button"
                                        onClick={() => setShowHistory(!showHistory)} 
                                        title="Chat History"
                                        className={`p-1.5 rounded-md transition-colors flex items-center justify-center cursor-pointer ${showHistory ? 'bg-indigo-700' : 'hover:bg-indigo-500'}`}
                                    >
                                        <History className="h-4.5 w-4.5" />
                                    </button>
                                )}
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsOpen(false);
                                        setShowHistory(false);
                                        setSelectedTicket(null);
                                    }} 
                                    className="hover:bg-indigo-500 p-1.5 rounded-md transition-colors flex items-center justify-center cursor-pointer"
                                >
                                    <X className="h-4.5 w-4.5" />
                                </button>
                            </div>
                        </div>

                        {/* Slide-out Drawer for AI history */}
                        <AnimatePresence>
                            {showHistory && user && currentView === 'AI_CHAT' && (
                                <>
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 0.5 }}
                                        exit={{ opacity: 0 }}
                                        onClick={() => setShowHistory(false)}
                                        className="absolute inset-0 bg-black/60 z-30"
                                    />
                                    <motion.div
                                        initial={{ x: '-100%' }}
                                        animate={{ x: 0 }}
                                        exit={{ x: '-100%' }}
                                        transition={{ type: 'spring', damping: 25, stiffness: 220 }}
                                        className="absolute top-0 left-0 bottom-0 w-[80%] bg-slate-950 border-r border-slate-800 flex flex-col z-40 p-4 shadow-2xl"
                                    >
                                        <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-800">
                                            <h3 className="font-bold text-white text-xs">Chat History</h3>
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
                                            className="flex items-center justify-center gap-2 w-full py-2 px-3 mb-4 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 hover:text-indigo-300 font-bold rounded-xl border border-indigo-500/30 transition-all text-[11px]"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                            New Chat
                                        </button>
                                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                                            {sessions.map((session) => (
                                                <div
                                                    key={session._id}
                                                    onClick={() => handleSelectSession(session)}
                                                    className={`group flex justify-between items-center p-2 rounded-xl border cursor-pointer transition-all ${
                                                        activeSessionId === session._id
                                                            ? 'bg-indigo-600/20 border-indigo-500/50 text-white'
                                                            : 'bg-slate-900 border-slate-800/80 hover:bg-slate-800 hover:border-slate-700 text-gray-300'
                                                    }`}
                                                >
                                                    <div className="flex-1 min-w-0 pr-2">
                                                        <p className="text-[11px] font-semibold truncate leading-tight">
                                                            {session.title || 'New Conversation'}
                                                        </p>
                                                        <span className="text-[9px] text-gray-500 block mt-0.5">
                                                            {new Date(session.updatedAt).toLocaleDateString()}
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
                                                        <Trash2 className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            ))}
                                            {sessions.length === 0 && (
                                                <div className="text-center py-8 text-gray-500 text-[11px] font-medium">
                                                    No recent chats
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                </>
                            )}
                        </AnimatePresence>

                        {/* View Contents */}
                        <div className="flex-1 overflow-y-auto bg-slate-900/50 flex flex-col relative custom-scrollbar">
                            
                            {/* HUB VIEW */}
                            {currentView === 'HUB' && (
                                <div className="p-5 space-y-4 flex-1 flex flex-col justify-center">
                                    <div className="text-center mb-2">
                                        <h3 className="text-lg font-bold text-white mb-1">Cortex Support</h3>
                                        <p className="text-xs text-slate-400">Choose an option below to assist you.</p>
                                    </div>

                                    <div className="space-y-2.5">
                                        {/* AI Assistant */}
                                        <button
                                            onClick={() => setCurrentView('AI_CHAT')}
                                            className="w-full text-left p-3.5 bg-slate-800/50 hover:bg-indigo-600/15 border border-slate-700/60 hover:border-indigo-500/50 rounded-xl flex items-center justify-between group transition-all cursor-pointer"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                                                    <Bot className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-white leading-none group-hover:text-indigo-300 transition-colors">AI Support Bot</h4>
                                                    <p className="text-[11px] text-slate-400 mt-1">Chat for instant answers and help.</p>
                                                </div>
                                            </div>
                                            <ChevronRight className="h-4 w-4 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                                        </button>

                                        {/* Create Support Ticket */}
                                        <button
                                            onClick={() => setCurrentView('CREATE_TICKET')}
                                            className="w-full text-left p-3.5 bg-slate-800/50 hover:bg-indigo-600/15 border border-slate-700/60 hover:border-indigo-500/50 rounded-xl flex items-center justify-between group transition-all cursor-pointer"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                                                    <Plus className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-white leading-none group-hover:text-indigo-300 transition-colors">Create Support Ticket</h4>
                                                    <p className="text-[11px] text-slate-400 mt-1">Submit detailed cases to admins.</p>
                                                </div>
                                            </div>
                                            <ChevronRight className="h-4 w-4 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                                        </button>

                                        {/* My Tickets */}
                                        <button
                                            onClick={() => setCurrentView('MY_TICKETS')}
                                            className="w-full text-left p-3.5 bg-slate-800/50 hover:bg-indigo-600/15 border border-slate-700/60 hover:border-indigo-500/50 rounded-xl flex items-center justify-between group transition-all cursor-pointer"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                                                    <FileText className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-white leading-none group-hover:text-indigo-300 transition-colors">My Support Tickets</h4>
                                                    <p className="text-[11px] text-slate-400 mt-1">Track response status and replies.</p>
                                                </div>
                                            </div>
                                            <ChevronRight className="h-4 w-4 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                                        </button>

                                        {/* FAQ */}
                                        <button
                                            onClick={() => setCurrentView('FAQ')}
                                            className="w-full text-left p-3.5 bg-slate-800/50 hover:bg-indigo-600/15 border border-slate-700/60 hover:border-indigo-500/50 rounded-xl flex items-center justify-between group transition-all cursor-pointer"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                                                    <HelpCircle className="h-5 w-5" />
                                                </div>
                                                <div>
                                                    <h4 className="text-sm font-bold text-white leading-none group-hover:text-indigo-300 transition-colors">FAQ & Help Center</h4>
                                                    <p className="text-[11px] text-slate-400 mt-1">Common answers and guide lines.</p>
                                                </div>
                                            </div>
                                            <ChevronRight className="h-4 w-4 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* AI ASSISTANT VIEW */}
                            {currentView === 'AI_CHAT' && (
                                <div className="flex flex-col h-full flex-1">
                                    {/* Messages list */}
                                    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                                        {messages.map((msg, index) => (
                                            <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                                <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-sm' : 'bg-slate-800 text-gray-200 border border-slate-700 rounded-tl-sm'}`}>
                                                    <p className="text-xs leading-relaxed whitespace-pre-wrap">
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
                                                <div className="max-w-[80%] rounded-2xl px-4 py-2 bg-slate-800 text-gray-200 border border-slate-700 rounded-tl-sm flex items-center gap-1">
                                                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></div>
                                                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                                                    <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                                                </div>
                                            </div>
                                        )}
                                        <div ref={messagesEndRef} />
                                    </div>

                                    {/* Input form */}
                                    <form onSubmit={handleSendAIChat} className="p-3 bg-slate-800/80 border-t border-slate-700/50 flex gap-2 shrink-0">
                                        <input
                                            type="text"
                                            value={input}
                                            onChange={(e) => setInput(e.target.value)}
                                            placeholder="Ask support anything..."
                                            className="flex-1 bg-slate-900 border border-slate-700 text-white rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500 transition-colors"
                                        />
                                        <button 
                                            type="submit" 
                                            disabled={!input.trim() || isLoading}
                                            className="bg-indigo-600 text-white p-2 rounded-xl hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center min-w-[36px] cursor-pointer"
                                        >
                                            <Send className="h-3.5 w-3.5" />
                                        </button>
                                    </form>
                                </div>
                            )}

                            {/* CREATE TICKET VIEW */}
                            {currentView === 'CREATE_TICKET' && (
                                <div className="p-5 flex-1 flex flex-col">
                                    {!user ? (
                                        <div className="text-center flex-1 flex flex-col justify-center items-center gap-3">
                                            <ShieldAlert className="h-10 w-10 text-amber-500" />
                                            <h4 className="font-bold text-white text-sm">Account Required</h4>
                                            <p className="text-xs text-slate-400 max-w-[80%] mx-auto leading-relaxed">
                                                Please log in or sign up to submit help tickets and track resolution status.
                                            </p>
                                            <button 
                                                onClick={() => {
                                                    setIsOpen(false);
                                                    navigate('/login');
                                                }}
                                                className="mt-2 btn-primary px-5 py-2 text-xs font-bold rounded-xl cursor-pointer"
                                            >
                                                Log In
                                            </button>
                                        </div>
                                    ) : ticketSuccess ? (
                                        <div className="text-center flex-1 flex flex-col justify-center items-center gap-3">
                                            <CheckCircle2 className="h-12 w-12 text-emerald-500 animate-bounce" />
                                            <h4 className="font-bold text-white text-sm">Ticket Created Successfully</h4>
                                            <p className="text-xs text-slate-400">
                                                Admins will review your request and reply shortly.
                                            </p>
                                        </div>
                                    ) : (
                                        <form onSubmit={handleSubmitTicket} className="space-y-3 flex-1 flex flex-col">
                                            <div>
                                                <label className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider block mb-1">Category</label>
                                                <select
                                                    value={ticketCategory}
                                                    onChange={(e) => setTicketCategory(e.target.value)}
                                                    className="w-full bg-slate-850 border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                                                >
                                                    <option value="Tournament">Tournament</option>
                                                    <option value="Billing">Billing</option>
                                                    <option value="Bug Report">Bug Report</option>
                                                    <option value="Account">Account</option>
                                                    <option value="Other">Other</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider block mb-1">Priority</label>
                                                <div className="flex gap-2">
                                                    {['low', 'medium', 'high'].map(p => (
                                                        <button
                                                            key={p}
                                                            type="button"
                                                            onClick={() => setTicketPriority(p)}
                                                            className={`flex-1 py-1.5 rounded-lg border text-xs font-bold capitalize transition-all cursor-pointer ${
                                                                ticketPriority === p 
                                                                    ? 'bg-indigo-600/20 border-indigo-500 text-indigo-400' 
                                                                    : 'bg-slate-850 border-slate-800 text-slate-400 hover:border-slate-700'
                                                            }`}
                                                        >
                                                            {p}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <div>
                                                <label className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider block mb-1">Subject</label>
                                                <input
                                                    type="text"
                                                    value={ticketSubject}
                                                    onChange={(e) => setTicketSubject(e.target.value)}
                                                    required
                                                    placeholder="Brief title of the issue"
                                                    className="w-full bg-slate-850 border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                                                />
                                            </div>
                                            <div className="flex-1 flex flex-col">
                                                <label className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider block mb-1">Message</label>
                                                <textarea
                                                    value={ticketMessage}
                                                    onChange={(e) => setTicketMessage(e.target.value)}
                                                    required
                                                    rows={4}
                                                    placeholder="Describe your request in detail..."
                                                    className="w-full flex-1 bg-slate-850 border border-slate-700 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500 resize-none min-h-[80px]"
                                                />
                                            </div>
                                            <button
                                                type="submit"
                                                disabled={submittingTicket || !ticketSubject.trim() || !ticketMessage.trim()}
                                                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                            >
                                                {submittingTicket ? 'Submitting...' : 'Submit Support Ticket'}
                                            </button>
                                        </form>
                                    )}
                                </div>
                            )}

                            {/* MY TICKETS VIEW */}
                            {currentView === 'MY_TICKETS' && (
                                <div className="p-4 flex-1 flex flex-col">
                                    {!user ? (
                                        <div className="text-center flex-1 flex flex-col justify-center items-center gap-3">
                                            <ShieldAlert className="h-10 w-10 text-amber-500" />
                                            <h4 className="font-bold text-white text-sm">Account Required</h4>
                                            <p className="text-xs text-slate-400 max-w-[80%] mx-auto leading-relaxed">
                                                Please log in to view submitted tickets and track admin replies.
                                            </p>
                                            <button 
                                                onClick={() => {
                                                    setIsOpen(false);
                                                    navigate('/login');
                                                }}
                                                className="mt-2 btn-primary px-5 py-2 text-xs font-bold rounded-xl cursor-pointer"
                                            >
                                                Log In
                                            </button>
                                        </div>
                                    ) : selectedTicket ? (
                                        /* Ticket Details Sub-view */
                                        <div className="space-y-4 flex-1 flex flex-col h-full">
                                            <div className="flex justify-between items-start border-b border-slate-800 pb-2">
                                                <div>
                                                    <span className="text-[10px] text-gray-500 block font-mono">{selectedTicket.ticketId}</span>
                                                    <h4 className="text-sm font-bold text-white mt-0.5">{selectedTicket.subject}</h4>
                                                </div>
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize 
                                                    ${selectedTicket.status === 'open' ? 'bg-indigo-500/20 text-indigo-400' :
                                                      selectedTicket.status === 'in_progress' ? 'bg-amber-500/20 text-amber-400' :
                                                      selectedTicket.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' :
                                                      'bg-slate-700 text-gray-400'}`}>
                                                    {selectedTicket.status.replace('_', ' ')}
                                                </span>
                                            </div>

                                            <div className="space-y-3 flex-1 overflow-y-auto pr-1 custom-scrollbar">
                                                {/* Original Ticket Description */}
                                                <div className="bg-slate-800/40 border border-slate-800 rounded-xl p-3">
                                                    <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                                                        <span>Category: {selectedTicket.category}</span>
                                                        <span>{new Date(selectedTicket.createdAt).toLocaleString()}</span>
                                                    </div>
                                                    <p className="text-xs text-gray-300 leading-relaxed whitespace-pre-wrap">{selectedTicket.message}</p>
                                                </div>

                                                {/* Admin Reply */}
                                                <div>
                                                    <h5 className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-1.5">Admin Reply</h5>
                                                    {selectedTicket.adminReply ? (
                                                        <div className="bg-indigo-950/20 border border-indigo-500/20 rounded-xl p-3">
                                                            <div className="flex items-center gap-1.5 mb-1">
                                                                <Bot className="h-3.5 w-3.5 text-indigo-400" />
                                                                <span className="text-[10px] font-bold text-indigo-300">Official Support Agent</span>
                                                            </div>
                                                            <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">{selectedTicket.adminReply}</p>
                                                        </div>
                                                    ) : (
                                                        <div className="p-3 bg-slate-900 border border-dashed border-slate-800 rounded-xl text-center text-gray-500 text-xs flex flex-col items-center gap-1.5">
                                                            <Clock className="h-4 w-4 text-slate-500" />
                                                            <span>Waiting for admin assignment & reply...</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        /* Ticket List */
                                        <div className="flex-1 flex flex-col h-full">
                                            {ticketsLoading ? (
                                                <div className="flex-1 flex items-center justify-center text-slate-400 text-xs">
                                                    Loading tickets...
                                                </div>
                                            ) : tickets.length === 0 ? (
                                                <div className="flex-1 flex flex-col justify-center items-center gap-2 text-center text-gray-500">
                                                    <FileText className="h-8 w-8 text-slate-600" />
                                                    <span className="text-xs">You have no active support tickets</span>
                                                    <button 
                                                        onClick={() => setCurrentView('CREATE_TICKET')}
                                                        className="mt-1 text-xs text-indigo-400 hover:text-white underline font-bold cursor-pointer"
                                                    >
                                                        Submit one now
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="space-y-2 overflow-y-auto flex-1 custom-scrollbar pr-1">
                                                    {tickets.map(ticket => (
                                                        <div
                                                            key={ticket._id}
                                                            onClick={() => setSelectedTicket(ticket)}
                                                            className="p-3 bg-slate-850 hover:bg-slate-800 border border-slate-800/80 hover:border-slate-700/80 rounded-xl cursor-pointer transition-all flex items-center justify-between"
                                                        >
                                                            <div className="min-w-0 flex-1 pr-2">
                                                                <div className="flex items-center gap-2 mb-1">
                                                                    <span className="text-[9px] font-mono text-gray-500">{ticket.ticketId}</span>
                                                                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold capitalize 
                                                                        ${ticket.status === 'open' ? 'bg-indigo-500/20 text-indigo-400' :
                                                                          ticket.status === 'in_progress' ? 'bg-amber-500/20 text-amber-400' :
                                                                          ticket.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' :
                                                                          'bg-slate-700 text-gray-400'}`}>
                                                                        {ticket.status.replace('_', ' ')}
                                                                    </span>
                                                                </div>
                                                                <h4 className="text-xs font-bold text-white truncate leading-tight">{ticket.subject}</h4>
                                                                <span className="text-[9px] text-slate-500 mt-1 block">
                                                                    Category: {ticket.category} • {new Date(ticket.createdAt).toLocaleDateString()}
                                                                </span>
                                                            </div>
                                                            <ChevronRight className="h-4 w-4 text-slate-600 shrink-0" />
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* FAQ VIEW */}
                            {currentView === 'FAQ' && (
                                <div className="p-4 space-y-2 overflow-y-auto flex-1 custom-scrollbar">
                                    {FAQ_ITEMS.map((item, index) => (
                                        <div 
                                            key={index}
                                            className="border border-slate-800/80 bg-slate-850 rounded-xl overflow-hidden transition-colors"
                                        >
                                            <button
                                                onClick={() => setOpenFaqIndex(openFaqIndex === index ? null : index)}
                                                className="w-full text-left p-3.5 flex justify-between items-center text-white hover:text-indigo-400 font-bold text-xs gap-3 focus:outline-none cursor-pointer"
                                            >
                                                <span>{item.q}</span>
                                                <ChevronRight className={`h-4 w-4 text-slate-500 transition-transform ${openFaqIndex === index ? 'rotate-90 text-indigo-400' : ''}`} />
                                            </button>
                                            <AnimatePresence>
                                                {openFaqIndex === index && (
                                                    <motion.div
                                                        initial={{ height: 0, opacity: 0 }}
                                                        animate={{ height: 'auto', opacity: 1 }}
                                                        exit={{ height: 0, opacity: 0 }}
                                                        className="border-t border-slate-800/40"
                                                    >
                                                        <p className="p-3.5 text-[11px] text-slate-400 leading-relaxed bg-slate-900/40 whitespace-pre-wrap">
                                                            {item.a}
                                                        </p>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            <UnlockAIModal isOpen={isLimitModalOpen} onClose={() => setIsLimitModalOpen(false)} />
        </>
    );
};

export default SupportWidget;
