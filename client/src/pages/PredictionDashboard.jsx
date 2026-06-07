import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  Trophy, Brain, Percent, BarChart3, Shield, Star, 
  ChevronDown, ChevronUp, Sparkles, Swords, Info, Calendar
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import UnlockAIModal from '../components/UnlockAIModal';

const API = import.meta.env.VITE_API_URL || '';

const PredictionDashboard = () => {
  const shouldReduceMotion = useReducedMotion();
  const [tournaments, setTournaments] = useState([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState('');
  const [tournamentPrediction, setTournamentPrediction] = useState(null);
  const [matchPredictions, setMatchPredictions] = useState([]);
  const [loadingTournament, setLoadingTournament] = useState(false);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [expandedMatchId, setExpandedMatchId] = useState(null);
  const [error, setError] = useState(null);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);

  // Harmonious gradients for power ranking bars
  const COLORS = ['#6366f1', '#a855f7', '#ec4899', '#f43f5e', '#3b82f6', '#10b981', '#f59e0b'];

  useEffect(() => {
    const fetchTournaments = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API}/api/v1/predictions/tournaments`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Failed to fetch tournaments');
        const data = await res.json();
        setTournaments(data);
        if (data.length > 0) {
          setSelectedTournamentId(data[0]._id);
        }
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoadingList(false);
      }
    };
    fetchTournaments();
  }, []);

  useEffect(() => {
    if (!selectedTournamentId) return;

    const fetchTournamentWinnerPrediction = async () => {
      setLoadingTournament(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API}/api/v1/predictions/predictions/tournament/${selectedTournamentId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 429) {
          setIsLimitModalOpen(true);
          throw new Error('Daily limit reached. Please connect your personal Gemini key in Settings.');
        }
        // Try fallback endpoints if nested prefix path differs
        const resNormalized = res.ok ? res : await fetch(`${API}/api/v1/predictions/tournament/${selectedTournamentId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resNormalized.status === 429) {
          setIsLimitModalOpen(true);
          throw new Error('Daily limit reached. Please connect your personal Gemini key in Settings.');
        }

        if (!resNormalized.ok) throw new Error('Failed to load tournament winner predictions');
        const data = await resNormalized.json();
        setTournamentPrediction(data);
      } catch (err) {
        console.error(err);
        setTournamentPrediction(null);
      } finally {
        setLoadingTournament(false);
      }
    };

    const fetchMatchPredictions = async () => {
      setLoadingMatches(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API}/api/v1/predictions/predictions/tournament/${selectedTournamentId}/matches`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 429) {
          setIsLimitModalOpen(true);
          throw new Error('Daily limit reached. Please connect your personal Gemini key in Settings.');
        }
        // Try normalized fallback endpoint
        const resNormalized = res.ok ? res : await fetch(`${API}/api/v1/predictions/tournament/${selectedTournamentId}/matches`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resNormalized.status === 429) {
          setIsLimitModalOpen(true);
          throw new Error('Daily limit reached. Please connect your personal Gemini key in Settings.');
        }

        if (!resNormalized.ok) throw new Error('Failed to load match predictions');
        const data = await resNormalized.json();
        setMatchPredictions(data);
      } catch (err) {
        console.error(err);
        setMatchPredictions([]);
      } finally {
        setLoadingMatches(false);
      }
    };

    fetchTournamentWinnerPrediction();
    fetchMatchPredictions();
  }, [selectedTournamentId]);

  const toggleMatchExpand = (matchId) => {
    setExpandedMatchId(expandedMatchId === matchId ? null : matchId);
  };

  const getTournamentDetail = () => {
    return tournaments.find(t => t._id === selectedTournamentId);
  };

  if (loadingList) {
    return (
      <div className="min-h-screen pt-24 pb-16 px-4 max-w-7xl mx-auto flex items-center justify-center text-indigo-400 font-bold">
        <div className="flex flex-col items-center gap-4">
          <Brain className="h-12 w-12 animate-pulse text-indigo-500" />
          <span>Synchronizing AI Prediction Engine...</span>
        </div>
      </div>
    );
  }

  const activeTournament = getTournamentDetail();

  return (
    <>
      <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* ── Header ── */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }} 
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-6"
      >
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <Brain className="h-5 w-5 text-indigo-400" />
            <span className="text-xs text-indigo-400 font-semibold tracking-wider uppercase">Cortex AI Predictions</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-white leading-tight">
            AI Match & Winner <span className="text-gradient">Forecasting</span>
          </h1>
          <p className="text-xs text-gray-500 mt-1">Esports analytics powered by machine learning and heuristic statistics</p>
        </div>

        {/* Tournament Selector */}
        {tournaments.length > 0 ? (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
            <span className="text-xs font-bold text-gray-500 uppercase">Select Tournament:</span>
            <select
              value={selectedTournamentId}
              onChange={(e) => setSelectedTournamentId(e.target.value)}
              className="bg-slate-900 border border-slate-850 hover:border-indigo-500/40 text-gray-200 text-sm font-semibold rounded-xl px-4 py-2.5 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
            >
              {tournaments.map(t => (
                <option key={t._id} value={t._id}>{t.name} ({t.game?.name})</option>
              ))}
            </select>
          </div>
        ) : (
          <div className="text-gray-500 text-sm font-medium">No active tournaments with registered teams.</div>
        )}
      </motion.div>

      {tournaments.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* ── Column 1 & 2: Winner Prediction & Contenders Chart ── */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Tournament Winner Prediction */}
            <div className="glass-card bg-gradient-to-r from-slate-900/80 via-slate-800/60 to-slate-900/80 border-indigo-500/15">
              {loadingTournament ? (
                <div className="h-64 flex items-center justify-center text-gray-500">
                  <Brain className="h-8 w-8 animate-spin text-indigo-400 mr-2" />
                  Generating Champion Prediction...
                </div>
              ) : tournamentPrediction ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                  
                  {/* Left Column: Contender Detail */}
                  <div className="md:col-span-2 space-y-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-purple-400" />
                      <span className="text-xs text-purple-400 font-bold uppercase tracking-wider">AI Predicted Champion</span>
                    </div>

                    <div className="space-y-1">
                      <h2 className="text-3xl font-display font-extrabold text-white">
                        {tournamentPrediction.predictedWinner}
                      </h2>
                      {activeTournament && (
                        <p className="text-xs text-gray-500">
                          Top Contender in the <span className="text-gray-300 font-semibold">{activeTournament.name}</span>
                        </p>
                      )}
                    </div>

                    <p className="text-sm text-gray-400 leading-relaxed italic bg-slate-950/40 p-4 border border-slate-900 rounded-xl">
                      "{tournamentPrediction.explanation}"
                    </p>
                  </div>

                  {/* Right Column: Radial Gauge for Confidence */}
                  <div className="flex flex-col items-center justify-center border-t md:border-t-0 md:border-l border-slate-800/50 pt-6 md:pt-0 md:pl-6">
                    <div className="relative w-36 h-36 flex items-center justify-center">
                      <div className="absolute inset-0 rounded-full border-[10px] border-slate-900" />
                      <svg className="w-full h-full transform -rotate-90">
                        <motion.circle
                          cx="72"
                          cy="72"
                          r="58"
                          className="stroke-indigo-500"
                          strokeWidth="10"
                          fill="transparent"
                          strokeDasharray={364}
                          initial={{ strokeDashoffset: 364 }}
                          animate={{ strokeDashoffset: 364 - (364 * (tournamentPrediction.confidence || 0)) / 100 }}
                          transition={shouldReduceMotion ? { duration: 0 } : { duration: 1.2, ease: 'easeOut' }}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-display font-extrabold text-white">{tournamentPrediction.confidence}%</span>
                        <span className="text-[10px] uppercase font-bold tracking-widest text-gray-500">Confidence</span>
                      </div>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-gray-600 text-sm">
                  Predictive calculations not initialized for this bracket yet.
                </div>
              )}
            </div>

            {/* Probability Charts */}
            <div className="glass-card">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-display font-bold text-white">Contenders Probability Matrix</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Win probability calculations sorted by model rankings</p>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-indigo-400 bg-indigo-500/10 px-3 py-1.5 rounded-lg">
                  <BarChart3 className="h-4 w-4" /> Probabilities
                </div>
              </div>

              {loadingTournament ? (
                <div className="h-64 bg-slate-900/40 animate-pulse rounded-xl" />
              ) : tournamentPrediction && tournamentPrediction.powerRankings && tournamentPrediction.powerRankings.length > 0 ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart 
                      data={tournamentPrediction.powerRankings} 
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="teamName" stroke="#475569" tick={{ fontSize: 10, fontWeight: 600 }} />
                      <YAxis stroke="#475569" unit="%" tick={{ fontSize: 10 }} />
                      <Tooltip 
                        contentStyle={{ 
                          background: '#0f172a', 
                          border: '1px solid #334155', 
                          borderRadius: 12, 
                          color: '#fff', 
                          fontSize: 12 
                        }} 
                      />
                      <Bar dataKey="probability" radius={[6, 6, 0, 0]}>
                        {tournamentPrediction.powerRankings.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-gray-600 text-sm">
                  Add teams and generate ELO ratings to plot probability forecasts.
                </div>
              )}
            </div>

          </div>

          {/* ── Column 3: Power Rankings & Contenders Table ── */}
          <div className="space-y-8">
            <div className="glass-card h-full flex flex-col">
              <div className="flex items-center gap-3 mb-6 shrink-0">
                <div className="w-9 h-9 rounded-xl bg-purple-500/15 flex items-center justify-center">
                  <Trophy className="h-5 w-5 text-purple-400" />
                </div>
                <div>
                  <h3 className="text-lg font-display font-bold text-white">Power Rankings</h3>
                  <p className="text-xs text-gray-500">Predicted seeding results</p>
                </div>
              </div>

              {loadingTournament ? (
                <div className="flex-1 space-y-3">
                  {[1, 2, 3, 4].map(i => <div key={i} className="h-12 bg-slate-800/40 rounded-xl animate-pulse" />)}
                </div>
              ) : tournamentPrediction && tournamentPrediction.powerRankings && tournamentPrediction.powerRankings.length > 0 ? (
                <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar pr-1">
                  {tournamentPrediction.powerRankings.map((rank, idx) => (
                    <div 
                      key={rank.teamName} 
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-800/30 border border-slate-700/30 hover:border-indigo-500/20 transition-all group"
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-7 h-7 rounded-full flex items-center justify-center font-display font-bold text-xs"
                          style={{ 
                            background: idx === 0 ? '#fbbf2422' : idx === 1 ? '#94a3b822' : '#b4530922', 
                            color: idx === 0 ? '#fbbf24' : idx === 1 ? '#94a3b8' : '#b45309',
                            border: `1px solid ${idx === 0 ? '#fbbf2444' : idx === 1 ? '#94a3b844' : '#b4530944'}` 
                          }}
                        >
                          #{idx + 1}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white group-hover:text-indigo-400 transition-colors">
                            {rank.teamName}
                          </div>
                          <span className="text-[10px] text-gray-500">AVG ELO: {rank.elo || 1000}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-display font-extrabold text-indigo-400">
                          {rank.probability}%
                        </div>
                        <span className="text-[9px] uppercase font-semibold text-gray-600">probability</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-600 text-sm">
                  Power ranking data unavailable
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Upcoming Match Forecasting List ── */}
      {tournaments.length > 0 && (
        <div className="glass-card">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center">
              <Swords className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-lg font-display font-bold text-white">Upcoming Bracket Match Forecasts</h3>
              <p className="text-xs text-gray-500">AI prediction outcomes for matches in this tournament</p>
            </div>
          </div>

          {loadingMatches ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-16 bg-slate-800/40 rounded-xl animate-pulse" />)}
            </div>
          ) : matchPredictions.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Calendar className="h-10 w-10 text-gray-700 mx-auto mb-2" />
              <p className="font-semibold">No Match Schedule Found</p>
              <p className="text-xs text-gray-600">Pending matches or seeding required to run forecast engine.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {matchPredictions.map((pred) => {
                const sideA = pred.sideA;
                const sideB = pred.sideB;
                const isExpanded = expandedMatchId === pred.matchId;

                return (
                  <div 
                    key={pred.matchId} 
                    className="border border-slate-800/80 rounded-2xl bg-slate-900/30 overflow-hidden hover:border-slate-700/50 transition-colors"
                  >
                    {/* Collapsed Header Grid */}
                    <div 
                      onClick={() => toggleMatchExpand(pred.matchId)}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 cursor-pointer select-none"
                    >
                      {/* Competitor Matchup Visual */}
                      <div className="flex-1 flex items-center justify-center sm:justify-start gap-4">
                        
                        {/* Side A */}
                        <div className="text-center sm:text-right min-w-[120px]">
                          <div className="text-sm font-semibold text-white">{sideA.name}</div>
                          <span className="text-[10px] text-gray-500">ELO: {sideA.avgElo} | WR: {sideA.winRate}%</span>
                        </div>

                        <span className="text-xs font-bold text-indigo-500/40 px-2 py-0.5 rounded bg-indigo-500/5 uppercase">VS</span>

                        {/* Side B */}
                        <div className="text-center sm:text-left min-w-[120px]">
                          <div className="text-sm font-semibold text-white">{sideB.name}</div>
                          <span className="text-[10px] text-gray-500">ELO: {sideB.avgElo} | WR: {sideB.winRate}%</span>
                        </div>

                      </div>

                      {/* Prediction Summary */}
                      <div className="flex flex-row sm:flex-col items-center justify-between sm:justify-center gap-2 border-t sm:border-t-0 sm:border-l border-slate-800/80 pt-3 sm:pt-0 sm:pl-6 min-w-[160px]">
                        <div className="text-left sm:text-center">
                          <span className="text-[10px] uppercase font-bold text-gray-500 block">AI Predicted Winner</span>
                          <span className="text-sm font-bold text-indigo-400">{pred.predictedWinner}</span>
                        </div>
                        <div className="text-right sm:text-center flex items-center sm:block gap-1.5">
                          <span className="text-[10px] uppercase font-bold text-gray-500 block">Probability</span>
                          <span className="text-sm font-display font-extrabold text-purple-400">{pred.confidence}%</span>
                        </div>
                      </div>

                      {/* Expand Arrow Icon */}
                      <div className="flex items-center justify-center text-gray-500 hover:text-white transition-colors">
                        {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                      </div>

                    </div>

                    {/* Expanded Content Drawer */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="border-t border-slate-800/80 bg-slate-950/40"
                        >
                          <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                            
                            {/* Strengths & Weaknesses Side A */}
                            <div className="space-y-3 p-4 rounded-xl bg-slate-900/30 border border-slate-800/50">
                              <h4 className="text-xs font-bold uppercase text-indigo-400 flex items-center gap-1.5">
                                <Shield className="h-4 w-4 text-indigo-400" /> {sideA.name} Strengths
                              </h4>
                              <ul className="text-xs text-gray-400 space-y-1.5 list-disc pl-4">
                                {pred.strengthsA?.map((s, i) => <li key={i}>{s}</li>)}
                                {pred.vulnerabilitiesA && pred.vulnerabilitiesA.length > 0 && (
                                  <div className="pt-2">
                                    <span className="font-bold text-[10px] text-gray-500 uppercase block mb-1">Vulnerabilities</span>
                                    {pred.vulnerabilitiesA.map((v, i) => <li className="text-rose-400/80 list-none font-medium pl-0" key={i}>⚠️ {v}</li>)}
                                  </div>
                                )}
                              </ul>
                            </div>

                            {/* Strengths & Weaknesses Side B */}
                            <div className="space-y-3 p-4 rounded-xl bg-slate-900/30 border border-slate-800/50">
                              <h4 className="text-xs font-bold uppercase text-indigo-400 flex items-center gap-1.5">
                                <Shield className="h-4 w-4 text-indigo-400" /> {sideB.name} Strengths
                              </h4>
                              <ul className="text-xs text-gray-400 space-y-1.5 list-disc pl-4">
                                {pred.strengthsB?.map((s, i) => <li key={i}>{s}</li>)}
                                {pred.vulnerabilitiesB && pred.vulnerabilitiesB.length > 0 && (
                                  <div className="pt-2">
                                    <span className="font-bold text-[10px] text-gray-500 uppercase block mb-1">Vulnerabilities</span>
                                    {pred.vulnerabilitiesB.map((v, i) => <li className="text-rose-400/80 list-none font-medium pl-0" key={i}>⚠️ {v}</li>)}
                                  </div>
                                )}
                              </ul>
                            </div>

                            {/* Detailed Explanation Text */}
                            <div className="space-y-3 p-4 rounded-xl bg-indigo-950/10 border border-indigo-500/10">
                              <h4 className="text-xs font-bold uppercase text-indigo-400 flex items-center gap-1.5">
                                <Brain className="h-4 w-4 text-indigo-400" /> Matchup Diagnostic
                              </h4>
                              <p className="text-xs text-gray-300 leading-relaxed font-medium">
                                {pred.explanation}
                              </p>
                              <div className="text-[10px] text-gray-500 pt-1.5 flex items-center gap-1.5">
                                <Info className="h-3.5 w-3.5 text-gray-600" />
                                Model calculations run on ELO differentials and user consistency history.
                              </div>
                            </div>

                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      </div>
      <UnlockAIModal isOpen={isLimitModalOpen} onClose={() => setIsLimitModalOpen(false)} />
    </>
  );
};

export default PredictionDashboard;
