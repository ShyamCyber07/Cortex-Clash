import { Plus, Trophy, Users, Settings, Calendar, Shield, AlertTriangle, ArrowRight, RefreshCw, Activity, Swords, TrendingUp, Flag, ShieldAlert, LifeBuoy } from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSocketEvent } from '../../context/SocketContext';

const API = import.meta.env.VITE_API_URL;

const OverviewCard = ({ label, value, sub, color, icon: Icon, loading }) => (
    <motion.div whileHover={{ y: -2 }} className="glass-card flex flex-col gap-3 relative overflow-hidden">
        <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">{label}</span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}18` }}>
                <Icon className="h-4 w-4" style={{ color }} />
            </div>
        </div>
        {loading ? (
            <div className="h-9 w-24 bg-slate-700/60 rounded-lg animate-pulse" />
        ) : (
            <AnimatePresence mode="wait">
                <motion.div key={value} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                    className="text-3xl font-display font-bold text-white">{value ?? '—'}</motion.div>
            </AnimatePresence>
        )}
        {sub && <div className="text-xs text-gray-500">{sub}</div>}
        {/* subtle glow */}
        <div className="absolute -bottom-4 -right-4 w-20 h-20 rounded-full opacity-10 blur-xl" style={{ background: color }} />
    </motion.div>
);

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [metrics, setMetrics]       = useState(null);
    const [metricsLoading, setMLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState(null);
    const [flaggedUsers, setFlaggedUsers] = useState([]);

    const token = localStorage.getItem('token');

    const fetchMetrics = useCallback(async () => {
        try {
            const res = await fetch(`${API}/api/v1/system/metrics`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                setMetrics(await res.json());
                setLastUpdated(new Date());
            }
        } catch (e) { console.error('[AdminDashboard] metrics fetch failed', e); }
        finally { setMLoading(false); }
    }, [token]);

    const fetchFlagged = useCallback(async () => {
        try {
            const res = await fetch(`${API}/api/v1/users/flagged`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) setFlaggedUsers(await res.json());
        } catch (e) { console.error(e); }
    }, [token]);

    // Initial load
    useEffect(() => {
        fetchMetrics();
        fetchFlagged();
    }, []);

    // Poll every 30s as fallback
    useEffect(() => {
        const id = setInterval(fetchMetrics, 30_000);
        return () => clearInterval(id);
    }, [fetchMetrics]);

    // Real-time: refresh on match/tournament/user events
    useSocketEvent('user_stats_update', fetchMetrics);
    useSocketEvent('tournament_update',  fetchMetrics);
    useSocketEvent('team_update',        fetchMetrics);
    useSocketEvent('match_update',       fetchMetrics);

    const actions = [
        { title: 'Create Tournament', description: 'Set up a new competitive event.',          icon: Trophy,        link: '/tournaments/create', color: 'bg-indigo-500' },
        { title: 'Manage Seasons',    description: 'Start or end competitive seasons.',        icon: Calendar,      link: '/admin/seasons',      color: 'bg-emerald-500' },
        { title: 'User Management',   description: 'View and manage user accounts.',           icon: Users,         link: '/admin/users',        color: 'bg-blue-500' },
        { title: 'Game Settings',     description: 'Configure game rules and formats.',        icon: Settings,      link: '/admin/games',        color: 'bg-purple-500' },
        { title: 'Integrity System',  description: 'Monitor suspicious player activity.',      icon: AlertTriangle, link: '/admin/integrity',    color: 'bg-red-500' },
        { title: 'Anti-Cheat Monitor',description: 'Flagged players, AI explanations and review actions.', icon: ShieldAlert, link: '/admin/anticheat',     color: 'bg-rose-500' },
        { title: 'Risk Console',      description: 'Operational risk and telemetry.',          icon: Shield,        link: '/admin/risk',         color: 'bg-amber-500' },
        { title: 'System Analytics',  description: 'Monitor user activity and AI usage.',      icon: TrendingUp,    link: '/admin/analytics',    color: 'bg-pink-500' },
        { title: 'Support Tickets',   description: 'Respond to user help tickets and resolve inquiries.', icon: LifeBuoy, link: '/admin/support', color: 'bg-indigo-500' },
    ];

    return (
        <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen pb-16">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
                        <Shield className="h-8 w-8 text-indigo-500" /> Admin Control Panel
                    </h1>
                    <p className="text-gray-400 mt-1 text-sm">Manage the Cortex Clash platform.</p>
                </div>
                <div className="flex items-center gap-3">
                    {lastUpdated && <span className="text-xs text-gray-600">Updated {lastUpdated.toLocaleTimeString()}</span>}
                    <button onClick={() => { fetchMetrics(); fetchFlagged(); }}
                        className="flex items-center gap-2 text-sm text-indigo-400 hover:text-white bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 px-3 py-2 rounded-xl transition-all">
                        <RefreshCw className="h-4 w-4" />
                    </button>
                    <div className="flex items-center gap-1.5">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                        </span>
                        <span className="text-xs text-emerald-400 font-medium">Live</span>
                    </div>
                </div>
            </div>

            {/* Action cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-12">
                {actions.map((action, index) => (
                    <motion.div key={action.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.07 }}>
                        <Link to={action.link} className="block h-full p-6 glass-card hover:border-indigo-500/40 transition-all group">
                            <div className={`w-12 h-12 rounded-xl ${action.color} bg-opacity-20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                                <action.icon className={`h-6 w-6 ${action.color.replace('bg-', 'text-')}`} />
                            </div>
                            <h3 className="text-lg font-bold text-white mb-1 group-hover:text-indigo-300 transition-colors">{action.title}</h3>
                            <p className="text-sm text-gray-400">{action.description}</p>
                        </Link>
                    </motion.div>
                ))}
            </div>

            {/* Platform Overview — real-time */}
            <div className="mb-12">
                <h2 className="text-xl font-display font-bold text-white mb-5 flex items-center gap-2">
                    <Activity className="h-5 w-5 text-indigo-400" /> Platform Overview
                </h2>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <OverviewCard label="Matches Today"       value={metrics?.matchesToday}        sub="since midnight"              color="#b4ec3a" icon={Swords}       loading={metricsLoading} />
                    <OverviewCard label="Active Tournaments"  value={metrics?.activeTournaments}   sub="currently ongoing"           color="#34d399" icon={Trophy}       loading={metricsLoading} />
                    <OverviewCard label="Flagged Users"       value={metrics?.flaggedUsers}        sub="integrity alerts"            color="#f87171" icon={Flag}         loading={metricsLoading} />
                    <OverviewCard label="Payouts Processed"   value={metrics?.payoutsProcessed}   sub="total prize payouts"         color="#f59e0b" icon={TrendingUp}   loading={metricsLoading} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                    <OverviewCard label="CRX in Circulation"  value={metrics?.totalCrxCirculation != null ? metrics.totalCrxCirculation.toLocaleString() : null} sub="total wallet balances" color="#a5e669" icon={Activity}   loading={metricsLoading} />
                    <OverviewCard label="CRX Inflow (24h)"    value={metrics?.crxInflow24h != null ? `+${metrics.crxInflow24h.toLocaleString()}` : null}          sub="last 24 hours"         color="#34d399" icon={TrendingUp} loading={metricsLoading} />
                    <OverviewCard label="CRX Outflow (24h)"   value={metrics?.crxOutflow24h != null ? `-${metrics.crxOutflow24h.toLocaleString()}` : null}         sub="last 24 hours"         color="#f87171" icon={TrendingUp} loading={metricsLoading} />
                </div>
            </div>

            {/* Flagged accounts */}
            {flaggedUsers.length > 0 && (
                <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                        <h2 className="text-xl font-display font-bold text-red-400 flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5" /> Flagged Accounts
                        </h2>
                        <Link to="/admin/integrity" className="text-indigo-400 hover:text-indigo-300 text-sm font-bold flex items-center gap-1 group self-start sm:self-auto">
                            Full Integrity Dashboard <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                        </Link>
                    </div>
                    <div className="glass-card overflow-hidden p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left hidden md:table">
                                <thead className="bg-slate-800/60 text-slate-400 text-xs uppercase tracking-wider">
                                    <tr>
                                        <th className="px-6 py-4">Player</th>
                                        <th className="px-6 py-4">Suspicion Score</th>
                                        <th className="px-6 py-4">Win Streak</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/60">
                                    {flaggedUsers.slice(0, 5).map(user => (
                                        <tr key={user._id} className="hover:bg-slate-800/30 transition-colors">
                                            <td className="px-6 py-4 font-bold text-white">{user.username}</td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${user.integrity?.suspicionScore > 75 ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                                    {user.integrity?.suspicionScore || 0}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-gray-300">{user.integrity?.winStreak || 0}</td>
                                            <td className="px-6 py-4">
                                                <span className="text-red-400 text-xs font-bold uppercase">{user.integrity?.status === 'under_review' ? 'Under Review' : 'Flagged'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Link to="/admin/integrity" className="p-2 hover:bg-slate-700 rounded-lg inline-block transition-colors">
                                                    <ArrowRight className="h-4 w-4 text-indigo-400" />
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <div className="block md:hidden divide-y divide-slate-800/60">
                                {flaggedUsers.slice(0, 5).map(user => (
                                    <div key={user._id} className="p-4 space-y-3">
                                        <div className="flex justify-between items-center">
                                            <span className="font-bold text-white text-sm">{user.username}</span>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${user.integrity?.suspicionScore > 75 ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                                Suspicion: {user.integrity?.suspicionScore || 0}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-gray-400">Streak: {user.integrity?.winStreak || 0}</span>
                                            <span className="text-red-400 font-bold uppercase">{user.integrity?.status === 'under_review' ? 'Under Review' : 'Flagged'}</span>
                                        </div>
                                        <div className="text-right pt-1">
                                            <Link to="/admin/integrity" className="inline-flex items-center gap-1 text-xs text-indigo-400 font-bold">
                                                Review Details <ArrowRight className="h-3.5 w-3.5 animate-pulse" />
                                            </Link>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;
