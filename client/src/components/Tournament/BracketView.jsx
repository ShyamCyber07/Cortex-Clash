import { useRef, useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import { 
    ZoomIn, 
    ZoomOut, 
    Maximize, 
    RefreshCw, 
    TrendingUp, 
    Award, 
    Calendar,
    Users,
    Activity
} from 'lucide-react';

const MatchCard = ({ match, isLast, cardRef, winnerProgressionPath }) => {
    const isTeamAWinner = match.winner && (match.winner?._id || match.winner) === (match.teamA?._id || match.teamA);
    const isTeamBWinner = match.winner && (match.winner?._id || match.winner) === (match.teamB?._id || match.teamB);

    return (
        <div 
            ref={cardRef}
            className="relative flex-shrink-0 w-72 my-4 z-10"
        >
            <Link to={`/matches/${match._id}`} className="block group">
                <div className={`border rounded-xl p-4 bg-slate-900/90 backdrop-blur-md transition-all duration-300 shadow-2xl
                    ${match.status === 'completed' 
                        ? 'border-emerald-500/30 group-hover:border-emerald-500/60 shadow-emerald-950/20' 
                        : match.status === 'ongoing'
                            ? 'border-amber-500/40 group-hover:border-amber-500/70 shadow-amber-950/20 animate-pulse'
                            : 'border-slate-800 group-hover:border-indigo-500/60 shadow-black/40'}
                    group-hover:translate-y-[-2px]`}>
                    
                    <div className="text-xs text-gray-500 mb-3 flex justify-between items-center border-b border-slate-800/80 pb-2">
                        <span className="font-semibold tracking-wider text-indigo-400 uppercase">
                            {match.bracket === 'lower' ? 'Losers' : match.bracket === 'final' ? 'Grand Final' : 'Round'} {match.round}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider
                            ${match.status === 'completed'
                                ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-500/20'
                                : match.status === 'ongoing'
                                    ? 'bg-amber-950/50 text-amber-400 border border-amber-500/20'
                                    : 'bg-slate-800/50 text-gray-400 border border-slate-700/20'}`}>
                            {match.status}
                        </span>
                    </div>

                    <div className="space-y-2.5">
                        {/* Team A Slot */}
                        <div className={`p-2.5 rounded-lg flex justify-between items-center transition-colors duration-200
                            ${isTeamAWinner 
                                ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-bold' 
                                : 'bg-slate-950/60 text-slate-300 border border-slate-800/40'}`}>
                            <span className="truncate text-sm flex items-center gap-1.5">
                                {isTeamAWinner && <Award className="h-4 w-4 text-emerald-400 flex-shrink-0" />}
                                {match.teamA?.name || 'TBD'}
                            </span>
                            {match.score && match.score !== 'Bye' && (
                                <span className="text-xs font-mono font-bold bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                                    {match.score.split('-')[0]}
                                </span>
                            )}
                        </div>

                        {/* Team B Slot */}
                        <div className={`p-2.5 rounded-lg flex justify-between items-center transition-colors duration-200
                            ${isTeamBWinner 
                                ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-bold' 
                                : 'bg-slate-950/60 text-slate-300 border border-slate-800/40'}`}>
                            <span className="truncate text-sm flex items-center gap-1.5">
                                {isTeamBWinner && <Award className="h-4 w-4 text-emerald-400 flex-shrink-0" />}
                                {match.teamB?.name || (match.score === 'Bye' ? 'BYE' : 'TBD')}
                            </span>
                            {match.score && match.score !== 'Bye' && (
                                <span className="text-xs font-mono font-bold bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                                    {match.score.split('-')[1]}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </Link>
        </div>
    );
};

const BracketView = ({ tournament }) => {
    const socket = useSocket();
    const shouldReduceMotion = useReducedMotion();
    const viewportRef = useRef(null);
    const layoutRef = useRef(null);
    const cardRefs = useRef({});

    // UI States
    const [bracketData, setBracketData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [zoom, setZoom] = useState(1.0);
    const [selectedTab, setSelectedTab] = useState('upper'); // 'upper', 'lower', 'final'
    const [roundFilter, setRoundFilter] = useState('all'); // 'all', 'quarter', 'semi', 'final'
    const [coords, setCoords] = useState({});

    // Round Robin Specific States
    const [selectedRoundRobinRound, setSelectedRoundRobinRound] = useState(1);

    const fetchBracket = async () => {
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/tournaments/${tournament._id}/bracket`);
            if (response.ok) {
                const data = await response.json();
                setBracketData(data);
            }
        } catch (err) {
            console.error('Error fetching bracket data:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBracket();
    }, [tournament._id]);

    // WebSocket listeners for live updates
    useEffect(() => {
        if (socket) {
            const handleUpdate = () => {
                console.log('[SOCKET] Bracket update detected, refetching...');
                fetchBracket();
            };

            socket.on('match_update', handleUpdate);
            socket.on('tournament_update', handleUpdate);

            return () => {
                socket.off('match_update', handleUpdate);
                socket.off('tournament_update', handleUpdate);
            };
        }
    }, [socket]);

    // Handle mouse wheel zoom
    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;

        const handleWheel = (e) => {
            e.preventDefault();
            const scaleFactor = 0.05;
            setZoom(prev => {
                if (e.deltaY < 0) {
                    return Math.min(prev + scaleFactor, 2.0);
                } else {
                    return Math.max(prev - scaleFactor, 0.4);
                }
            });
        };

        viewport.addEventListener('wheel', handleWheel, { passive: false });
        return () => {
            viewport.removeEventListener('wheel', handleWheel);
        };
    }, []);

    // Calculate absolute unscaled card coordinates for SVG paths
    const calculateCoords = () => {
        const layoutNode = layoutRef.current;
        if (!layoutNode) return;
        const layoutRect = layoutNode.getBoundingClientRect();

        const newCoords = {};
        Object.keys(cardRefs.current).forEach(id => {
            const node = cardRefs.current[id];
            if (node) {
                const rect = node.getBoundingClientRect();
                newCoords[id] = {
                    left: (rect.left - layoutRect.left) / zoom,
                    top: (rect.top - layoutRect.top) / zoom,
                    width: rect.width / zoom,
                    height: rect.height / zoom
                };
            }
        });
        setCoords(newCoords);
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            calculateCoords();
        }, 150);
        return () => clearTimeout(timer);
    }, [bracketData, zoom, selectedTab, roundFilter, selectedRoundRobinRound]);

    useEffect(() => {
        window.addEventListener('resize', calculateCoords);
        return () => window.removeEventListener('resize', calculateCoords);
    }, [bracketData, zoom, selectedTab, roundFilter]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                <RefreshCw className="h-8 w-8 animate-spin mb-3 text-indigo-500" />
                <span>Generating live interactive bracket...</span>
            </div>
        );
    }

    if (!bracketData || (
        (!bracketData.upper || Object.keys(bracketData.upper).length === 0) &&
        (!bracketData.lower || Object.keys(bracketData.lower).length === 0) &&
        (!bracketData.final || Object.keys(bracketData.final).length === 0)
    )) {
        return (
            <div className="text-center py-12 text-gray-500 bg-slate-800/10 rounded-xl border border-slate-850">
                Bracket will be generated when the tournament starts and matches are spawned.
            </div>
        );
    }

    // Identify standard tournament format
    const format = bracketData.format || 'single-elimination';

    // ----------------------------------------------------
    // ROUND ROBIN STANDINGS AGGREGATION
    // ----------------------------------------------------
    const getRoundRobinStandings = () => {
        const standings = {};
        
        // Collect all unique teams from participants
        tournament.participants.forEach(p => {
            const teamId = p._id || p;
            standings[teamId] = {
                name: p.name || `Team ${teamId}`,
                wins: 0,
                losses: 0,
                points: 0
            };
        });

        // Loop through all upper matches (which contain all Round Robin matchups)
        Object.values(bracketData.upper || {}).flat().forEach(match => {
            if (match.status === 'completed' && match.winner) {
                const winnerId = match.winner._id || match.winner;
                const teamAId = match.teamA?._id || match.teamA;
                const teamBId = match.teamB?._id || match.teamB;

                if (standings[winnerId]) {
                    standings[winnerId].wins += 1;
                    standings[winnerId].points += 3; // 3 points per win
                }

                const loserId = winnerId.toString() === teamAId.toString() ? teamBId : teamAId;
                if (loserId && standings[loserId]) {
                    standings[loserId].losses += 1;
                }
            }
        });

        return Object.values(standings).sort((a, b) => b.points - a.points);
    };

    // ----------------------------------------------------
    // ROUNDS COMPILER & FILTERING FOR TREE BRACKETS
    // ----------------------------------------------------
    const getRoundsForCurrentTab = () => {
        let activeBracketRounds = {};
        if (format === 'double-elimination') {
            if (selectedTab === 'upper') activeBracketRounds = bracketData.upper || {};
            else if (selectedTab === 'lower') activeBracketRounds = bracketData.lower || {};
            else activeBracketRounds = bracketData.final || {};
        } else {
            activeBracketRounds = bracketData.upper || {};
        }

        const sortedRoundNumbers = Object.keys(activeBracketRounds).map(Number).sort((a, b) => a - b);
        if (sortedRoundNumbers.length === 0) return { keys: [], data: {} };

        const maxRound = sortedRoundNumbers[sortedRoundNumbers.length - 1];

        // Apply Round Filter (Quarter, Semi, Final)
        let filteredKeys = sortedRoundNumbers;
        if (roundFilter === 'final') {
            filteredKeys = [maxRound];
        } else if (roundFilter === 'semi') {
            filteredKeys = sortedRoundNumbers.filter(r => r >= maxRound - 1);
        } else if (roundFilter === 'quarter') {
            filteredKeys = sortedRoundNumbers.filter(r => r >= maxRound - 2);
        }

        return {
            keys: filteredKeys,
            data: activeBracketRounds
        };
    };

    const { keys: activeRoundKeys, data: activeRoundData } = getRoundsForCurrentTab();

    // Reset zoom and offsets
    const handleReset = () => {
        setZoom(1.0);
    };

    return (
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-3 sm:p-6 shadow-2xl relative overflow-hidden">
            {/* Header Control Panel */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 border-b border-slate-800 pb-4">
                <div>
                    <h3 className="text-2xl font-display font-bold text-white flex items-center gap-2">
                        <TrendingUp className="h-6 w-6 text-indigo-400" /> Interactive Bracket Board
                    </h3>
                    <p className="text-gray-400 text-xs mt-1">
                        Format: <span className="text-indigo-400 capitalize font-medium">{format.replace('-', ' ')}</span>
                    </p>
                </div>

                {/* Navigation Controls */}
                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    {/* Format Tabs Selector for Double Elimination */}
                    {format === 'double-elimination' && (
                        <div className="bg-slate-950 p-1 rounded-lg border border-slate-800 flex text-xs">
                            <button
                                onClick={() => { setSelectedTab('upper'); setRoundFilter('all'); }}
                                className={`px-4 py-2 rounded-md font-bold transition ${selectedTab === 'upper' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/30' : 'text-gray-400 hover:text-white'}`}
                            >
                                Winners Bracket
                            </button>
                            <button
                                onClick={() => { setSelectedTab('lower'); setRoundFilter('all'); }}
                                className={`px-4 py-2 rounded-md font-bold transition ${selectedTab === 'lower' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/30' : 'text-gray-400 hover:text-white'}`}
                            >
                                Losers Bracket
                            </button>
                            <button
                                onClick={() => { setSelectedTab('final'); setRoundFilter('all'); }}
                                className={`px-4 py-2 rounded-md font-bold transition ${selectedTab === 'final' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/30' : 'text-gray-400 hover:text-white'}`}
                            >
                                Grand Final
                            </button>
                        </div>
                    )}

                    {/* Round Filters (Single / Double Elimination) */}
                    {format !== 'round-robin' && (
                        <div className="bg-slate-950 p-1 rounded-lg border border-slate-800 flex text-xs">
                            <button
                                onClick={() => setRoundFilter('all')}
                                className={`px-3 py-2 rounded-md transition font-semibold ${roundFilter === 'all' ? 'bg-slate-800 text-white' : 'text-gray-400 hover:text-white'}`}
                            >
                                All Rounds
                            </button>
                            <button
                                onClick={() => setRoundFilter('quarter')}
                                className={`px-3 py-2 rounded-md transition font-semibold ${roundFilter === 'quarter' ? 'bg-slate-800 text-white' : 'text-gray-400 hover:text-white'}`}
                            >
                                Quarters+
                            </button>
                            <button
                                onClick={() => setRoundFilter('semi')}
                                className={`px-3 py-2 rounded-md transition font-semibold ${roundFilter === 'semi' ? 'bg-slate-800 text-white' : 'text-gray-400 hover:text-white'}`}
                            >
                                Semis+
                            </button>
                            <button
                                onClick={() => setRoundFilter('final')}
                                className={`px-3 py-2 rounded-md transition font-semibold ${roundFilter === 'final' ? 'bg-slate-800 text-white' : 'text-gray-400 hover:text-white'}`}
                            >
                                Finals
                            </button>
                        </div>
                    )}

                    {/* Live indicator */}
                    <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                        </span>
                        <span className="text-gray-400 font-semibold font-mono">LIVE Updates</span>
                    </div>
                </div>
            </div>

            {/* Main Viewport */}
            {format === 'round-robin' ? (
                // ----------------------------------------------------
                // ROUND ROBIN VIEW LAYOUT
                // ----------------------------------------------------
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    {/* Standings Card */}
                    <div className="xl:col-span-1 bg-slate-950/60 p-4 sm:p-6 rounded-xl border border-slate-850">
                        <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-slate-800 pb-2">
                            <Award className="h-5 w-5 text-indigo-400" /> Live Standings
                        </h4>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-slate-800 text-gray-500 text-xs font-bold uppercase tracking-wider">
                                        <th className="py-2">Pos</th>
                                        <th className="py-2">Team</th>
                                        <th className="py-2 text-center">W</th>
                                        <th className="py-2 text-center">L</th>
                                        <th className="py-2 text-right">Pts</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800/50">
                                    {getRoundRobinStandings().map((row, index) => (
                                        <tr key={index} className="hover:bg-slate-900/30 text-gray-300">
                                            <td className="py-3 font-bold text-indigo-400">#{index + 1}</td>
                                            <td className="py-3 font-medium text-white truncate max-w-[120px]">{row.name}</td>
                                            <td className="py-3 text-center text-emerald-400 font-bold">{row.wins}</td>
                                            <td className="py-3 text-center text-rose-500">{row.losses}</td>
                                            <td className="py-3 text-right font-extrabold text-white">{row.points}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Schedule Grid */}
                    <div className="xl:col-span-2 space-y-6">
                        <div className="flex justify-between items-center bg-slate-950/40 p-4 rounded-xl border border-slate-850">
                            <h4 className="font-bold text-white flex items-center gap-2">
                                <Calendar className="h-5 w-5 text-indigo-400" /> Matchday Fixtures
                            </h4>
                            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
                                {Object.keys(bracketData.upper || {}).map(Number).sort((a, b) => a - b).map(rNum => (
                                    <button
                                        key={rNum}
                                        onClick={() => setSelectedRoundRobinRound(rNum)}
                                        className={`px-3 py-1.5 rounded-md font-bold text-xs transition flex-shrink-0
                                            ${selectedRoundRobinRound === rNum 
                                                ? 'bg-indigo-600 text-white' 
                                                : 'bg-slate-800 text-gray-400 hover:text-white'}`}
                                    >
                                        Round {rNum}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {((bracketData.upper || {})[selectedRoundRobinRound] || []).map(match => (
                                <div key={match._id} className="relative">
                                    <MatchCard 
                                        match={match} 
                                        isLast={true} 
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ) : (
                // ----------------------------------------------------
                // ELIMINATION CANVAS VIEWPORT WITH ZOOM & PAN
                // ----------------------------------------------------
                <div 
                    ref={viewportRef}
                    className="relative w-full h-[450px] sm:h-[580px] rounded-xl bg-slate-950/90 border border-slate-850 overflow-hidden cursor-grab active:cursor-grabbing select-none"
                    style={{
                        backgroundImage: 'radial-gradient(rgba(99, 102, 241, 0.1) 1.5px, transparent 1.5px)',
                        backgroundSize: '28px 28px'
                    }}
                >
                    {/* Zoom / Pan Action Floating Panel */}
                    <div className="absolute bottom-6 right-6 z-20 bg-slate-900/90 backdrop-blur-md border border-slate-800 px-3 py-2 rounded-xl flex items-center gap-3 shadow-2xl">
                        <button
                            onClick={() => setZoom(z => Math.max(z - 0.1, 0.4))}
                            title="Zoom Out"
                            className="p-1.5 rounded-md bg-slate-850 hover:bg-slate-800 text-gray-300 hover:text-white transition"
                        >
                            <ZoomOut className="h-4.5 w-4.5" />
                        </button>
                        <span className="text-xs text-gray-400 font-mono font-bold w-12 text-center select-none">
                            {Math.round(zoom * 100)}%
                        </span>
                        <button
                            onClick={() => setZoom(z => Math.min(z + 0.1, 2.0))}
                            title="Zoom In"
                            className="p-1.5 rounded-md bg-slate-850 hover:bg-slate-800 text-gray-300 hover:text-white transition"
                        >
                            <ZoomIn className="h-4.5 w-4.5" />
                        </button>
                        <div className="w-px h-5 bg-slate-800"></div>
                        <button
                            onClick={handleReset}
                            title="Reset View"
                            className="p-1.5 rounded-md bg-slate-850 hover:bg-slate-800 text-gray-300 hover:text-white transition"
                        >
                            <Maximize className="h-4.5 w-4.5" />
                        </button>
                    </div>

                    {/* Bracket Draggable Canvas */}
                    <motion.div
                        drag
                        dragMomentum={false}
                        className="absolute origin-top-left min-w-full min-h-full flex items-center p-20 justify-start"
                        style={{
                            scale: zoom
                        }}
                    >
                        <div 
                            ref={layoutRef}
                            className="relative flex gap-24 items-center min-w-max"
                        >
                            {/* Dynamic SVG Connection paths overlay */}
                            <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                                <defs>
                                    <linearGradient id="live-line-glow" x1="0%" y1="0%" x2="100%" y2="0%">
                                        <stop offset="0%" stopColor="#10b981" />
                                        <stop offset="100%" stopColor="#6366f1" />
                                    </linearGradient>
                                </defs>
                                {activeRoundKeys.map((roundKey) => {
                                    const roundMatches = activeRoundData[roundKey] || [];
                                    return roundMatches.map(match => {
                                        if (!match.nextMatchId || !coords[match._id] || !coords[match.nextMatchId]) return null;
                                        
                                        const source = coords[match._id];
                                        const target = coords[match.nextMatchId];

                                        const startX = source.left + source.width;
                                        const startY = source.top + source.height / 2;
                                        const endX = target.left;
                                        const endY = target.top + target.height / 2;

                                        // Draw a clean step connector path
                                        const midX = startX + 48;
                                        const pathData = `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${endY} L ${endX} ${endY}`;

                                        const isCompleted = match.status === 'completed';

                                        return (
                                            <g key={`path-${match._id}`}>
                                                {/* Line shadow/glow */}
                                                <motion.path
                                                    d={pathData}
                                                    fill="none"
                                                    stroke={isCompleted ? 'url(#live-line-glow)' : '#334155'}
                                                    strokeWidth={isCompleted ? 3 : 2}
                                                    strokeOpacity={isCompleted ? 0.75 : 0.4}
                                                    initial={shouldReduceMotion ? {} : { pathLength: 0 }}
                                                    animate={{ pathLength: 1 }}
                                                    transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.8, ease: 'easeOut' }}
                                                    className="transition-all duration-300"
                                                />
                                            </g>
                                        );
                                    });
                                })}

                                {/* Special Dropout drop paths for Double Elimination */}
                                {format === 'double-elimination' && selectedTab === 'upper' && (
                                    activeRoundKeys.map((roundKey) => {
                                        const roundMatches = activeRoundData[roundKey] || [];
                                        return roundMatches.map(match => {
                                            if (!match.loserNextMatchId || !coords[match._id]) return null;

                                            const source = coords[match._id];
                                            const startX = source.left + source.width;
                                            const startY = source.top + source.height / 2;

                                            // Draw drop line segment fading out rightward to represent dropping to lower bracket
                                            return (
                                                <g key={`loser-path-${match._id}`}>
                                                    <motion.path
                                                        d={`M ${startX} ${startY} L ${startX + 32} ${startY}`}
                                                        fill="none"
                                                        stroke="#ef4444"
                                                        strokeWidth={1.5}
                                                        strokeDasharray="4 4"
                                                        strokeOpacity={0.6}
                                                        initial={shouldReduceMotion ? {} : { pathLength: 0 }}
                                                        animate={{ pathLength: 1 }}
                                                        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.5, ease: 'easeOut' }}
                                                    />
                                                    <text
                                                        x={startX + 36}
                                                        y={startY + 3}
                                                        fill="#ef4444"
                                                        fontSize="8"
                                                        fontWeight="bold"
                                                        fillOpacity="0.8"
                                                    >
                                                        DROPS
                                                    </text>
                                                </g>
                                            );
                                        });
                                    })
                                )}
                            </svg>

                            {/* Render Match Columns round by round */}
                            {activeRoundKeys.map((roundKey, rIndex) => (
                                <div 
                                    key={`round-${roundKey}`} 
                                    className="flex flex-col justify-around h-full gap-12 flex-shrink-0"
                                    style={{
                                        minHeight: '420px'
                                    }}
                                >
                                    <div className="text-center mb-2">
                                        <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest bg-slate-950/80 border border-slate-850 px-3 py-1 rounded-full inline-block">
                                            {roundKey === activeRoundKeys[activeRoundKeys.length - 1] 
                                                ? (selectedTab === 'final' ? 'Grand Final' : 'Finals')
                                                : roundKey === activeRoundKeys[activeRoundKeys.length - 2]
                                                    ? 'Semifinals'
                                                    : roundKey === activeRoundKeys[activeRoundKeys.length - 3]
                                                        ? 'Quarterfinals'
                                                        : `Round ${roundKey}`}
                                        </h4>
                                    </div>

                                    <div className="flex flex-col justify-around flex-grow">
                                        {(activeRoundData[roundKey] || []).map((match) => (
                                            <MatchCard
                                                key={match._id}
                                                match={match}
                                                isLast={rIndex === activeRoundKeys.length - 1}
                                                cardRef={el => cardRefs.current[match._id] = el}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                </div>
            )}
        </div>
    );
};

export default BracketView;
