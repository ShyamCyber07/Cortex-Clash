import {
    Zap, Target, Trophy, Swords, BarChart3, BrainCircuit,
    Users, ShieldCheck, ChevronRight, Radio, Crown,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import SEO from '../components/SEO';

const GAMES = ['Valorant', 'CS2', 'League of Legends', 'Dota 2', 'PUBG Mobile', 'Free Fire'];

const POWER = [
    {
        icon: Swords, title: 'Tournament Engine', to: '/tournaments',
        description: 'Single & double elimination and round-robin brackets, auto-scheduled match rooms, two-step result verification and dispute handling.',
    },
    {
        icon: BrainCircuit, title: 'AI Coach & Predictions', to: '/ai-assistant',
        description: 'Match-outcome predictions, a tournament coach and a career coach that turn your results into a training plan.',
    },
    {
        icon: BarChart3, title: 'Real-Time Analytics', to: '/analytics',
        description: 'Win rate, consistency, Elo history and game-by-game breakdowns — every match updates your profile instantly.',
    },
    {
        icon: Crown, title: 'Seasons & Rankings', to: '/rankings',
        description: 'Game-specific MMR, time-boxed seasons and persistent leaderboards. Your rank is earned, season after season.',
    },
    {
        icon: Users, title: 'Teams & Recruitment', to: '/recruitment-hub',
        description: 'Build a roster, post recruitment listings and find players who match your role, game and skill level.',
    },
    {
        icon: ShieldCheck, title: 'Competitive Integrity', to: '/rankings',
        description: 'Anti-cheat signals, integrity scoring and admin risk consoles keep every bracket clean and fair.',
    },
];

const fadeUp = {
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-80px' },
    transition: { duration: 0.6, ease: 'easeOut' },
};

const Home = () => {
    const { user } = useAuth();
    const homeSchema = [
        { "@context": "https://schema.org", "@type": "WebSite", "name": "Cortex Clash", "url": "https://cortexclash.in" },
        { "@context": "https://schema.org", "@type": "Organization", "name": "Cortex Clash", "url": "https://cortexclash.in" },
    ];

    return (
        <>
            <SEO
                title="Cortex Clash - AI Powered Esports Platform"
                description="Cortex Clash is the ultimate AI-powered esports tournament and matchmaking platform. Compete, track real-time analytics, and train with AI coaches."
                keywords="esports, tournament manager, AI matchmaking, gaming leaderboard, player comparison, AI esports coach, gaming analytics"
                schema={homeSchema}
            />
            <motion.div
                key="home"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className="relative pt-20"
            >
                {/* ---------- Hero ---------- */}
                <section className="relative overflow-hidden">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 md:pt-24 md:pb-24 grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-center">
                        <div>
                            <motion.span
                                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
                                className="clip-tag inline-flex items-center gap-2 bg-indigo-500 px-4 py-1.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.18em]"
                            >
                                <Radio className="h-3.5 w-3.5" /> The arena is live
                            </motion.span>

                            <motion.h1
                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.08 }}
                                className="mt-6 font-display font-bold uppercase leading-[0.95] tracking-tight text-5xl sm:text-7xl xl:text-8xl text-white"
                            >
                                Win your<br />
                                <span className="text-gradient">mind.</span><br />
                                Own the arena.
                            </motion.h1>

                            <motion.p
                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.18 }}
                                className="mt-6 text-base md:text-lg text-gray-400 max-w-xl leading-relaxed"
                            >
                                Cortex Clash is the intelligent tournament platform — smart matchmaking,
                                real-time analytics, AI coaching and season rankings across six titles.
                            </motion.p>

                            <motion.div
                                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.28 }}
                                className="mt-9 flex flex-col sm:flex-row gap-3.5"
                            >
                                <Link
                                    to={user ? '/dashboard' : '/signup'}
                                    className="btn-primary clip-slant px-8 py-4 font-display font-bold uppercase tracking-wide text-base flex items-center justify-center gap-2"
                                >
                                    <Zap className="h-5 w-5" /> Start competing
                                </Link>
                                <Link
                                    to="/tournaments"
                                    className="clip-slant px-8 py-4 font-display font-bold uppercase tracking-wide text-base border border-slate-700 text-white hover:border-indigo-500/60 hover:bg-slate-800/60 transition-colors flex items-center justify-center gap-1"
                                >
                                    Explore tournaments <ChevronRight className="h-5 w-5 text-indigo-400" />
                                </Link>
                            </motion.div>

                            <dl className="mt-12 grid grid-cols-3 max-w-md divide-x divide-slate-800">
                                {[
                                    ['6', 'Game titles'],
                                    ['3', 'Bracket formats'],
                                    ['24/7', 'Match rooms'],
                                ].map(([value, label]) => (
                                    <div key={label} className="px-4 first:pl-0">
                                        <dt className="sr-only">{label}</dt>
                                        <dd className="font-display text-2xl md:text-3xl font-bold text-white">{value}</dd>
                                        <dd className="text-[11px] uppercase tracking-widest text-slate-500 mt-1">{label}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>

                        {/* Arena panel */}
                        <motion.div
                            initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
                            className="glass-card clip-slant !p-0 overflow-hidden"
                        >
                            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
                                <span className="font-display font-bold uppercase tracking-widest text-sm text-white flex items-center gap-2">
                                    <Trophy className="h-4 w-4 text-indigo-400" /> Compete in
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-400 border border-indigo-500/40 bg-indigo-500/10 px-2 py-1 rounded">
                                    Season live
                                </span>
                            </div>
                            <ul className="divide-y divide-slate-800/80">
                                {GAMES.map((game, i) => (
                                    <li key={game}>
                                        <Link
                                            to="/tournaments"
                                            className="group flex items-center gap-4 px-6 py-4 hover:bg-slate-800/50 transition-colors"
                                        >
                                            <span className="font-display text-sm font-bold text-slate-600 w-6">
                                                {String(i + 1).padStart(2, '0')}
                                            </span>
                                            <span className="flex-1 font-display font-semibold text-white group-hover:text-indigo-300 transition-colors">
                                                {game}
                                            </span>
                                            <Target className="h-4 w-4 text-slate-600 group-hover:text-indigo-400 transition-colors" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            <Link
                                to="/rankings"
                                className="flex items-center justify-center gap-1 px-6 py-4 font-display font-bold uppercase tracking-wide text-sm text-indigo-400 hover:text-indigo-300 hover:bg-slate-800/50 transition-colors"
                            >
                                View rankings <ChevronRight className="h-4 w-4" />
                            </Link>
                        </motion.div>
                    </div>
                </section>

                {/* ---------- Power grid ---------- */}
                <section id="about" className="py-20 md:py-24 border-t border-slate-800/80">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <motion.div {...fadeUp} className="max-w-2xl">
                            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-indigo-400">Engineered for excellence</p>
                            <h2 className="mt-3 font-display text-3xl md:text-5xl font-bold uppercase text-white leading-tight">
                                One platform.<br />Every weapon you need.
                            </h2>
                            <p className="mt-4 text-gray-400 leading-relaxed">
                                From your first bracket to a season title — tournaments, coaching, analytics,
                                recruitment and integrity tools, all connected in real time.
                            </p>
                        </motion.div>

                        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {POWER.map(({ icon: Icon, title, description, to }, i) => (
                                <motion.div key={title} {...fadeUp} transition={{ duration: 0.55, delay: (i % 3) * 0.08 }}>
                                    <Link to={to} className="glass-card group block h-full">
                                        <div className="mesh-gradient w-14 h-14 rounded-2xl flex items-center justify-center border border-indigo-500/25 group-hover:scale-105 transition-transform">
                                            <Icon className="h-7 w-7 text-indigo-400" />
                                        </div>
                                        <h3 className="mt-5 font-display text-lg font-bold uppercase tracking-wide text-white group-hover:text-indigo-300 transition-colors">
                                            {title}
                                        </h3>
                                        <p className="mt-2.5 text-sm text-gray-400 leading-relaxed">{description}</p>
                                        <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-indigo-400">
                                            Open <ChevronRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                                        </span>
                                    </Link>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ---------- CTA ---------- */}
                <section className="pb-24">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <motion.div {...fadeUp} className="glass-card clip-slant !p-8 md:!p-12 flex flex-col md:flex-row md:items-center gap-8">
                            <div className="flex-1">
                                <h2 className="font-display text-2xl md:text-4xl font-bold uppercase text-white leading-tight">
                                    Your next match is<br className="hidden md:block" /> already waiting.
                                </h2>
                                <p className="mt-3 text-gray-400 max-w-lg">
                                    Create your player profile, join a tournament and let the AI coach
                                    turn every result into your next level.
                                </p>
                            </div>
                            <Link
                                to={user ? '/tournaments' : '/signup'}
                                className="btn-primary clip-slant shrink-0 px-8 py-4 font-display font-bold uppercase tracking-wide flex items-center justify-center gap-2"
                            >
                                <Zap className="h-5 w-5" /> {user ? 'Find a tournament' : 'Join Cortex Clash'}
                            </Link>
                        </motion.div>
                    </div>
                </section>

                <footer className="border-t border-slate-800/80 py-10">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <span className="font-display font-bold tracking-wider text-white">
                            CORTEX<span className="text-indigo-500">CLASH</span>
                        </span>
                        <nav className="flex items-center gap-6 text-sm font-semibold text-gray-400">
                            <Link to="/tournaments" className="hover:text-white transition-colors">Tournaments</Link>
                            <Link to="/rankings" className="hover:text-white transition-colors">Rankings</Link>
                            <Link to="/analytics" className="hover:text-white transition-colors">Analytics</Link>
                            <Link to={user ? '/dashboard' : '/login'} className="hover:text-white transition-colors">
                                {user ? 'Dashboard' : 'Log in'}
                            </Link>
                        </nav>
                    </div>
                </footer>

                {import.meta.env.DEV && (
                    <button
                        onClick={() => { sessionStorage.removeItem('introSeen'); window.location.reload(); }}
                        className="fixed bottom-4 left-4 z-40 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg text-xs font-mono border border-slate-700/50 cursor-pointer shadow-lg shadow-black/40"
                    >
                        Reset Session Intro
                    </button>
                )}
            </motion.div>
        </>
    );
};

export default Home;
