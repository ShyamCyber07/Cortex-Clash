import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Bell, Trophy, Gamepad2, CheckCircle2, Users, Award, Info, Check } from 'lucide-react';
import { motion, AnimatePresence, useAnimation, useReducedMotion } from 'framer-motion';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';

const NotificationDropdown = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const dropdownRef = useRef(null);
    const socket = useSocket();
    const { user } = useAuth();
    const navigate = useNavigate();
    const bellControls = useAnimation();
    const shouldReduceMotion = useReducedMotion();

    useEffect(() => {
        if (unreadCount > 0 && !shouldReduceMotion) {
            bellControls.start({
                rotate: [0, -15, 12, -10, 8, -4, 0],
                transition: { duration: 0.5 }
            });
        }
    }, [unreadCount, bellControls, shouldReduceMotion]);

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
                const data = await res.ok ? await res.json() : [];
                setNotifications(data.slice(0, 5)); // Keep only latest 5 for dropdown
            }
        } catch (error) {
            console.error('Error fetching notifications:', error);
        }
    };

    const fetchUnreadCount = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!user?._id || !token) return;

            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications/unread-count`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                const data = await res.json();
                setUnreadCount(data.count);
            }
        } catch (error) {
            console.error('Error fetching unread count:', error);
        }
    };

    useEffect(() => {
        if (!user) return;
        
        fetchNotifications();
        fetchUnreadCount();

        if (socket) {
            const handleNewNotification = (notification) => {
                // Prepend new notification and slice to latest 5
                setNotifications(prev => [notification, ...prev].slice(0, 5));
                setUnreadCount(prev => prev + 1);
            };

            socket.on('new_notification', handleNewNotification);
            return () => {
                socket.off('new_notification', handleNewNotification);
            };
        }
    }, [socket, user?._id]);

    // Handle clicks outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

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
                setUnreadCount(0);
            }
        } catch (error) {
            console.error('Error marking notifications read:', error);
        }
    };

    const handleNotificationClick = async (notif) => {
        setIsOpen(false);
        if (!notif.read && notif._id) {
            try {
                const token = localStorage.getItem('token');
                if (!user?._id || !token) return;
                await fetch(`${import.meta.env.VITE_API_URL}/api/v1/notifications/${notif._id}/read`, {
                    method: 'PUT',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                
                // Update local state
                setNotifications(prev => prev.map(n => n._id === notif._id ? { ...n, read: true } : n));
                setUnreadCount(prev => Math.max(0, prev - 1));
            } catch (error) {
                console.error('Error marking single notification read:', error);
            }
        }

        // Context-aware navigation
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
                return <Trophy className="h-4 w-4 text-amber-400" />;
            case 'match_started':
                return <Gamepad2 className="h-4 w-4 text-indigo-400" />;
            case 'match_completed':
                return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
            case 'participant_joined':
                return <Users className="h-4 w-4 text-cyan-400" />;
            case 'achievement_unlocked':
                return <Award className="h-4 w-4 text-purple-400" />;
            default:
                return <Info className="h-4 w-4 text-blue-400" />;
        }
    };

    const formatTime = (dateStr) => {
        const date = new Date(dateStr);
        const seconds = Math.floor((new Date() - date) / 1000);
        
        let interval = Math.floor(seconds / 31536000);
        if (interval >= 1) return `${interval}y ago`;
        interval = Math.floor(seconds / 2592000);
        if (interval >= 1) return `${interval}mo ago`;
        interval = Math.floor(seconds / 86400);
        if (interval >= 1) return `${interval}d ago`;
        interval = Math.floor(seconds / 3600);
        if (interval >= 1) return `${interval}h ago`;
        interval = Math.floor(seconds / 60);
        if (interval >= 1) return `${interval}m ago`;
        return 'just now';
    };

    if (!user) return null;

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 text-gray-300 hover:text-indigo-400 transition-colors rounded-xl bg-slate-800/40 hover:bg-slate-800/80 border border-slate-750 flex items-center justify-center cursor-pointer"
            >
                <motion.div animate={bellControls} className="flex items-center justify-center">
                    <Bell className="h-5 w-5" />
                </motion.div>
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-indigo-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center px-1 animate-pulse shadow-md shadow-indigo-500/20">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 15, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 15, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-3 w-80 sm:w-96 max-w-[calc(100vw-32px)] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden"
                    >
                        {/* Header */}
                        <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/50">
                            <span className="font-bold text-sm text-white">Notifications</span>
                            {unreadCount > 0 && (
                                <button
                                    onClick={handleMarkAllRead}
                                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 transition-colors"
                                >
                                    <Check className="h-3.5 w-3.5" /> Mark all read
                                </button>
                            )}
                        </div>

                        {/* List */}
                        <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/50 custom-scrollbar">
                            {notifications.length > 0 ? (
                                notifications.map((notif, index) => (
                                    <div
                                        key={notif._id || index}
                                        onClick={() => handleNotificationClick(notif)}
                                        className={`p-3.5 flex gap-3 cursor-pointer transition-colors ${
                                            notif.read 
                                                ? 'hover:bg-slate-800/30' 
                                                : 'bg-indigo-600/5 hover:bg-indigo-600/10 border-l-2 border-indigo-500'
                                        }`}
                                    >
                                        <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                                            notif.read ? 'bg-slate-800/60 border border-slate-700/30' : 'bg-indigo-500/10 border border-indigo-500/25'
                                        }`}>
                                            {getIcon(notif.type)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-start gap-1">
                                                <p className={`text-xs truncate leading-normal ${
                                                    notif.read ? 'text-gray-300 font-medium' : 'text-white font-bold'
                                                }`}>
                                                    {notif.title}
                                                </p>
                                                <span className="text-[10px] text-gray-500 shrink-0 font-medium mt-0.5">
                                                    {formatTime(notif.createdAt)}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-gray-400 mt-1 line-clamp-2 leading-relaxed">
                                                {notif.message}
                                            </p>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="p-8 text-center text-gray-500 text-xs font-medium bg-slate-900/50">
                                    No new notifications
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <Link
                            to="/notifications"
                            onClick={() => setIsOpen(false)}
                            className="block p-3.5 bg-slate-950/60 border-t border-slate-800 text-center text-xs font-bold text-indigo-400 hover:text-indigo-300 hover:bg-slate-950/90 transition-all"
                        >
                            View All Notifications
                        </Link>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default NotificationDropdown;
