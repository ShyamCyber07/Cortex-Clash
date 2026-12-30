import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Trophy, TrendingUp, AlertTriangle, Lightbulb, Zap, Send, RefreshCw, Sparkles, MessageCircle } from 'lucide-react';
import UnlockAIModal from '../components/UnlockAIModal';
import SEO from '../components/SEO';

const TournamentCoach = () => {
    const { user } = useAuth();
    const [feedback, setFeedback] = useState('');
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');
    const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
    const chatEndRef = useRef(null);

    const stats = user?.stats || {};
    const wins = stats.wins || 0;
    const losses = stats.losses || 0;
    const totalMatches = wins + losses;
    const winRate = totalMatches > 0 ? (wins / totalMatches) * 100 : 0;
    const elo = stats.rankPoints || 1000;
    const consistency = stats.consistency || 0;

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const requestCoaching = async () => {
        const token = localStorage.getItem('token');
        if (!user?._id || !token) return;

        setIsLoading(true);
        setError('');
        setFeedback('');
        setMessages([]);

        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/ai/coach`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ message: 'How can I improve?' })
            });

            if (response.status === 429) {
                setIsLimitModalOpen(true);
                setError('Daily limit reached. Please connect your personal Gemini key in Settings to unlock unlimited usage.');
                setIsLoading(false);
                return;
            }

            const data = await response.json();
            if (response.ok) {
                setFeedback(data.reply);
                setMessages([
                    { role: 'assistant', text: data.reply }
                ]);
            } else {
                setError(data.reply || 'Failed to generate coaching diagnosis.');
            }
        } catch (err) {
            setError('Could not connect to the server. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSendFollowUp = async (e) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const token = localStorage.getItem('token');
        if (!user?._id || !token) return;

        const userMsg = input.trim();
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setInput('');
        setIsLoading(true);

        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/ai/coach`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ message: userMsg })
            });

            if (response.status === 429) {
                setIsLimitModalOpen(true);
                setMessages(prev => [...prev, { role: 'assistant', text: 'Daily limit reached. Please connect your personal Gemini key in Settings to unlock unlimited usage.' }]);
                setIsLoading(false);
                return;
            }

            const data = await response.json();
            if (response.ok) {
                setMessages(prev => [...prev, { role: 'assistant', text: data.reply }]);
            } else {
                setMessages(prev => [...prev, { role: 'assistant', text: data.reply || 'Sorry, I couldn\'t process that message.' }]);
            }
        } catch (err) {
            setMessages(prev => [...prev, { role: 'assistant', text: 'Error connecting to the coaching service.' }]);
        } finally {
            setIsLoading(false);
        }
    };

    // A helper to format Markdown strings into styled JSX elements
    const renderMarkdown = (text) => {
        if (!text) return null;

        const lines = text.split('\n');
        return lines.map((line, idx) => {
            const cleanLine = line.trim();

            if (cleanLine.startsWith('# ')) {
                return <h1 key={idx} className="text-2xl font-bold text-white mt-6 mb-3 border-b border-slate-700/50 pb-2">{cleanLine.slice(2)}</h1>;
            }
            if (cleanLine.startsWith('## ') || cleanLine.startsWith('### ')) {
                const title = cleanLine.startsWith('## ') ? cleanLine.slice(3) : cleanLine.slice(4);
                // Style sections dynamically based on content keywords
                let icon = <Sparkles className="h-5 w-5 text-indigo-400" />;
                if (title.toLowerCase().includes('strength')) icon = <Zap className="h-5 w-5 text-yellow-400" />;
                if (title.toLowerCase().includes('vulner') || title.toLowerCase().includes('weakness')) icon = <AlertTriangle className="h-5 w-5 text-red-400" />;
                if (title.toLowerCase().includes('road') || title.toLowerCase().includes('recommend')) icon = <Lightbulb className="h-5 w-5 text-green-400" />;
                if (title.toLowerCase().includes('diagnost') || title.toLowerCase().includes('overview')) icon = <TrendingUp className="h-5 w-5 text-indigo-400" />;

                return (
                    <div key={idx} className="flex items-center gap-2 mt-6 mb-4 font-display font-bold text-lg text-white">
                        {icon}
                        <span>{title.replace(/\*\*/g, '')}</span>
                    </div>
                );
            }
            if (cleanLine.startsWith('- ') || cleanLine.startsWith('* ')) {
                // Inline bold parse
                return (
                    <li key={idx} className="ml-5 list-disc text-sm text-gray-300 mb-2 leading-relaxed">
                        {parseInlineBold(cleanLine.slice(2))}
                    </li>
                );
            }
            if (/^\d+\.\s/.test(cleanLine)) {
                return (
                    <div key={idx} className="ml-2 text-sm text-gray-300 mb-3 leading-relaxed flex gap-2">
                        <span className="font-bold text-indigo-400">{cleanLine.match(/^\d+\./)[0]}</span>
                        <span>{parseInlineBold(cleanLine.replace(/^\d+\.\s*/, ''))}</span>
                    </div>
                );
            }
            if (cleanLine === '') {
                return <div key={idx} className="h-3" />;
            }
            return <p key={idx} className="text-sm text-gray-300 leading-relaxed mb-3">{parseInlineBold(line)}</p>;
        });
    };

    const parseInlineBold = (text) => {
        const parts = text.split(/\*\*([^*]+)\*\*/g);
        if (parts.length === 1) return text;
        return parts.map((part, index) => {
            return index % 2 === 1 ? <strong key={index} className="text-white font-semibold">{part}</strong> : part;
        });
    };

    return (
    <>
      <SEO 
        title="AI Tournament Coach"
        description="Train with our interactive AI Tournament Coach. Get personalized gameplay advice, opponent analysis, and strategic coaching."
        keywords="AI coach, gameplay drills, ELO strategy, opponent breakdown, gaming advice"
      />
      <div className="min-h-screen bg-slate-950 pt-28 pb-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Background Gradients */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[120px] -translate-y-1/3 translate-x-1/3 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[120px] translate-y-1/3 -translate-x-1/3 pointer-events-none" />

            <div className="max-w-6xl mx-auto relative z-10">
                {/* Header */}
                <div className="mb-10 text-center md:text-left md:flex md:justify-between md:items-end border-b border-slate-800/80 pb-6">
                    <div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-xs text-indigo-400 font-semibold mb-3">
                            <Sparkles className="h-3.5 w-3.5" /> AI Coach Pro
                        </div>
                        <h1 className="text-4xl font-display font-extrabold tracking-tight text-white mb-2">Tournament Coach</h1>
                        <p className="text-gray-400 text-sm">Personalized ELO strategies and performance breakdowns engineered by Google Gemini.</p>
                    </div>
                    {!feedback && !isLoading && (
                        <button 
                            onClick={requestCoaching}
                            className="mt-6 md:mt-0 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-slate-950 font-bold rounded-xl shadow-lg shadow-indigo-500/20 transform hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2"
                        >
                            <Trophy className="h-5 w-5" /> Analyze My Profile
                        </button>
                    )}
                </div>

                {/* Dashboard Stats Panel */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    <div className="glass-card p-5 border border-slate-800/80 rounded-2xl flex flex-col justify-between">
                        <span className="text-xs text-gray-400 font-semibold tracking-wider uppercase mb-1">Rank Points (Elo)</span>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold text-white">{elo}</span>
                            <span className="text-xs text-indigo-400">Points</span>
                        </div>
                    </div>
                    <div className="glass-card p-5 border border-slate-800/80 rounded-2xl flex flex-col justify-between">
                        <span className="text-xs text-gray-400 font-semibold tracking-wider uppercase mb-1">Win / Loss Ratio</span>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold text-white">{winRate.toFixed(1)}%</span>
                            <span className="text-xs text-gray-400">({wins}W - {losses}L)</span>
                        </div>
                    </div>
                    <div className="glass-card p-5 border border-slate-800/80 rounded-2xl flex flex-col justify-between">
                        <span className="text-xs text-gray-400 font-semibold tracking-wider uppercase mb-1">Total Matches</span>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold text-white">{totalMatches}</span>
                            <span className="text-xs text-gray-400">Brackets</span>
                        </div>
                    </div>
                    <div className="glass-card p-5 border border-slate-800/80 rounded-2xl flex flex-col justify-between">
                        <span className="text-xs text-gray-400 font-semibold tracking-wider uppercase mb-1">Consistency Score</span>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold text-white">{consistency}%</span>
                            <span className="text-xs text-green-400">Stability</span>
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Diagnostic / Conversation Panel */}
                    <div className="lg:col-span-8 flex flex-col min-h-[500px]">
                        <AnimatePresence mode="wait">
                            {/* Empty State */}
                            {!feedback && !isLoading && !error && (
                                <motion.div 
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    className="flex-1 glass-card border border-slate-800/80 rounded-3xl p-10 flex flex-col items-center justify-center text-center"
                                >
                                    <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-6">
                                        <Target className="h-8 w-8" />
                                    </div>
                                    <h2 className="text-2xl font-bold text-white mb-2">Request AI Performance Audit</h2>
                                    <p className="text-gray-400 text-sm max-w-md mb-8">
                                        Get instant access to deep analytics. Our AI Coach will analyze your win-rates, consistency index, ELO tier, and tournament match trends.
                                    </p>
                                    <button 
                                        onClick={requestCoaching}
                                        className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition-colors"
                                    >
                                        How can I improve?
                                    </button>
                                </motion.div>
                            )}

                            {/* Loading State */}
                            {isLoading && !feedback && (
                                <motion.div 
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="flex-1 glass-card border border-slate-800/80 rounded-3xl p-10 flex flex-col items-center justify-center text-center"
                                >
                                    <div className="relative mb-6">
                                        <div className="w-12 h-12 rounded-full border-2 border-indigo-500/30 border-t-indigo-500 animate-spin" />
                                        <Sparkles className="h-5 w-5 text-indigo-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                                    </div>
                                    <h3 className="text-lg font-bold text-white mb-2">Analyzing Performance Data</h3>
                                    <p className="text-gray-400 text-sm max-w-xs">Connecting to Gemini and calculating win metrics. Please hold on...</p>
                                </motion.div>
                            )}

                            {/* Error State */}
                            {error && (
                                <motion.div 
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="flex-1 glass-card border border-red-500/20 rounded-3xl p-10 flex flex-col items-center justify-center text-center bg-red-500/5"
                                >
                                    <AlertTriangle className="h-10 w-10 text-red-500 mb-4" />
                                    <h3 className="text-lg font-bold text-white mb-2">Coaching Unavailable</h3>
                                    <p className="text-gray-400 text-sm max-w-xs mb-6">{error}</p>
                                    <button 
                                        onClick={requestCoaching}
                                        className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2"
                                    >
                                        <RefreshCw className="h-4 w-4" /> Retry
                                    </button>
                                </motion.div>
                            )}

                            {/* Report & Chat Panel */}
                            {feedback && !isLoading && (
                                <motion.div 
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="flex-1 flex flex-col"
                                >
                                    {/* Report Display */}
                                    <div className="flex-1 glass-card border border-slate-800/80 rounded-3xl p-8 mb-6 max-h-[500px] overflow-y-auto custom-scrollbar">
                                        <div className="prose prose-invert max-w-none">
                                            {renderMarkdown(feedback)}
                                        </div>
                                    </div>

                                    {/* Follow-up Interactive Console */}
                                    <div className="glass-card border border-slate-800/80 rounded-3xl p-4 flex flex-col">
                                        <div className="flex items-center gap-2 border-b border-slate-800/50 pb-3 mb-4">
                                            <MessageCircle className="h-5 w-5 text-indigo-400" />
                                            <span className="text-sm font-bold text-white">Ask Follow-up Questions</span>
                                            <span className="text-[10px] text-gray-500 font-semibold px-2 py-0.5 rounded-full bg-slate-800 uppercase tracking-wider">Context Active</span>
                                        </div>

                                        {/* Scrollable Conversation History */}
                                        <div className="space-y-4 max-h-[250px] overflow-y-auto custom-scrollbar mb-4 pr-1">
                                            {messages.slice(1).map((msg, index) => (
                                                <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                            <div className={`max-w-[85%] break-words rounded-2xl px-4 py-3 text-sm ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-tr-sm' : 'bg-slate-900 border border-slate-800 text-gray-300 rounded-tl-sm'}`}>
                                                        {msg.role === 'user' ? msg.text : renderMarkdown(msg.text)}
                                                    </div>
                                                </div>
                                            ))}
                                            <div ref={chatEndRef} />
                                        </div>

                                        {/* Input Box */}
                                        <form onSubmit={handleSendFollowUp} className="flex gap-2">
                                            <input
                                                type="text"
                                                value={input}
                                                onChange={e => setInput(e.target.value)}
                                                placeholder="Ask follow-up questions about your drills or recommendations..."
                                                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500 transition-colors"
                                            />
                                            <button 
                                                type="submit"
                                                disabled={!input.trim() || isLoading}
                                                className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl transition-colors flex items-center justify-center"
                                            >
                                                <Send className="h-4 w-4" />
                                            </button>
                                        </form>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Sidebar Information / Recommendation Quick Tips */}
                    <div className="lg:col-span-4 space-y-6">
                        <div className="glass-card border border-slate-800/80 rounded-3xl p-6">
                            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-slate-800/50 pb-2">Training Quick Tips</h3>
                            <ul className="space-y-4">
                                <li className="flex gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 flex items-center justify-center shrink-0">
                                        <TrendingUp className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-white">Focus on Consistency</h4>
                                        <p className="text-[11px] text-gray-400 mt-0.5">Maintain steady performance points across multiple matches rather than peaks and valleys.</p>
                                    </div>
                                </li>
                                <li className="flex gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 flex items-center justify-center shrink-0">
                                        <Trophy className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-white">Analyze Replays</h4>
                                        <p className="text-[11px] text-gray-400 mt-0.5">Coaches suggest reviewing your completed matches where scores had gaps greater than 5 rounds.</p>
                                    </div>
                                </li>
                                <li className="flex gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                                        <Zap className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-bold text-white">Target Weak Brackets</h4>
                                        <p className="text-[11px] text-gray-400 mt-0.5">Adapt your team layout and agent compositions dynamically for single elimination rules.</p>
                                    </div>
                                </li>
                            </ul>
                        </div>

                        {feedback && (
                            <div className="glass-card border border-slate-800/80 rounded-3xl p-6 bg-indigo-500/5 border-indigo-500/10 flex flex-col items-center justify-center text-center">
                                <Sparkles className="h-8 w-8 text-indigo-400 mb-3" />
                                <h4 className="text-sm font-bold text-white">Need a fresh analysis?</h4>
                                <p className="text-xs text-gray-400 mt-1 max-w-xs mb-4">Complete new tournament brackets or update your ELO, then generate a fresh audit report.</p>
                                <button 
                                    onClick={requestCoaching}
                                    className="px-4 py-2 bg-indigo-600/25 border border-indigo-500/30 hover:bg-indigo-600/50 text-indigo-300 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
                                >
                                    <RefreshCw className="h-3.5 w-3.5" /> Re-Analyze Profile
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <UnlockAIModal isOpen={isLimitModalOpen} onClose={() => setIsLimitModalOpen(false)} />
        </div>
    </>
  );
};

export default TournamentCoach;
