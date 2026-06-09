import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Users, Calendar, Shield, Swords, Play } from 'lucide-react';
import BracketView from '../../components/Tournament/BracketView';

const TournamentDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [tournament, setTournament] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);

    const user = JSON.parse(localStorage.getItem('user'));
    const isOrganizer = user && (user.role === 'organizer' || user.role === 'admin');

    
    const isRegistered = tournament?.participants.includes(user?._id);

    const fetchTournament = async () => {
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/tournaments/${id}`);
            const data = await response.json();
            setTournament(data);
        } catch (error) {
            console.error('Error fetching tournament:', error);
        } finally {
            setLoading(false);
            setActionLoading(false);
        }
    };

    useEffect(() => {
        fetchTournament();
    }, [id]);

    const handleRegister = async () => {
        if (!user) return navigate('/login');

        setActionLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/tournaments/${id}/register`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (response.ok) {
                fetchTournament(); 
            } else {
                const data = await response.json();
                alert(data.message);
            }
        } catch (error) {
            console.error('Error registering:', error);
        } finally {
            setActionLoading(false);
        }
    };

    const handleStartTournament = async () => {
        if (!window.confirm('Are you sure you want to start the tournament? This will generate matches.')) return;

        setActionLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/tournaments/${id}/start`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (response.ok) {
                fetchTournament();
            } else {
                const data = await response.json();
                alert(data.message);
            }
        } catch (error) {
            console.error('Error starting tournament:', error);
        } finally {
            setActionLoading(false);
        }
    };

    const submitMatchResult = async (matchId) => {
        const winnerId = window.prompt('Enter Winner Team ID (Must be Team A or Team B):');
        if (!winnerId) return;

        setActionLoading(true);
        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/matches/${matchId}/result`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ winnerId })
            });

            if (response.ok) {
                fetchTournament();
            } else {
                const data = await response.json();
                alert(data.message || 'Error submitting result');
            }
        } catch (error) {
            console.error('Error submitting result:', error);
            alert('Error submitting result');
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) return <div className="text-center text-white pt-24">Loading details...</div>;
    if (!tournament) return <div className="text-center text-white pt-24">Tournament not found</div>;

    return (
        <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card overflow-hidden"
            >
                <div className="relative min-h-[12rem] py-6 px-6 sm:px-8 bg-gradient-to-r from-indigo-900 to-purple-900 overflow-hidden flex items-end">
                    {tournament.game?.banner && (
                        <div className="absolute inset-0 z-0">
                            <img src={tournament.game.banner} alt="" className="w-full h-full object-cover opacity-40 blur-sm" />
                        </div>
                    )}
                    <div className="absolute inset-0 bg-black/30 z-10"></div>
                    <div className="relative z-20 w-full">
                        <h1 className="text-2xl sm:text-4xl font-display font-bold text-white mb-2 break-words leading-tight">{tournament.name}</h1>
                        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-x-6 gap-y-2 text-gray-300 text-xs sm:text-sm">
                            <span className="flex items-center gap-1.5">
                                <Calendar className="h-4 w-4 text-indigo-400 shrink-0" />
                                <span><strong>Reg:</strong> {new Date(tournament.registrationOpenDate || tournament.createdAt).toLocaleDateString()} – {new Date(tournament.registrationCloseDate || tournament.startDate).toLocaleDateString()}</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Swords className="h-4 w-4 text-indigo-400 shrink-0" />
                                <span><strong>Matches:</strong> {new Date(tournament.startDate).toLocaleDateString()} – {new Date(tournament.endDate).toLocaleDateString()}</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                                {tournament.game?.icon ? (
                                    <img src={tournament.game.icon} alt="" className="w-4 h-4 rounded-full object-cover shrink-0" />
                                ) : (
                                    <Shield className="h-4 w-4 text-indigo-400 shrink-0" />
                                )}
                                <span>{tournament.game?.name || 'Unknown Game'} ({tournament.matchFormat})</span>
                            </span>
                        </div>
                    </div>
                </div>

                <div className="p-8">
                    <div className="flex flex-col md:flex-row gap-8">
                        <div className="flex-1">
                            <div className="prose prose-invert max-w-none">
                                <h3 className="text-xl font-bold text-white mb-4">About this Tournament</h3>
                                <p className="text-gray-400 mb-6">{tournament.description}</p>

                                <h3 className="text-xl font-bold text-white mb-4">Rules</h3>
                                <div className="bg-slate-900/50 p-4 rounded-lg text-gray-400 text-sm whitespace-pre-wrap">
                                    {tournament.rules || 'No specific rules provided.'}
                                </div>
                            </div>
                        </div>

                        <div className="w-full md:w-80 space-y-6">
                            <div className="bg-slate-800/50 rounded-lg p-6 border border-slate-700">
                                <h4 className="text-white font-bold mb-4 flex items-center gap-2">
                                    <Users className="h-5 w-5 text-indigo-400" /> Participants
                                </h4>
                                <div className="text-3xl font-bold text-white mb-1">
                                    {tournament.participants.length} <span className="text-lg text-gray-500 font-normal">/ {tournament.maxParticipants}</span>
                                </div>
                                <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden mb-6">
                                    <div
                                        className="bg-indigo-500 h-full transition-all duration-1000"
                                        style={{ width: `${(tournament.participants.length / tournament.maxParticipants) * 100}%` }}
                                    ></div>
                                </div>

                                {}
                                {tournament.status === 'open' ? (
                                    <>
                                        {isOrganizer ? (
                                            <button
                                                onClick={handleStartTournament}
                                                disabled={actionLoading}
                                                className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2"
                                            >
                                                {actionLoading ? 'Starting...' : <><Play className="h-4 w-4" /> Start Tournament</>}
                                            </button>
                                        ) : (
                                            <button
                                                onClick={handleRegister}
                                                disabled={isRegistered || actionLoading || tournament.participants.length >= tournament.maxParticipants}
                                                className={`w-full py-3 rounded-lg font-bold text-white transition-all
                                                    ${isRegistered
                                                        ? 'bg-emerald-600 cursor-default'
                                                        : 'btn-primary hover:scale-[1.02] active:scale-[0.98]'}`}
                                            >
                                                {isRegistered ? 'Registered ✅' : 'Register Now'}
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <div className="text-center py-3 bg-slate-700/50 rounded-lg text-gray-300 font-medium border border-slate-600">
                                        Tournament is {tournament.status}
                                    </div>
                                )}
                            </div>

                            {}
                            <div className="bg-slate-800/50 rounded-lg p-6 border border-slate-700">
                                <h4 className="text-white font-bold mb-4">Confirmed Players</h4>
                                {}
                                <div className="text-sm text-gray-400">
                                    {tournament.participants.length > 0 ? 'Participants hidden for privacy' : 'No players yet'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Matches Section */}
                    {tournament.matches && tournament.matches.length > 0 && (
                        <div className="mt-12 border-t border-slate-700 pt-8">
                            <h3 className="text-2xl font-bold text-white mb-6">Generated Matches</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                                {tournament.matches.map(match => (
                                    <div key={match._id} className="bg-slate-800/50 rounded-lg p-6 border border-slate-700">
                                        <div className="flex justify-between items-center mb-4">
                                            <div className="text-lg font-bold text-white">
                                                Team {match.teamA?.name || match.teamA || 'A'} vs Team {match.teamB?.name || match.teamB || 'B'}
                                            </div>
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${match.status === 'completed' ? 'bg-emerald-900 text-emerald-300' : 'bg-amber-900 text-amber-300'}`}>
                                                {match.status?.toUpperCase() || 'PENDING'}
                                            </span>
                                        </div>
                                        <div className="text-xs text-gray-500 mb-4 whitespace-nowrap overflow-auto flex flex-col gap-1">
                                           <span>Team A ID: {match.teamA?._id || match.teamA}</span>
                                           <span>Team B ID: {match.teamB?._id || match.teamB}</span>
                                        </div>

                                        {match.status !== 'completed' && isOrganizer && (
                                            <button
                                                onClick={() => submitMatchResult(match._id)}
                                                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded font-medium transition"
                                            >
                                                Submit Result
                                            </button>
                                        )}
                                        {match.status === 'completed' && match.winner && (
                                            <div className="w-full bg-slate-700/50 text-emerald-400 py-2 rounded font-medium text-center border border-slate-600">
                                                Winner: {match.winner?.name || match.winner}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Bracket View */}
                    {(tournament.status === 'ongoing' || tournament.status === 'completed') && (
                        <div className="mt-12 border-t border-slate-700 pt-8">
                            <BracketView tournament={tournament} />
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
};

export default TournamentDetails;
