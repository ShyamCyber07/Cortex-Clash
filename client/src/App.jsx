import { Suspense, lazy, useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, Sparkles } from 'lucide-react';
import { initPushNotifications } from './utils/pushNotifications';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import ForgotPassword from './pages/ForgotPassword';
import VerifyOtp from './pages/VerifyOtp';
import ResetPassword from './pages/ResetPassword';
import TournamentCoach from './pages/TournamentCoach';
import NotificationHistory from './pages/NotificationHistory';
import PredictionDashboard from './pages/PredictionDashboard';
import AIAssistant from './pages/AIAssistant';
import Settings from './pages/Settings';
import VerifyEmail from './pages/VerifyEmail';
import CompleteProfile from './pages/CompleteProfile';
import PlayerComparison from './pages/PlayerComparison';
import RecruitmentHub from './pages/RecruitmentHub';
import CareerCoach from './pages/CareerCoach';

import TournamentList from './pages/Tournament/TournamentList';
import CreateTournament from './pages/Tournament/CreateTournament';
import TournamentDetails from './pages/Tournament/TournamentDetails';
import MatchRoom from './pages/Tournament/MatchRoom';
import TeamDashboard from './pages/Team/TeamDashboard';
import Rankings from './pages/Rankings';
import Analytics from './pages/Analytics';
import Debug from './pages/Debug';
import ProtectedRoute from './components/ProtectedRoute';
import { SocketProvider } from './context/SocketContext';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import AuthCallback from './pages/AuthCallback';
import SupportWidget from './components/SupportWidget';

const AdminDashboard = lazy(() => import('./pages/Admin/AdminDashboard'));
const UserManagement = lazy(() => import('./pages/Admin/UserManagement'));
const GameSettings = lazy(() => import('./pages/Admin/GameSettings'));
const SeasonManagement = lazy(() => import('./pages/Admin/SeasonManagement'));
const IntegrityDashboard = lazy(() => import('./pages/Admin/IntegrityDashboard'));
const AIHealthDashboard = lazy(() => import('./pages/Admin/AIHealthDashboard'));
const RiskConsole = lazy(() => import('./pages/Admin/RiskConsole'));
const AdminAnalyticsDashboard = lazy(() => import('./pages/Admin/AdminAnalyticsDashboard'));
const AntiCheatDashboard = lazy(() => import('./pages/Admin/AntiCheatDashboard'));
const SupportManagement = lazy(() => import('./pages/Admin/SupportManagement'));

import AppLayout from './components/AppLayout';

function App() {
  return (

    <ErrorBoundary>
      <AuthProvider>
        <SocketProvider>
          <Router>
            <div className="min-h-screen bg-slate-900 text-white font-sans selection:bg-indigo-500 selection:text-white">
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-indigo-400 font-bold">Loading...</div>}>
                <Routes>
                  <Route element={<AppLayout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route path="/auth/callback" element={<AuthCallback />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/verify-otp" element={<VerifyOtp />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    
                    <Route element={<ProtectedRoute allowUnverified={true} allowIncomplete={true} />}>
                      <Route path="/verify-email" element={<VerifyEmail />} />
                    </Route>
                    <Route element={<ProtectedRoute allowIncomplete={true} />}>
                      <Route path="/complete-profile" element={<CompleteProfile />} />
                    </Route>

                    <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                      <Route path="/admin" element={<AdminDashboard />} />
                      <Route path="/admin/users" element={<UserManagement />} />
                      <Route path="/admin/games" element={<GameSettings />} />
                      <Route path="/admin/seasons" element={<SeasonManagement />} />
                      <Route path="/admin/integrity" element={<IntegrityDashboard />} />
                      <Route path="/admin/ai" element={<AIHealthDashboard />} />
                      <Route path="/admin/risk" element={<RiskConsole />} />
                      <Route path="/admin/analytics" element={<AdminAnalyticsDashboard />} />
                      <Route path="/admin/anticheat" element={<AntiCheatDashboard />} />
                      <Route path="/admin/support" element={<SupportManagement />} />
                      <Route path="/admin/support/:id" element={<SupportManagement />} />
                    </Route>

                    <Route element={<ProtectedRoute />}>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/team" element={<TeamDashboard />} />
                      <Route path="/coach" element={<TournamentCoach />} />
                      <Route path="/coach/career" element={<CareerCoach />} />
                      <Route path="/notifications" element={<NotificationHistory />} />
                      <Route path="/predictions" element={<PredictionDashboard />} />
                      <Route path="/assistant" element={<AIAssistant />} />
                      <Route path="/compare" element={<PlayerComparison />} />
                      <Route path="/recruitment" element={<RecruitmentHub />} />
                      <Route path="/settings" element={<Settings />} />
                    </Route>

                    <Route path="/rankings" element={<Rankings />} />
                    <Route path="/analytics" element={<Analytics />} />
                    <Route path="/tournaments" element={<TournamentList />} />
                    <Route path="/tournaments/create" element={<CreateTournament />} />
                    <Route path="/tournaments/:id" element={<TournamentDetails />} />
                    <Route path="/matches/:id" element={<MatchRoom />} />
                    <Route path="/debug" element={<Debug />} />
                  </Route>
                </Routes>
              </Suspense>
              
              <SupportWidget />
              <PWAInstallBanner />
            </div>
          </Router>
        </SocketProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

function PWAInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    initPushNotifications();

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Reveal install banner after a short delay
      setTimeout(() => {
        setIsVisible(true);
      }, 3000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsVisible(false);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`[PWA] Install prompt outcome: ${outcome}`);
    setDeferredPrompt(null);
    setIsVisible(false);
  };

  if (!isVisible || !deferredPrompt) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 50 }}
      className="fixed bottom-6 right-6 z-50 max-w-sm glass border border-indigo-500/30 p-4 shadow-[0_10px_30px_rgba(99,102,241,0.15)] flex flex-col gap-3 rounded-2xl"
    >
      <div className="flex justify-between items-start gap-4">
        <div>
          <h4 className="font-extrabold text-white text-sm flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-indigo-400 animate-pulse" />
            Install Cortex Clash
          </h4>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            Install our standalone app for offline bracket viewing, instant match rooms, and real-time push notifications.
          </p>
        </div>
        <button 
          onClick={() => setIsVisible(false)}
          className="text-slate-500 hover:text-white text-xs transition-colors p-0.5"
        >
          ✕
        </button>
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleInstallClick}
          className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md shadow-indigo-500/25 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Install App
        </button>
        <button
          onClick={() => setIsVisible(false)}
          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg text-xs font-bold transition-all border border-slate-700/50 cursor-pointer"
        >
          Later
        </button>
      </div>
    </motion.div>
  );
}

export default App;
