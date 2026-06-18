import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MessageSquare, Send, Trash2, Plus, Bot, User, 
  Sparkles, Brain, ChevronRight, Menu, X, AlertTriangle, Loader2 
} from 'lucide-react';
import UnlockAIModal from '../components/UnlockAIModal';
import SEO from '../components/SEO';

const API = import.meta.env.VITE_API_URL || '';

const AIAssistant = () => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingText, setGeneratingText] = useState('');
  const [error, setError] = useState(null);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (user?._id) {
      fetchSessions();
    }
  }, [user?._id]);

  useEffect(() => {
    if (activeSessionId) {
      fetchSessionMessages(activeSessionId);
    } else {
      setMessages([]);
    }
  }, [activeSessionId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, generatingText, isGenerating]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchSessions = async () => {
    const token = localStorage.getItem('token');
    if (!user?._id || !token) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`${API}/api/v1/ai/assistant/sessions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(data);
        if (data.length > 0 && !activeSessionId) {
          setActiveSessionId(data[0]._id);
        }
      }
    } catch (err) {
      console.error('Failed to load sessions', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSessionMessages = async (sessionId) => {
    const token = localStorage.getItem('token');
    if (!user?._id || !token) return;
    setError(null);
    try {
      const res = await fetch(`${API}/api/v1/ai/assistant/sessions/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      } else {
        throw new Error('Failed to load session history');
      }
    } catch (err) {
      console.error(err);
      setError(err.message);
    }
  };

  const handleCreateSession = async () => {
    const token = localStorage.getItem('token');
    if (!user?._id || !token) return;
    try {
      const res = await fetch(`${API}/api/v1/ai/assistant/sessions`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        }
      });
      if (res.ok) {
        const newSession = await res.json();
        setSessions(prev => [newSession, ...prev]);
        setActiveSessionId(newSession._id);
        setMessages([]);
      }
    } catch (err) {
      console.error('Failed to create session', err);
    }
  };

  const handleDeleteSession = async (sessionId, e) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this chat session?')) return;

    const token = localStorage.getItem('token');
    if (!user?._id || !token) return;

    try {
      const res = await fetch(`${API}/api/v1/ai/assistant/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s._id !== sessionId));
        if (activeSessionId === sessionId) {
          const remaining = sessions.filter(s => s._id !== sessionId);
          if (remaining.length > 0) {
            setActiveSessionId(remaining[0]._id);
          } else {
            setActiveSessionId(null);
          }
        }
      }
    } catch (err) {
      console.error('Failed to delete session', err);
    }
  };

  const handleSend = async (textToSend) => {
    const msgText = textToSend || input;
    if (!msgText.trim() || isGenerating) return;

    const token = localStorage.getItem('token');
    if (!user?._id || !token) return;

    setInput('');
    setError(null);
    setIsGenerating(true);
    setGeneratingText('');

    // Prepend user message in UI immediately
    const userMsg = { role: 'user', text: msgText, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);

    try {
      const response = await fetch(`${API}/api/v1/ai/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: msgText,
          sessionId: activeSessionId
        })
      });

      if (response.status === 429) {
        setIsLimitModalOpen(true);
        // Remove temporary user message on error so they can re-try
        setMessages(prev => prev.slice(0, -1));
        setIsGenerating(false);
        return;
      }

      if (!response.ok) {
        throw new Error('Could not connect to AI Assistant. Please check backend key.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let currentSessionId = activeSessionId;
      let accumText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6).trim();
            if (dataStr === '[DONE]') {
              break;
            }

            try {
              const parsed = JSON.parse(dataStr);
              // Set session metadata if newly generated
              if (parsed.sessionId && !currentSessionId) {
                currentSessionId = parsed.sessionId;
                setActiveSessionId(parsed.sessionId);
                fetchSessions();
              }
              // Accumulate streaming text
              if (parsed.text) {
                accumText += parsed.text;
                setGeneratingText(accumText);
              }
              if (parsed.error) {
                throw new Error(parsed.error);
              }
            } catch (e) {
              // Ignore partial json parse errors
            }
          }
        }
      }

      // Complete generator - save full model message to message thread
      setMessages(prev => [...prev, { role: 'model', text: accumText, timestamp: new Date() }]);
      setGeneratingText('');
      
      // Update session title list if it was a new session
      if (!activeSessionId) {
        fetchSessions();
      }

    } catch (err) {
      console.error(err);
      setError(err.message);
      // Remove temporary user message on error so they can re-try
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Custom inline bold and formatting
  const parseInlineBold = (text) => {
    const parts = text.split(/\*\*([^*]+)\*\*/g);
    if (parts.length === 1) return text;
    return parts.map((part, index) => {
      return index % 2 === 1 ? <strong key={index} className="text-indigo-400 font-extrabold">{part}</strong> : part;
    });
  };

  const renderMarkdown = (text) => {
    if (!text) return null;

    const lines = text.split('\n');
    return lines.map((line, idx) => {
      const cleanLine = line.trim();

      if (cleanLine.startsWith('# ')) {
        return <h1 key={idx} className="text-xl font-display font-extrabold text-white mt-6 mb-3 border-b border-slate-800 pb-2">{cleanLine.slice(2)}</h1>;
      }
      if (cleanLine.startsWith('## ') || cleanLine.startsWith('### ')) {
        const title = cleanLine.startsWith('## ') ? cleanLine.slice(3) : cleanLine.slice(4);
        return <h2 key={idx} className="text-base font-display font-bold text-slate-100 mt-5 mb-2.5 flex items-center gap-2">{parseInlineBold(title)}</h2>;
      }
      if (cleanLine.startsWith('- ') || cleanLine.startsWith('* ')) {
        return (
          <li key={idx} className="ml-5 list-disc text-sm text-gray-300 mb-1.5 leading-relaxed">
            {parseInlineBold(cleanLine.slice(2))}
          </li>
        );
      }
      if (/^\d+\.\s/.test(cleanLine)) {
        return (
          <div key={idx} className="ml-2 text-sm text-gray-300 mb-2 leading-relaxed flex gap-2">
            <span className="font-bold text-indigo-400">{cleanLine.match(/^\d+\./)[0]}</span>
            <span>{parseInlineBold(cleanLine.replace(/^\d+\.\s*/, ''))}</span>
          </div>
        );
      }
      if (cleanLine.startsWith('|')) {
        const cols = cleanLine.split('|').map(c => c.trim()).filter(c => c !== '');
        if (cleanLine.includes('---')) return null;
        return (
          <div key={idx} className="flex border-b border-slate-800/80 py-1.5 text-xs text-gray-300">
            {cols.map((col, cIdx) => (
              <div key={cIdx} className="flex-1 font-semibold truncate px-2">{parseInlineBold(col)}</div>
            ))}
          </div>
        );
      }
      if (cleanLine === '') {
        return <div key={idx} className="h-2" />;
      }
      return <p key={idx} className="text-sm text-gray-300 leading-relaxed mb-2">{parseInlineBold(line)}</p>;
    });
  };

  const SUGGESTIONS = [
    { label: "How am I performing?", prompt: "How am I performing on the platform? Give me a full breakdown of my statistics." },
    { label: "What should I improve?", prompt: "What aspects of my gameplay or statistics should I improve to level up my ELO?" },
    { label: "Which tournament should I join?", prompt: "Which active or open tournament should I register for next based on my ratings?" },
    { label: "Analyze my statistics.", prompt: "Provide a detailed analytical audit of my win/loss record and consistency index." }
  ];

  return (
    <>
      <SEO 
        title="AI Match Assistant"
        description="Get real-time insights and strategy suggestions from our AI Match Assistant during your esports matches on Cortex Clash."
        keywords="AI esports, game intelligence, match assistant, gameplay insights, real time assistant"
      />
      <div className="flex h-screen pt-20 overflow-hidden bg-slate-950 font-sans text-white">
      {/* Background radial gradients */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-purple-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* ── Sidebar Chat History Drawer ── */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            {/* Mobile overlay backdrop */}
            <div 
              className="md:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-20"
              onClick={() => setIsSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: -320, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -320, opacity: 0 }}
              transition={{ type: 'tween', duration: 0.2 }}
              className="fixed md:relative flex flex-col h-full w-[280px] sm:w-[320px] bg-slate-900 border-r border-slate-800/80 z-30 shrink-0 shadow-2xl md:shadow-none left-0 top-0 bottom-0 pt-20 md:pt-0"
            >
              {/* New conversation trigger */}
              <div className="p-4 flex gap-2 items-center">
                <button 
                  onClick={handleCreateSession}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/15 transition-all text-xs"
                >
                  <Plus className="h-4 w-4" /> New Conversation
                </button>
                <button
                  onClick={() => setIsSidebarOpen(false)}
                  className="md:hidden p-3 bg-slate-800 hover:bg-slate-700 text-gray-400 hover:text-white rounded-xl border border-slate-750 transition-all cursor-pointer"
                  title="Close Sidebar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Session scrollable feed */}
              <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1 custom-scrollbar">
                {isLoading && sessions.length === 0 ? (
                  <div className="flex items-center justify-center p-8">
                    <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
                  </div>
                ) : sessions.length === 0 ? (
                  <div className="text-center p-8 text-gray-500 text-xs font-semibold">No recent conversations</div>
                ) : (
                  sessions.map(s => (
                    <div
                      key={s._id}
                      onClick={() => {
                        setActiveSessionId(s._id);
                        if (window.innerWidth < 768) {
                          setIsSidebarOpen(false);
                        }
                      }}
                      className={`flex items-center justify-between p-3 rounded-xl cursor-pointer group transition-all ${
                        activeSessionId === s._id 
                          ? 'bg-indigo-600/15 border border-indigo-500/25 text-indigo-300' 
                          : 'hover:bg-slate-800/60 border border-transparent text-gray-400 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MessageSquare className="h-4 w-4 shrink-0 text-slate-500" />
                        <span className="text-xs font-semibold truncate pr-2">{s.title}</span>
                      </div>
                      <button
                        onClick={(e) => handleDeleteSession(s._id, e)}
                        className="p-1 rounded-md text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all hover:bg-slate-900"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Sidebar Footprint */}
              <div className="p-4 border-t border-slate-800/80 bg-slate-950/20 text-center">
                <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-400/80 flex items-center justify-center gap-1.5">
                  <Brain className="h-3.5 w-3.5" /> Intelligence Center
                </span>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Main Chat Area ── */}
      <div className="flex-1 flex flex-col h-full bg-slate-950/20 relative min-w-0">
        
        {/* Workspace Subheader */}
        <div className="h-16 flex items-center justify-between px-4 md:px-8 border-b border-slate-800/60 bg-slate-900/10 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-gray-400 hover:text-white transition-all"
            >
              {isSidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-400" /> AI Assistant
              {activeSessionId && sessions.length > 0 && (
                <>
                  <span className="text-gray-600">|</span>
                  <span className="text-xs font-semibold text-gray-400 truncate max-w-[200px]">
                    {sessions.find(s => s._id === activeSessionId)?.title}
                  </span>
                </>
              )}
            </h2>
          </div>
        </div>

        {/* Messaging Area */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-6 custom-scrollbar">
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 text-red-400 text-xs font-semibold">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Empty Conversation State */}
          {messages.length === 0 && !isGenerating && (
            <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center space-y-6 pb-12">
              <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <Brain className="h-8 w-8" />
              </div>
              <div>
                <h1 className="text-3xl font-display font-extrabold tracking-tight text-white mb-2">Cortex Clash Intelligence</h1>
                <p className="text-gray-400 text-sm max-w-md">
                  Welcome to your dashboard terminal assistant. Ask questions about your stats, ELO tiers, match wins, or open tournament registration lists.
                </p>
              </div>

              {/* Suggestions Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full mt-8">
                {SUGGESTIONS.map((s, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(s.prompt)}
                    className="glass-card hover:border-indigo-500/40 p-4 rounded-xl text-left hover:bg-slate-900/60 transition-all flex items-center justify-between group cursor-pointer border-slate-800/80 bg-slate-900/20"
                  >
                    <div className="pr-2">
                      <span className="text-xs font-bold text-indigo-400 block mb-0.5 uppercase tracking-wider">Analysis Suggestion</span>
                      <span className="text-sm font-semibold text-gray-300 group-hover:text-white transition-colors">{s.label}</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-600 group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages Loop */}
          {messages.map((msg, index) => (
            <div key={index} className={`flex gap-3 md:gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role !== 'user' && (
                <div className="w-8 h-8 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 shrink-0">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div className={`max-w-[88%] md:max-w-[75%] rounded-2xl px-4 md:px-5 py-3 text-sm break-words ${
                msg.role === 'user' 
                  ? 'bg-indigo-600/90 text-white rounded-tr-sm shadow-md' 
                  : 'bg-slate-900/50 border border-slate-850 text-gray-300 rounded-tl-sm prose prose-invert font-sans leading-relaxed'
              }`}>
                {msg.role === 'user' ? msg.text : renderMarkdown(msg.text)}
              </div>
              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {/* Streaming Response text */}
          {isGenerating && generatingText && (
            <div className="flex gap-3 md:gap-4 justify-start">
              <div className="w-8 h-8 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="max-w-[88%] md:max-w-[75%] rounded-2xl px-4 md:px-5 py-3 text-sm bg-slate-900/50 border border-slate-850 text-gray-300 rounded-tl-sm prose prose-invert font-sans leading-relaxed break-words">
                {renderMarkdown(generatingText)}
              </div>
            </div>
          )}

          {/* Generating Loading Animation */}
          {isGenerating && !generatingText && (
            <div className="flex gap-4 justify-start items-center">
              <div className="w-8 h-8 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400 shrink-0 animate-pulse">
                <Bot className="h-4 w-4 animate-bounce" />
              </div>
              <div className="bg-slate-900/50 border border-slate-850 px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.3s]" />
                <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.15s]" />
                <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Console */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-900/80 backdrop-blur-lg">
          <div className="max-w-3xl mx-auto relative flex items-center bg-slate-900/80 border border-slate-850 focus-within:border-indigo-500/80 focus-within:shadow-md focus-within:shadow-indigo-500/5 rounded-2xl px-4 py-3.5 transition-all">
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your ELO, match streaks, tournament registrations..."
              rows={1}
              className="flex-1 bg-transparent border-0 focus:ring-0 focus:outline-none text-sm text-gray-200 placeholder-gray-550 resize-none pr-12 max-h-36 custom-scrollbar"
              style={{ height: 'auto' }}
            />
            <button
              onClick={() => handleSend()}
              disabled={isGenerating || !input.trim()}
              className="absolute right-4 p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all disabled:opacity-50 disabled:bg-slate-800"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <div className="text-center mt-2 text-[10px] text-gray-550">
            Powered by Google Gemini. Aggregates data securely from tournament engines.
          </div>
        </div>

      </div>
      <UnlockAIModal isOpen={isLimitModalOpen} onClose={() => setIsLimitModalOpen(false)} />
    </div>
  </>
  );
};

export default AIAssistant;
