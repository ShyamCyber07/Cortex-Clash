import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  TrendingUp, Users, Trophy, Swords, Brain, Calendar, 
  Download, RefreshCw, BarChart3, PieChart as PieIcon,
  Filter, CheckCircle, Percent, ShieldAlert
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, BarChart, Bar, Legend, Cell,
  PieChart, Pie
} from 'recharts';

const API = import.meta.env.VITE_API_URL || '';

const KPIOverviewCard = ({ label, value, color, icon: Icon, loading }) => (
  <motion.div 
    whileHover={{ y: -3 }} 
    className="glass-card flex flex-col gap-3 relative overflow-hidden bg-slate-900/60 border-slate-800/80"
  >
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">{label}</span>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}18` }}>
        <Icon className="h-5 w-5" style={{ color }} />
      </div>
    </div>
    {loading ? (
      <div className="h-9 w-28 bg-slate-700/60 rounded-lg animate-pulse" />
    ) : (
      <div className="text-3xl font-display font-extrabold text-white">{value ?? '—'}</div>
    )}
    <div className="absolute -bottom-4 -right-4 w-20 h-20 rounded-full opacity-10 blur-xl" style={{ background: color }} />
  </motion.div>
);

const AdminAnalyticsDashboard = () => {
  const [data, setData] = useState(null);
  const [games, setGames] = useState([]);
  const [selectedGameId, setSelectedGameId] = useState('');
  const [dateRange, setDateRange] = useState('30'); // '7', '30', '90', 'custom'
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  // Set default start/end dates based on dateRange choice
  useEffect(() => {
    if (dateRange !== 'custom') {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - parseInt(dateRange));
      setStartDate(start.toISOString().split('T')[0]);
      setEndDate(end.toISOString().split('T')[0]);
    }
  }, [dateRange]);

  const fetchGames = async () => {
    try {
      const res = await fetch(`${API}/api/v1/games`);
      if (res.ok) {
        setGames(await res.json());
      }
    } catch (e) {
      console.error('Failed to fetch games filter list', e);
    }
  };

  const fetchAnalytics = async () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    let user = null;
    try {
      if (userStr) user = JSON.parse(userStr);
    } catch (e) {}

    if (!user?._id || !token) return;

    setLoading(true);
    try {
      let url = `${API}/api/v1/analytics/admin/summary?startDate=${startDate}&endDate=${endDate}`;
      if (selectedGameId) {
        url += `&gameId=${selectedGameId}`;
      }
      
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load system analytics summary');
      
      const summaryData = await res.json();
      setData(summaryData);
      setError(null);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGames();
  }, []);

  useEffect(() => {
    if (startDate && endDate) {
      fetchAnalytics();
    }
  }, [startDate, endDate, selectedGameId]);

  const handleExport = async () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    let user = null;
    try {
      if (userStr) user = JSON.parse(userStr);
    } catch (e) {}

    if (!user?._id || !token) return;

    setExporting(true);
    try {
      const res = await fetch(`${API}/api/v1/analytics/admin/export?startDate=${startDate}&endDate=${endDate}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to compile CSV data');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cortex_clash_analytics_${startDate}_to_${endDate}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error(err);
      alert('Export failed: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  const CHART_COLORS = ['#9bdc22', '#86db3a', '#f59e0b', '#14b8a6', '#10b981', '#f59e0b'];

  const getTournamentsPieData = () => {
    if (!data?.tournaments?.byGame) return [];
    return Object.entries(data.tournaments.byGame).map(([name, count]) => ({
      name,
      value: count
    }));
  };

  return (
    <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-[1600px] w-full mx-auto min-h-screen pb-16 space-y-8">
      {/* ── Header & Toolbar ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-slate-900/40 p-6 rounded-2xl border border-slate-800/60 backdrop-blur-md">
        <div>
          <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
            <TrendingUp className="h-8 w-8 text-indigo-500" /> Platform Analytics Dashboard
          </h1>
          <p className="text-gray-400 mt-1 text-sm">Review real-time registrations, tournament metrics, and Gemini AI queries.</p>
        </div>

        {/* Filters Panel */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Game Selector */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-gray-500" />
            <select
              value={selectedGameId}
              onChange={(e) => setSelectedGameId(e.target.value)}
              className="bg-slate-950 border border-slate-850 hover:border-indigo-500/40 text-gray-300 text-xs font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
            >
              <option value="">All Games</option>
              {games.map(g => (
                <option key={g._id} value={g._id}>{g.name}</option>
              ))}
            </select>
          </div>

          {/* Date range shortcut */}
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="bg-slate-950 border border-slate-850 hover:border-indigo-500/40 text-gray-300 text-xs font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="custom">Custom Range</option>
          </select>

          {/* Custom Date Pickers */}
          {dateRange === 'custom' && (
            <div className="flex items-center gap-2 bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-850">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent text-gray-300 text-xs font-semibold focus:outline-none cursor-pointer"
              />
              <span className="text-gray-600 text-xs font-bold">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent text-gray-300 text-xs font-semibold focus:outline-none cursor-pointer"
              />
            </div>
          )}

          {/* Refresh Action */}
          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="flex items-center justify-center p-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-850 text-indigo-400 hover:text-white transition-all disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {/* Export Action */}
          <button
            onClick={handleExport}
            disabled={exporting || loading}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-indigo-600/15 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm font-semibold">
          Error: {error}
        </div>
      )}

      {/* ── KPI Grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KPIOverviewCard label="Total Users" value={data?.kpi?.totalUsers} color="#b4ec3a" icon={Users} loading={loading} />
        <KPIOverviewCard label="Active Users" value={data?.kpi?.activeUsers} color="#34d399" icon={CheckCircle} loading={loading} />
        <KPIOverviewCard label="Tournaments" value={data?.kpi?.totalTournaments} color="#a5e669" icon={Trophy} loading={loading} />
        <KPIOverviewCard label="Matches Tracked" value={data?.kpi?.totalMatches} color="#14b8a6" icon={Swords} loading={loading} />
        <KPIOverviewCard label="AI System Hits" value={data?.kpi?.totalAIQueries} color="#f59e0b" icon={Brain} loading={loading} />
      </div>

      {/* ── Main Dashboard Grids ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Column 1 & 2: Active Growth Area Chart */}
        <div className="lg:col-span-2 space-y-8">
          <div className="glass-card bg-slate-900/40 border-slate-800/60 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-display font-bold text-white">Platform Growth & Activity Timeline</h3>
                <p className="text-xs text-gray-500 mt-0.5">User registrations, chatbot messages, and ELO forecasts</p>
              </div>
              <div className="text-xs font-bold text-indigo-400 bg-indigo-500/10 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                <Calendar className="h-4 w-4" /> Daily Statistics
              </div>
            </div>

            {loading ? (
              <div className="h-80 bg-slate-850/30 rounded-2xl animate-pulse" />
            ) : data?.timeline?.length > 0 ? (
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorReg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#b4ec3a" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#b4ec3a" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorChat" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#161a14" />
                    <XAxis dataKey="date" stroke="#4a5244" tick={{ fontSize: 10, fontWeight: 600 }} />
                    <YAxis stroke="#4a5244" tick={{ fontSize: 10 }} />
                    <Tooltip 
                      contentStyle={{ 
                        background: '#0b0d0a', 
                        border: '1px solid #282e24', 
                        borderRadius: 12, 
                        color: '#fff', 
                        fontSize: 12 
                      }} 
                    />
                    <Legend wrapperStyle={{ fontSize: 11, fontWeight: 500, pt: 10 }} />
                    <Area type="monotone" name="Registrations" dataKey="registrations" stroke="#b4ec3a" strokeWidth={2} fillOpacity={1} fill="url(#colorReg)" />
                    <Area type="monotone" name="Chatbot Activity" dataKey="chatbot" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#colorChat)" />
                    <Area type="monotone" name="AI Predictions" dataKey="predictions" stroke="#14b8a6" strokeWidth={2} fillOpacity={0} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-80 flex items-center justify-center text-gray-500 text-sm">No activity recorded in this time range.</div>
            )}
          </div>

          {/* Matches & Win-Loss statistics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Win/Loss Card */}
            <div className="glass-card bg-slate-900/40 border-slate-800/60 p-6 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-display font-bold text-white mb-1">Win/Loss Seeding Statistics</h3>
                <p className="text-xs text-gray-500">Cumulative player match record metrics</p>
              </div>

              {loading ? (
                <div className="h-32 bg-slate-850/30 rounded-2xl animate-pulse my-4" />
              ) : (
                <div className="flex items-center justify-around my-6">
                  <div className="text-center">
                    <span className="text-sm font-bold text-emerald-400 block mb-0.5">Player Wins</span>
                    <span className="text-4xl font-display font-extrabold text-white">{data?.winLoss?.wins}</span>
                  </div>
                  <div className="h-12 w-[1px] bg-slate-800" />
                  <div className="text-center">
                    <span className="text-sm font-bold text-rose-400 block mb-0.5">Player Losses</span>
                    <span className="text-4xl font-display font-extrabold text-white">{data?.winLoss?.losses}</span>
                  </div>
                  <div className="h-12 w-[1px] bg-slate-800" />
                  <div className="text-center">
                    <span className="text-sm font-bold text-indigo-400 block mb-0.5">Total Played</span>
                    <span className="text-4xl font-display font-extrabold text-white">
                      {(data?.winLoss?.wins || 0) + (data?.winLoss?.losses || 0)}
                    </span>
                  </div>
                </div>
              )}
              
              <div className="text-[10px] text-gray-600 bg-slate-950/40 p-2.5 rounded-xl border border-slate-900 flex items-center gap-1.5">
                <Percent className="h-3.5 w-3.5 text-gray-500" />
                Aggregated wins represent team and solo brackets outcomes in databases.
              </div>
            </div>

            {/* Match Status breakdown */}
            <div className="glass-card bg-slate-900/40 border-slate-800/60 p-6">
              <div>
                <h3 className="text-lg font-display font-bold text-white mb-1">Match States Breakdown</h3>
                <p className="text-xs text-gray-500">Matches volume split by registration status</p>
              </div>

              {loading ? (
                <div className="h-40 bg-slate-850/30 rounded-2xl animate-pulse mt-4" />
              ) : data?.matches?.byStatus ? (
                <div className="h-40 mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[
                      { name: 'Pending', count: data.matches.byStatus.pending || 0, fill: '#f59e0b' },
                      { name: 'Ongoing', count: data.matches.byStatus.ongoing || 0, fill: '#14b8a6' },
                      { name: 'Completed', count: data.matches.byStatus.completed || 0, fill: '#10b981' }
                    ]} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#161a14" />
                      <XAxis dataKey="name" stroke="#4a5244" tick={{ fontSize: 10, fontWeight: 600 }} />
                      <YAxis stroke="#4a5244" tick={{ fontSize: 10 }} />
                      <Tooltip 
                        contentStyle={{ 
                          background: '#0b0d0a', 
                          border: '1px solid #282e24', 
                          borderRadius: 12, 
                          color: '#fff', 
                          fontSize: 12 
                        }} 
                      />
                      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                        <Cell fill="#f59e0b" />
                        <Cell fill="#14b8a6" />
                        <Cell fill="#10b981" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-40 flex items-center justify-center text-gray-650 text-sm">No matches found.</div>
              )}
            </div>

          </div>
        </div>

        {/* Column 3: AI Tooling Usage Details & ELO Performance */}
        <div className="space-y-8">
          
          {/* AI Metrics Card */}
          <div className="glass-card bg-slate-900/40 border-slate-800/60 p-6 flex flex-col justify-between">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-pink-500/15 flex items-center justify-center">
                <Brain className="h-5 w-5 text-pink-400" />
              </div>
              <div>
                <h3 className="text-lg font-display font-bold text-white">Gemini AI Usage Audit</h3>
                <p className="text-xs text-gray-500">Breakdown of AI operations</p>
              </div>
            </div>

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => <div key={i} className="h-11 bg-slate-850/30 rounded-xl animate-pulse" />)}
              </div>
            ) : (
              <div className="space-y-4">
                
                {/* Chat Messages */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-900">
                  <span className="text-xs font-semibold text-gray-300">Support Chat Messages</span>
                  <span className="text-sm font-bold text-white">{data?.aiUsage?.chatbotMessages}</span>
                </div>

                {/* Match Predictions */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-900">
                  <span className="text-xs font-semibold text-gray-300">Match Outcome Predictions</span>
                  <span className="text-sm font-bold text-white">{data?.aiUsage?.matchPredictions}</span>
                </div>

                {/* Tournament Predictions */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-900">
                  <span className="text-xs font-semibold text-gray-300">Tournament Champion Forecasts</span>
                  <span className="text-sm font-bold text-white">{data?.aiUsage?.tournamentPredictions}</span>
                </div>

                {/* Match Analyses */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-900">
                  <span className="text-xs font-semibold text-gray-300">Post-Match Analyses</span>
                  <span className="text-sm font-bold text-white">{data?.aiUsage?.matchAnalyses}</span>
                </div>

                {/* ELO Accuracy Indicator */}
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-indigo-500/5 border border-indigo-500/10">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-indigo-400">ELO Prediction Accuracy</span>
                    <span className="text-[10px] text-gray-500">{data?.aiUsage?.eloPredictionsCount} evaluations run</span>
                  </div>
                  <span className="text-base font-display font-extrabold text-indigo-400">
                    {data?.aiUsage?.eloAccuracy}%
                  </span>
                </div>

                {/* Divider */}
                <div className="border-t border-slate-800/80 my-4" />
                
                {/* BYOK Telemetry Section */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider">BYOK Key Distribution</h4>
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-2.5 bg-slate-950/40 border border-slate-900 rounded-xl">
                      <span className="text-[10px] text-gray-505 block font-semibold uppercase">Platform Key</span>
                      <span className="text-sm font-bold text-white mt-1 block">{data?.aiUsage?.platformKeyUsers || 0} users</span>
                      <span className="text-[9px] text-indigo-400 font-bold block mt-0.5">{data?.aiUsage?.platformAiQueries || 0} reqs</span>
                    </div>
                    <div className="p-2.5 bg-slate-950/40 border border-slate-900 rounded-xl">
                      <span className="text-[10px] text-gray-505 block font-semibold uppercase">Personal Key</span>
                      <span className="text-sm font-bold text-white mt-1 block">{data?.aiUsage?.customKeyUsers || 0} users</span>
                      <span className="text-[9px] text-emerald-400 font-bold block mt-0.5">{data?.aiUsage?.customAiQueries || 0} reqs</span>
                    </div>
                  </div>

                  {/* Estimated Cost Panel */}
                  <div className="flex items-center justify-between p-3.5 rounded-xl bg-rose-500/5 border border-rose-500/15">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-rose-400">Estimated API Platform Cost</span>
                      <span className="text-[10px] text-gray-500">$0.000075 / request model cost</span>
                    </div>
                    <span className="text-base font-display font-extrabold text-rose-400">
                      ${data?.aiUsage?.estimatedCost?.toFixed(4) || "0.0000"}
                    </span>
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* Tournaments by Game distribution Pie Chart */}
          <div className="glass-card bg-slate-900/40 border-slate-800/60 p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-purple-500/15 flex items-center justify-center">
                <Trophy className="h-5 w-5 text-purple-400" />
              </div>
              <div>
                <h3 className="text-lg font-display font-bold text-white">Tournament Games</h3>
                <p className="text-xs text-gray-500">Distribution of events by game title</p>
              </div>
            </div>

            {loading ? (
              <div className="h-44 bg-slate-850/30 rounded-2xl animate-pulse" />
            ) : getTournamentsPieData().length > 0 ? (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <div className="w-full sm:w-auto h-44 flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={getTournamentsPieData()}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={65}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {getTournamentsPieData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          background: '#0b0d0a', 
                          border: '1px solid #282e24', 
                          borderRadius: 12, 
                          color: '#fff', 
                          fontSize: 11 
                        }} 
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                
                {/* Legend panel */}
                <div className="flex flex-row flex-wrap justify-center sm:flex-col gap-2 shrink-0 sm:ml-4 max-w-full sm:max-w-[130px] overflow-hidden">
                  {getTournamentsPieData().map((item, idx) => (
                    <div key={item.name} className="flex items-center gap-2 text-[10px] font-semibold text-gray-400 truncate">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: CHART_COLORS[idx % CHART_COLORS.length] }} />
                      <span className="truncate">{item.name} ({item.value})</span>
                    </div>
                  ))}
                </div>

              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-gray-550 text-sm">No tournament data found.</div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
};

export default AdminAnalyticsDashboard;
