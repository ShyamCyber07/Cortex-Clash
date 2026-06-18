import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { TrendingUp, TrendingDown, Swords, Activity, Zap, Crown, Trophy, Star, ChevronUp, ChevronDown, Minus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import SEO from '../components/SEO';

const API = import.meta.env.VITE_API_URL;

const getRank = (elo) => {
  if (elo >= 2400) return { label: 'Grandmaster', color: '#f59e0b', next: null,          nextElo: null };
  if (elo >= 2000) return { label: 'Master',      color: '#a78bfa', next: 'Grandmaster', nextElo: 2400 };
  if (elo >= 1600) return { label: 'Diamond',     color: '#60a5fa', next: 'Master',      nextElo: 2000 };
  if (elo >= 1300) return { label: 'Platinum',    color: '#34d399', next: 'Diamond',     nextElo: 1600 };
  if (elo >= 1100) return { label: 'Gold',        color: '#fbbf24', next: 'Platinum',    nextElo: 1300 };
  if (elo >= 900)  return { label: 'Silver',      color: '#94a3b8', next: 'Gold',        nextElo: 1100 };
  return               { label: 'Bronze',         color: '#b45309', next: 'Silver',      nextElo: 900  };
};

const TIER_FLOORS = { Bronze: 0, Silver: 900, Gold: 1100, Platinum: 1300, Diamond: 1600, Master: 2000, Grandmaster: 2400 };

const StatCard = ({ icon: Icon, label, value, sub, color, trend }) => (
  <motion.div whileHover={{ y: -3 }} className="glass-card flex flex-col gap-2">
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">{label}</span>
      <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${color}18` }}>
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
    </div>
    <div className="text-3xl font-display font-bold text-white">{value}</div>
    <div className="flex items-center gap-1.5">
      {trend === 'up'   && <ChevronUp   className="h-3.5 w-3.5 text-emerald-400" />}
      {trend === 'down' && <ChevronDown className="h-3.5 w-3.5 text-rose-400" />}
      {trend === 'flat' && <Minus       className="h-3.5 w-3.5 text-gray-500" />}
      <span className="text-xs text-gray-500">{sub}</span>
    </div>
  </motion.div>
);

const Tip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 shadow-xl text-sm">
      <p className="text-gray-400 mb-1">{label}</p>
      {payload.map((p, i) => <p key={i} className="font-bold" style={{ color: p.color }}>{p.name}: {p.value}</p>)}
    </div>
  );
};

const Analytics = () => {
  const { user: authUser } = useAuth();
  const [data, setData]       = useState(null);
  const [leaderboard, setLb]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setTab]   = useState('performance');
  const userId = authUser?._id;
  const token  = localStorage.getItem('token');
  const fetchedRef = useRef(false);

  const fetchAll = useCallback(async () => {
    if (!userId || !token) return;
    setLoading(true);
    try {
      const [aRes, lRes] = await Promise.all([
        fetch(`${API}/api/v1/analytics/player/${userId}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/api/v1/leaderboard`)
      ]);
      if (aRes.ok) setData(await aRes.json());
      if (lRes.ok) {
        const lData = await lRes.json();
        setLb(Array.isArray(lData) ? lData : (lData.leaderboard || []));
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [userId, token]);

  useEffect(() => {
    if (!userId || !token) return;
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchAll();
  }, [fetchAll, userId, token]);

  if (loading) return (
    <div className="min-h-screen pt-24 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-400 text-sm">Loading analytics...</p>
      </div>
    </div>
  );

  const stats   = data?.stats || {};
  const elo     = stats.currentElo || 0;
  const winRate = parseFloat(stats.winRate) || 0;
  const rank    = getRank(elo);
  const floor   = TIER_FLOORS[rank.label] || 0;
  const rankPct = rank.next ? Math.min(((elo - floor) / ((rank.nextElo || elo) - floor)) * 100, 100) : 100;
  const eloHistory   = data?.eloHistory    || [];
  const recentMatches = data?.recentMatches || [];
  const gameStats    = data?.gameStats ? Object.values(data.gameStats) : [];
  const myRank   = leaderboard.findIndex(p => p._id?.toString() === userId?.toString());
  const myEntry  = myRank >= 0 ? leaderboard[myRank] : null;
  const top10    = leaderboard.slice(0, 10);
  const wlData   = [{ name: 'Wins', value: stats.wins || 0, fill: '#34d399' }, { name: 'Losses', value: stats.losses || 0, fill: '#f87171' }];
  const eloDiff  = eloHistory.length > 1 ? eloHistory[eloHistory.length-1].rating - eloHistory[0].rating : 0;

  return (
    <>
      <SEO 
        title="Performance Analytics"
        description="Dive deep into your gameplay stats and trends with Cortex Clash Performance Analytics. Track ELO, win rates, and AI-driven performance scorecards."
        keywords="esports analytics, game stats tracker, ELO tracker, win rate, performance insights"
      />
      <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Analytics</h1>
            <p className="text-gray-500 text-sm mt-1">Your performance breakdown and competitive stats</p>
          </div>
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl border" style={{ background: `${rank.color}10`, borderColor: `${rank.color}30` }}>
            <Crown className="h-5 w-5" style={{ color: rank.color }} />
            <div><div className="text-xs text-gray-500 uppercase tracking-wider">Rank</div><div className="font-display font-bold text-sm" style={{ color: rank.color }}>{rank.label}</div></div>
            <div className="ml-2 text-right"><div className="text-xs text-gray-500">ELO</div><div className="font-bold text-white text-sm">{elo}</div></div>
          </div>
        </div>
        {rank.next && (
          <div className="mt-4 glass-card py-3 px-5">
            <div className="flex justify-between text-xs text-gray-500 mb-2">
              <span style={{ color: rank.color }}>{rank.label} ({floor})</span>
              <span className="text-gray-400">{elo - floor} / {(rank.nextElo||elo) - floor} ELO to {rank.next}</span>
              <span className="text-indigo-400">{rank.next} ({rank.nextElo})</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${rankPct}%` }} transition={{ duration: 1, ease: 'easeOut' }}
                className="h-full rounded-full" style={{ background: `linear-gradient(to right, ${rank.color}99, ${rank.color})` }} />
            </div>
          </div>
        )}
      </motion.div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={Star}       label="ELO Rating"  value={elo}                      color="#818cf8" sub={`${rank.label} tier`}                     trend={eloDiff > 0 ? 'up' : eloDiff < 0 ? 'down' : 'flat'} />
        <StatCard icon={TrendingUp} label="Win Rate"    value={`${winRate}%`}            color="#34d399" sub={`${stats.wins||0}W / ${stats.losses||0}L`} trend={winRate >= 50 ? 'up' : 'down'} />
        <StatCard icon={Swords}     label="Matches"     value={stats.matchesPlayed || 0} color="#60a5fa" sub="total played"                              trend="flat" />
        <StatCard icon={Zap}        label="Consistency" value={stats.consistency || 0}   color="#f59e0b" sub="performance index"                         trend="flat" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-slate-900/60 border border-slate-800 rounded-xl p-1 w-fit">
        {['performance', 'matches', 'leaderboard'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold capitalize transition-all ${activeTab === t ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'text-gray-400 hover:text-white'}`}>{t}</button>
        ))}
      </div>

      {/* Performance */}
      {activeTab === 'performance' && (
        <motion.div key="perf" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          <div className="glass-card">
            <div className="flex items-center justify-between mb-5">
              <div><h3 className="font-display font-bold text-white">ELO Progression</h3><p className="text-xs text-gray-500 mt-0.5">Rating history over all matches</p></div>
              {eloHistory.length > 1 && (
                <span className={`flex items-center gap-1 text-sm font-bold px-3 py-1 rounded-full ${eloDiff >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                  {eloDiff >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                  {eloDiff >= 0 ? '+' : ''}{eloDiff} ELO
                </span>
              )}
            </div>
            {eloHistory.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={eloHistory} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <defs><linearGradient id="eloG" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.5} /><stop offset="95%" stopColor="#6366f1" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="date" stroke="#475569" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#475569" tick={{ fontSize: 11 }} domain={['dataMin - 50', 'dataMax + 50']} />
                    <Tooltip content={<Tip />} />
                    <Area type="monotone" dataKey="rating" name="ELO" stroke="#6366f1" strokeWidth={2} fill="url(#eloG)" dot={false} activeDot={{ r: 5, fill: '#818cf8' }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : <div className="h-64 flex items-center justify-center text-gray-600 text-sm">Play matches to see your ELO progression</div>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card">
              <h3 className="font-display font-bold text-white mb-5">Win / Loss Breakdown</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wlData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#475569" tick={{ fontSize: 12 }} />
                    <YAxis stroke="#475569" tick={{ fontSize: 11 }} />
                    <Tooltip content={<Tip />} />
                    <Bar dataKey="value" name="Count" radius={[6,6,0,0]}>{wlData.map((e,i) => <Cell key={i} fill={e.fill} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-around mt-3 pt-3 border-t border-slate-800">
                <div className="text-center"><div className="text-2xl font-bold text-emerald-400">{stats.wins||0}</div><div className="text-xs text-gray-500">Wins</div></div>
                <div className="text-center"><div className="text-2xl font-bold text-rose-400">{stats.losses||0}</div><div className="text-xs text-gray-500">Losses</div></div>
                <div className="text-center"><div className="text-2xl font-bold text-indigo-400">{winRate}%</div><div className="text-xs text-gray-500">Win Rate</div></div>
              </div>
            </div>

            <div className="glass-card">
              <h3 className="font-display font-bold text-white mb-5">Per-Game Stats</h3>
              {gameStats.length > 0 ? (
                <div className="space-y-3">
                  {gameStats.map((g, i) => {
                    const wr = g.matchesPlayed > 0 ? Math.round((g.wins / g.matchesPlayed) * 100) : 0;
                    return (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/40 border border-slate-700/40">
                        {g.gameIcon ? <img src={g.gameIcon} className="w-8 h-8 rounded-lg object-cover flex-shrink-0" alt={g.gameName} />
                          : <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center flex-shrink-0 text-xs font-bold text-indigo-400">{(g.gameName||'?')[0]}</div>}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{g.gameName}</div>
                          <div className="text-xs text-gray-500">{g.matchesPlayed} matches · {g.wins}W {g.losses}L</div>
                          <div className="stat-bar-track mt-1.5"><div className="stat-bar-fill" style={{ width: `${wr}%` }} /></div>
                        </div>
                        <div className="text-sm font-bold text-indigo-400 flex-shrink-0">{wr}%</div>
                      </div>
                    );
                  })}
                </div>
              ) : <div className="flex flex-col items-center justify-center h-40 text-gray-600 text-sm gap-2"><Activity className="h-8 w-8 text-gray-700" />No per-game data yet</div>}
            </div>
          </div>
        </motion.div>
      )}

      {/* Matches */}
      {activeTab === 'matches' && (
        <motion.div key="matches" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="glass-card">
            <div className="flex items-center justify-between mb-6"><h3 className="font-display font-bold text-white">Recent Matches</h3><span className="text-xs text-gray-500">{recentMatches.length} recent</span></div>
            {recentMatches.length === 0 ? (
              <div className="text-center py-16"><Swords className="h-12 w-12 text-gray-700 mx-auto mb-3" /><p className="text-gray-500">No matches played yet</p></div>
            ) : (
              <div className="space-y-3">
                {recentMatches.map((match, i) => {
                  const won = match.winner?._id === userId || match.winner === userId;
                  const opp = match.participants?.find(p => (p._id||p)?.toString() !== userId?.toString());
                  return (
                    <motion.div key={match._id||i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                      className="flex items-center gap-4 p-4 rounded-xl bg-slate-800/40 border border-slate-700/40 hover:border-indigo-500/30 transition-all">
                      <div className={`w-1.5 h-12 rounded-full flex-shrink-0 ${won ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{match.tournament?.name || 'Match'}</div>
                        <div className="text-xs text-gray-500 mt-0.5">vs {opp?.username || 'Opponent'}</div>
                      </div>
                      <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${won ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>{won ? 'Victory' : 'Defeat'}</span>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* Leaderboard */}
      {activeTab === 'leaderboard' && (
        <motion.div key="lb" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          {myEntry && (
            <div className="glass-card border-indigo-500/30 bg-indigo-500/5">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-indigo-500/20 border-2 border-indigo-500/50 flex items-center justify-center font-bold text-indigo-400 flex-shrink-0">{myEntry.username[0].toUpperCase()}</div>
                <div className="flex-1"><div className="text-xs text-indigo-400 font-semibold uppercase tracking-wider mb-0.5">Your Position</div><div className="text-white font-bold">{myEntry.username}</div></div>
                <div className="text-right"><div className="text-2xl font-display font-bold text-indigo-400">#{myRank+1}</div><div className="text-xs text-gray-500">{myEntry.rating} ELO</div></div>
              </div>
            </div>
          )}
          <div className="glass-card">
            <h3 className="font-display font-bold text-white mb-5 flex items-center gap-2"><Trophy className="h-5 w-5 text-yellow-400" /> Global Top 10</h3>
            <div className="space-y-2">
              {top10.map((player, i) => {
                const isMe = player._id?.toString() === userId?.toString();
                const medals = ['🥇','🥈','🥉'];
                return (
                  <div key={player._id} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${isMe ? 'bg-indigo-500/10 border border-indigo-500/30' : 'bg-slate-800/30 hover:bg-slate-800/60'}`}>
                    <div className="w-8 text-center text-lg flex-shrink-0">{i < 3 ? medals[i] : <span className="text-sm font-bold text-gray-500">#{i+1}</span>}</div>
                    <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-sm font-bold text-gray-300 flex-shrink-0 overflow-hidden">
                      {player.avatar ? <img src={player.avatar} className="w-full h-full object-cover" alt="" /> : player.username[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0"><div className={`text-sm font-semibold truncate ${isMe ? 'text-indigo-300' : 'text-white'}`}>{player.username}{isMe && ' (You)'}</div><div className="text-xs text-gray-500">{player.wins}W · {player.winRate}% WR</div></div>
                    <div className="text-right flex-shrink-0"><div className="text-sm font-bold text-indigo-400">{player.rating}</div><div className="text-xs text-gray-600">ELO</div></div>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </div>
    </>
  );
};

export default Analytics;
