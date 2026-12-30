import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Swords, Brain, Trophy, Percent, Shield, Star, 
  Sparkles, Search, User, AlertCircle, TrendingUp,
  Award, ShieldAlert
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import UnlockAIModal from '../components/UnlockAIModal';
import SEO from '../components/SEO';

const API = import.meta.env.VITE_API_URL || '';

// Rank tier mapper based on ELO
const getRank = (elo) => {
  if (elo >= 2400) return { label: 'Grandmaster', color: 'from-amber-500 to-yellow-600', icon: '👑' };
  if (elo >= 2000) return { label: 'Master',      color: 'from-purple-500 to-indigo-600', icon: '💎' };
  if (elo >= 1600) return { label: 'Diamond',     color: 'from-blue-500 to-indigo-500', icon: '🔷' };
  if (elo >= 1300) return { label: 'Platinum',    color: 'from-emerald-400 to-teal-600', icon: '🟢' };
  if (elo >= 1100) return { label: 'Gold',        color: 'from-amber-400 to-yellow-500', icon: '🥇' };
  if (elo >= 900)  return { label: 'Silver',      color: 'from-slate-400 to-gray-500', icon: '🥈' };
  return { label: 'Bronze',      color: 'from-orange-700 to-amber-900', icon: '🥉' };
};

