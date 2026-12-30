import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  Trophy, LayoutDashboard, Settings, Users, Brain, Sparkles, 
  Target, BarChart2, Swords, UserPlus, TrendingUp, ChevronLeft, ChevronRight, X
} from 'lucide-react';

const MENU_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Tournaments', path: '/tournaments', icon: Trophy },
  { label: 'Rankings', path: '/rankings', icon: TrendingUp },
  { label: 'AI Assistant', path: '/ai-assistant', icon: Sparkles },
  { label: 'AI Coach', path: '/ai-coach', icon: Brain },
  { label: 'Career Coach', path: '/career-coach', icon: Target },
  { label: 'Predictions', path: '/predictions', icon: Target }, // Renders Target or activity
  { label: 'Analytics', path: '/analytics', icon: BarChart2 },
  { label: 'Compare Players', path: '/compare-players', icon: Swords },
  { label: 'Recruitment Hub', path: '/recruitment-hub', icon: UserPlus },
  { label: 'Team Hub', path: '/team-hub', icon: Users },
  { label: 'Settings', path: '/settings', icon: Settings }
];

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const isLinkActive = (path) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    return location.pathname.startsWith(path);
  };

  const sidebarWidth = collapsed ? 'w-20' : 'w-[280px]';

  const renderContent = (forceShowLabels = false) => {
    const showLabels = !collapsed || forceShowLabels;
    return (
      <div className="flex flex-col h-full bg-slate-950/80 border-r border-slate-900 backdrop-blur-md">
        {/* Brand Header */}
        <div className="h-20 flex items-center justify-between px-6 border-b border-slate-900/60 shrink-0">
          <Link to="/" className="flex items-center gap-2 group overflow-hidden">
            <div className="relative shrink-0">
              <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-200" />
              <Trophy className="relative h-7 w-7 text-indigo-400 group-hover:text-indigo-300 transition-colors" />
            </div>
            <span className={`font-display font-black text-lg tracking-wider text-white transition-all duration-300 ${
              showLabels ? 'w-auto opacity-100' : 'w-0 opacity-0 pointer-events-none'
            }`}>
              CORTEX<span className="text-indigo-500">CLASH</span>
            </span>
          </Link>
          
          {/* Mobile close button */}
          {mobileOpen && (
            <button 
              onClick={() => setMobileOpen(false)}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900 border border-transparent hover:border-slate-800 transition-all lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Nav List */}
        <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-1 custom-scrollbar">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isLinkActive(item.path);

            return (
              <motion.div
                key={item.path}
                whileHover={shouldReduceMotion ? {} : { x: 4, scale: 1.01 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                className="w-full"
              >
                <Link
                  to={item.path}
                  onClick={() => {
                    if (mobileOpen) setMobileOpen(false);
                  }}
                  className={`flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-semibold tracking-wide relative group transition-all duration-200 border w-full ${
                    active 
                      ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20 shadow-[0_4px_20px_rgba(155, 220, 34,0.08)]' 
                      : 'text-gray-400 hover:text-white hover:bg-slate-900/60 border-transparent'
                  }`}
                >
                  {/* Active neon strip indicator */}
                  {active && (
                    <motion.div 
                      layoutId="active-indicator"
                      className="absolute left-0 top-1/4 bottom-1/4 w-[3px] bg-indigo-500 rounded-r-md"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}

                  {/* Icon */}
                  <div className="shrink-0 flex items-center justify-center">
                    <Icon className={`h-5 w-5 transition-colors ${
                      active ? 'text-indigo-400' : 'text-slate-400 group-hover:text-white'
                    }`} />
                  </div>

                  {/* Label */}
                  <span className={`transition-all duration-300 truncate ${
                    showLabels ? 'opacity-100 w-auto' : 'opacity-0 w-0 overflow-hidden pointer-events-none'
                  }`}>
                    {item.label}
                  </span>

                  {/* Hover tooltip when collapsed */}
                  {collapsed && !forceShowLabels && (
                    <div className="absolute left-[72px] scale-0 group-hover:scale-100 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-850 text-indigo-400 text-xs font-bold font-sans shadow-xl pointer-events-none transition-all duration-150 origin-left z-50 whitespace-nowrap">
                      {item.label}
                    </div>
                  )}
                </Link>
              </motion.div>
            );
          })}
        </nav>

        {/* Footer Toggle collapse (Desktop only) */}
        <div className="p-3 border-t border-slate-900/60 shrink-0 hidden lg:block">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center p-2 rounded-xl text-slate-500 hover:text-white bg-slate-950/40 hover:bg-slate-900 border border-slate-900/60 hover:border-slate-850 transition-all cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* 1. Desktop & Tablet permanent Sidebar */}
      <aside className={`hidden lg:block shrink-0 h-screen transition-all duration-300 sticky top-0 ${sidebarWidth}`}>
        {renderContent()}
      </aside>

      {/* 2. Mobile / Tablet Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />

            {/* Sliding Drawer Container */}
            <motion.aside
              drag="x"
              dragConstraints={{ left: -280, right: 0 }}
              dragElastic={{ left: 0.1, right: 0.1 }}
              onDragEnd={(e, info) => {
                if (info.offset.x < -50 || info.velocity.x < -300) {
                  setMobileOpen(false);
                }
              }}
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
              className="relative w-[280px] max-w-[80vw] h-full flex flex-col z-10 shadow-2xl"
            >
              {renderContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
