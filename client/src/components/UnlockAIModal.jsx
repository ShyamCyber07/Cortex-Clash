import { motion } from 'framer-motion';
import { Sparkles, Key, ArrowRight, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const UnlockAIModal = ({ isOpen, onClose }) => {
  const navigate = useNavigate();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="glass-card bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full relative space-y-6 text-center"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg bg-slate-950 border border-slate-850 text-gray-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mx-auto">
          <Sparkles className="h-8 w-8 animate-pulse" />
        </div>

        <div>
          <h3 className="text-2xl font-display font-extrabold text-white">Unlock Unlimited AI</h3>
          <p className="text-xs text-gray-400 mt-2 leading-relaxed">
            You have reached your daily limit of 20 platform-key requests. Connect your own Gemini API key for unlimited access!
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <button
            onClick={() => {
              onClose();
              navigate('/settings');
            }}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-indigo-600/20 transition-all cursor-pointer text-sm"
          >
            <Key className="h-4 w-4" /> Connect Personal API Key <ArrowRight className="h-4 w-4" />
          </button>
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-slate-950 hover:bg-slate-850 text-gray-400 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
          >
            Maybe Later
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default UnlockAIModal;
