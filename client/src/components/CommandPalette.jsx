import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  Search, Trophy, Users, User, LayoutDashboard, Settings, 
  Shield, Brain, Sparkles, Command, CornerDownLeft, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const API = import.meta.env.VITE_API_URL || '';

const STATIC_PAGES = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, category: 'Pages' },
  { label: 'Tournament Listings', path: '/tournaments', icon: Trophy, category: 'Pages' },
  { label: 'Global Leaderboards', path: '/rankings', icon: Trophy, category: 'Pages' },
  { label: 'Team Hub', path: '/team-hub', icon: Users, category: 'Pages' },
  { label: 'Career Coach AI', path: '/career-coach', icon: Brain, category: 'Pages' },
  { label: 'Tournament Coach AI', path: '/ai-coach', icon: Sparkles, category: 'Pages' },
  { label: 'AI Match Assistant', path: '/ai-assistant', icon: Brain, category: 'Pages' },
  { label: 'Recruitment Hub', path: '/recruitment-hub', icon: Users, category: 'Pages' },
  { label: 'Player Comparison', path: '/compare-players', icon: Shield, category: 'Pages' },
  { label: 'Predictions Center', path: '/predictions', icon: Sparkles, category: 'Pages' },
  { label: 'Performance Analytics', path: '/analytics', icon: Shield, category: 'Pages' },
  { label: 'Account Settings', path: '/settings', icon: Settings, category: 'Pages' }
];

