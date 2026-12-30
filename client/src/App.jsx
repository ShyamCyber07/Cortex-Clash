import { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, Sparkles } from 'lucide-react';
import { initPushNotifications } from './utils/pushNotifications';
import Navbar from './components/Navbar';

// Statically import critical landing views
import Home from './pages/Home';
import EsportsIntro from './components/EsportsIntro';

// Lazy load all secondary and auth pages
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const VerifyOtp = lazy(() => import('./pages/VerifyOtp'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const TournamentCoach = lazy(() => import('./pages/TournamentCoach'));
const NotificationHistory = lazy(() => import('./pages/NotificationHistory'));
const PredictionDashboard = lazy(() => import('./pages/PredictionDashboard'));
const AIAssistant = lazy(() => import('./pages/AIAssistant'));
const Settings = lazy(() => import('./pages/Settings'));
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'));
const CompleteProfile = lazy(() => import('./pages/CompleteProfile'));
const PlayerComparison = lazy(() => import('./pages/PlayerComparison'));
const RecruitmentHub = lazy(() => import('./pages/RecruitmentHub'));
const CareerCoach = lazy(() => import('./pages/CareerCoach'));

const TournamentList = lazy(() => import('./pages/Tournament/TournamentList'));
const CreateTournament = lazy(() => import('./pages/Tournament/CreateTournament'));
const TournamentDetails = lazy(() => import('./pages/Tournament/TournamentDetails'));
const MatchRoom = lazy(() => import('./pages/Tournament/MatchRoom'));
const TeamDashboard = lazy(() => import('./pages/Team/TeamDashboard'));
const Rankings = lazy(() => import('./pages/Rankings'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Debug = lazy(() => import('./pages/Debug'));
const ProtectedRoute = lazy(() => import('./components/ProtectedRoute'));
import { SocketProvider } from './context/SocketContext';
import { AuthProvider } from './context/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
const AuthCallback = lazy(() => import('./pages/AuthCallback'));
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

// HashRedirector handles backward compatibility for hash-based URLs (e.g. from OAuth redirects)
function HashRedirector() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (window.location.hash) {
      const hashPath = window.location.hash.substring(1); // e.g. "/auth/callback?token=xxx"
      if (hashPath.startsWith('/')) {
        navigate(hashPath, { replace: true });
      }
    }
  }, [navigate]);

  return null;
}


function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 pt-24">
      <p className="font-display text-7xl md:text-8xl font-bold text-indigo-400">404</p>
      <h1 className="mt-4 font-display text-2xl md:text-3xl font-bold uppercase text-white">This arena doesn't exist</h1>
      <p className="mt-3 text-gray-400 max-w-md">The page you're looking for was moved, renamed, or never spawned.</p>
      <div className="mt-8 flex flex-col sm:flex-row gap-3">
        <a href="/" className="btn-primary clip-slant px-7 py-3.5 font-display font-bold uppercase tracking-wide">Back to home</a>
        <a href="/tournaments" className="clip-slant px-7 py-3.5 font-display font-bold uppercase tracking-wide border border-slate-700 text-white hover:border-indigo-500/60 transition-colors">Tournaments</a>
      </div>
    </div>
  );
}

function App() {
  const [introFinished, setIntroFinished] = useState(() => {
    return sessionStorage.getItem('introSeen') === 'true';
  });

  const handleIntroComplete = () => {
    sessionStorage.setItem('introSeen', 'true');
    setIntroFinished(true);
  };

  if (!introFinished) {
    return <EsportsIntro onComplete={handleIntroComplete} />;
  }

  return (
    <ErrorBoundary>
      <AuthProvider>
        <SocketProvider>
          <Router>
            <HashRedirector />
            <ScrollToTop />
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
                      <Route path="/team-hub" element={<TeamDashboard />} />
                      <Route path="/ai-coach" element={<TournamentCoach />} />
                      <Route path="/career-coach" element={<CareerCoach />} />
                      <Route path="/notifications" element={<NotificationHistory />} />
                      <Route path="/predictions" element={<PredictionDashboard />} />
                      <Route path="/ai-assistant" element={<AIAssistant />} />
                      <Route path="/compare-players" element={<PlayerComparison />} />
                      <Route path="/recruitment-hub" element={<RecruitmentHub />} />
                      <Route path="/settings" element={<Settings />} />
                    </Route>

                    <Route path="/rankings" element={<Rankings />} />
                    <Route path="/analytics" element={<Analytics />} />
                    <Route path="/tournaments" element={<TournamentList />} />
                    <Route path="/tournaments/create" element={<CreateTournament />} />
                    <Route path="/tournaments/:id" element={<TournamentDetails />} />
                    <Route path="/matches/:id" element={<MatchRoom />} />
                    <Route path="/debug" element={<Debug />} />

                    {/* Backward compatibility redirects for old routes */}
                    <Route path="/team" element={<Navigate to="/team-hub" replace />} />
                    <Route path="/coach" element={<Navigate to="/ai-coach" replace />} />
                    <Route path="/coach/career" element={<Navigate to="/career-coach" replace />} />
                    <Route path="/assistant" element={<Navigate to="/ai-assistant" replace />} />
                    <Route path="/compare" element={<Navigate to="/compare-players" replace />} />
                    <Route path="/recruitment" element={<Navigate to="/recruitment-hub" replace />} />
                    <Route path="*" element={<NotFound />} />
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
      className="fixed bottom-6 right-6 z-50 max-w-sm glass border border-indigo-500/30 p-4 shadow-[0_10px_30px_rgba(155, 220, 34,0.15)] flex flex-col gap-3 rounded-2xl"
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
