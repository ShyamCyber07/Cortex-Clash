import { Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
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
import AIChatbot from './components/AIChatbot';

const AdminDashboard = lazy(() => import('./pages/Admin/AdminDashboard'));
const UserManagement = lazy(() => import('./pages/Admin/UserManagement'));
const GameSettings = lazy(() => import('./pages/Admin/GameSettings'));
const SeasonManagement = lazy(() => import('./pages/Admin/SeasonManagement'));
const IntegrityDashboard = lazy(() => import('./pages/Admin/IntegrityDashboard'));
const AIHealthDashboard = lazy(() => import('./pages/Admin/AIHealthDashboard'));
const RiskConsole = lazy(() => import('./pages/Admin/RiskConsole'));

function App() {
  return (
    <ErrorBoundary>
      <SocketProvider>
        <AuthProvider>
          <Router>
            <div className="min-h-screen bg-slate-900 text-white font-sans selection:bg-indigo-500 selection:text-white">
              <Navbar />
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-indigo-400 font-bold">Loading...</div>}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/auth/callback" element={<AuthCallback />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password/:token" element={<ResetPassword />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                    <Route path="/admin" element={<AdminDashboard />} />
                    <Route path="/admin/users" element={<UserManagement />} />
                    <Route path="/admin/games" element={<GameSettings />} />
                    <Route path="/admin/seasons" element={<SeasonManagement />} />
                    <Route path="/admin/integrity" element={<IntegrityDashboard />} />
                    <Route path="/admin/ai" element={<AIHealthDashboard />} />
                    <Route path="/admin/risk" element={<RiskConsole />} />
                  </Route>

                  <Route element={<ProtectedRoute />}>
                    <Route path="/team" element={<TeamDashboard />} />
                  </Route>

                  <Route path="/rankings" element={<Rankings />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/tournaments" element={<TournamentList />} />
                  <Route path="/tournaments/create" element={<CreateTournament />} />
                  <Route path="/tournaments/:id" element={<TournamentDetails />} />
                  <Route path="/matches/:id" element={<MatchRoom />} />
                  <Route path="/debug" element={<Debug />} />
                </Routes>
              </Suspense>
              
              <AIChatbot />
            </div>
          </Router>
        </AuthProvider>
      </SocketProvider>
    </ErrorBoundary>
  );
}

export default App;
