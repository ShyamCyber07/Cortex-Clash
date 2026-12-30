import { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Award, Lock, CheckCircle, Trophy, Star, Zap } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || '';

const AchievementsList = () => {
  const [achievements, setAchievements] = useState([]);
  const [unlocked, setUnlocked] = useState([]);
  const shouldReduceMotion = useReducedMotion();

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchAchievements = async () => {
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };

        // Fetch all platform achievements
        const resAll = await fetch(`${API}/api/v1/achievements`, { headers });
        if (!resAll.ok) throw new Error('Failed to fetch platform achievements');
        const allData = await resAll.json();

        // Fetch user's unlocked achievements
        const resUser = await fetch(`${API}/api/v1/achievements/user`, { headers });
        if (!resUser.ok) throw new Error('Failed to fetch user achievements');
        const userData = await resUser.json();

        setAchievements(allData);
        setUnlocked(userData);
      } catch (err) {
        console.error('[ACHIEVEMENT FETCH ERROR]:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchAchievements();
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 bg-slate-800/50 rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-32 bg-slate-800/40 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card text-center py-10 text-rose-400">
        <p className="font-bold">Error loading achievements</p>
        <p className="text-sm mt-1 text-gray-500">{error}</p>
      </div>
    );
  }

  // Create a fast lookup map for unlocked achievements
  const unlockedMap = new Map(
    unlocked.map((item) => [
      item.achievementId?._id || item.achievementId,
      item.unlockedAt
    ])
  );

  // Calculate totals
  const totalAchievements = achievements.length;
  const unlockedCount = unlocked.length;
  const completionPercentage = totalAchievements > 0 ? Math.round((unlockedCount / totalAchievements) * 100) : 0;

  const totalPointsUnlocked = achievements.reduce((acc, ach) => {
    const isUnlocked = unlockedMap.has(ach._id);
    return acc + (isUnlocked ? ach.points : 0);
  }, 0);

  const totalPossiblePoints = achievements.reduce((acc, ach) => acc + (ach.points || 0), 0);

  return (
    <div className="space-y-6">
      {/* ── Summary Card ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card bg-gradient-to-r from-slate-900/80 via-slate-800/60 to-slate-900/80 border-indigo-500/15"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center">
                <Trophy className="h-5 w-5 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-lg font-display font-bold text-white">Platform Achievements</h3>
                <p className="text-xs text-gray-500">Compete, unlock rewards, and level up your player profile</p>
              </div>
            </div>
            
            {/* Progress bar */}
            <div className="pt-2">
              <div className="flex justify-between text-xs font-semibold text-gray-400 mb-1">
                <span>Completion Status</span>
                <span>{unlockedCount} / {totalAchievements} Unlocked ({completionPercentage}%)</span>
              </div>
              <div className="stat-bar-track">
                <div 
                  className="stat-bar-fill" 
                  style={{ 
                    width: `${completionPercentage}%`, 
                    background: 'linear-gradient(to right, #9bdc22, #86db3a)' 
                  }} 
                />
              </div>
            </div>
          </div>

          {/* Stats Badges */}
          <div className="flex flex-wrap gap-4">
            <div className="px-5 py-3 rounded-2xl bg-slate-900/50 border border-slate-800 text-center min-w-[120px]">
              <div className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-0.5">Total Points</div>
              <div className="text-2xl font-display font-bold text-indigo-400 flex items-center justify-center gap-1">
                <Zap className="h-5 w-5 fill-indigo-400/20 text-indigo-400" />
                {totalPointsUnlocked} <span className="text-xs text-gray-600 font-sans">/ {totalPossiblePoints}</span>
              </div>
            </div>
            <div className="px-5 py-3 rounded-2xl bg-slate-900/50 border border-slate-800 text-center min-w-[120px]">
              <div className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-0.5">Rank Boost</div>
              <div className="text-2xl font-display font-bold text-purple-400 flex items-center justify-center gap-1">
                <Star className="h-5 w-5 fill-purple-400/20 text-purple-400" />
                +{unlockedCount * 10} <span className="text-xs text-gray-600 font-sans">XP</span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── Achievements Grid ── */}
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-50px" }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
      >
        {achievements.map((ach) => {
          const isUnlocked = unlockedMap.has(ach._id);
          const unlockedAt = unlockedMap.get(ach._id);

          return (
            <motion.div
              key={ach._id}
              variants={itemVariants}
              whileHover={shouldReduceMotion ? {} : { y: -4, scale: 1.02, boxShadow: "0px 10px 30px rgba(155, 220, 34, 0.15)" }}
              className={`glass-card relative flex items-start gap-4 p-5 rounded-2xl transition-all duration-300 ${
                isUnlocked
                  ? 'border-indigo-500/30 shadow-[0_0_20px_rgba(155, 220, 34,0.08)] bg-slate-800/40'
                  : 'opacity-60 bg-slate-900/40 border-slate-850 hover:opacity-80'
              }`}
            >
              {/* Achievement Badge Icon */}
              <div 
                className={`w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shadow-inner flex-shrink-0 relative ${
                  isUnlocked
                    ? 'bg-gradient-to-br from-indigo-500/20 to-purple-500/10 border border-indigo-500/30'
                    : 'bg-slate-900 border border-slate-800'
                }`}
              >
                <span className={isUnlocked ? '' : 'filter grayscale contrast-50 opacity-40'}>
                  {ach.icon || '🏆'}
                </span>
                
                {/* Status indicator badge (locked vs unlocked) */}
                <div className="absolute -top-1.5 -right-1.5 rounded-full p-0.5">
                  {isUnlocked ? (
                    <div className="bg-indigo-600 text-white rounded-full p-0.5 border border-slate-900 shadow-md">
                      <CheckCircle className="h-3 w-3" />
                    </div>
                  ) : (
                    <div className="bg-slate-800 text-gray-500 rounded-full p-0.5 border border-slate-700 shadow-md">
                      <Lock className="h-3 w-3" />
                    </div>
                  )}
                </div>
              </div>

              {/* Achievement Details */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className={`text-base font-bold truncate ${isUnlocked ? 'text-white' : 'text-gray-400'}`}>
                    {ach.name}
                  </h4>
                  <span 
                    className={`text-xs font-bold font-display px-2 py-0.5 rounded flex items-center gap-0.5 ${
                      isUnlocked 
                        ? 'bg-indigo-500/15 text-indigo-400' 
                        : 'bg-slate-800 text-gray-500'
                    }`}
                  >
                    +{ach.points} pts
                  </span>
                </div>
                
                <p className="text-xs text-gray-400 leading-relaxed">
                  {ach.criteria}
                </p>

                {isUnlocked ? (
                  <div className="text-[10px] text-emerald-400 font-semibold pt-1 flex items-center gap-1">
                    <Award className="h-3 w-3" />
                    Unlocked {new Date(unlockedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </div>
                ) : (
                  <div className="text-[10px] text-gray-600 font-semibold pt-1">
                    Locked
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
};

export default AchievementsList;
