import { Link, useLocation } from 'react-router-dom';
import { Trophy, Menu, X } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import ThemeSwitcher from './ThemeSwitcher';

const Navbar = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [hidden, setHidden] = useState(false);
    const lastScrollY = useRef(0);
    const menuRef = useRef(null);
    const location = useLocation();

    // Auto-hide navbar on scroll down, reveal on scroll up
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

    // Close mobile menu when clicking outside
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

    const getLinkClass = (path, exact = false) => {
        const isActive = exact 
            ? location.pathname === path 
            : location.pathname.startsWith(path);
        return `px-3 py-1.5 rounded-lg text-sm font-semibold tracking-wide transition-all duration-200 border ${
            isActive 
                ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20 shadow-sm shadow-indigo-500/5' 
                : 'text-gray-300 hover:text-white hover:bg-slate-800/40 border-transparent'
        }`;
    };

    const getMobileLinkClass = (path, exact = false) => {
        const isActive = exact 
            ? location.pathname === path 
            : location.pathname.startsWith(path);
        return `block px-3 py-2 rounded-md text-base font-medium transition-colors ${
            isActive 
                ? 'text-indigo-400 bg-indigo-500/10' 
                : 'text-gray-300 hover:text-white hover:bg-slate-800/40'
        }`;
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
            <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-20">
                    {/* Logo */}
                    <Link to="/" className="flex-shrink-0 flex items-center gap-2 group">
                        <div className="relative">
                            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-200" />
                            <Trophy className="relative h-8 w-8 text-indigo-400 group-hover:text-indigo-300 transition-colors" />
                        </div>
                        <span className="font-display font-bold text-2xl tracking-wider text-white">
                            CORTEX<span className="text-indigo-500">CLASH</span>
                        </span>
                    </Link>

                    {/* Desktop nav links (Guest) */}
                    <div className="hidden md:flex ml-8 items-center space-x-2">
                        <Link to="/" className={getLinkClass('/', true)}>Home</Link>
                        <Link to="/tournaments" className={getLinkClass('/tournaments')}>Tournaments</Link>
                        <Link to="/rankings" className={getLinkClass('/rankings')}>Rankings</Link>
                        <a href="#about" className={getLinkClass('/about')}>About</a>
                    </div>

                    {/* Desktop right side (Guest) */}
                    <div className="hidden md:flex items-center gap-4">
                        <ThemeSwitcher />
                        <Link to="/login" className="text-gray-300 hover:text-white font-semibold text-sm transition-colors">
                            Log In
                        </Link>
                        <Link to="/signup" className="btn-primary px-5 py-2 rounded-lg font-bold text-sm shadow-lg shadow-indigo-500/20 transform hover:-translate-y-0.5 transition-all">
                            Join Now
                        </Link>
                    </div>

                    {/* Mobile menu trigger */}
                    <div className="-mr-2 flex md:hidden items-center">
                        <ThemeSwitcher />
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
                        <Link to="/" className={getMobileLinkClass('/', true)}>Home</Link>
                        <Link to="/tournaments" className={getMobileLinkClass('/tournaments')}>Tournaments</Link>
                        <Link to="/rankings" className={getMobileLinkClass('/rankings')}>Rankings</Link>
                        <a href="#about" className={getMobileLinkClass('/about')}>About</a>

                        <div className="border-t border-white/10 my-2 pt-2 space-y-2">
                            <Link to="/login" className="text-gray-300 hover:text-white block px-3 py-2 rounded-md text-base font-medium">
                                Log In
                            </Link>
                            <Link to="/signup" className="bg-indigo-600 text-white block px-3 py-2 rounded-md text-base font-medium mt-2 text-center">
                                Join Now
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </nav>
    );
};

export default Navbar;
