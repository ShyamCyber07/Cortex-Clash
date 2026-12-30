import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function EsportsIntro({ onComplete }) {
  const [stage, setStage] = useState('initial'); // initial, streak, drawing, glow, flash

  useEffect(() => {
    // Lock scrollbars during cinematic play
    document.body.style.overflow = 'hidden';

    // Sequence timing
    const timers = [
      setTimeout(() => setStage('streak'), 400),   // 0.4s: neon streak appears
      setTimeout(() => setStage('drawing'), 900),  // 0.9s: logo starts drawing
      setTimeout(() => setStage('glow'), 1600),    // 1.6s: logo fully drawn & starts glowing, text fades in
      setTimeout(() => setStage('flash'), 2750),   // 2.75s: cinematic transition flash
      setTimeout(() => {
        document.body.style.overflow = '';
        onComplete();
      }, 3000)                                     // 3.0s: complete sequence
    ];

    return () => {
      document.body.style.overflow = '';
      timers.forEach(clearTimeout);
    };
  }, [onComplete]);

  // SVG drawing configuration
  const pathVariants = {
    hidden: { pathLength: 0, opacity: 0 },
    visible: {
      pathLength: 1,
      opacity: 1,
      transition: {
        duration: 1.0,
        ease: "easeInOut"
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black font-sans select-none overflow-hidden">
      {/* Sci-Fi Scanline Cinematic Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.02] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.9)_50%)] bg-[length:100%_4px]" />
      
      {/* Glow Backdrops */}
      <AnimatePresence>
        {stage !== 'initial' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5 }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* Pulsing colored radial glow centers */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-gradient-to-r from-indigo-500/10 to-purple-500/10 rounded-full blur-[120px] animate-pulse" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Skip Button - Minimalist Ghost Style */}
      <button
        onClick={() => {
          document.body.style.overflow = '';
          onComplete();
        }}
        className="absolute top-6 right-6 z-[10000] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 hover:text-white border border-slate-900/60 hover:border-indigo-500/30 bg-slate-950/20 backdrop-blur-md rounded-lg transition-all duration-300 cursor-pointer hover:shadow-[0_0_15px_rgba(155, 220, 34,0.15)] hover:scale-[1.02]"
      >
        Skip Intro
      </button>

      {/* Main Animation Container (Camera Zoom Scale) */}
      <motion.div
        animate={stage === 'glow' ? { scale: [1, 1.04], filter: "brightness(1.15)" } : { scale: 1 }}
        transition={{ duration: 1.2, ease: "easeOut" }}
        className="relative flex flex-col items-center justify-center"
      >
        {/* Neon Energy Streak Animating Across Screen */}
        <AnimatePresence>
          {stage === 'streak' && (
            <motion.div
              initial={{ x: "-150vw", opacity: 0 }}
              animate={{ x: "150vw", opacity: [0, 1, 1, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: "easeInOut" }}
              className="absolute w-80 h-0.5 bg-gradient-to-r from-transparent via-indigo-400 to-transparent blur-[2px]"
              style={{
                boxShadow: "0 0 15px #9bdc22, 0 0 30px #63c218"
              }}
            />
          )}
        </AnimatePresence>

        {/* Cinematic SVG Logo Reveal */}
        <div className="relative w-32 h-32 md:w-40 md:h-40 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_15px_rgba(155, 220, 34,0.2)]">
            <defs>
              <linearGradient id="shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#9bdc22" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <linearGradient id="trophy-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#63c218" />
                <stop offset="100%" stopColor="#9bdc22" />
              </linearGradient>
              {/* Neon Glow Filter */}
              <filter id="neon-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Outer Shield Outline */}
            {stage !== 'initial' && stage !== 'streak' && (
              <motion.path
                d="M50 6 L84 20 L84 55 C84 74 50 94 50 94 C50 94 16 74 16 55 L16 20 Z"
                fill="none"
                stroke="url(#shield-grad)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                variants={pathVariants}
                initial="hidden"
                animate="visible"
                filter={stage === 'glow' ? 'url(#neon-glow)' : 'none'}
              />
            )}

            {/* Stylized Esports Trophy Center */}
            {stage !== 'initial' && stage !== 'streak' && (
              <motion.path
                d="M36 32 H64 M50 32 V64 M41 64 H59 M32 38 C32 49 41 54 50 54 C59 54 68 49 68 38"
                fill="none"
                stroke="url(#trophy-grad)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                variants={pathVariants}
                initial="hidden"
                animate="visible"
                filter={stage === 'glow' ? 'url(#neon-glow)' : 'none'}
                className="delay-200"
              />
            )}
          </svg>

          {/* Logo Solid Glow Overlay */}
          <AnimatePresence>
            {stage === 'glow' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.4, 0.2] }}
                transition={{ duration: 1.2, repeat: Infinity, repeatType: "mirror" }}
                className="absolute inset-0 bg-indigo-500/5 rounded-full blur-xl pointer-events-none"
              />
            )}
          </AnimatePresence>
        </div>

        {/* Text Reveal & Expanding Letter-Spacing */}
        <div className="mt-8 text-center overflow-hidden h-14">
          <AnimatePresence>
            {stage === 'glow' && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="flex flex-col items-center gap-1"
              >
                <motion.h1 
                  animate={{ letterSpacing: ["0.2em", "0.3em"] }}
                  transition={{ duration: 1.2, ease: "easeOut" }}
                  className="text-xl md:text-2xl font-display font-black tracking-[0.3em] text-white uppercase"
                  style={{
                    textShadow: "0 0 10px rgba(155, 220, 34,0.4), 0 0 20px rgba(99, 194, 24,0.2)"
                  }}
                >
                  CORTEX<span className="text-indigo-500">CLASH</span>
                </motion.h1>
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.6 }}
                  transition={{ duration: 0.4, delay: 0.3 }}
                  className="text-[9px] font-bold tracking-[0.4em] text-indigo-300 uppercase font-mono mt-1"
                >
                  THE FUTURE OF ESPORTS
                </motion.span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Cinematic Flash Transition Overlay */}
      <AnimatePresence>
        {stage === 'flash' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            transition={{ duration: 0.35, ease: "easeInOut", times: [0, 0.2, 0.8, 1] }}
            className="absolute inset-0 bg-white z-[99999]"
            style={{
              boxShadow: "inset 0 0 100px rgba(155, 220, 34,0.5)"
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
