import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Trophy, Menu, X, User, LogOut, LayoutDashboard, Shield } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

const Navbar = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [hidden, setHidden] = useState(false);
    const lastScrollY = useRef(0);
    const menuRef = useRef(null);
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Auto-hide on scroll down, reveal on scroll up
    useEffect(() => {
        const handleScroll = () => {
            const currentY = window.scrollY;
            if (currentY < 60) {
                setHidden(false);
            } else if (currentY > lastScrollY.current + 8) {
                setHidden(true);
                setIsOpen(false);
            } else if (currentY < lastScrollY.current - 8) {
                setHidden(false);
            }
            lastScrollY.current = currentY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Close mobile menu on route change
    useEffect(() => {
        setIsOpen(false);
    }, [location.pathname]);

    // Close mobile menu when tapping outside
    useEffect(() => {
        if (!isOpen) return;
        const handleClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, [isOpen]);

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <nav
            ref={menuRef}
            className="fixed w-full z-50 glass-nav"
            style={{
                transform: hidden ? 'translateY(-100%)' : 'translateY(0)',
                transition: 'transform 0.3s ease',
            }}
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-20">
                    {/* Logo */}
                    <Link to="/" className="flex-shrink-0 flex items-center gap-2 group">
                        <div className="relative">
                            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-200"></div>
                            <Trophy className="relative h-8 w-8 text-indigo-400 group-hover:text-indigo-300 transition-colors" />
                        </div>
                        <span className="font-display font-bold text-2xl tracking-wider text-white">
                            CORTEX<span className="text-indigo-500">CLASH</span>
                        </span>
                    </Link>

                    {/* Desktop nav links */}
                    <div className="hidden md:flex ml-10 items-baseline space-x-8">
                        <Link to="/" className="text-gray-300 hover:text-indigo-400 px-3 py-2 rounded-md font-medium transition-colors">Home</Link>
                        <Link to="/tournaments" className="text-gray-300 hover:text-indigo-400 px-3 py-2 rounded-md font-medium transition-colors">Tournaments</Link>
                        <Link to="/team" className="text-gray-300 hover:text-indigo-400 px-3 py-2 rounded-md font-medium transition-colors">Team</Link>
                        <Link to="/rankings" className="text-gray-300 hover:text-indigo-400 px-3 py-2 rounded-md font-medium transition-colors">Rankings</Link>
                        <Link to="/analytics" className="text-gray-300 hover:text-indigo-400 px-3 py-2 rounded-md font-medium transition-colors">Analytics</Link>
                    </div>

                    {/* Desktop right side */}
                    <div className="hidden md:flex items-center gap-4">
                        {user ? (
                            <>
                                <div className="flex items-center gap-3 mr-2">
                                    <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-500/50 flex items-center justify-center text-indigo-400">
                                        {user.avatar
                                            ? <img src={user.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                                            : <User className="h-5 w-5" />}
                                    </div>
                                    <span className="text-gray-300 font-medium">{user.username}</span>
                                </div>
                                <Link to="/dashboard" className="text-gray-300 hover:text-white font-medium transition-colors flex items-center gap-2">
                                    <LayoutDashboard className="h-4 w-4" /> Dashboard
                                </Link>
                                {user.role === 'admin' && (
                                    <Link to="/admin" className="text-indigo-400 hover:text-white font-medium transition-colors flex items-center gap-2">
                                        <Shield className="h-4 w-4" /> Admin
                                    </Link>
                                )}
                                <button
                                    onClick={handleLogout}
                                    className="px-4 py-2 rounded-lg font-bold bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-400 flex items-center gap-2 transition-all"
                                >
                                    <LogOut className="h-4 w-4" /> Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="text-gray-300 hover:text-white font-medium transition-colors">Log In</Link>
                                <Link to="/signup" className="btn-primary px-6 py-2 rounded-lg font-bold shadow-lg shadow-indigo-500/20 transform hover:-translate-y-0.5 transition-all">
                                    Join Now
                                </Link>
                            </>
                        )}
                    </div>

                    {/* Mobile hamburger */}
                    <div className="-mr-2 flex md:hidden">
                        <button onClick={() => setIsOpen(!isOpen)} className="text-gray-300 hover:text-white p-2">
                            {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile menu */}
            {isOpen && (
                <div className="md:hidden glass border-t border-white/10">
                    <div className="px-4 pt-3 pb-4 space-y-1">
                        <Link to="/" className="text-gray-300 hover:text-white block px-3 py-2 rounded-md text-base font-medium">Home</Link>
                        <Link to="/tournaments" className="text-gray-300 hover:text-white block px-3 py-2 rounded-md text-base font-medium">Tournaments</Link>
                        <Link to="/team" className="text-gray-300 hover:text-white block px-3 py-2 rounded-md text-base font-medium">Team</Link>
                        <Link to="/rankings" className="text-gray-300 hover:text-white block px-3 py-2 rounded-md text-base font-medium">Rankings</Link>
                        <Link to="/analytics" className="text-gray-300 hover:text-white block px-3 py-2 rounded-md text-base font-medium">Analytics</Link>

                        <div className="border-t border-white/10 my-2 pt-2">
                            {user ? (
                                <>
                                    <div className="flex items-center gap-3 px-3 py-2">
                                        <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-500/50 flex items-center justify-center text-indigo-400 flex-shrink-0">
                                            {user.avatar
                                                ? <img src={user.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                                                : <User className="h-5 w-5" />}
                                        </div>
                                        <span className="text-gray-300 font-medium">{user.username}</span>
                                    </div>
                                    <Link to="/dashboard" className="text-indigo-400 hover:text-white flex items-center gap-2 px-3 py-2 rounded-md text-base font-medium">
                                        <LayoutDashboard className="h-4 w-4" /> Dashboard
                                    </Link>
                                    {user.role === 'admin' && (
                                        <Link to="/admin" className="text-purple-400 hover:text-white flex items-center gap-2 px-3 py-2 rounded-md text-base font-medium">
                                            <Shield className="h-4 w-4" /> Admin Panel
                                        </Link>
                                    )}
                                    <button
                                        onClick={handleLogout}
                                        className="text-red-400 hover:text-red-300 flex items-center gap-2 w-full px-3 py-2 rounded-md text-base font-medium"
                                    >
                                        <LogOut className="h-4 w-4" /> Logout
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link to="/login" className="text-gray-300 hover:text-white block px-3 py-2 rounded-md text-base font-medium">Log In</Link>
                                    <Link to="/signup" className="bg-indigo-600 text-white block px-3 py-2 rounded-md text-base font-medium mt-2 text-center">Join Now</Link>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </nav>
    );
};

export default Navbar;
