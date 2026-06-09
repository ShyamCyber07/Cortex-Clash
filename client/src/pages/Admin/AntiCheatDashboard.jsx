import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Shield, ShieldAlert, AlertTriangle, Search, RefreshCw, Check, 
    User, Trophy, Eye, X, Info, AlertCircle, Calendar, ArrowUpRight, 
    Activity, Play, Send, ShieldOff, HeartHandshake, EyeOff
} from 'lucide-react';

const API = import.meta.env.VITE_API_URL;

const AntiCheatDashboard = () => {
    const [reports, setReports] = useState([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [limit] = useState(10);
    const [statusFilter, setStatusFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    
    // Details panel state
    const [selectedReport, setSelectedReport] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);
    const [confirmModal, setConfirmModal] = useState({ show: false, action: null, reportId: null });

    // Manual scan state
    const [showScanModal, setShowScanModal] = useState(false);
    const [users, setUsers] = useState([]);
    const [tournaments, setTournaments] = useState([]);
    const [selectedUserId, setSelectedUserId] = useState('');
    const [selectedTournamentId, setSelectedTournamentId] = useState('');
    const [scanLoading, setScanLoading] = useState(false);
    const [scanResult, setScanResult] = useState(null);
    const [scanError, setScanError] = useState(null);

    const token = localStorage.getItem('token');

    // Fetch reports list
    const fetchReports = useCallback(async () => {
        try {
            setLoading(true);
            const queryParams = new URLSearchParams({
                page,
                limit,
                ...(statusFilter && { status: statusFilter }),
            });
            const res = await fetch(`${API}/api/v1/admin/cheat-detections?${queryParams}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setReports(data.reports || []);
                setTotal(data.total || 0);
            }
        } catch (e) {
            console.error('[AntiCheatDashboard] Failed to fetch reports', e);
        } finally {
            setLoading(false);
        }
    }, [page, limit, statusFilter, token]);

    // Fetch users & tournaments for manual scan
    const fetchScanOptions = useCallback(async () => {
        try {
            const [usersRes, tourRes] = await Promise.all([
                fetch(`${API}/api/v1/users`, {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                fetch(`${API}/api/v1/tournaments`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            ]);
            if (usersRes.ok) {
                const data = await usersRes.json();
                setUsers(data || []);
            }
            if (tourRes.ok) {
                const data = await tourRes.json();
                setTournaments(data || []);
            }
        } catch (e) {
            console.error('[AntiCheatDashboard] Failed to fetch scan options', e);
        }
    }, [token]);

    // Initialize
    useEffect(() => {
        fetchReports();
        fetchScanOptions();
    }, [fetchReports, fetchScanOptions]);

    // Apply Review Action (Mark Safe, Warn, Suspend)
    const handleAction = async (reportId, status) => {
        try {
            setActionLoading(true);
            const res = await fetch(`${API}/api/v1/admin/cheat-detections/${reportId}/status`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            });

            if (res.ok) {
                const data = await res.json();
                // Refresh list
                fetchReports();
                // Close confirm modal
                setConfirmModal({ show: false, action: null, reportId: null });
                // Update detail view if selected
                if (selectedReport && selectedReport._id === reportId) {
                    setSelectedReport(data.report);
                }
            } else {
                alert('Action failed. Please try again.');
            }
        } catch (e) {
            console.error(e);
        } finally {
            setActionLoading(false);
        }
    };

    // Trigger Manual Scan
    const handleRunScan = async (e) => {
        e.preventDefault();
        if (!selectedUserId || !selectedTournamentId) return;

        try {
            setScanLoading(true);
            setScanResult(null);
            setScanError(null);

            const res = await fetch(`${API}/api/v1/admin/cheat-detections/scan`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: selectedUserId,
                    tournamentId: selectedTournamentId
                })
            });

            const data = await res.json();
            if (res.ok) {
                setScanResult(data);
                fetchReports(); // Refresh main list
            } else {
                setScanError(data.message || 'Scan execution failed.');
            }
        } catch (err) {
            setScanError('Network error during scan execution.');
        } finally {
            setScanLoading(false);
        }
    };

    const getRiskColor = (score) => {
        if (score >= 75) return 'text-red-400 border-red-500/20 bg-red-500/10';
        if (score >= 50) return 'text-amber-400 border-amber-500/20 bg-amber-500/10';
        return 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10';
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'flagged_cheater':
                return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-500/20 text-red-400 border border-red-500/20">SUSPENDED</span>;
            case 'cleared':
                return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/20">CLEARED</span>;
            case 'warning_issued':
                return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/20">WARNED</span>;
            default:
                return <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-500/20 text-blue-400 border border-blue-500/20">PENDING</span>;
        }
    };

    // Filter reports by username or tournament name locally
    const filteredReports = reports.filter(r => {
        const username = r.userId?.username?.toLowerCase() || '';
        const tourName = r.tournamentId?.name?.toLowerCase() || '';
        const search = searchQuery.toLowerCase();
        return username.includes(search) || tourName.includes(search);
    });

    const totalPages = Math.ceil(total / limit);

    // Dynamic stats aggregates
    const stats = {
        totalReports: total,
        suspendedCount: reports.filter(r => r.status === 'flagged_cheater').length,
        avgRisk: reports.length > 0 ? Math.round(reports.reduce((sum, r) => sum + r.riskScore, 0) / reports.length) : 0,
        pendingReview: reports.filter(r => r.status === 'pending_review').length
    };

    return (
        <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen pb-16">
            {/* Header */}
            <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
                        <ShieldAlert className="h-8 w-8 text-rose-500" /> Anti-Cheat Monitor
                    </h1>
                    <p className="text-gray-400 mt-2 text-sm">Analyze AI forensic logs, evaluate telemetry anomalies, and execute sanctions.</p>
                </div>
                <div className="flex items-center gap-3 self-start md:self-auto">
                    <button
                        onClick={() => {
                            setScanResult(null);
                            setScanError(null);
                            setSelectedUserId('');
                            setSelectedTournamentId('');
                            setShowScanModal(true);
                        }}
                        className="flex items-center gap-2 text-sm text-white bg-rose-500 hover:bg-rose-600 px-4 py-2.5 rounded-xl font-semibold transition-all shadow-lg shadow-rose-500/10"
                    >
                        <Play className="h-4 w-4 fill-current" /> Manual Player Scan
                    </button>
                    <button
                        onClick={fetchReports}
                        className="p-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700/60 rounded-xl transition-all"
                    >
                        <RefreshCw className={`h-4 w-4 text-indigo-400 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="glass-card p-5 relative overflow-hidden flex flex-col gap-1">
                    <span className="text-xs uppercase font-semibold text-gray-500 tracking-wider">Total Reports</span>
                    <span className="text-3xl font-bold text-white font-display mt-1">{stats.totalReports}</span>
                    <div className="absolute right-4 bottom-4 w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center">
                        <Activity className="h-4 w-4 text-indigo-400" />
                    </div>
                </div>
                <div className="glass-card p-5 relative overflow-hidden flex flex-col gap-1">
                    <span className="text-xs uppercase font-semibold text-gray-500 tracking-wider">Avg Risk Score</span>
                    <span className="text-3xl font-bold text-white font-display mt-1">{stats.avgRisk}%</span>
                    <div className="absolute right-4 bottom-4 w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                    </div>
                </div>
                <div className="glass-card p-5 relative overflow-hidden flex flex-col gap-1">
                    <span className="text-xs uppercase font-semibold text-gray-500 tracking-wider">Pending Review</span>
                    <span className="text-3xl font-bold text-white font-display mt-1">{stats.pendingReview}</span>
                    <div className="absolute right-4 bottom-4 w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                        <Info className="h-4 w-4 text-blue-400" />
                    </div>
                </div>
                <div className="glass-card p-5 relative overflow-hidden flex flex-col gap-1">
                    <span className="text-xs uppercase font-semibold text-gray-500 tracking-wider">Suspended Players</span>
                    <span className="text-3xl font-bold text-white font-display mt-1">{stats.suspendedCount}</span>
                    <div className="absolute right-4 bottom-4 w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
                        <ShieldAlert className="h-4 w-4 text-red-400" />
                    </div>
                </div>
            </div>

            {/* Split View Console */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Reports Table Panel */}
                <div className="lg:col-span-7 glass-card p-0 overflow-hidden">
                    <div className="p-5 border-b border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <h3 className="font-bold text-white text-lg">Flagged Telemetry Logs</h3>
                        
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
                            {/* Search */}
                            <div className="relative w-full sm:w-48">
                                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                                <input
                                    type="text"
                                    placeholder="Search player/cup..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-9 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all"
                                />
                            </div>

                            {/* Filter */}
                            <select
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(1);
                                }}
                                className="w-full sm:w-auto bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
                            >
                                <option value="">All Status</option>
                                <option value="pending_review">Pending</option>
                                <option value="flagged_cheater">Suspended</option>
                                <option value="cleared">Cleared</option>
                                <option value="warning_issued">Warned</option>
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        {loading && reports.length === 0 ? (
                            <div className="py-20 flex justify-center items-center">
                                <RefreshCw className="h-8 w-8 text-indigo-500 animate-spin" />
                            </div>
                        ) : filteredReports.length === 0 ? (
                            <div className="py-20 text-center text-slate-500 text-sm">
                                <Shield className="h-10 w-10 mx-auto text-slate-700 mb-3" />
                                No cheat reports matching your filters.
                            </div>
                        ) : (
                            <>
                                <table className="w-full text-left border-collapse hidden md:table">
                                    <thead className="bg-slate-950/40 border-b border-slate-800/60 text-slate-400 text-xs font-bold uppercase tracking-wider">
                                        <tr>
                                            <th className="px-6 py-4">Player</th>
                                            <th className="px-6 py-4">Tournament</th>
                                            <th className="px-6 py-3 text-center">Risk</th>
                                            <th className="px-6 py-4">Status</th>
                                            <th className="px-6 py-4"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/40">
                                        {filteredReports.map(report => (
                                            <tr 
                                                key={report._id} 
                                                onClick={() => setSelectedReport(report)}
                                                className={`hover:bg-slate-800/20 transition-all cursor-pointer ${selectedReport?._id === report._id ? 'bg-indigo-500/5 border-l-2 border-l-indigo-500' : ''}`}
                                            >
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-gray-400">
                                                            {report.userId?.username?.[0]?.toUpperCase() || '?'}
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-white text-sm">{report.userId?.username || 'Deleted User'}</div>
                                                            <div className="text-xs text-gray-500">{report.userId?.email}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-300">
                                                    {report.tournamentId?.name || 'Tournament'}
                                                </td>
                                                <td className="px-6 py-3 text-center">
                                                    <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold border ${getRiskColor(report.riskScore)}`}>
                                                        {report.riskScore}%
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {getStatusBadge(report.status)}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all">
                                                        <Eye className="h-4 w-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                <div className="block md:hidden divide-y divide-slate-800/40">
                                    {filteredReports.map(report => (
                                        <div 
                                            key={report._id} 
                                            onClick={() => setSelectedReport(report)}
                                            className={`p-4 space-y-3 cursor-pointer transition-all ${selectedReport?._id === report._id ? 'bg-indigo-500/5 border-l-2 border-l-indigo-500' : ''}`}
                                        >
                                            <div className="flex justify-between items-start">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center font-bold text-gray-400 text-xs">
                                                        {report.userId?.username?.[0]?.toUpperCase() || '?'}
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-white text-sm leading-tight">{report.userId?.username || 'Deleted User'}</div>
                                                        <div className="text-[10px] text-gray-500">{report.userId?.email}</div>
                                                    </div>
                                                </div>
                                                <span className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-bold border ${getRiskColor(report.riskScore)}`}>
                                                    Risk {report.riskScore}%
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="text-gray-400">{report.tournamentId?.name || 'Tournament'}</span>
                                                {getStatusBadge(report.status)}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="p-4 bg-slate-950/20 border-t border-slate-800/60 flex items-center justify-between">
                            <span className="text-xs text-gray-500">Page {page} of {totalPages}</span>
                            <div className="flex gap-2">
                                <button
                                    disabled={page === 1}
                                    onClick={() => setPage(p => p - 1)}
                                    className="px-3 py-1 bg-slate-850 border border-slate-850 hover:bg-slate-800 disabled:opacity-30 rounded-lg text-xs text-indigo-400 transition-all font-semibold"
                                >
                                    Previous
                                </button>
                                <button
                                    disabled={page === totalPages}
                                    onClick={() => setPage(p => p + 1)}
                                    className="px-3 py-1 bg-slate-850 border border-slate-850 hover:bg-slate-800 disabled:opacity-30 rounded-lg text-xs text-indigo-400 transition-all font-semibold"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* AI Investigation Panel */}
                <div className="lg:col-span-5">
                    <AnimatePresence mode="wait">
                        {selectedReport ? (
                            <motion.div
                                key={selectedReport._id}
                                initial={{ opacity: 0, y: 15 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -15 }}
                                className="glass-card p-6 border-slate-700/60"
                            >
                                {/* Selected Header */}
                                <div className="flex items-start justify-between border-b border-slate-800/60 pb-5 mb-5">
                                    <div>
                                        <div className="text-xs font-semibold uppercase tracking-widest text-indigo-400">AI Forensic Log</div>
                                        <h3 className="text-xl font-bold text-white mt-1">Investigation: {selectedReport.userId?.username}</h3>
                                        <div className="text-xs text-gray-500 mt-1 flex items-center gap-1.5">
                                            <Calendar className="h-3.5 w-3.5" /> Checked {new Date(selectedReport.createdAt).toLocaleDateString()}
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => setSelectedReport(null)}
                                        className="p-1 hover:bg-slate-800 rounded-lg text-slate-500 hover:text-white transition-all"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                {/* Risk Scale Gauge */}
                                <div className="p-4 bg-slate-950/30 border border-slate-800/50 rounded-xl mb-5 flex items-center gap-5">
                                    <div className="w-16 h-16 rounded-full border-4 flex items-center justify-center flex-shrink-0"
                                        style={{ 
                                            borderColor: selectedReport.riskScore >= 75 ? '#ef444430' : selectedReport.riskScore >= 50 ? '#f59e0b30' : '#10b98130',
                                            borderTopColor: selectedReport.riskScore >= 75 ? '#ef4444' : selectedReport.riskScore >= 50 ? '#f59e0b' : '#10b981'
                                        }}
                                    >
                                        <span className="text-lg font-black text-white">{selectedReport.riskScore}</span>
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-white text-sm">Dynamic Risk Score</h4>
                                        <p className="text-xs text-gray-400 mt-0.5">Calculated by Google Gemini based on streaks, intervals and ELO statistics.</p>
                                    </div>
                                </div>

                                {/* AI Summary Explanation */}
                                <div className="mb-5">
                                    <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2 mb-2">
                                        <Info className="h-4 w-4 text-indigo-400" /> AI Diagnostic Summary
                                    </h4>
                                    <div className="bg-indigo-500/5 border border-indigo-500/10 p-4 rounded-xl text-sm text-gray-300 leading-relaxed">
                                        {selectedReport.suspiciousBehaviorSummary || 'No AI explanation text generated.'}
                                    </div>
                                </div>

                                {/* Recommended Action */}
                                <div className="mb-6 p-4 rounded-xl bg-slate-950/40 border border-slate-800 flex items-center justify-between">
                                    <div>
                                        <h4 className="text-xs uppercase tracking-wider font-semibold text-gray-500">Gemini Advice</h4>
                                        <div className="font-bold text-white text-sm mt-0.5">{selectedReport.recommendedAction || 'Monitor player'}</div>
                                    </div>
                                    <div className="px-2.5 py-1 bg-rose-500/10 text-rose-400 text-xs font-black uppercase tracking-widest rounded-lg border border-rose-500/20">
                                        Sanction Alert
                                    </div>
                                </div>

                                {/* Suspicious Activities Sub-items */}
                                <div className="mb-6">
                                    <h4 className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2 mb-3">
                                        <AlertTriangle className="h-4 w-4 text-rose-400" /> Telemetry Flag Indicators ({selectedReport.suspiciousActivities?.length || 0})
                                    </h4>
                                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                        {selectedReport.suspiciousActivities?.map((act, idx) => (
                                            <div key={idx} className="p-3 bg-slate-950/20 border border-slate-800/40 rounded-xl text-xs flex justify-between gap-3">
                                                <div>
                                                    <div className="font-bold text-white capitalize">{act.activityType.replace('_', ' ')}</div>
                                                    <div className="text-gray-500 mt-0.5">{act.description}</div>
                                                </div>
                                                <div className="text-right">
                                                    <span className="font-semibold text-rose-400">Severity {act.severity}</span>
                                                    {act.matchId && <div className="text-[10px] text-indigo-400 mt-0.5">Match Associated</div>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Review Options */}
                                <div className="border-t border-slate-800/60 pt-5">
                                    <h4 className="text-sm font-bold text-white mb-3">Review Enforcement Options</h4>
                                    <div className="grid grid-cols-3 gap-2.5">
                                        <button
                                            disabled={selectedReport.status === 'cleared'}
                                            onClick={() => setConfirmModal({ show: true, action: 'cleared', reportId: selectedReport._id })}
                                            className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 disabled:opacity-20 rounded-xl text-xs font-bold text-emerald-400 transition-all"
                                        >
                                            <Check className="h-3.5 w-3.5" /> Mark Safe
                                        </button>
                                        <button
                                            disabled={selectedReport.status === 'warning_issued'}
                                            onClick={() => setConfirmModal({ show: true, action: 'warning_issued', reportId: selectedReport._id })}
                                            className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 disabled:opacity-20 rounded-xl text-xs font-bold text-amber-400 transition-all"
                                        >
                                            <Send className="h-3.5 w-3.5" /> Warn Player
                                        </button>
                                        <button
                                            disabled={selectedReport.status === 'flagged_cheater'}
                                            onClick={() => setConfirmModal({ show: true, action: 'flagged_cheater', reportId: selectedReport._id })}
                                            className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 disabled:opacity-20 rounded-xl text-xs font-bold text-red-400 transition-all"
                                        >
                                            <ShieldOff className="h-3.5 w-3.5" /> Suspend
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        ) : (
                            <div className="glass-card p-10 text-center text-slate-500 border-dashed border-2 border-slate-800">
                                <Shield className="h-12 w-12 mx-auto text-slate-700 mb-3 animate-pulse" />
                                <h4 className="font-bold text-white text-sm">Investigation Console</h4>
                                <p className="text-xs text-gray-500 mt-1 max-w-[240px] mx-auto leading-relaxed">
                                    Select any flagged player report on the left table to inspect ELO timeline vectors, match durations, and AI summaries.
                                </p>
                            </div>
                        )}
                    </AnimatePresence>
                </div>

            </div>

            {/* Manual Scan Slide-Over Modal */}
            <AnimatePresence>
                {showScanModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
                        <motion.div 
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-slate-900 border border-slate-800 p-6 rounded-2xl w-full max-w-lg shadow-2xl relative"
                        >
                            <button
                                onClick={() => setShowScanModal(false)}
                                className="absolute right-4 top-4 p-1 hover:bg-slate-800 rounded-lg text-slate-500 hover:text-white transition-all"
                            >
                                <X className="h-5 w-5" />
                            </button>

                            <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-1">
                                <Play className="h-5 w-5 text-rose-500 fill-current" /> Manual Anti-Cheat Scan
                            </h3>
                            <p className="text-xs text-gray-500 mb-6">Select a specific player profile and tournament bracket to compile logs and run Gemini AI analysis.</p>

                            <form onSubmit={handleRunScan} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Target Player User</label>
                                    <select
                                        required
                                        value={selectedUserId}
                                        onChange={(e) => setSelectedUserId(e.target.value)}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-rose-500 transition-all"
                                    >
                                        <option value="">Select User Profile...</option>
                                        {users.map(u => (
                                            <option key={u._id} value={u._id}>{u.username} ({u.email})</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Target Tournament Bracket</label>
                                    <select
                                        required
                                        value={selectedTournamentId}
                                        onChange={(e) => setSelectedTournamentId(e.target.value)}
                                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-rose-500 transition-all"
                                    >
                                        <option value="">Select Tournament...</option>
                                        {tournaments.map(t => (
                                            <option key={t._id} value={t._id}>{t.name} (Game ID: {t.game?.name || t.game || 'Standard'})</option>
                                        ))}
                                    </select>
                                </div>

                                <button
                                    type="submit"
                                    disabled={scanLoading || !selectedUserId || !selectedTournamentId}
                                    className="w-full mt-4 bg-rose-500 hover:bg-rose-600 disabled:opacity-30 text-white font-bold text-sm py-3 rounded-xl transition-all shadow-lg shadow-rose-500/10 flex items-center justify-center gap-2"
                                >
                                    {scanLoading ? (
                                        <>
                                            <RefreshCw className="h-4 w-4 animate-spin" /> Compiling Telemetry...
                                        </>
                                    ) : (
                                        <>
                                            <Shield className="h-4 w-4" /> Start Behavior analysis
                                        </>
                                    )}
                                </button>
                            </form>

                            {/* Scan Outcome display */}
                            <AnimatePresence>
                                {scanError && (
                                    <motion.div 
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mt-5 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-start gap-2"
                                    >
                                        <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                                        <span>{scanError}</span>
                                    </motion.div>
                                )}

                                {scanResult && (
                                    <motion.div 
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mt-5 p-4 rounded-xl bg-slate-950 border border-slate-850 space-y-3"
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs font-bold text-gray-400">Scan Complete</span>
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                                scanResult.report?.riskScore >= 75 ? 'bg-red-500/10 text-red-400 border border-red-500/25' :
                                                scanResult.report?.riskScore >= 50 ? 'bg-amber-500/10 text-amber-400 border border-amber-500/25' :
                                                'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                                            }`}>
                                                Risk: {scanResult.report?.riskScore || 0}%
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-300 leading-relaxed font-medium">
                                            {scanResult.message}
                                        </p>
                                        {scanResult.report && (
                                            <div className="bg-indigo-500/5 p-3 rounded-lg border border-indigo-500/10 text-[11px] text-indigo-300">
                                                <strong>AI Detail:</strong> {scanResult.report.suspiciousBehaviorSummary}
                                            </div>
                                        )}
                                        <button
                                            onClick={() => setShowScanModal(false)}
                                            className="w-full py-1.5 bg-slate-850 hover:bg-slate-800 rounded-lg text-xs font-bold text-gray-400 transition-all border border-slate-800"
                                        >
                                            Dismiss Panel
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Action Confirmation Modal */}
            <AnimatePresence>
                {confirmModal.show && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
                        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl w-full max-w-sm shadow-2xl text-center">
                            <AlertTriangle className={`h-12 w-12 mx-auto mb-4 ${
                                confirmModal.action === 'flagged_cheater' ? 'text-red-500 animate-bounce' :
                                confirmModal.action === 'warning_issued' ? 'text-amber-500' :
                                'text-emerald-500'
                            }`} />
                            
                            <h3 className="text-lg font-bold text-white mb-2">
                                {confirmModal.action === 'flagged_cheater' ? 'Confirm User Suspension?' :
                                 confirmModal.action === 'warning_issued' ? 'Issue Play Warning?' :
                                 'Mark Account as Safe?'}
                            </h3>
                            <p className="text-xs text-gray-400 leading-relaxed mb-6">
                                {confirmModal.action === 'flagged_cheater' ? 'This will lock the player profile, set status to flagged, and update user integrity records immediately.' :
                                 confirmModal.action === 'warning_issued' ? 'This will send an alert notification to the player, slightly decay user suspicion, and flag report as warned.' :
                                 'This will clear user suspicion logs, reset ELO suspicion score to 0, and clear all integrity blocks.'}
                            </p>

                            <div className="flex gap-3">
                                <button
                                    onClick={() => setConfirmModal({ show: false, action: null, reportId: null })}
                                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-gray-400 rounded-xl transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    disabled={actionLoading}
                                    onClick={() => handleAction(confirmModal.reportId, confirmModal.action)}
                                    className={`flex-1 py-2.5 text-xs font-bold text-white rounded-xl transition-all shadow-lg ${
                                        confirmModal.action === 'flagged_cheater' ? 'bg-red-500 hover:bg-red-600 shadow-red-500/10' :
                                        confirmModal.action === 'warning_issued' ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/10' :
                                        'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/10'
                                    }`}
                                >
                                    {actionLoading ? 'Applying...' : 'Confirm Action'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default AntiCheatDashboard;
