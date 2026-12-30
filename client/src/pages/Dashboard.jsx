import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Trophy, Users, Shield, UserPlus, LogIn, RefreshCw,
  TrendingUp, Swords, Activity, Star, ChevronRight,
  Crown, Target, Zap, BarChart2, Clock, CheckCircle2, XCircle, AlertCircle
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadialBarChart, RadialBar } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';
import AchievementsList from '../components/AchievementsList';

const API = import.meta.env.VITE_API_URL;

// Animated stat counters
const AnimatedCounter = ({ value }) => {
  const shouldReduceMotion = useReducedMotion();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const stringVal = String(value);
    const hasPercent = stringVal.includes('%');
    const target = parseFloat(stringVal.replace('%', ''));

    if (isNaN(target)) {
      setCount(value);
      return;
    }

    if (shouldReduceMotion) {
      setCount(value);
      return;
    }

    let start = 0;
    const duration = 1000; // 1s
    const startTime = performance.now();

    const updateCount = (currentTime) => {
      const elapsedTime = currentTime - startTime;
      const progress = Math.min(elapsedTime / duration, 1);
      
      const easeProgress = progress * (2 - progress); // easeOutQuad
      const current = Math.floor(easeProgress * target);

      setCount(hasPercent ? `${current}%` : current);

      if (progress < 1) {
        requestAnimationFrame(updateCount);
      } else {
        setCount(value);
      }
    };

    requestAnimationFrame(updateCount);
  }, [value, shouldReduceMotion]);

  return <>{count}</>;
};

// Rank tier based on ELO
const getRank = (elo) => {
  if (elo >= 2400) return { label: 'Grandmaster', color: '#f59e0b', icon: '👑' };
  if (elo >= 2000) return { label: 'Master',      color: '#a5e669', icon: '💎' };
  if (elo >= 1600) return { label: 'Diamond',     color: '#2dd4bf', icon: '🔷' };
  if (elo >= 1300) return { label: 'Platinum',    color: '#34d399', icon: '🟢' };
  if (elo >= 1100) return { label: 'Gold',        color: '#fbbf24', icon: '🥇' };
  if (elo >= 900)  return { label: 'Silver',      color: '#a3ac99', icon: '🥈' };
  return               { label: 'Bronze',         color: '#b45309', icon: '🥉' };
};

const StatCard = ({ icon: Icon, label, value, sub, color, bar, variants }) => (
  <motion.div 
    variants={variants}
    whileHover={{ y: -2, scale: 1.01, boxShadow: '0px 10px 30px rgba(155, 220, 34, 0.06)' }} 
    className="glass-card flex flex-col gap-3"
  >
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">{label}</span>
      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: `${color}18` }}>
        <Icon className="h-4 w-4" style={{ color }} />
      </div>
    </div>
    <div className="text-3xl font-display font-bold text-white">
      <AnimatedCounter value={value} />
    </div>
    {sub && <div className="text-xs text-gray-500">{sub}</div>}
    {bar !== undefined && (
      <div className="stat-bar-track mt-1">
        <div className="stat-bar-fill" style={{ width: `${Math.min(bar, 100)}%`, background: `linear-gradient(to right, ${color}99, ${color})` }} />
      </div>
    )}
  </motion.div>
);

