import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Trophy, Gamepad2, CheckCircle2, Users, Award, Info, Check, Trash2, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';

const NotificationHistory = () => {
    const { user } = useAuth();
    const socket = useSocket();
    const navigate = useNavigate();
    
    const [notifications, setNotifications] = useState([]);
    const [filter, setFilter] = useState('all');
    const [isLoading, setIsLoading] = useState(true);

    const fetchNotifications = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!user?._id || !token) return;

            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                const data = await res.json();
                setNotifications(data);
            }
        } catch (error) {
            console.error('Failed to fetch notification history:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (!user) {
            navigate('/login');
            return;
        }

        fetchNotifications();

        if (socket) {
            const handleNewNotification = (notification) => {
                setNotifications(prev => [notification, ...prev]);
            };

            socket.on('new_notification', handleNewNotification);
            return () => {
                socket.off('new_notification', handleNewNotification);
            };
        }
    }, [socket, user?._id, navigate]);

    const handleMarkAllRead = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!user?._id || !token) return;
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications/read`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                setNotifications(prev => prev.map(n => ({ ...n, read: true })));
            }
        } catch (error) {
            console.error('Failed to mark all as read:', error);
        }
    };

    const handleMarkRead = async (id) => {
        try {
            const token = localStorage.getItem('token');
            if (!user?._id || !token) return;
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications/${id}/read`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                setNotifications(prev => prev.map(n => n._id === id ? { ...n, read: true } : n));
            }
        } catch (error) {
            console.error('Failed to mark notification read:', error);
        }
    };

    const handleActionClick = (notif) => {
        // Mark read first if unread
        if (!notif.read && notif._id) {
            handleMarkRead(notif._id);
        }

        // Navigate
        if (notif.type === 'tournament_created' || notif.type === 'participant_joined') {
            navigate(`/tournaments/${notif.relatedId || ''}`);
        } else if (notif.type === 'match_started' || notif.type === 'match_completed') {
            navigate('/dashboard');
        } else if (notif.type === 'achievement_unlocked') {
            navigate('/dashboard');
        } else {
            navigate('/dashboard');
        }
    };

    const getIcon = (type) => {
        switch (type) {
            case 'tournament_created':
                return <Trophy className="h-5 w-5 text-amber-400" />;
            case 'match_started':
                return <Gamepad2 className="h-5 w-5 text-indigo-400" />;
            case 'match_completed':
                return <CheckCircle2 className="h-5 w-5 text-emerald-400" />;
            case 'participant_joined':
                return <Users className="h-5 w-5 text-cyan-400" />;
            case 'achievement_unlocked':
                return <Award className="h-5 w-5 text-purple-400" />;
            default:
                return <Info className="h-5 w-5 text-blue-400" />;
        }
    };

    const getFilterLabel = (type) => {
        switch (type) {
            case 'tournament_created':
            case 'participant_joined':
                return 'Tournaments';
            case 'match_started':
            case 'match_completed':
                return 'Matches';
            case 'achievement_unlocked':
                return 'Achievements';
            default:
                return 'Info';
        }
    };

    const filteredNotifications = notifications.filter(n => {
        if (filter === 'all') return true;
        if (filter === 'tournaments') {
            return n.type === 'tournament_created' || n.type === 'participant_joined';
        }
        if (filter === 'matches') {
            return n.type === 'match_started' || n.type === 'match_completed';
        }
        if (filter === 'achievements') {
            return n.type === 'achievement_unlocked';
        }
        return false;
    });

    const unreadCount = notifications.filter(n => !n.read).length;

    const formatDateTime = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <div className="min-h-screen bg-slate-950 text-gray-100 pt-28 pb-16 px-4 sm:px-6 lg:px-8">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight">
                                Activity Feed
                            </h1>
                            {unreadCount > 0 && (
                                <span className="bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 font-bold px-3 py-1 rounded-full text-xs flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/5">
                                    <Bell className="h-3 w-3 animate-bounce" /> {unreadCount} unread
                                </span>
                            )}
                        </div>
                        <p className="text-gray-400 text-sm mt-1">
                            Browse and manage tournament broadcasts, matchmaking starts, and updates.
                        </p>
                    </div>

                    {unreadCount > 0 && (
                        <button
                            onClick={handleMarkAllRead}
                            className="flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/20 transition-all transform hover:-translate-y-0.5"
                        >
                            <Check className="h-4 w-4" /> Mark All as Read
                        </button>
                    )}
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-800/80 pb-4">
                    {['all', 'tournaments', 'matches', 'achievements'].map((type) => (
                        <button
                            key={type}
                            onClick={() => setFilter(type)}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                filter === type
                                    ? 'bg-indigo-600/15 border-indigo-500/50 text-indigo-400 shadow-md shadow-indigo-500/5'
                                    : 'bg-slate-900 border-slate-800 text-gray-400 hover:text-white hover:border-slate-700'
                            }`}
                        >
                            {type.charAt(0).toUpperCase() + type.slice(1)}
                        </button>
                    ))}
                </div>

                {/* Loading state */}
                {isLoading ? (
                    <div className="flex justify-center items-center py-20">
                        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                ) : (
                    /* Notifications List */
                    <div className="space-y-3">
                        <AnimatePresence initial={false}>
                            {filteredNotifications.length > 0 ? (
                                filteredNotifications.map((notif, idx) => (
                                    <motion.div
                                        key={notif._id || idx}
                                        initial={{ opacity: 0, y: 15 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, x: -50 }}
                                        transition={{ duration: 0.2 }}
                                        className={`relative group p-4 sm:p-5 rounded-2xl border transition-all flex flex-col sm:flex-row gap-4 items-start justify-between ${
                                            notif.read
                                                ? 'bg-slate-900/40 border-slate-900 hover:bg-slate-900/60 hover:border-slate-800 text-gray-300'
                                                : 'bg-indigo-600/5 border-indigo-500/20 hover:bg-indigo-600/10 hover:border-indigo-500/35 text-white'
                                        }`}
                                    >
                                        <div className="flex gap-4 flex-1 min-w-0">
                                            {/* Icon block */}
                                            <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${
                                                notif.read ? 'bg-slate-800/80 border border-slate-700/40' : 'bg-indigo-500/10 border border-indigo-500/30'
                                            }`}>
                                                {getIcon(notif.type)}
                                            </div>

                                            {/* Text block */}
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2.5">
                                                    <h3 className={`text-sm sm:text-base leading-snug truncate ${
                                                        notif.read ? 'text-gray-200 font-semibold' : 'text-white font-extrabold'
                                                    }`}>
                                                        {notif.title}
                                                    </h3>
                                                    {!notif.read && (
                                                        <span className="w-2 h-2 rounded-full bg-indigo-500 shadow-md shadow-indigo-500/50 flex-shrink-0 animate-ping"></span>
                                                    )}
                                                </div>
                                                <p className="text-xs sm:text-sm text-gray-400 mt-1.5 leading-relaxed">
                                                    {notif.message}
                                                </p>
                                                
                                                <div className="flex items-center gap-3 mt-3 text-[10px] text-gray-500 font-semibold uppercase tracking-wider">
                                                    <span className="flex items-center gap-1">
                                                        <Calendar className="h-3.5 w-3.5" />
                                                        {formatDateTime(notif.createdAt)}
                                                    </span>
                                                    <span>•</span>
                                                    <span className={`px-2 py-0.5 rounded border ${
                                                        notif.read ? 'border-slate-800 text-gray-500' : 'border-indigo-500/20 text-indigo-400'
                                                    }`}>
                                                        {getFilterLabel(notif.type)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Actions block */}
                                        <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto shrink-0 gap-2 border-t border-slate-800/50 sm:border-t-0 pt-3 sm:pt-0 mt-3 sm:mt-0">
                                            {notif.relatedId && (
                                                <button
                                                    onClick={() => handleActionClick(notif)}
                                                    className="px-4 py-1.5 text-xs font-bold text-indigo-400 hover:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 rounded-xl border border-indigo-500/20 transition-all uppercase tracking-wider"
                                                >
                                                    View Details
                                                </button>
                                            )}
                                            {!notif.read && (
                                                <button
                                                    onClick={() => handleMarkRead(notif._id)}
                                                    title="Mark as Read"
                                                    className="p-1.5 text-gray-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center sm:opacity-0 sm:group-hover:opacity-100"
                                                >
                                                    <Check className="h-4 w-4" />
                                                </button>
                                            )}
                                        </div>
                                    </motion.div>
                                ))
                            ) : (
                                <div className="text-center py-20 bg-slate-900/20 border border-slate-900 rounded-3xl p-8">
                                    <Bell className="h-10 w-10 text-gray-600 mx-auto mb-4" />
                                    <h3 className="text-gray-400 font-bold text-sm">No Notifications Found</h3>
                                    <p className="text-gray-500 text-xs mt-1">
                                        There are no notifications matching the selected filter.
                                    </p>
                                </div>
                            )}
                        </AnimatePresence>
                    </div>
                )}
            </div>
        </div>
    );
};

export default NotificationHistory;
