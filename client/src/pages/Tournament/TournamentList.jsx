import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Calendar, Users, Trophy, ArrowRight, Trash2, Gamepad2, Clock } from 'lucide-react';
import SEO from '../../components/SEO';

const statusConfig = {
    open:     { label: 'Open',     bg: 'bg-emerald-500/20', text: 'text-emerald-400', dot: 'bg-emerald-400' },
    upcoming: { label: 'Upcoming', bg: 'bg-blue-500/20',    text: 'text-blue-400',    dot: 'bg-blue-400'    },
    ongoing:  { label: 'Live',     bg: 'bg-amber-500/20',   text: 'text-amber-400',   dot: 'bg-amber-400'   },
    completed:{ label: 'Ended',    bg: 'bg-gray-700/50',    text: 'text-gray-400',    dot: 'bg-gray-500'    },
};

const TournamentCard = ({ tournament, isAdmin, onDelete }) => {
    const status = statusConfig[tournament.status] || statusConfig.upcoming;
    const gameIcon = tournament.game?.icon;
    const gameName = tournament.game?.name || 'Unknown Game';
    const prizeValue = tournament.basePrizePool ?? tournament.prizePool;
    const prizePool = prizeValue ? `₹${Number(prizeValue).toLocaleString('en-IN')}` : 'Free';
    const startDate = new Date(tournament.startDate);
    const endDate = tournament.endDate ? new Date(tournament.endDate) : null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -4 }}
            transition={{ duration: 0.25 }}
            className="rounded-2xl overflow-hidden border border-slate-700/60 bg-slate-900/80 flex flex-col group w-full max-w-full"
            style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.4)' }}
        >
            {/* ── Banner image ── */}
            <div className="relative w-full h-40 bg-slate-800 overflow-hidden flex-shrink-0">
                {gameIcon ? (
                    <img
                        src={gameIcon}
                        alt={gameName}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-900/60 to-purple-900/60">
                        <Gamepad2 className="h-14 w-14 text-indigo-500/40" />
                    </div>
                )}
                {/* Gradient overlay so text is readable */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/30 to-transparent" />

                {/* Status badge top-left */}
                <div className="absolute top-3 left-3">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${status.bg} ${status.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${status.dot} ${tournament.status === 'ongoing' ? 'animate-pulse' : ''}`} />
                        {status.label}
                    </span>
                </div>

                {/* Admin delete top-right */}
                {isAdmin && (
                    <button
                        onClick={(e) => onDelete(e, tournament._id)}
                        className="absolute top-3 right-3 p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/50 text-red-400 transition-colors"
                        title="Delete Tournament"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            {/* ── Card body ── */}
            <div className="flex flex-col flex-1 p-4 sm:p-5 min-w-0">
                {/* Game name label */}
                <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400 mb-1 truncate">{gameName}</p>

                {/* Tournament name */}
                <h3 className="text-lg font-display font-bold text-white leading-tight mb-1 group-hover:text-indigo-300 transition-colors break-words line-clamp-1">
                    {tournament.name}
                </h3>

                {/* Description */}
                {tournament.description && (
                    <p className="text-gray-500 text-xs mb-4 break-words line-clamp-2 leading-relaxed">{tournament.description}</p>
                )}

                {/* Stats rows — reference layout style */}
                <div className="space-y-2 mb-5 mt-auto">
                    <div className="flex justify-between items-center text-sm border-b border-slate-800 pb-2 gap-2">
                        <span className="text-gray-500 flex items-center gap-1.5 shrink-0"><Calendar className="h-3.5 w-3.5" /> Start – End</span>
                        <span className="text-white font-semibold text-xs truncate text-right">
                            {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            {endDate ? ` – ${endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : `, ${startDate.getFullYear()}`}
                        </span>
                    </div>
                    <div className="flex justify-between items-center text-sm border-b border-slate-800 pb-2 gap-2">
                        <span className="text-gray-500 flex items-center gap-1.5 shrink-0"><Trophy className="h-3.5 w-3.5" /> Prize Pool</span>
                        <span className="text-white font-bold truncate text-right">{prizePool}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm gap-2">
                        <span className="text-gray-500 flex items-center gap-1.5 shrink-0"><Users className="h-3.5 w-3.5" /> Participants</span>
                        <span className="text-white font-semibold truncate text-right">
                            {tournament.participants?.length ?? 0}
                            <span className="text-gray-600"> / {tournament.maxParticipants}</span>
                        </span>
                    </div>
                </div>

                {/* CTA button */}
                <Link
                    to={`/tournaments/${tournament._id}`}
                    className="w-full btn-primary py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 mt-1 truncate"
                >
                    View Details <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
            </div>
        </motion.div>
    );
};