export default function CommandPalette({ isOpen, onClose }) {
  const shouldReduceMotion = useReducedMotion();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const { user } = useAuth();

  // Handle Ctrl+K globally
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setSelectedIndex(0);
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  // Fetch search results from backend APIs
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };

        // 1. Filter local static pages
        const filteredPages = STATIC_PAGES.filter(p => 
          p.label.toLowerCase().includes(query.toLowerCase())
        ).map(p => ({ ...p, id: p.path, type: 'page' }));

        // 2. Fetch players from leaderboard search
        let players = [];
        try {
          const res = await fetch(`${API}/api/v1/leaderboard?search=${encodeURIComponent(query)}&limit=5`, { headers });
          if (res.ok) {
            const data = await res.json();
            // Leaderboard endpoint returns paginated users under "users" or as an array
            const userList = Array.isArray(data) ? data : (data.users || []);
            players = userList.slice(0, 5).map(u => ({
              label: u.username,
              path: `/compare-players`, // Redirect to player comparison or dashboard info
              icon: User,
              category: 'Players',
              id: u._id,
              type: 'player',
              subtitle: `ELO: ${u.stats?.rankPoints || 1000} | Wins: ${u.stats?.wins || 0}`
            }));
          }
        } catch (e) {
          console.error('[CommandPalette] Player search failed', e);
        }

        // 3. Fetch tournaments
        let tournaments = [];
        try {
          const res = await fetch(`${API}/api/v1/tournaments`, { headers });
          if (res.ok) {
            const data = await res.json();
            tournaments = data.filter(t => 
              t.name.toLowerCase().includes(query.toLowerCase())
            ).slice(0, 5).map(t => ({
              label: t.name,
              path: `/tournaments/${t._id}`,
              icon: Trophy,
              category: 'Tournaments',
              id: t._id,
              type: 'tournament',
              subtitle: `${t.format?.toUpperCase() || ''} | ${t.status?.toUpperCase() || ''}`
            }));
          }
        } catch (e) {
          console.error('[CommandPalette] Tournaments search failed', e);
        }

        // 4. Fetch teams via recruitment posts
        let teams = [];
        try {
          const res = await fetch(`${API}/api/v1/recruitment/posts`, { headers });
          if (res.ok) {
            const data = await res.json();
            // Filter unique teams
            const seenTeams = new Set();
            data.forEach(post => {
              const team = post.teamId;
              if (team && team.name && !seenTeams.has(team._id) && team.name.toLowerCase().includes(query.toLowerCase())) {
                seenTeams.add(team._id);
                teams.push({
                  label: team.name,
                  path: `/team-hub`, // Or appropriate team view
                  icon: Users,
                  category: 'Teams',
                  id: team._id,
                  type: 'team',
                  subtitle: `Captain: ${post.captainId?.username || 'Unknown'}`
                });
              }
            });
          }
        } catch (e) {
          console.error('[CommandPalette] Teams search failed', e);
        }

        setResults([...filteredPages, ...tournaments, ...players, ...teams]);
      } catch (err) {
        console.error('[CommandPalette] Search dispatch error', err);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [query]);

  // Navigate on select
  const handleSelect = (item) => {
    if (!item) return;
    onClose();
    navigate(item.path);
  };

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % (results.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + results.length) % (results.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[selectedIndex]) {
        handleSelect(results[selectedIndex]);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4">
        {/* Backdrop */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md"
          onClick={onClose}
        />

        {/* Modal Container */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: -10 }}
          className="relative w-full max-w-2xl bg-slate-900/90 border border-indigo-500/30 rounded-2xl shadow-[0_20px_50px_rgba(155, 220, 34,0.25)] overflow-hidden glass z-10 flex flex-col max-h-[70vh]"
          onKeyDown={handleKeyDown}
        >
          {/* Input Header */}
          <div className="flex items-center gap-3 px-4 py-4 border-b border-slate-800 bg-slate-950/30">
            <Search className="h-5 w-5 text-indigo-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tournaments, players, teams, or dashboard views..."
              className="flex-1 bg-transparent border-none text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-0"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] text-slate-500 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 font-mono">ESC</span>
              <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Results Area */}
          <div className="flex-1 overflow-y-auto p-2 custom-scrollbar" ref={listRef}>
            {loading && (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-indigo-400">
                <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                Searching platform data...
              </div>
            )}

            {!loading && !query && (
              <div className="p-4 space-y-4">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-2">Recent Pages & Quick Actions</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {STATIC_PAGES.slice(0, 6).map((page, idx) => {
                    const Icon = page.icon;
                    return (
                      <div
                        key={page.path}
                        onClick={() => handleSelect(page)}
                        className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/20 hover:bg-indigo-600/10 border border-slate-850 hover:border-indigo-500/20 cursor-pointer transition-all group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 group-hover:bg-indigo-500/20 transition-all">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-semibold text-gray-300 group-hover:text-white">{page.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {!loading && query && results.length === 0 && (
              <div className="py-12 text-center text-slate-500 text-xs font-medium">
                No matching results found for <span className="text-white">"{query}"</span>
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="space-y-4 py-2">
                {/* Grouped results */}
                {['Pages', 'Tournaments', 'Players', 'Teams'].map(category => {
                  const categoryResults = results.filter(r => r.category === category);
                  if (categoryResults.length === 0) return null;

                  return (
                    <div key={category} className="space-y-1">
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-3 py-1.5">
                        {category}
                      </div>
                      {categoryResults.map((item, itemIdx) => {
                        const globalIndex = results.indexOf(item);
                        const isSelected = globalIndex === selectedIndex;
                        const Icon = item.icon;

                        return (
                          <motion.div
                            key={item.id}
                            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, delay: itemIdx * 0.03 }}
                            onClick={() => handleSelect(item)}
                            onMouseEnter={() => setSelectedIndex(globalIndex)}
                            className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                              isSelected 
                                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' 
                                : 'text-gray-300 hover:bg-slate-800/30'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isSelected ? 'bg-white/20 text-white' : 'bg-indigo-500/10 text-indigo-400'
                              }`}>
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{item.label}</p>
                                {item.subtitle && (
                                  <p className={`text-[10px] mt-0.5 truncate ${
                                    isSelected ? 'text-indigo-200' : 'text-slate-400'
                                  }`}>
                                    {item.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>
                            {isSelected && (
                              <div className="flex items-center gap-1 text-[10px] text-indigo-200 font-mono shrink-0">
                                <span>Go</span>
                                <CornerDownLeft className="h-3 w-3" />
                              </div>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Modal Footer helper */}
          <div className="px-4 py-3 border-t border-slate-800/60 bg-slate-950/50 flex items-center justify-between text-[10px] text-slate-500 font-medium">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1"><span className="bg-slate-900 border border-slate-800 rounded px-1 font-mono">↑↓</span> Move</span>
              <span className="flex items-center gap-1"><span className="bg-slate-900 border border-slate-800 rounded px-1 font-mono">Enter</span> Select</span>
            </div>
            <div>Cortex Clash Command Center</div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
