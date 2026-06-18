import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Trophy, 
    Award, 
    Sparkles, 
    ShieldAlert, 
    TrendingUp, 
    Compass, 
    Send, 
    Cpu, 
    BookOpen, 
    RefreshCw, 
    Play,
    Flame,
    ArrowRight,
    MessageSquare
} from 'lucide-react';
import SEO from '../components/SEO';

const CareerCoach = () => {
    const [loading, setLoading] = useState(true);
    const [analysis, setAnalysis] = useState(null);
    const [chatMessages, setChatMessages] = useState([
        { sender: 'coach', text: "Hello! I am your AI Esports Career Coach. I've analyzed your ELO progress, wins, losses, recent matches, and achievements. Ask me how to improve, what weaknesses to cover, or which tournaments to join next!" }
    ]);
    const [inputMessage, setInputMessage] = useState('');
    const [chatLoading, setChatLoading] = useState(false);
    const chatEndRef = useRef(null);

    const quickQuestions = [
        { q: "How can I improve?", label: "Improvement Plan" },
        { q: "What are my weaknesses?", label: "Weakness Analysis" },
        { q: "Which tournaments should I join?", label: "Target Tournaments" },
        { q: "What should I focus on next?", label: "Priority Goals" }
    ];

    const fetchAnalysis = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/career-coach/analysis`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            if (res.ok) {
                const data = await res.json();
                setAnalysis(data);
            }
        } catch (err) {
            console.error('Failed to load career analysis', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAnalysis();
    }, []);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages, chatLoading]);

    const handleSendMessage = async (messageText) => {
        if (!messageText || !messageText.trim() || chatLoading) return;
        
        const userMsg = messageText.trim();
        const updatedMsgs = [...chatMessages, { sender: 'user', text: userMsg }];
        setChatMessages(updatedMsgs);
        setInputMessage('');
        setChatLoading(true);

        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/career-coach/ask`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ question: userMsg })
            });

            if (res.ok) {
                const data = await res.json();
                setChatMessages([...updatedMsgs, { sender: 'coach', text: data.answer }]);
            } else {
                setChatMessages([...updatedMsgs, { sender: 'coach', text: "Sorry, I had trouble analyzing that request. Please try again." }]);
            }
        } catch (err) {
            console.error(err);
            setChatMessages([...updatedMsgs, { sender: 'coach', text: "Connection error. Please check your network and try again." }]);
        } finally {
            setChatLoading(false);
        }
    };

    const formatMarkdown = (text) => {
        if (!text) return '';
        return text.split('\n').map((line, idx) => {
            const cleaned = line.trim();
            if (cleaned.startsWith('- ') || cleaned.startsWith('* ')) {
                const content = cleaned.substring(2).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
                return <li key={idx} className="ml-4 list-disc text-slate-300 text-sm mb-1.5 leading-relaxed" dangerouslySetInnerHTML={{ __html: content }} />;
            }
            if (cleaned.startsWith('### ')) {
                return <h4 key={idx} className="text-base font-bold text-white mt-4 mb-2">{cleaned.substring(4)}</h4>;
            }
            if (cleaned.startsWith('## ')) {
                return <h3 key={idx} className="text-lg font-bold text-indigo-400 mt-5 mb-2.5">{cleaned.substring(3)}</h3>;
            }
            if (cleaned.startsWith('# ')) {
                return <h2 key={idx} className="text-xl font-bold text-white mt-6 mb-3 border-b border-slate-800 pb-1.5">{cleaned.substring(2)}</h2>;
            }
            const content = cleaned.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            return <p key={idx} className="text-slate-300 text-sm mb-3 leading-relaxed" dangerouslySetInnerHTML={{ __html: content }} />;
        });
    };

    const getPriorityColor = (priority) => {
        switch (priority?.toLowerCase()) {
            case 'high':
                return 'bg-rose-500/10 text-rose-400 border border-rose-500/30';
            case 'medium':
                return 'bg-amber-500/10 text-amber-400 border border-amber-500/30';
            case 'low':
            default:
                return 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30';
        }
    };

    return (
        <>
            <SEO 
                title="AI Career Coach"
                description="Plan your path to pro gaming with our AI Career Coach. Analyze performance trends and get tailored guidance to advance your esports career."
                keywords="pro gaming career, esports career guidance, gamer career coach, ELO growth, pro gamer tips"
            />
            <div className="pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen">
            
            {/* Header Title */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-white tracking-tight flex items-center gap-2">
                        <Cpu className="h-8 w-8 text-indigo-400 animate-pulse" />
                        AI Career <span className="bg-gradient-to-r from-indigo-400 to-purple-500 bg-clip-text text-transparent">Coach</span>
                    </h1>
                    <p className="text-slate-400 text-sm mt-1 max-w-xl">
                        Esports diagnostic reporting and strategy development. Gemini-powered analytics optimized for ELO growth.
                    </p>
                </div>
                <button
                    onClick={fetchAnalysis}
                    disabled={loading}
                    className="flex items-center justify-center gap-2 bg-slate-800 border border-slate-700/60 hover:bg-slate-700 hover:text-white px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 transition-all disabled:opacity-40 w-max"
                >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Refresh Diagnosis
                </button>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-32 text-slate-400">
                    <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
                    <span className="text-sm font-semibold text-slate-300">Analyzing ELO progression, win rates, achievements, and matches...</span>
                </div>
            ) : !analysis ? (
                <div className="glass-card p-12 text-center text-slate-400">
                    <ShieldAlert className="h-12 w-12 text-rose-500/80 mx-auto mb-3" />
                    <h3 className="text-lg font-bold text-white mb-1">Diagnosis failed to load</h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto mb-6">Make sure your Gemini API key is configured correctly in your account settings.</p>
                    <button onClick={fetchAnalysis} className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold">Try Again</button>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                    
                    {/* LEFT COLUMN: DIAGNOSTIC METRICS & ROADMAP */}
                    <div className="lg:col-span-2 space-y-8">
                        
                        {/* High-level summary */}
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="glass-card p-6 border-l-4 border-indigo-500"
                        >
                            <h2 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-indigo-400" />
                                <span>AI Performance Evaluation</span>
                            </h2>
                            <p className="text-sm text-slate-300 leading-relaxed font-medium">
                                {analysis.summary}
                            </p>
                        </motion.div>

                        {/* Strengths & Weaknesses */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            
                            {/* Strengths */}
                            <motion.div
                                initial={{ opacity: 0, x: -15 }}
                                animate={{ opacity: 1, x: 0 }}
                                className="glass-card p-5"
                            >
                                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                                    <Trophy className="h-4.5 w-4.5 text-emerald-400" />
                                    <span>Key Strengths</span>
                                </h3>
                                <ul className="space-y-3">
                                    {analysis.strengths?.map((str, idx) => (
                                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-200">
                                            <span className="h-5 w-5 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-xs font-bold mt-0.5 flex-shrink-0">✓</span>
                                            <span className="leading-snug">{str}</span>
                                        </li>
                                    ))}
                                </ul>
                            </motion.div>

                            {/* Weaknesses */}
                            <motion.div
                                initial={{ opacity: 0, x: 15 }}
                                animate={{ opacity: 1, x: 0 }}
                                className="glass-card p-5"
                            >
                                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                                    <ShieldAlert className="h-4.5 w-4.5 text-rose-400" />
                                    <span>Core Vulnerabilities</span>
                                </h3>
                                <ul className="space-y-3">
                                    {analysis.weaknesses?.map((weak, idx) => (
                                        <li key={idx} className="flex items-start gap-2 text-sm text-slate-200">
                                            <span className="h-5 w-5 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center text-xs font-bold mt-0.5 flex-shrink-0">!</span>
                                            <span className="leading-snug">{weak}</span>
                                        </li>
                                    ))}
                                </ul>
                            </motion.div>
                        </div>

                        {/* Timeline / Roadmap */}
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="glass-card p-6"
                        >
                            <h2 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                                <TrendingUp className="h-5 w-5 text-indigo-400" />
                                <span>Improvement Roadmap</span>
                            </h2>
                            <div className="relative border-l border-slate-800 pl-6 ml-3 space-y-6">
                                {analysis.roadmap?.map((step, idx) => (
                                    <div key={idx} className="relative">
                                        
                                        {/* Dot indicator */}
                                        <span className="absolute -left-[31px] top-1 h-2.5 w-2.5 rounded-full bg-slate-700 border-2 border-slate-900 ring-4 ring-indigo-500/20" />
                                        
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
                                            <h3 className="text-base font-extrabold text-white tracking-tight">{step.step}</h3>
                                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider w-max ${getPriorityColor(step.priority)}`}>
                                                {step.priority} Priority
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-400 leading-relaxed">
                                            {step.details}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </motion.div>

                        {/* Tournaments to Join */}
                        <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="glass-card p-6"
                        >
                            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                                <Compass className="h-5 w-5 text-indigo-400" />
                                <span>Tournament Entry Strategy</span>
                            </h2>
                            <div className="bg-slate-900/40 rounded-xl p-5 border border-slate-800/80">
                                <ul className="space-y-3">
                                    {analysis.tournamentsToJoin?.map((t, idx) => (
                                        <li key={idx} className="text-sm text-slate-300 flex items-start gap-2 leading-relaxed">
                                            <span className="text-indigo-400 font-extrabold mt-0.5">•</span>
                                            <span>{t}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </motion.div>
                    </div>

                    {/* RIGHT COLUMN: COACH Q&A CHAT CONSOLE */}
                    <div className="space-y-6">
                        
                        {/* Interactive Chat Box */}
                        <motion.div
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="glass-card flex flex-col h-[600px] relative overflow-hidden"
                        >
                            {/* Chat Header */}
                            <div className="p-4 border-b border-slate-800 bg-slate-900/30 flex items-center gap-2">
                                <MessageSquare className="h-5 w-5 text-indigo-400" />
                                <div>
                                    <h3 className="font-extrabold text-white text-sm">Ask your Career Coach</h3>
                                    <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Active analysis session
                                    </span>
                                </div>
                            </div>

                            {/* Chat Messages */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                {chatMessages.map((msg, idx) => (
                                    <div
                                        key={idx}
                                        className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                                    >
                                        <div
                                            className={`max-w-[85%] break-words rounded-xl p-3.5 text-sm leading-relaxed border
                                                ${msg.sender === 'user'
                                                    ? 'bg-indigo-600 border-indigo-500/30 text-white rounded-br-none shadow-md shadow-indigo-500/10'
                                                    : 'bg-slate-800/80 border-slate-700/60 text-slate-300 rounded-bl-none'}`}
                                        >
                                            {msg.sender === 'coach' ? (
                                                <div className="space-y-1">
                                                    {formatMarkdown(msg.text)}
                                                </div>
                                            ) : (
                                                <p>{msg.text}</p>
                                            )}
                                        </div>
                                    </div>
                                ))}

                                {chatLoading && (
                                    <div className="flex justify-start">
                                        <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl rounded-bl-none p-4 text-sm max-w-[85%] flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                                            <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                                            <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" />
                                            <span className="text-xs text-slate-500 ml-1">Coach is thinking...</span>
                                        </div>
                                    </div>
                                )}
                                <div ref={chatEndRef} />
                            </div>

                            {/* Pre-populated templates (Only if chat history has 1 turn) */}
                            {chatMessages.length === 1 && (
                                <div className="p-4 border-t border-slate-800 bg-slate-900/10">
                                    <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">Quick Coaching Prompts</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {quickQuestions.map((prompt, idx) => (
                                            <button
                                                key={idx}
                                                onClick={() => handleSendMessage(prompt.q)}
                                                className="p-2 bg-slate-900/50 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-left rounded-lg text-xs font-bold text-slate-300 hover:text-white transition-all flex items-center justify-between group"
                                            >
                                                <span>{prompt.label}</span>
                                                <ArrowRight className="h-3 w-3 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Chat Input */}
                            <form 
                                onSubmit={(e) => { e.preventDefault(); handleSendMessage(inputMessage); }}
                                className="p-4 border-t border-slate-800 bg-slate-900/40 flex gap-2"
                            >
                                <input
                                    type="text"
                                    placeholder="Type follow-up question..."
                                    value={inputMessage}
                                    onChange={(e) => setInputMessage(e.target.value)}
                                    disabled={chatLoading}
                                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all disabled:opacity-50"
                                />
                                <button
                                    type="submit"
                                    disabled={!inputMessage.trim() || chatLoading}
                                    className="p-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-40 disabled:hover:bg-indigo-600"
                                >
                                    <Send className="h-4 w-4" />
                                </button>
                            </form>
                        </motion.div>

                        {/* AI Coach disclaimer / stats info */}
                        <div className="glass-card p-4 text-center">
                            <BookOpen className="h-4 w-4 text-slate-500 mx-auto mb-1.5" />
                            <h4 className="text-xs font-bold text-slate-400">Coaching Strategy Reference</h4>
                            <p className="text-[10px] text-slate-500 leading-relaxed mt-1">
                                Feedback is calculated based on ELO points history, recent placement patterns, badge unlocking velocity, and tournament formats.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
        </>
    );
};

export default CareerCoach;
