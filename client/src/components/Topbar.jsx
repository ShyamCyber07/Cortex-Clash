import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Menu, Search, ChevronDown, User, Award, Settings, 
  LogOut, Shield, Zap, Bell, Trophy
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import NotificationDropdown from './NotificationDropdown';
import ThemeSwitcher from './ThemeSwitcher';

export default function Topbar({ collapsed, setCollapsed, setMobileOpen, onOpenCommandPalette }) {
  const { user, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  // Reset avatar error when user changes
  useEffect(() => {
    setAvatarError(false);
  }, [user]);

  // Handle clicking outside to close profile dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    if (profileOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [profileOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="h-20 w-full bg-slate-900/60 border-b border-slate-800/80 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Mobile Toggle & Brand Indicator */}
      <div className="flex items-center gap-4 z-10 lg:w-1/4">
        {/* Mobile Logo Link (Mobile only) */}
        <Link to="/" className="lg:hidden flex items-center gap-2 group shrink-0">
          <div className="relative shrink-0">
            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-200" />
            <Trophy className="relative h-6 w-6 text-indigo-400 group-hover:text-indigo-300 transition-colors" />
          </div>
          <span className="font-display font-black text-sm tracking-wider text-white">
            CORTEX<span className="text-indigo-500">CLASH</span>
          </span>
        </Link>

        {/* Optional Breadcrumb or Section Indicator (Desktop only) */}
        <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-slate-400">
          <span>Cortex Clash</span>
          <span className="text-slate-600">/</span>
          <span className="text-indigo-400 font-bold uppercase tracking-wider">Console</span>
        </div>
      </div>

      {/* Center/Left: Global Search Button (Desktop only) */}
      <div className="hidden lg:block flex-1 max-w-md mx-auto">
        <button
          onClick={onOpenCommandPalette}
          className="w-full flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-950/40 hover:bg-slate-950/80 border border-slate-800 hover:border-slate-700/80 text-left text-slate-500 rounded-xl transition-all group cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-medium">
            <Search className="h-4 w-4 text-slate-500 group-hover:text-indigo-400 transition-colors" />
            <span>Search tournaments, players, teams...</span>
          </div>
          <div className="flex items-center gap-1 shrink-0 text-[10px] text-slate-500 font-bold bg-slate-900 border border-slate-800 rounded px-1.5 py-0.5 font-mono shadow-inner">
            <span>Ctrl</span>
            <span>K</span>
          </div>
        </button>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2.5 sm:gap-3 z-10 lg:w-1/4 lg:justify-end">
          <ThemeSwitcher />
        {/* Mobile Search Icon Button */}
        <button
          onClick={onOpenCommandPalette}
          className="p-2 text-slate-400 hover:text-white lg:hidden transition-colors cursor-pointer"
          aria-label="Search"
        >
          <Search className="h-5 w-5" />
        </button>

        {/* Real-time Notifications Bell */}
        <NotificationDropdown />

        {/* Divider (Desktop/Tablet only) */}
        <div className="hidden md:block h-6 w-[1px] bg-slate-800" />

        {/* User Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 p-1 rounded-xl hover:bg-slate-800/40 border border-transparent hover:border-slate-800 transition-all text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 flex-shrink-0 overflow-hidden shadow-inner">
              {user?.avatar && !avatarError ? (
                <img
                  src={user.avatar}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <User className="h-5 w-5" />
              )}
            </div>
            <div className="hidden md:block pr-1">
              <div className="text-xs font-bold text-white leading-none">{user?.username}</div>
              <div className="text-[10px] text-indigo-400 font-semibold mt-1 capitalize leading-none">{user?.role}</div>
            </div>
            <ChevronDown className="h-4 w-4 text-slate-400 hidden md:block" />
          </button>

          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2.5 w-56 max-w-[calc(100vw-32px)] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-50 p-1.5"
              >
                {/* User Info Header */}
                <div className="px-3.5 py-2.5 border-b border-slate-800/80 mb-1">
                  <div className="text-xs font-bold text-white truncate">{user?.username}</div>
                  <div className="text-[10px] text-slate-500 truncate mt-1">{user?.email}</div>
                </div>

                {/* Dropdown Items */}
                <div className="space-y-0.5">
                  <Link
                    to="/dashboard"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-slate-800/40 transition-colors"
                  >
                    <User className="h-4 w-4 text-slate-400" />
                    <span>My Profile</span>
                  </Link>

                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-slate-800/40 transition-colors"
                  >
                    <Zap className="h-4 w-4 text-slate-400" />
                    <span>AI Usage Limits</span>
                  </Link>

                  <Link
                    to="/dashboard" // Renders achievements tab
                    onClick={() => {
                      setProfileOpen(false);
                      // Custom trigger or state navigation could be handled here
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-slate-800/40 transition-colors"
                  >
                    <Award className="h-4 w-4 text-slate-400" />
                    <span>Achievements</span>
                  </Link>

                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white hover:bg-slate-800/40 transition-colors"
                  >
                    <Settings className="h-4 w-4 text-slate-400" />
                    <span>Settings</span>
                  </Link>

                  {/* Admin Console Shortcut */}
                  {user?.role === 'admin' && (
                    <Link
                      to="/admin"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-indigo-400 hover:text-white hover:bg-indigo-600/10 border border-indigo-500/10 transition-colors mt-1"
                    >
                      <Shield className="h-4 w-4 text-indigo-400" />
                      <span>Admin Console</span>
                    </Link>
                  )}

                  {/* Logout */}
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      handleLogout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors mt-1 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Mobile Sidebar Hamburger Toggle (Mobile/Tablet only) */}
        <button
          onClick={() => setMobileOpen(prev => !prev)}
          className="p-2 -mr-1.5 text-slate-400 hover:text-white lg:hidden transition-colors cursor-pointer"
          aria-label="Toggle Menu"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>
    </header>
  );
}