const TournamentList = () => {
    const [tournaments, setTournaments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        const fetchTournaments = async () => {
            try {
                const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/tournaments`);
                const data = await response.json();
                setTournaments(data);
            } catch (error) {
                console.error('Error fetching tournaments:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchTournaments();
    }, []);

    const user = JSON.parse(localStorage.getItem('user'));
    const isOrganizer = user && (user.role === 'organizer' || user.role === 'admin');
    const isAdmin = user && user.role === 'admin';

    const handleDeleteTournament = async (e, tournamentId) => {
        e.preventDefault();
        e.stopPropagation();
        if (!window.confirm('Are you sure you want to permanently delete this tournament?')) return;
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/admin/tournaments/${tournamentId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
            });
            if (response.ok) {
                setTournaments(t => t.filter(x => x._id !== tournamentId));
            }
        } catch (err) {
            console.error(err);
        }
    };

    const filters = ['all', 'open', 'upcoming', 'ongoing', 'completed'];
    const filtered = filter === 'all' ? tournaments : tournaments.filter(t => t.status === filter);

    return (
        <>
            <SEO 
                title="Esports Tournaments"
                description="Explore and join live esports tournaments on Cortex Clash. Compete against top players, follow dynamic brackets, and win prizes."
                keywords="esports tournaments, gaming brackets, ELO matches, live tournaments, Apex Legends, Valorant, League of Legends, tournament creator, Cortex Clash"
            />
            <div className="pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen w-full max-w-full overflow-x-hidden">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-display font-bold text-white">Tournaments</h1>
                        <p className="text-gray-400 text-sm mt-1">
                            Compete in the highest level esports events, track live match brackets, and build your gaming career.
                        </p>
                    </div>
                    {isOrganizer && (
                        <Link to="/tournaments/create" className="btn-primary px-6 py-2.5 rounded-xl font-bold text-white shadow-lg shadow-indigo-500/20 flex items-center gap-2 whitespace-nowrap">
                            <Trophy className="h-4 w-4" /> Create Tournament
                        </Link>
                    )}
                </div>

                {/* Static SEO-visible Platform Information */}
                <div className="hidden sr-only">
                    <h2>Cortex Clash Esports Platform</h2>
                    <p>
                        Cortex Clash is an advanced AI-powered esports matchmaking and tournament administration hub. Compete in community, regional, and national brackets. Get instant ELO adjustments and track match analytics in real time.
                    </p>
                </div>

                {/* Filter tabs */}
                <div className="flex gap-1 mb-8 bg-slate-900/60 border border-slate-800 rounded-xl p-1 w-full max-w-full overflow-x-auto flex-nowrap shrink-0">
                    {filters.map(f => (
                        <button key={f} onClick={() => setFilter(f)} disabled={loading}
                            className={`px-4 py-1.5 rounded-lg text-sm font-semibold capitalize transition-all whitespace-nowrap ${
                                filter === f
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                                    : 'text-gray-400 hover:text-white'
                            }`}>
                            {f === 'all' ? `All (${loading ? '...' : tournaments.length})` : f}
                        </button>
                    ))}
                </div>

                {/* Main Content Area */}
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-24 gap-4">
                        <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        <p className="text-gray-400 text-sm">Loading tournament lobby...</p>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="text-center py-20 border border-dashed border-slate-850 rounded-3xl p-8 bg-slate-900/10">
                        <Gamepad2 className="h-16 w-16 text-slate-700 mx-auto mb-4" />
                        <h3 className="text-gray-300 font-display font-bold text-lg">No Tournaments Listed</h3>
                        <p className="text-gray-500 text-sm mt-2 max-w-md mx-auto leading-relaxed">
                            {filter !== 'all' 
                                ? `There are currently no active '${filter}' events. Check back soon for registrations or explore other gaming brackets.` 
                                : 'Our competitive tournament queue is currently open. Build team hubs, register player profiles, or create a custom tournament to kickstart the competition.'}
                        </p>
                        {isOrganizer ? (
                            <Link to="/tournaments/create" className="inline-flex items-center gap-2 mt-6 btn-primary px-6 py-2.5 rounded-xl font-bold text-sm">
                                <Trophy className="h-4 w-4" /> Create Tournament
                            </Link>
                        ) : (
                            <div className="mt-6 text-xs text-indigo-400 font-semibold uppercase tracking-wider">
                                Check back soon for new brackets and events!
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {filtered.map(tournament => (
                            <TournamentCard
                                key={tournament._id}
                                tournament={tournament}
                                isAdmin={isAdmin}
                                onDelete={handleDeleteTournament}
                            />
                        ))}
                    </div>
                )}
            </div>
        </>
    );
};

export default TournamentList;
