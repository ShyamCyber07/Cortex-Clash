import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Trophy, 
    Shield, 
    Medal, 
    Search, 
    Flame, 
    Calendar, 
    ChevronLeft, 
    ChevronRight, 
    Award,
    Sparkles
} from 'lucide-react';
import { useSocketEvent } from '../context/SocketContext';
import SEO from '../components/SEO';

const Rankings = () => {
    const [loading, setLoading] = useState(true);
    const [games, setGames] = useState([]);
    const [activeGameId, setActiveGameId] = useState('global');
    const [rankingType, setRankingType] = useState('global'); // global | tournament | monthly | streak
    const [searchTerm, setSearchTerm] = useState('');
    const [leaderboard, setLeaderboard] = useState([]);
    const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [liveNotification, setLiveNotification] = useState(false);

    // Fetch games list
    useEffect(() => {
        const fetchGames = async () => {
            try {
                const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/games`);
                const data = await res.json();
                setGames(data);
            } catch (err) {
                console.error('Failed to load games', err);
            }
        };
        fetchGames();
    }, []);

    // Main fetch function for leaderboard
    const fetchLeaderboard = useCallback(async (pageToFetch = pagination.page) => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                type: rankingType,
                gameId: activeGameId,
                search: searchTerm,
                page: pageToFetch.toString(),
                limit: '10'
            });

            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/leaderboard?${params.toString()}`);
            const data = await res.json();

            if (data && data.leaderboard) {
                setLeaderboard(data.leaderboard);
                setPagination(data.pagination);
            }
        } catch (err) {
            console.error('Failed to load leaderboard', err);
        } finally {
            setLoading(false);
        }
    }, [activeGameId, rankingType, searchTerm, pagination.page]);

    // Re-fetch when filters/tabs change
    useEffect(() => {
        fetchLeaderboard(1);
    }, [activeGameId, rankingType, searchTerm, fetchLeaderboard]);

    // WebSocket listener for leaderboard updates
    useSocketEvent('leaderboard_update', (eventData) => {
        console.log('[Socket] Leaderboard update event received:', eventData);
        setLiveNotification(true);
        fetchLeaderboard();
        
        // Clear live update indicator after 4 seconds
        setTimeout(() => {
            setLiveNotification(false);
        }, 4000);
    });

    const getRankBadge = (rank) => {
        if (rank === 1) return <Medal className="h-6 w-6 text-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]" />;
        if (rank === 2) return <Medal className="h-6 w-6 text-gray-300 drop-shadow-[0_0_8px_rgba(209,213,219,0.5)]" />;
        if (rank === 3) return <Medal className="h-6 w-6 text-amber-600 drop-shadow-[0_0_8px_rgba(217,119,6,0.5)]" />;
        return <span className="font-mono font-semibold text-slate-400">#{rank}</span>;
    };

    const getPointsLabel = () => {
        switch (rankingType) {
            case 'tournament':
                return 'Championships';
            case 'monthly':
                return 'Monthly Gain';
            case 'streak':
                return 'Active Streak';
            case 'global':
            default:
                return 'ELO Rating';
        }
    };

    const getTypeColor = () => {
        switch (rankingType) {
            case 'tournament':
                return 'from-amber-500 to-yellow-400';
            case 'monthly':
                return 'from-emerald-500 to-teal-400';
            case 'streak':
                return 'from-rose-500 to-pink-500';
            case 'global':
            default:
                return 'from-indigo-600 to-purple-500';
        }
    };

    // Extract top 3 for special showcase card if we're on page 1 and not actively searching
    const showPodium = pagination.page === 1 && leaderboard.length >= 3 && !searchTerm;
    const podiumPlayers = showPodium ? leaderboard.slice(0, 3) : [];

    const listPlayers = showPodium ? leaderboard.slice(3) : leaderboard;

    return (
        <>
            <SEO 
                title="Global Player Rankings"
                description="View the leaderboard and global rankings of top gamers on Cortex Clash. Discover skill ratings, win-streaks, and professional player profiles."
                keywords="leaderboard, player rankings, ELO, gaming statistics, win streaks"
            />
            <div className="pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen">
            
            {/* Header section */}
            <div className="text-center mb-8 relative">
                
                {/* Live Real-time Indicator toast */}
                <div className="absolute top-0 right-0 left-0 flex justify-center -translate-y-12">
                    <AnimatePresence>
                        {(liveNotification || true) && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-semibold backdrop-blur-md transition-colors duration-300
                                    ${liveNotification 
                                        ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400' 
                                        : 'bg-slate-800/60 border-slate-700/60 text-indigo-400'}`}
                            >
                                <span className={`h-2.5 w-2.5 rounded-full ${liveNotification ? 'bg-emerald-400 animate-ping' : 'bg-indigo-400 animate-pulse'}`} />
                                {liveNotification ? 'Leaderboard updated live!' : 'Live connection active'}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                <h1 className="text-4xl sm:text-5xl font-display font-extrabold text-white mb-4 tracking-tight">
                    Arena <span className="bg-gradient-to-r from-indigo-400 to-purple-500 bg-clip-text text-transparent">Leaderboards</span>
                </h1>

                <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-800/80 border border-slate-700/80 rounded-full mb-4">
                    <Trophy className="h-4 w-4 text-yellow-400 animate-bounce" />
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">Season 1: Genesis Arena</span>
                </div>

                <p className="text-slate-400 max-w-2xl mx-auto text-sm sm:text-base">
                    The ultimate destination for champions. Track your rating, wins, matches, and achievements in real-time across all esports disciplines.
                </p>
            </div>

            {/* Ranking Type selectors */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto mb-8">
                {[
                    { id: 'global', name: 'Global Rank', icon: Trophy, desc: 'Highest ELO ratings' },
                    { id: 'tournament', name: 'Tournament Rank', icon: Award, desc: 'Championship titles' },
                    { id: 'monthly', name: 'Monthly Rank', icon: Calendar, desc: 'Monthly ELO points gained' },
                    { id: 'streak', name: 'Win Streaks', icon: Flame, desc: 'Active winning streaks' }
                ].map(type => {
                    const Icon = type.icon;
                    const isActive = rankingType === type.id;
                    return (
                        <button
                            key={type.id}
                            onClick={() => setRankingType(type.id)}
                            className={`p-3 rounded-xl border text-left transition-all duration-300 relative overflow-hidden group
                                ${isActive 
                                    ? 'bg-slate-800/90 border-indigo-500/50 shadow-[0_0_15px_rgba(155, 220, 34,0.15)] scale-[1.02]' 
                                    : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40'}`}
                        >
                            <div className="flex items-center justify-between mb-1">
                                <span className={`p-1.5 rounded-lg ${isActive ? 'bg-indigo-600/20 text-indigo-400' : 'bg-slate-800 text-slate-400 group-hover:text-slate-300'}`}>
                                    <Icon className="h-4 w-4" />
                                </span>
                                {isActive && <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />}
                            </div>
                            <h3 className={`font-bold text-sm ${isActive ? 'text-white' : 'text-slate-400'}`}>{type.name}</h3>
                            <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{type.desc}</p>
                        </button>
                    );
                })}
            </div>

            {/* Filters Bar: Search & Game Tabs */}
            <div className="glass-card p-4 sm:p-6 mb-8 flex flex-col md:flex-row gap-4 items-center justify-between">
                
                {/* Game filter buttons */}
                <div className="flex flex-wrap gap-2 w-full md:w-auto justify-center md:justify-start">
                    <button
                        onClick={() => setActiveGameId('global')}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all duration-300 flex items-center gap-1.5
                            ${activeGameId === 'global'
                                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                                : 'bg-slate-800/50 text-slate-400 border border-slate-700/50 hover:bg-slate-800 hover:text-white'}`}
                    >
                        <Shield className="h-3.5 w-3.5" /> All Games
                    </button>
                    {games.map(game => (
                        <button
                            key={game._id}
                            onClick={() => setActiveGameId(game._id)}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all duration-300 flex items-center gap-1.5
                                ${activeGameId === game._id
                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                                    : 'bg-slate-800/50 text-slate-400 border border-slate-700/50 hover:bg-slate-800 hover:text-white'}`}
                        >
                            {game.icon ? (
                                <img src={game.icon} className="w-3.5 h-3.5 rounded-full object-cover" alt="" />
                            ) : (
                                <Shield className="h-3.5 w-3.5" />
                            )}
                            {game.name}
                        </button>
                    ))}
                </div>

                {/* Search Bar */}
                <div className="relative w-full md:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Search player..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-900/60 border border-slate-700/60 rounded-xl pl-9 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all"
                    />
                </div>
            </div>

            {/* TOP 3 PODIUM - Show only on Page 1 & when not searching */}
            {showPodium && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto mb-10 items-end">
                    {podiumPlayers.map((player, index) => {
                        const isFirst = player.rank === 1;
                        const isSecond = player.rank === 2;
                        const isThird = player.rank === 3;
                        
                        let orderClass = "order-1 md:order-2";
                        if (isSecond) orderClass = "order-2 md:order-1";
                        if (isThird) orderClass = "order-3 md:order-3";

                        let heightClass = "h-64";
                        let borderClass = "border-slate-700/50";
                        let bgClass = "bg-slate-800/40";
                        let glowClass = "";

                        if (isFirst) {
                            heightClass = "h-72 md:translate-y-[-8px]";
                            borderClass = "border-yellow-500/40";
                            bgClass = "bg-gradient-to-b from-yellow-500/10 to-slate-900/60";
                            glowClass = "shadow-[0_0_25px_rgba(234,179,8,0.15)]";
                        } else if (isSecond) {
                            heightClass = "h-60";
                            borderClass = "border-slate-400/40";
                            bgClass = "bg-gradient-to-b from-slate-400/5 to-slate-900/60";
                        } else if (isThird) {
                            heightClass = "h-56";
                            borderClass = "border-amber-700/40";
                            bgClass = "bg-gradient-to-b from-amber-700/5 to-slate-900/60";
                        }

                        return (
                            <motion.div
                                key={player._id}
                                initial={{ opacity: 0, y: 30 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.5, delay: index * 0.1 }}
                                className={`glass-card ${heightClass} ${borderClass} ${bgClass} ${glowClass} ${orderClass} flex flex-col items-center justify-between p-6 relative`}
                            >
                                {/* Rank indicator floating */}
                                <div className="absolute top-4 left-4">
                                    {getRankBadge(player.rank)}
                                </div>

                                {/* Sparkle highlight for #1 */}
                                {isFirst && (
                                    <div className="absolute top-4 right-4 text-yellow-400">
                                        <Sparkles className="h-5 w-5 animate-pulse" />
                                    </div>
                                )}

                                {/* User info */}
                                <div className="flex flex-col items-center mt-4 text-center">
                                    <div className={`w-20 h-20 rounded-full overflow-hidden border-2 mb-3 relative
                                        ${isFirst ? 'border-yellow-400' : isSecond ? 'border-slate-400' : 'border-amber-600'}`}>
                                        {player.avatar ? (
                                            <img src={player.avatar} alt={player.username} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-300 font-bold text-xl">
                                                {player.username.substring(0, 2).toUpperCase()}
                                            </div>
                                        )}
                                    </div>
                                    <h3 className="font-extrabold text-white text-lg tracking-tight truncate max-w-[180px]">{player.username}</h3>
                                    
                                    {/* Player Badges in line */}
                                    <div className="flex gap-1 mt-1.5 justify-center flex-wrap h-6">
                                        {player.badges && player.badges.slice(0, 3).map((badge, bIdx) => (
                                            <span 
                                                key={bIdx} 
                                                className="cursor-help text-sm" 
                                                title={`${badge.name}: ${badge.description}`}
                                            >
                                                {badge.icon || '🏆'}
                                            </span>
                                        ))}
                                        {player.badges && player.badges.length > 3 && (
                                            <span className="text-[10px] bg-slate-800 border border-slate-700 px-1 py-0.5 rounded text-slate-400 font-bold">
                                                +{player.badges.length - 3}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Dynamic Score / Points indicator */}
                                <div className="w-full text-center bg-slate-900/50 rounded-xl py-2 px-4 border border-slate-800/80">
                                    <span className="text-xs text-slate-400 block uppercase tracking-wider">{getPointsLabel()}</span>
                                    <span className="text-xl font-extrabold text-white font-mono bg-gradient-to-r bg-clip-text">
                                        {rankingType === 'monthly' && player.points > 0 ? `+${player.points}` : player.points}
                                    </span>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            )}

            {/* LEADERBOARD TABLE */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card overflow-hidden"
            >
                <div className="p-5 border-b border-slate-800 bg-slate-900/20 flex flex-col sm:flex-row justify-between items-center gap-3">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-indigo-400" />
                        <span>Esports Ladder</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400">
                            {rankingType.toUpperCase()}
                        </span>
                    </h2>
                    
                    <span className="text-xs text-slate-400 font-medium">
                        Showing {leaderboard.length} of {pagination.total} competitive players
                    </span>
                </div>

                {loading ? (
                    <div className="p-20 text-center text-slate-400">
                        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                        <span>Updating rankings arena...</span>
                    </div>
                ) : leaderboard.length === 0 ? (
                    <div className="p-20 text-center text-slate-400">
                        <Award className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                        <p className="font-bold text-white text-base">No players found</p>
                        <p className="text-xs text-slate-500 mt-1">Try adapting your search filter or game options.</p>
                    </div>
                ) : (
                    <div>
                        {/* Desktop Table View */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-900/40 text-slate-400 text-xs uppercase tracking-wider border-b border-slate-800">
                                        <th className="px-6 py-4 font-bold text-center w-20">Rank</th>
                                        <th className="px-6 py-4 font-bold">Player</th>
                                        <th className="px-6 py-4 font-bold text-right">{getPointsLabel()}</th>
                                        <th className="px-6 py-4 font-bold text-center w-36">Wins / Losses</th>
                                        <th className="px-6 py-4 font-bold text-right w-28">Win Rate</th>
                                        <th className="px-6 py-4 font-bold text-center w-28">Achievements</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/40">
                                    {listPlayers.map((player) => (
                                        <tr 
                                            key={player._id} 
                                            className="hover:bg-slate-800/30 transition-colors group"
                                        >
                                            <td className="px-6 py-4">
                                                <div className="flex justify-center">
                                                    {getRankBadge(player.rank)}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-slate-800 overflow-hidden border border-slate-700 flex-shrink-0">
                                                        {player.avatar ? (
                                                            <img src={player.avatar} alt="" className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 font-bold bg-slate-800">
                                                                {player.username.substring(0, 2).toUpperCase()}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-col min-w-0">
                                                        <span className="font-bold text-white group-hover:text-indigo-400 transition-colors truncate">
                                                            {player.username}
                                                        </span>
                                                        {/* Row Badges */}
                                                        <div className="flex gap-1.5 mt-0.5 flex-wrap">
                                                            {player.badges && player.badges.slice(0, 4).map((badge, bIdx) => (
                                                                <span 
                                                                    key={bIdx} 
                                                                    className="cursor-help text-xs" 
                                                                    title={`${badge.name}: ${badge.description}`}
                                                                >
                                                                    {badge.icon || '👑'}
                                                                </span>
                                                            ))}
                                                            {player.badges && player.badges.length > 4 && (
                                                                <span className="text-[9px] bg-slate-800 border border-slate-700 px-1 rounded text-slate-400 font-bold">
                                                                    +{player.badges.length - 4}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <span className="text-white font-extrabold font-mono text-sm bg-gradient-to-r bg-clip-text">
                                                    {rankingType === 'monthly' && player.points > 0 ? `+${player.points}` : player.points}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex items-center justify-center gap-1.5 text-xs font-mono font-bold">
                                                    <span className="text-emerald-400">{player.wins}W</span>
                                                    <span className="text-slate-600">/</span>
                                                    <span className="text-rose-400">{player.losses}L</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex flex-col items-end">
                                                    <span className={`text-sm font-bold font-mono ${player.winRate >= 60 ? 'text-emerald-400' : player.winRate >= 50 ? 'text-slate-200' : 'text-slate-400'}`}>
                                                        {player.winRate}%
                                                    </span>
                                                    <div className="w-16 bg-slate-800 rounded-full h-1 mt-1 overflow-hidden">
                                                        <div 
                                                            className={`h-full rounded-full ${player.winRate >= 50 ? 'bg-emerald-400' : 'bg-slate-500'}`}
                                                            style={{ width: `${player.winRate}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center justify-center gap-1.5 text-slate-300 text-xs bg-slate-800/60 border border-slate-700/40 px-2 py-1 rounded-lg w-max mx-auto">
                                                    <Award className="h-3.5 w-3.5 text-indigo-400" />
                                                    <span className="font-bold">{player.achievementsCount}</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Cards List View */}
                        <div className="block md:hidden divide-y divide-slate-800/40">
                            {listPlayers.map((player) => (
                                <div key={player._id} className="p-4 flex flex-col gap-3 hover:bg-slate-800/10 transition-colors">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="flex-shrink-0 flex items-center justify-center w-8">
                                                {getRankBadge(player.rank)}
                                            </div>
                                            <div className="w-8 h-8 rounded-full bg-slate-800 overflow-hidden border border-slate-700 flex-shrink-0">
                                                {player.avatar ? (
                                                    <img src={player.avatar} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 font-bold bg-slate-800">
                                                        {player.username.substring(0, 2).toUpperCase()}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex flex-col min-w-0">
                                                <span className="font-bold text-white text-sm truncate">{player.username}</span>
                                                {player.badges && player.badges.length > 0 && (
                                                    <div className="flex gap-1 mt-0.5 flex-wrap">
                                                        {player.badges.slice(0, 3).map((badge, bIdx) => (
                                                            <span key={bIdx} className="text-xs cursor-help" title={`${badge.name}: ${badge.description}`}>
                                                                {badge.icon || '👑'}
                                                            </span>
                                                        ))}
                                                        {player.badges.length > 3 && (
                                                            <span className="text-[8px] bg-slate-800 border border-slate-700 px-1 rounded text-slate-400 font-bold">
                                                                +{player.badges.length - 3}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-right flex-shrink-0">
                                            <div className="text-xs text-slate-500 uppercase tracking-wider text-[10px]">{getPointsLabel()}</div>
                                            <div className="text-sm font-extrabold text-white font-mono">
                                                {rankingType === 'monthly' && player.points > 0 ? `+${player.points}` : player.points}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between border-t border-slate-800/40 pt-2 text-xs">
                                        <div className="flex items-center gap-1.5 font-mono">
                                            <span className="text-emerald-400 font-bold">{player.wins}W</span>
                                            <span className="text-slate-600">/</span>
                                            <span className="text-rose-400 font-bold">{player.losses}L</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="flex items-center gap-1">
                                                <span className="font-bold font-mono text-slate-300">{player.winRate}%</span>
                                                <span className="text-[10px] text-slate-500">WR</span>
                                            </div>
                                            <div className="flex items-center gap-1 text-slate-400 bg-slate-800/50 border border-slate-700/30 px-1.5 py-0.5 rounded text-[10px]">
                                                <Award className="h-3 w-3 text-indigo-400" />
                                                <span className="font-bold">{player.achievementsCount}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* PAGINATION CONTROLS */}
                {pagination.totalPages > 1 && (
                    <div className="p-4 border-t border-slate-800 bg-slate-900/10 flex items-center justify-between">
                        <span className="text-xs text-slate-400 font-medium">
                            Page <span className="text-white font-bold">{pagination.page}</span> of <span className="text-white font-bold">{pagination.totalPages}</span>
                        </span>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => fetchLeaderboard(pagination.page - 1)}
                                disabled={pagination.page === 1 || loading}
                                className="p-2 rounded-lg border border-slate-800 bg-slate-900/60 hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                                onClick={() => fetchLeaderboard(pagination.page + 1)}
                                disabled={pagination.page === pagination.totalPages || loading}
                                className="p-2 rounded-lg border border-slate-800 bg-slate-900/60 hover:bg-slate-800 text-slate-400 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                )}
            </motion.div>
        </div>
        </>
    );
};

export default Rankings;