const MatchRow = ({ match, userId }) => {
  const won = match.winner?._id === userId || match.winner === userId;
  const opponent = match.participants?.find(p => (p._id || p)?.toString() !== userId?.toString());
  const statusMap = {
    completed: { icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    disputed:  { icon: AlertCircle,  color: 'text-yellow-400',  bg: 'bg-yellow-500/10'  },
    pending:   { icon: Clock,        color: 'text-blue-400',    bg: 'bg-blue-500/10'    },
  };
  const s = statusMap[match.status] || statusMap.pending;
  return (
    <tr className="border-b border-slate-800/60 hover:bg-slate-800/30 transition-colors group">
      <td className="py-3.5 pr-4">
        <div className="font-medium text-white text-sm">{match.tournament?.name || 'Match'}</div>
        <div className="text-xs text-gray-500 mt-0.5">{match.tournament?.game?.name || ''}</div>
      </td>
      <td className="py-3.5 pr-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xs font-bold text-indigo-400">
            {(opponent?.username || 'O')[0].toUpperCase()}
          </div>
          <span className="text-sm text-gray-300">{opponent?.username || 'Opponent'}</span>
        </div>
      </td>
      <td className="py-3.5 pr-4">
        <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${won ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
          {won ? <TrendingUp className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
          {won ? 'Victory' : 'Defeat'}
        </span>
      </td>
      <td className="py-3.5">
        <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded ${s.bg} ${s.color}`}>
          <s.icon className="h-3 w-3" />
          {match.status?.toUpperCase()}
        </span>
      </td>
    </tr>
  );
};

const Dashboard = () => {
  const { user: authUser, updateUser } = useAuth();
  const navigate = useNavigate();
  const fetchedRef = useRef(false);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };

  const [liveUser, setLiveUser]     = useState(authUser);
  const [analytics, setAnalytics]   = useState(null);
  const [team, setTeam]             = useState(null);
  const [teamLoading, setTeamLoading] = useState(true);
  const [matches, setMatches]       = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [activeTab, setActiveTab]   = useState('overview');

  const token = localStorage.getItem('token');

  const fetchAnalytics = useCallback(async () => {
    if (!authUser?._id || !token) return;
    try {
      const res = await fetch(`${API}/api/v1/analytics/player/${authUser._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
        setMatches(data.recentMatches || []);
        
        const currentStats = authUser.stats || {};
        const newWins = data.stats?.wins ?? currentStats.wins;
        const newLosses = data.stats?.losses ?? currentStats.losses;
        const newMatchesPlayed = data.stats?.matchesPlayed ?? currentStats.matchesPlayed;
        const newRankPoints = data.stats?.currentElo ?? currentStats.rankPoints;
        const newConsistency = data.stats?.consistency ?? currentStats.consistency;

        const statsChanged = 
          currentStats.wins !== newWins ||
          currentStats.losses !== newLosses ||
          currentStats.matchesPlayed !== newMatchesPlayed ||
          currentStats.rankPoints !== newRankPoints ||
          currentStats.consistency !== newConsistency;

        const updated = {
          ...authUser,
          stats: {
            ...currentStats,
            wins: newWins,
            losses: newLosses,
            matchesPlayed: newMatchesPlayed,
            rankPoints: newRankPoints,
            consistency: newConsistency,
          }
        };
        setLiveUser(updated);
        if (statsChanged) {
          updateUser(updated);
        }
        setLastUpdated(new Date());
      }
    } catch (e) { console.error(e); }
  }, [authUser?._id, token, updateUser]);

  const fetchTeam = useCallback(async () => {
    if (!authUser?._id || !token) return;
    setTeamLoading(true);
    try {
      const res = await fetch(`${API}/api/v1/teams/my-team`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTeam(res.ok ? (await res.json()) : null);
    } catch (e) { setTeam(null); }
    finally { setTeamLoading(false); }
  }, [authUser?._id, token]);

  useEffect(() => {
    if (!authUser) { navigate('/login'); return; }
    if (!token) return;
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchAnalytics();
    fetchTeam();
  }, [authUser?._id, token]);

  const refresh = useCallback(() => {
    fetchAnalytics(); fetchTeam(); setRefreshKey(k => k + 1);
  }, [fetchAnalytics, fetchTeam]);

  useSocketEvent('user_stats_update', useCallback((p) => {
    if (p?.userId === authUser?._id?.toString()) refresh();
  }, [authUser?._id, refresh]));

  useSocketEvent('team_update', useCallback(() => fetchTeam(), [fetchTeam]));
  useSocketEvent('tournament_update', useCallback(() => { fetchAnalytics(); setRefreshKey(k => k + 1); }, [fetchAnalytics]));

  if (!authUser) return null;

  const stats    = liveUser?.stats || {};
  const winRate  = stats.matchesPlayed > 0 ? Math.round((stats.wins / stats.matchesPlayed) * 100) : 0;
  const rank     = getRank(stats.rankPoints || 0);
  const eloData  = analytics?.eloHistory || [];

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">

      {/* ── Header ── */}
      <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-xs text-emerald-400 font-semibold tracking-wide uppercase">Live Dashboard</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-white leading-tight">
            Welcome back,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400">
              {liveUser?.username}
            </span>
          </h1>
          {lastUpdated && (
            <p className="text-xs text-gray-600 mt-1">Last synced {lastUpdated.toLocaleTimeString()}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Rank badge */}
          <div className="rank-badge">
            <div className="rank-badge-inner flex items-center gap-2 text-sm font-bold" style={{ color: rank.color }}>
              <span>{rank.icon}</span> {rank.label}
            </div>
          </div>
          <button onClick={refresh}
            className="flex items-center gap-2 text-sm text-indigo-400 hover:text-white bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 px-3 py-2 rounded-xl transition-all">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </motion.div>

      {/* ── Stat Cards ── */}
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
      >
        <StatCard variants={itemVariants} icon={Star}      label="Rank Rating"  value={stats.rankPoints ?? 0}    sub={`${rank.label} tier`}           color="#b4ec3a" bar={Math.min((stats.rankPoints || 0) / 30, 100)} />
        <StatCard variants={itemVariants} icon={TrendingUp} label="Win Rate"    value={`${winRate}%`}             sub={`${stats.wins ?? 0}W / ${stats.losses ?? 0}L`} color="#34d399" bar={winRate} />
        <StatCard variants={itemVariants} icon={Swords}    label="Matches"      value={stats.matchesPlayed ?? 0}  sub="total played"                   color="#2dd4bf" />
        <StatCard variants={itemVariants} icon={Zap}       label="Consistency"  value={stats.consistency ?? 0}    sub="performance index"              color="#f59e0b" bar={Math.min(stats.consistency || 0, 100)} />
      </motion.div>

      {/* ── Tabs ── */}
      <div className="flex flex-wrap gap-1 mb-6 bg-slate-900/60 border border-slate-800 rounded-xl p-1 w-full sm:w-fit">
        {['overview', 'matches', 'team', 'achievements'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-lg text-sm font-semibold capitalize transition-all text-center ${
              activeTab === tab
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                : 'text-gray-400 hover:text-white'
            }`}>
            {tab}
          </button>
        ))}
      </div>

      {/* ── Overview Tab ── */}
      {activeTab === 'overview' && (
        <motion.div key="overview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">

          {/* ELO Chart */}
          <div className="glass-card">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-display font-bold text-white">ELO Progression</h3>
                <p className="text-xs text-gray-500 mt-0.5">Rating history over time</p>
              </div>
              <div className="flex items-center gap-2 text-xs text-indigo-400 bg-indigo-500/10 px-3 py-1.5 rounded-lg">
                <BarChart2 className="h-3.5 w-3.5" /> Live
              </div>
            </div>
            {eloData.length > 0 ? (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={eloData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="eloGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#9bdc22" stopOpacity={0.5} />
                        <stop offset="95%" stopColor="#9bdc22" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#161a14" />
                    <XAxis dataKey="date" stroke="#4a5244" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#4a5244" tick={{ fontSize: 11 }} domain={['dataMin - 50', 'dataMax + 50']} />
                    <Tooltip contentStyle={{ background: '#0b0d0a', border: '1px solid #282e24', borderRadius: 10, color: '#fff', fontSize: 12 }} />
                    <Area type="monotone" dataKey="rating" stroke="#9bdc22" strokeWidth={2} fill="url(#eloGrad)" dot={false} activeDot={{ r: 5, fill: '#b4ec3a' }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-56 flex items-center justify-center text-gray-600 text-sm">
                Play matches to see your ELO progression
              </div>
            )}
          </div>

          {/* Quick stats row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Win/Loss donut */}
            <div className="glass-card flex flex-col items-center justify-center gap-2 py-6">
              <h4 className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-2">Win / Loss Split</h4>
              {stats.matchesPlayed > 0 ? (
                <div className="relative h-28 w-28">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart cx="50%" cy="50%" innerRadius="65%" outerRadius="100%"
                      data={[{ name: 'Win Rate', value: winRate, fill: '#9bdc22' }]}
                      startAngle={90} endAngle={-270}>
                      <RadialBar dataKey="value" cornerRadius={6} background={{ fill: '#161a14' }} />
                    </RadialBarChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-display font-bold text-white">{winRate}%</span>
                  </div>
                </div>
              ) : (
                <div className="text-gray-600 text-sm">No data yet</div>
              )}
              <div className="flex gap-4 text-xs mt-1">
                <span className="text-emerald-400 font-bold">{stats.wins ?? 0} W</span>
                <span className="text-rose-400 font-bold">{stats.losses ?? 0} L</span>
              </div>
            </div>

            {/* Quick links */}
            <div className="glass-card flex flex-col gap-3 md:col-span-2">
              <h4 className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-1">Quick Actions</h4>
              {[
                { to: '/tournaments',       icon: Trophy,   label: 'Browse Tournaments', sub: 'Find and join active tournaments',  color: '#b4ec3a' },
                { to: '/tournaments/create',icon: Target,   label: 'Create Tournament',  sub: 'Organise your own competition',     color: '#34d399' },
                { to: '/rankings',          icon: Crown,    label: 'Leaderboard',        sub: 'See where you rank globally',       color: '#f59e0b' },
              ].map(({ to, icon: Icon, label, sub, color }) => (
                <Link key={to} to={to}
                  className="flex items-center gap-4 p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/80 border border-slate-700/40 hover:border-indigo-500/30 transition-all group">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}18` }}>
                    <Icon className="h-4 w-4" style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white">{label}</div>
                    <div className="text-xs text-gray-500 truncate">{sub}</div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-gray-600 group-hover:text-indigo-400 transition-colors flex-shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Matches Tab ── */}
      {activeTab === 'matches' && (
        <motion.div key="matches" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="glass-card">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-display font-bold text-white">Match History</h3>
              <span className="text-xs text-gray-500">{matches.length} matches</span>
            </div>
            {matches.length === 0 ? (
              <div className="text-center py-16">
                <Swords className="h-12 w-12 text-gray-700 mx-auto mb-3" />
                <p className="text-gray-500 font-medium">No matches played yet</p>
                <p className="text-gray-600 text-sm mt-1">Join a tournament to get started</p>
                <Link to="/tournaments" className="inline-flex items-center gap-2 mt-4 btn-primary px-5 py-2 rounded-xl text-sm font-bold">
                  <Trophy className="h-4 w-4" /> Browse Tournaments
                </Link>
              </div>
            ) : (
              <div>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-gray-500 text-xs uppercase tracking-wider">
                        <th className="pb-3 pr-4">Tournament</th>
                        <th className="pb-3 pr-4">Opponent</th>
                        <th className="pb-3 pr-4">Result</th>
                        <th className="pb-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matches.map(m => <MatchRow key={m._id} match={m} userId={authUser._id} />)}
                    </tbody>
                  </table>
                </div>

                {/* Mobile View */}
                <div className="block md:hidden space-y-3">
                  {matches.map(m => {
                    const won = m.winner?._id === authUser._id || m.winner === authUser._id;
                    const opponent = m.participants?.find(p => (p._id || p)?.toString() !== authUser._id?.toString());
                    const statusMap = {
                      completed: { icon: CheckCircle2, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
                      disputed:  { icon: AlertCircle,  color: 'text-yellow-400',  bg: 'bg-yellow-500/10'  },
                      pending:   { icon: Clock,        color: 'text-blue-400',    bg: 'bg-blue-500/10'    },
                    };
                    const s = statusMap[m.status] || statusMap.pending;
                    const StatusIcon = s.icon;
                    return (
                      <div key={m._id} className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/40 flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-white text-sm truncate">{m.tournament?.name || 'Match'}</div>
                            <div className="text-xs text-gray-500 mt-0.5 truncate">{m.tournament?.game?.name || ''}</div>
                          </div>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0 ${won ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                            {won ? <TrendingUp className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                            {won ? 'Victory' : 'Defeat'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-800/60 pt-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-xs font-bold text-indigo-400 flex-shrink-0">
                              {(opponent?.username || 'O')[0].toUpperCase()}
                            </div>
                            <span className="text-sm text-gray-300 truncate">{opponent?.username || 'Opponent'}</span>
                          </div>
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded flex-shrink-0 ${s.bg} ${s.color}`}>
                            <StatusIcon className="h-3 w-3" />
                            {m.status?.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ── Team Tab ── */}
      {activeTab === 'team' && (
        <motion.div key="team" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="glass-card">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center">
                <Shield className="h-5 w-5 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-lg font-display font-bold text-white">Your Team</h3>
                <p className="text-xs text-gray-500">Team membership & management</p>
              </div>
            </div>

            {teamLoading ? (
              <div className="space-y-3">
                {[1,2,3].map(i => <div key={i} className="h-12 bg-slate-800/50 rounded-xl animate-pulse" />)}
              </div>
            ) : team ? (
              <div className="space-y-5">
                {/* Team header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/20">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Crown className="h-5 w-5 text-yellow-400" />
                      <h4 className="text-2xl font-display font-bold text-white">{team.name}</h4>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-400">
                      <span>Captain: <span className="text-indigo-400 font-semibold">{team.captain?.username}</span></span>
                      <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {team.members?.length}/{team.maxMembers || 4} Members</span>
                    </div>
                  </div>
                  <Link to="/team-hub" className="btn-primary px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 whitespace-nowrap">
                    Manage Team <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>

                {/* Members list */}
                <div>
                  <h5 className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-3">Members</h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {team.members?.map((member, i) => (
                      <div key={member._id || i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/40 border border-slate-700/40">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-sm font-bold text-slate-950 flex-shrink-0">
                          {(member.username || '?')[0].toUpperCase()}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">{member.username}</div>
                          {member._id === team.captain?._id && (
                            <div className="text-xs text-yellow-400 flex items-center gap-1"><Crown className="h-3 w-3" /> Captain</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-14">
                <div className="w-16 h-16 rounded-2xl bg-slate-800/60 flex items-center justify-center mx-auto mb-4">
                  <Users className="h-8 w-8 text-gray-600" />
                </div>
                <h4 className="text-lg font-bold text-gray-300 mb-1">No Team Yet</h4>
                <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto">You need an active team to register for tournaments and compete.</p>
                <div className="flex flex-col sm:flex-row justify-center gap-3 max-w-xs mx-auto">
                  <Link to="/team-hub" className="flex-1 btn-primary py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2">
                    <UserPlus className="h-4 w-4" /> Create Team
                  </Link>
                  <Link to="/team-hub" className="flex-1 bg-slate-700 hover:bg-slate-600 py-2.5 px-4 rounded-xl font-bold text-white text-sm flex items-center justify-center gap-2 transition-colors">
                    <LogIn className="h-4 w-4" /> Join Team
                  </Link>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ── Achievements Tab ── */}
      {activeTab === 'achievements' && (
        <motion.div key="achievements" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <AchievementsList />
        </motion.div>
      )}

    </div>
  );
};

export default Dashboard;
