import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, ShieldQuestion, Lock, Save, CheckCircle, ChevronRight } from 'lucide-react';

// 3 questions asked — answers verified server-side against real account data
const QUESTIONS = [
    { id: 'username', label: "What is your username?" },
    { id: 'month',    label: "What month did you create your account? (e.g. January)" },
    { id: 'wins',     label: "How many total wins do you have? (enter 0 if unsure)" },
];

const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];

const ForgotPassword = () => {
    const navigate = useNavigate();
    const [step, setStep] = useState(1); // 1=email, 2=questions, 3=new password
    const [email, setEmail] = useState('');
    const [answers, setAnswers] = useState({ username: '', month: '', wins: '' });
    const [resetToken, setResetToken] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    // Step 1 — verify email exists
    const handleEmailSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/auth/verify-email`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.toLowerCase() }),
            });
            const data = await res.json();
            if (res.ok) {
                setStep(2);
            } else {
                setError(data.message || 'Email not found');
            }
        } catch {
            setError('Failed to connect to server');
        } finally {
            setLoading(false);
        }
    };

    // Step 2 — verify security answers
    const handleAnswersSubmit = async (e) => {
        e.preventDefault();
        setError('');

        // Basic client-side validation
        if (!answers.username.trim()) return setError('Please enter your username');
        if (!MONTHS.includes(answers.month.trim().toLowerCase())) return setError('Enter a valid month name (e.g. March)');

        setLoading(true);
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/auth/verify-identity`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email.toLowerCase(),
                    username: answers.username.trim(),
                    month: answers.month.trim().toLowerCase(),
                    wins: parseInt(answers.wins) || 0,
                }),
            });
            const data = await res.json();
            if (res.ok && data.resetToken) {
                setResetToken(data.resetToken);
                setStep(3);
            } else {
                setError(data.message || 'Answers do not match our records');
            }
        } catch {
            setError('Failed to connect to server');
        } finally {
            setLoading(false);
        }
    };

    // Step 3 — set new password
    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (password !== confirmPassword) return setError('Passwords do not match');
        if (password.length < 6) return setError('Password must be at least 6 characters');

        setLoading(true);
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/auth/reset-password/${resetToken}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password }),
            });
            const data = await res.json();
            if (res.ok) {
                setDone(true);
                setTimeout(() => navigate('/login'), 2500);
            } else {
                setError(data.message || 'Failed to reset password');
            }
        } catch {
            setError('Failed to connect to server');
        } finally {
            setLoading(false);
        }
    };

    const stepTitles = ['', 'Verify Your Account', 'Prove It\'s You', 'Set New Password'];
    const stepSubs  = ['', 'Enter the email linked to your account.', 'Answer a few questions to confirm your identity.', 'Choose a strong new password.'];

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden pt-20 pb-10">
            <div className="absolute inset-0 bg-slate-900">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
            </div>

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4 }}
                className="glass-card w-full max-w-md p-8 relative z-10 mx-4"
            >
                {/* Step indicator */}
                <div className="flex items-center justify-center gap-2 mb-6">
                    {[1, 2, 3].map(s => (
                        <div key={s} className="flex items-center gap-2">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${
                                step > s ? 'bg-indigo-500 text-white' :
                                step === s ? 'bg-indigo-500/30 border-2 border-indigo-500 text-indigo-400' :
                                'bg-slate-700 text-gray-500'
                            }`}>
                                {step > s ? <CheckCircle className="h-4 w-4" /> : s}
                            </div>
                            {s < 3 && <div className={`w-8 h-0.5 transition-all duration-300 ${step > s ? 'bg-indigo-500' : 'bg-slate-700'}`} />}
                        </div>
                    ))}
                </div>

                <div className="text-center mb-6">
                    <h2 className="text-2xl font-display font-bold text-white mb-1">{stepTitles[step]}</h2>
                    <p className="text-gray-400 text-sm">{stepSubs[step]}</p>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-4 text-sm text-center">
                        {error}
                    </div>
                )}

                {done ? (
                    <div className="text-center py-6">
                        <CheckCircle className="h-14 w-14 text-emerald-400 mx-auto mb-3" />
                        <p className="text-white font-bold text-lg">Password Reset!</p>
                        <p className="text-gray-400 text-sm mt-1">Redirecting to login...</p>
                    </div>
                ) : (
                    <AnimatePresence mode="wait">
                        {/* STEP 1 — Email */}
                        {step === 1 && (
                            <motion.form key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}
                                onSubmit={handleEmailSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                                        <input
                                            type="email" required
                                            value={email}
                                            onChange={e => setEmail(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder="player@cortexclash.com"
                                        />
                                    </div>
                                </div>
                                <button type="submit" disabled={loading}
                                    className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60">
                                    {loading ? 'Checking...' : <><ChevronRight className="h-5 w-5" /> Continue</>}
                                </button>
                            </motion.form>
                        )}

                        {/* STEP 2 — Security questions */}
                        {step === 2 && (
                            <motion.form key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}
                                onSubmit={handleAnswersSubmit} className="space-y-5">
                                {QUESTIONS.map(q => (
                                    <div key={q.id}>
                                        <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                                            <ShieldQuestion className="h-4 w-4 text-indigo-400" /> {q.label}
                                        </label>
                                        <input
                                            type={q.id === 'wins' ? 'number' : 'text'}
                                            required={q.id !== 'wins'}
                                            value={answers[q.id]}
                                            onChange={e => setAnswers({ ...answers, [q.id]: e.target.value })}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 px-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder={q.id === 'month' ? 'e.g. March' : q.id === 'wins' ? '0' : ''}
                                            min={q.id === 'wins' ? 0 : undefined}
                                        />
                                    </div>
                                ))}
                                <button type="submit" disabled={loading}
                                    className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60">
                                    {loading ? 'Verifying...' : <><ShieldQuestion className="h-5 w-5" /> Verify Identity</>}
                                </button>
                            </motion.form>
                        )}

                        {/* STEP 3 — New password */}
                        {step === 3 && (
                            <motion.form key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.25 }}
                                onSubmit={handlePasswordSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">New Password</label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                                        <input type="password" required minLength={6}
                                            value={password} onChange={e => setPassword(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder="••••••••" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Confirm Password</label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                                        <input type="password" required
                                            value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder="••••••••" />
                                    </div>
                                </div>
                                <button type="submit" disabled={loading}
                                    className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60">
                                    {loading ? 'Saving...' : <><Save className="h-5 w-5" /> Reset Password</>}
                                </button>
                            </motion.form>
                        )}
                    </AnimatePresence>
                )}

                <div className="mt-6 text-center text-sm text-gray-400">
                    <Link to="/login" className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors">Back to Login</Link>
                </div>
            </motion.div>
        </div>
    );
};

export default ForgotPassword;
