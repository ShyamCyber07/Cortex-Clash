import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Users, Shield, UserPlus, LogIn, RefreshCw } from 'lucide-react';
import PlayerAnalytics from '../components/Analytics/PlayerAnalytics';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';

const API = import.meta.env.VITE_API_URL;

const Dashboard = () => {
    const { user: authUser, login } = useAuth();
    const navigate = useNavigate();

    const [liveUser, setLiveUser] = useState(authUser);
    const [team, setTeam] = useState(null);
    const [teamLoading, setTeamLoading] = useState(true);
    const [matches, setMatches] = useState([]);
    const [statsRefreshKey, setStatsRefreshKey] = useState(0); // triggers PlayerAnalytics re-fetch
    const [lastUpdated, setLastUpdated] = useState(null);

    const token = localStorage.getItem('token');

    // Fetch fresh user stats from API
    const fetchUserStats = useCallback(async () => {
        if (!authUser?._id) return;
        try {
            const res = await fetch(`${API}/api/v1/analytics/player/${authUser._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                // Merge fresh stats into user object and update auth context
                const updated = {
                    ...authUser,
                    stats: {
                        ...authUser.stats,
                        wins: data.stats?.wins ?? authUser.stats?.wins,
                        losses: data.stats?.losses ?? authUser.stats?.losses,
                        matchesPlayed: data.stats?.matchesPlayed ?? authUser.stats?.matchesPlayed,
                        rankPoints: data.stats?.currentElo ?? authUser.stats?.rankPoints,
                        consistency: data.stats?.consistency ?? authUser.stats?.consistency,
                    }
                };
                setLiveUser(updated);
                login(updated, token); // keep localStorage in sync
                setLastUpdated(new Date());
            }
        } catch (e) {
            console.error('[Dashboard] Failed to refresh user stats:', e);
        }
    }, [authUser?._id, token]);

    // Fetch team info
    const fetchTeam = useCallback(async () => {
        if (!authUser?._id) return;
        setTeamLoading(true);
        try {
            const res = await fetch(`${API}/api/v1/teams/my-team`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setTeam(data?._id ? data : null);
            } else {
                setTeam(null);
            }
        } catch (e) {
            console.error('[Dashboard] Failed to fetch team:', e);
        } finally {
            setTeamLoading(false);
        }
    }, [authUser?._id, token]);

    // Fetch recent matches
    const fetchMatches = useCallback(async () => {
        if (!authUser?._id) return;
        try {
            const res = await fetch(`${API}/api/v1/analytics/player/${authUser._id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setMatches(data.recentMatches || []);
            }
        } catch (e) {}
    }, [authUser?._id, token]);

    // Initial load
    useEffect(() => {
        if (!authUser) { navigate('/login'); return; }
        fetchUserStats();
        fetchTeam();
        fetchMatches();
    }, [authUser?._id]);

    // Real-time: user stats changed (after match confirmed)
    useSocketEvent('user_stats_update', useCallback((payload) => {
        if (payload?.userId === authUser?._id?.toString()) {
            fetchUserStats();
            fetchMatches();
            setStatsRefreshKey(k => k + 1);
        }
    }, [authUser?._id, fetchUserStats, fetchMatches]));

    // Real-time: team changed
    useSocketEvent('team_update', useCallback(() => {
        fetchTeam();
    }, [fetchTeam]));

    // Real-time: tournament bracket advanced or completed
    useSocketEvent('tournament_update', useCallback(() => {
        fetchMatches();
        setStatsRefreshKey(k => k + 1);
    }, [fetchMatches]));

    if (!authUser) return null;

    const stats = liveUser?.stats || {};
    const winRate = stats.matchesPlayed > 0
        ? Math.round((stats.wins / stats.matchesPlayed) * 100)
        : 0;

    return (
        <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-16">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-center justify-between flex-wrap gap-3">
                <h1 className="text-3xl sm:text-4xl font-display font-bold text-white">
                    Welcome back, <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">{liveUser?.username}</span>
                </h1>
                <div className="flex items-center gap-3">
                    {lastUpdated && (
                        <span className="text-xs text-gray-500">
                            Updated {lastUpdated.toLocaleTimeString()}
                        </span>
                    )}
                    <button
                        onClick={() => { fetchUserStats(); fetchTeam(); fetchMatches(); setStatsRefreshKey(k => k + 1); }}
                        className="flex items-center gap-2 text-sm text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 px-3 py-1.5 rounded-lg transition-all"
                    >
                        <RefreshCw className="h-4 w-4" /> Refresh
                    </button>
                </div>
            </motion.div>

            {/* Live indicator */}
            <div className="flex items-center gap-2 mb-6">
                <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span className="text-xs text-emerald-400 font-medium">Live — updates automatically</span>
            </div>

            {/* Analytics — re-mounts on statsRefreshKey change */}
            <div className="mb-8">
                <h2 className="text-2xl font-bold text-white mb-6">Your Performance</h2>
                <PlayerAnalytics key={statsRefreshKey} />
            </div>

            {/* Stats cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-4">
                <div className="glass-card">
                    <h3 className="text-gray-400 text-sm font-medium uppercase tracking-wider mb-2">Rank Rating</h3>
                    <div className="text-4xl font-bold font-display text-white">{stats.rankPoints ?? 0}</div>
                    <div className="text-gray-500 text-sm mt-2">{stats.matchesPlayed ?? 0} matches played</div>
                </div>
                <div className="glass-card">
                    <h3 className="text-gray-400 text-sm font-medium uppercase tracking-wider mb-2">Win Rate</h3>
                    <div className="text-4xl font-bold font-display text-white">{winRate}%</div>
                    <div className="text-gray-500 text-sm mt-2">{stats.wins ?? 0}W / {stats.losses ?? 0}L</div>
                </div>
                <div className="glass-card">
                    <h3 className="text-gray-400 text-sm font-medium uppercase tracking-wider mb-2">Consistency</h3>
                    <div className="text-4xl font-bold font-display text-white">{stats.consistency ?? 0}</div>
                    <div className="text-gray-500 text-sm mt-2">performance score</div>
                </div>
            </div>

            {/* Team */}
            <div className="mt-8 glass-card">
                <div className="flex items-center gap-3 mb-6">
                    <Shield className="h-6 w-6 text-indigo-500" />
                    <h3 className="text-xl font-bold text-white">Your Team</h3>
                </div>
                {teamLoading ? (
                    <div className="text-gray-400 animate-pulse">Loading team data...</div>
                ) : team ? (
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-800/30 p-4 rounded-lg border border-slate-700/50">
                        <div>
                            <h4 className="text-2xl font-bold text-white mb-1">{team.name}</h4>
                            <div className="flex items-center gap-4 text-sm">
                                <span className="text-gray-400">Captain: <span className="text-indigo-400 font-medium">{team.captain?.username}</span></span>
                                <span className="text-gray-400 flex items-center gap-1"><Users className="h-4 w-4" /> {team.members?.length} Members</span>
                            </div>
                        </div>
                        <Link to="/team" className="bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg font-bold text-white transition-colors">
                            Manage Team
                        </Link>
                    </div>
                ) : (
                    <div className="bg-slate-800/30 p-6 rounded-lg border border-slate-700/50 text-center">
                        <h4 className="text-lg font-bold text-gray-300 mb-2">No Team Found</h4>
                        <p className="text-sm text-gray-400 mb-6">You need an active team to register for tournaments.</p>
                        <div className="flex flex-col sm:flex-row justify-center gap-4 max-w-sm mx-auto">
                            <Link to="/team" className="flex-1 btn-primary py-2 px-4 rounded-lg font-bold flex items-center justify-center gap-2">
                                <UserPlus className="h-4 w-4" /> Create Team
                            </Link>
                            <Link to="/team" className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 px-4 rounded-lg font-bold text-white flex items-center justify-center gap-2 transition-colors">
                                <LogIn className="h-4 w-4" /> Join Team
                            </Link>
                        </div>
                    </div>
                )}
            </div>

            {/* Recent matches — live from API */}
            <div className="mt-8 glass-card">
                <h3 className="text-xl font-bold text-white mb-6">Recent Match History</h3>
                {matches.length === 0 ? (
                    <p className="text-gray-500 text-sm">No matches played yet.</p>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-gray-700 text-gray-400 text-sm uppercase">
                                    <th className="pb-4">Tournament</th>
                                    <th className="pb-4">Opponent</th>
                                    <th className="pb-4">Result</th>
                                    <th className="pb-4">Status</th>
                                </tr>
                            </thead>
                            <tbody className="text-gray-300">
                                {matches.map(match => {
                                    const won = match.winner?._id === authUser._id || match.winner === authUser._id;
                                    const opponent = match.participants?.find(p =>
                                        (p._id || p) !== authUser._id
                                    );
                                    return (
                                        <tr key={match._id} className="border-b border-gray-800 hover:bg-slate-800/30 transition-colors">
                                            <td className="py-4 font-medium text-white">{match.tournament?.name || 'Match'}</td>
                                            <td className="py-4 text-gray-400">{opponent?.username || 'Opponent'}</td>
                                            <td className={`py-4 font-bold ${won ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                {won ? 'Victory' : 'Defeat'}
                                            </td>
                                            <td className="py-4">
                                                <span className={`text-xs font-bold px-2 py-1 rounded ${
                                                    match.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400' :
                                                    match.status === 'disputed'  ? 'bg-yellow-500/10 text-yellow-400' :
                                                    'bg-slate-700 text-gray-400'
                                                }`}>
                                                    {match.status?.toUpperCase()}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Dashboard;