const PlayerComparison = () => {
  const [players, setPlayers] = useState([]);
  const [searchA, setSearchA] = useState('');
  const [searchB, setSearchB] = useState('');
  const [selectedA, setSelectedA] = useState(null);
  const [selectedB, setSelectedB] = useState(null);
  const [showDropdownA, setShowDropdownA] = useState(false);
  const [showDropdownB, setShowDropdownB] = useState(false);
  
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingPlayers, setLoadingPlayers] = useState(true);
  const [error, setError] = useState(null);
  
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [avatarErrorA, setAvatarErrorA] = useState(false);
  const [avatarErrorB, setAvatarErrorB] = useState(false);

  useEffect(() => {
    const fetchPlayersList = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API}/api/v1/leaderboard?limit=100`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Failed to load active players list');
        const data = await res.json();
        setPlayers(Array.isArray(data) ? data : (data.leaderboard || []));
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoadingPlayers(false);
      }
    };
    fetchPlayersList();
  }, []);

  const handleCompare = async () => {
    if (!selectedA || !selectedB) {
      setError('Please select two distinct players to compare.');
      return;
    }
    if (selectedA._id === selectedB._id) {
      setError('Cannot compare a player with themselves. Please select two different competitors.');
      return;
    }

    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API}/api/v1/compare?playerA=${selectedA._id}&playerB=${selectedB._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 429) {
        setIsLimitModalOpen(true);
        throw new Error('Daily AI request limit reached. Please connect your custom Gemini key in settings to bypass limits.');
      }

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Failed to generate comparison analytics');
      }

      const data = await res.json();
      setReport(data);
      setAvatarErrorA(false);
      setAvatarErrorB(false);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredPlayersA = players.filter(p => 
    p.username.toLowerCase().includes(searchA.toLowerCase())
  );

  const filteredPlayersB = players.filter(p => 
    p.username.toLowerCase().includes(searchB.toLowerCase())
  );

  // Prepare chart data comparing stats
  const chartData = report ? [
    {
      name: 'ELO Rank',
      [report.playerA.username]: report.playerA.stats.rankPoints,
      [report.playerB.username]: report.playerB.stats.rankPoints
    },
    {
      name: 'Win Rate (%)',
      [report.playerA.username]: report.playerA.stats.winRate,
      [report.playerB.username]: report.playerB.stats.winRate
    },
    {
      name: 'Consistency (%)',
      [report.playerA.username]: report.playerA.stats.consistency,
      [report.playerB.username]: report.playerB.stats.consistency
    },
    {
      name: 'Achievements',
      [report.playerA.username]: report.playerA.achievementsCount,
      [report.playerB.username]: report.playerB.achievementsCount
    },
    {
      name: 'Tourney Wins (x10)',
      [report.playerA.username]: report.playerA.stats.tournamentWins * 10,
      [report.playerB.username]: report.playerB.stats.tournamentWins * 10
    }
  ] : [];

  return (
    <>
      <SEO 
        title="Compare Players"
        description="Compare stats, performance metrics, and skill attributes of esports players side-by-side with Cortex Clash Compare Players tool."
        keywords="player comparison, gamer stats comparison, head to head analytics, telemetry comparison"
      />
      <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Swords className="h-5 w-5 text-indigo-400" />
              <span className="text-xs text-indigo-400 font-semibold tracking-wider uppercase">Head-to-Head Telemetry</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white leading-tight">
              Competitor Head-to-Head <span className="text-gradient">Analytics</span>
            </h1>
            <p className="text-xs text-gray-500 mt-1">Compare active players and request Gemini AI matchup diagnostics</p>
          </div>
        </div>

        {/* Player Selectors & Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end glass-card p-6 bg-slate-900/60 border-white/5">
          
          {/* Player A Selector */}
          <div className="relative space-y-2">
            <label className="text-xs font-bold text-gray-400 uppercase">Select Player A</label>
            <div className="relative">
              <input
                type="text"
                value={selectedA ? selectedA.username : searchA}
                onChange={(e) => {
                  setSearchA(e.target.value);
                  if (selectedA) setSelectedA(null);
                }}
                onFocus={() => setShowDropdownA(true)}
                onBlur={() => setTimeout(() => setShowDropdownA(false), 200)}
                placeholder="Search Player A..."
                className="w-full bg-slate-950 border border-white/10 hover:border-indigo-500/40 text-gray-200 text-sm font-semibold rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-indigo-500 transition-all cursor-text"
              />
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-500" />
              {selectedA && (
                <span className="absolute right-3.5 top-3 text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-bold border border-indigo-500/30">
                  Selected
                </span>
              )}
            </div>
            {showDropdownA && filteredPlayersA.length > 0 && (
              <ul className="absolute z-20 w-full bg-slate-950 border border-white/10 rounded-xl max-h-60 overflow-y-auto mt-1 custom-scrollbar shadow-2xl">
                {filteredPlayersA.map(p => (
                  <li
                    key={p._id}
                    onMouseDown={() => {
                      setSelectedA(p);
                      setSearchA(p.username);
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-indigo-500/10 cursor-pointer transition-colors"
                  >
                    <div className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 flex-shrink-0 text-xs overflow-hidden">
                      {p.avatar ? (
                        <img src={p.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        p.username.substring(0,2).toUpperCase()
                      )}
                    </div>
                    <span className="text-sm font-semibold text-gray-200">{p.username}</span>
                    <span className="ml-auto text-xs text-indigo-400 font-mono">ELO {p.rating}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* VS Divider or Compare Trigger */}
          <div className="flex flex-col items-center justify-center">
            <button
              onClick={handleCompare}
              disabled={loading || loadingPlayers}
              className="w-full py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-slate-950 font-bold text-sm rounded-xl transition-all shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? (
                <>
                  <Brain className="h-4 w-4 animate-spin" />
                  <span>Analyzing Matchup...</span>
                </>
              ) : (
                <>
                  <Swords className="h-4 w-4" />
                  <span>Compare Competitors</span>
                </>
              )}
            </button>
          </div>

          {/* Player B Selector */}
          <div className="relative space-y-2">
            <label className="text-xs font-bold text-gray-400 uppercase">Select Player B</label>
            <div className="relative">
              <input
                type="text"
                value={selectedB ? selectedB.username : searchB}
                onChange={(e) => {
                  setSearchB(e.target.value);
                  if (selectedB) setSelectedB(null);
                }}
                onFocus={() => setShowDropdownB(true)}
                onBlur={() => setTimeout(() => setShowDropdownB(false), 200)}
                placeholder="Search Player B..."
                className="w-full bg-slate-950 border border-white/10 hover:border-indigo-500/40 text-gray-200 text-sm font-semibold rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:border-indigo-500 transition-all cursor-text"
              />
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-gray-500" />
              {selectedB && (
                <span className="absolute right-3.5 top-3 text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-bold border border-indigo-500/30">
                  Selected
                </span>
              )}
            </div>
            {showDropdownB && filteredPlayersB.length > 0 && (
              <ul className="absolute z-20 w-full bg-slate-950 border border-white/10 rounded-xl max-h-60 overflow-y-auto mt-1 custom-scrollbar shadow-2xl">
                {filteredPlayersB.map(p => (
                  <li
                    key={p._id}
                    onMouseDown={() => {
                      setSelectedB(p);
                      setSearchB(p.username);
                    }}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-indigo-500/10 cursor-pointer transition-colors"
                  >
                    <div className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 flex-shrink-0 text-xs overflow-hidden">
                      {p.avatar ? (
                        <img src={p.avatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        p.username.substring(0,2).toUpperCase()
                      )}
                    </div>
                    <span className="text-sm font-semibold text-gray-200">{p.username}</span>
                    <span className="ml-auto text-xs text-indigo-400 font-mono">ELO {p.rating}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

        </div>

        {/* Error Messaging */}
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 5 }} 
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm"
          >
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}

        {/* Comparative telemetry dashboard */}
        <AnimatePresence mode="wait">
          {report ? (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-8"
            >
              {/* ── Side-by-side Roster Cards ── */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                
                {/* Player A Details Card */}
                {(() => {
                  const rank = getRank(report.playerA.stats.rankPoints);
                  return (
                    <div className="glass-card p-6 bg-slate-900/40 relative overflow-hidden border-indigo-500/10">
                      {/* Background ELO light glow */}
                      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none"></div>
                      
                      <div className="flex items-start gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-indigo-500/15 border-2 border-indigo-500/20 flex items-center justify-center text-indigo-400 flex-shrink-0 overflow-hidden shadow-lg shadow-indigo-500/5">
                          {report.playerA.avatar && !avatarErrorA ? (
                            <img 
                              src={report.playerA.avatar} 
                              alt="" 
                              className="w-full h-full object-cover" 
                              onError={() => setAvatarErrorA(true)}
                            />
                          ) : (
                            <User className="h-8 w-8" />
                          )}
                        </div>
                        <div className="space-y-1">
                          <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            {report.playerA.username}
                          </h2>
                          <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r ${rank.color} text-white`}>
                            <span>{rank.icon}</span>
                            <span>{rank.label} Tier</span>
                          </div>
                          <p className="text-xs text-gray-400 mt-1 italic max-w-sm">
                            {report.playerA.bio || 'This player has not set a custom biography.'}
                          </p>
                        </div>
                      </div>

                      {/* Stat Metrics Grid */}
                      <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/5">
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Rank points</span>
                          <div className="text-lg font-extrabold text-indigo-400 font-mono mt-0.5">
                            {report.playerA.stats.rankPoints}
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Win rate</span>
                          <div className="text-lg font-extrabold text-emerald-400 font-mono mt-0.5">
                            {report.playerA.stats.winRate}%
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Tourney wins</span>
                          <div className="text-lg font-extrabold text-amber-500 font-mono mt-0.5">
                            {report.playerA.stats.tournamentWins}
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Consistency</span>
                          <div className="text-lg font-extrabold text-purple-400 font-mono mt-0.5">
                            {report.playerA.stats.consistency}%
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Wins / losses</span>
                          <div className="text-xs font-bold text-gray-300 font-mono mt-2">
                            {report.playerA.stats.wins} <span className="text-gray-500">/</span> {report.playerA.stats.losses}
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Matches played</span>
                          <div className="text-lg font-extrabold text-gray-400 font-mono mt-0.5">
                            {report.playerA.stats.matchesPlayed}
                          </div>
                        </div>
                      </div>

                      {/* Achievements count */}
                      <div className="mt-4 flex items-center gap-2 text-xs bg-slate-950/60 p-3 rounded-xl border border-white/5">
                        <Award className="h-4 w-4 text-indigo-400" />
                        <span className="text-gray-400">Unlocked Achievements:</span>
                        <span className="font-bold text-white font-mono">{report.playerA.achievementsCount}</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Player B Details Card */}
                {(() => {
                  const rank = getRank(report.playerB.stats.rankPoints);
                  return (
                    <div className="glass-card p-6 bg-slate-900/40 relative overflow-hidden border-purple-500/10">
                      {/* Background ELO light glow */}
                      <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 rounded-full blur-3xl pointer-events-none"></div>
                      
                      <div className="flex items-start gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-purple-500/15 border-2 border-purple-500/20 flex items-center justify-center text-purple-400 flex-shrink-0 overflow-hidden shadow-lg shadow-purple-500/5">
                          {report.playerB.avatar && !avatarErrorB ? (
                            <img 
                              src={report.playerB.avatar} 
                              alt="" 
                              className="w-full h-full object-cover" 
                              onError={() => setAvatarErrorB(true)}
                            />
                          ) : (
                            <User className="h-8 w-8" />
                          )}
                        </div>
                        <div className="space-y-1">
                          <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            {report.playerB.username}
                          </h2>
                          <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r ${rank.color} text-white`}>
                            <span>{rank.icon}</span>
                            <span>{rank.label} Tier</span>
                          </div>
                          <p className="text-xs text-gray-400 mt-1 italic max-w-sm">
                            {report.playerB.bio || 'This player has not set a custom biography.'}
                          </p>
                        </div>
                      </div>

                      {/* Stat Metrics Grid */}
                      <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/5">
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Rank points</span>
                          <div className="text-lg font-extrabold text-purple-400 font-mono mt-0.5">
                            {report.playerB.stats.rankPoints}
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Win rate</span>
                          <div className="text-lg font-extrabold text-emerald-400 font-mono mt-0.5">
                            {report.playerB.stats.winRate}%
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Tourney wins</span>
                          <div className="text-lg font-extrabold text-amber-500 font-mono mt-0.5">
                            {report.playerB.stats.tournamentWins}
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Consistency</span>
                          <div className="text-lg font-extrabold text-indigo-400 font-mono mt-0.5">
                            {report.playerB.stats.consistency}%
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Wins / losses</span>
                          <div className="text-xs font-bold text-gray-300 font-mono mt-2">
                            {report.playerB.stats.wins} <span className="text-gray-500">/</span> {report.playerB.stats.losses}
                          </div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-white/2">
                          <span className="text-[10px] font-bold text-gray-500 uppercase">Matches played</span>
                          <div className="text-lg font-extrabold text-gray-400 font-mono mt-0.5">
                            {report.playerB.stats.matchesPlayed}
                          </div>
                        </div>
                      </div>

                      {/* Achievements count */}
                      <div className="mt-4 flex items-center gap-2 text-xs bg-slate-950/60 p-3 rounded-xl border border-white/5">
                        <Award className="h-4 w-4 text-purple-400" />
                        <span className="text-gray-400">Unlocked Achievements:</span>
                        <span className="font-bold text-white font-mono">{report.playerB.achievementsCount}</span>
                      </div>
                    </div>
                  );
                })()}

              </div>

              {/* ── Recharts Stat chart ── */}
              <div className="glass-card p-6 bg-slate-900/40 border-white/5">
                <div className="flex items-center gap-2 mb-6">
                  <TrendingUp className="h-5 w-5 text-indigo-400" />
                  <h3 className="text-lg font-display font-bold text-white">Metrics Comparison Chart</h3>
                </div>
                <div className="h-80 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff0a" vertical={false} />
                      <XAxis dataKey="name" stroke="#a3ac99" fontSize={11} tickLine={false} />
                      <YAxis stroke="#a3ac99" fontSize={11} tickLine={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#060807', borderColor: '#ffffff1a', borderRadius: '12px' }}
                        itemStyle={{ fontSize: '13px' }}
                      />
                      <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                      <Bar dataKey={report.playerA.username} fill="#9bdc22" radius={[4, 4, 0, 0]} />
                      <Bar dataKey={report.playerB.username} fill="#86db3a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* ── AI Insights Diagnostics ── */}
              {report.aiAnalysis && (
                <div className="space-y-8">
                  
                  {/* Predicted Winner Banner */}
                  <div className="glass-card bg-gradient-to-r from-indigo-900/30 via-slate-950/60 to-purple-900/30 p-6 border-indigo-500/20 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="absolute inset-0 bg-grid-white/[0.02] bg-[size:20px_20px] pointer-events-none"></div>
                    <div className="space-y-1 relative">
                      <div className="flex items-center gap-2 text-indigo-400 font-bold uppercase tracking-wider text-xs">
                        <Sparkles className="h-4 w-4 animate-pulse text-indigo-400" />
                        <span>Gemini AI Matchup Prediction</span>
                      </div>
                      <h4 className="text-2xl font-display font-black text-white">
                        {report.aiAnalysis.predictedWinner === 'draw' ? (
                          <span>Prediction: Matchup is a <span className="text-indigo-400">Dead Heat Draw</span></span>
                        ) : (
                          <span>Forecast Winner: <span className="text-indigo-400">{report.aiAnalysis.predictedWinner}</span></span>
                        )}
                      </h4>
                    </div>

                    <div className="flex items-center gap-4 relative flex-shrink-0">
                      <div className="text-right">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">AI Confidence</span>
                        <span className="text-3xl font-black text-purple-400 font-mono">{report.aiAnalysis.confidence}%</span>
                      </div>
                      <div className="w-14 h-14 rounded-full border-4 border-indigo-500/30 flex items-center justify-center font-extrabold text-sm text-indigo-300 font-mono relative">
                        <div 
                          className="absolute inset-0 rounded-full border-4 border-t-indigo-400 border-r-purple-500 border-b-transparent border-l-transparent animate-spin"
                          style={{ animationDuration: '3s' }}
                        ></div>
                        {report.aiAnalysis.confidence}%
                      </div>
                    </div>
                  </div>

                  {/* Head-to-Head Detailed Analysis Explanation */}
                  <div className="glass-card p-6 bg-slate-900/40 border-white/5 space-y-4">
                    <div className="flex items-center gap-2">
                      <Brain className="h-5 w-5 text-indigo-400" />
                      <h4 className="text-md font-bold text-white">Forensic Telemetry Breakdown</h4>
                    </div>
                    <p className="text-sm leading-relaxed text-gray-300 bg-white/2 p-4 rounded-xl border border-white/5">
                      {report.aiAnalysis.headToHeadAnalysis}
                    </p>
                  </div>

                  {/* Strengths & Weaknesses lists */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    
                    {/* Strengths Card */}
                    <div className="glass-card p-6 bg-slate-900/40 border-emerald-500/10 space-y-4">
                      <div className="flex items-center gap-2 text-emerald-400 font-bold uppercase tracking-wider text-xs">
                        <Star className="h-4 w-4" />
                        <span>Key Strengths comparison</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                        
                        {/* Player A strengths */}
                        <div className="space-y-3">
                          <span className="text-xs font-bold text-indigo-400 block">{report.playerA.username} Strengths:</span>
                          <ul className="space-y-2">
                            {report.aiAnalysis.strengthComparison.playerA.map((s, idx) => (
                              <li key={idx} className="text-xs text-gray-300 flex items-start gap-2 bg-emerald-500/5 p-2 rounded-lg border border-emerald-500/10">
                                <span className="text-emerald-400 flex-shrink-0 font-bold">✓</span>
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Player B strengths */}
                        <div className="space-y-3">
                          <span className="text-xs font-bold text-purple-400 block">{report.playerB.username} Strengths:</span>
                          <ul className="space-y-2">
                            {report.aiAnalysis.strengthComparison.playerB.map((s, idx) => (
                              <li key={idx} className="text-xs text-gray-300 flex items-start gap-2 bg-emerald-500/5 p-2 rounded-lg border border-emerald-500/10">
                                <span className="text-emerald-400 flex-shrink-0 font-bold">✓</span>
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                      </div>
                    </div>

                    {/* Weaknesses Card */}
                    <div className="glass-card p-6 bg-slate-900/40 border-rose-500/10 space-y-4">
                      <div className="flex items-center gap-2 text-rose-400 font-bold uppercase tracking-wider text-xs">
                        <ShieldAlert className="h-4 w-4" />
                        <span>Key Vulnerabilities</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                        
                        {/* Player A weaknesses */}
                        <div className="space-y-3">
                          <span className="text-xs font-bold text-indigo-400 block">{report.playerA.username} Weaknesses:</span>
                          <ul className="space-y-2">
                            {report.aiAnalysis.weaknessComparison.playerA.map((w, idx) => (
                              <li key={idx} className="text-xs text-gray-300 flex items-start gap-2 bg-rose-500/5 p-2 rounded-lg border border-rose-500/10">
                                <span className="text-rose-400 flex-shrink-0 font-bold">⚠</span>
                                <span>{w}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Player B weaknesses */}
                        <div className="space-y-3">
                          <span className="text-xs font-bold text-purple-400 block">{report.playerB.username} Weaknesses:</span>
                          <ul className="space-y-2">
                            {report.aiAnalysis.weaknessComparison.playerB.map((w, idx) => (
                              <li key={idx} className="text-xs text-gray-300 flex items-start gap-2 bg-rose-500/5 p-2 rounded-lg border border-rose-500/10">
                                <span className="text-rose-400 flex-shrink-0 font-bold">⚠</span>
                                <span>{w}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                      </div>
                    </div>

                  </div>

                </div>
              )}

            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="glass-card p-12 text-center text-gray-500 border-white/5 bg-slate-900/20"
            >
              <Swords className="h-12 w-12 text-gray-600 mx-auto mb-4 animate-bounce" />
              <h3 className="text-lg font-bold text-gray-300">Select Two Competitors</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto mt-2">
                Use the dropdown search selectors above to select two distinct players and generate a telemetry chart with Google Gemini analysis.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

      </div>

      <UnlockAIModal isOpen={isLimitModalOpen} onClose={() => setIsLimitModalOpen(false)} />
    </>
  );
};

export default PlayerComparison;
