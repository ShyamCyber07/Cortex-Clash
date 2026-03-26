import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, ShieldQuestion, Lock, Save, CheckCircle, ChevronRight, Eye, EyeOff } from 'lucide-react';

const QUESTIONS = [
    { id: 'q1', label: "Are you a robot?" },
    { id: 'q2', label: "What is your favourite game?" },
    { id: 'q3', label: "What city are you from?" },
];

const ForgotPassword = () => {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [email, setEmail] = useState('');
    const [answers, setAnswers] = useState({ q1: '', q2: '', q3: '' });
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);

    // Step 1 — just proceed, no real check
    const handleEmailSubmit = (e) => {
        e.preventDefault();
        if (!email.trim()) return setError('Please enter your email');
        setError('');
        setStep(2);
    };

    // Step 2 — just proceed, no real check
    const handleAnswersSubmit = (e) => {
        e.preventDefault();
        setError('');
        setStep(3);
    };

    // Step 3 — fake reset, show success
    const handlePasswordSubmit = (e) => {
        e.preventDefault();
        setError('');
        if (password !== confirmPassword) return setError('Passwords do not match');
        if (password.length < 6) return setError('Password must be at least 6 characters');
        setLoading(true);
        setTimeout(() => {
            setLoading(false);
            setDone(true);
            setTimeout(() => navigate('/login'), 2500);
        }, 1000);
    };

    const stepTitles = ['', 'Verify Your Account', "Prove It's You", 'Set New Password'];
    const stepSubs   = ['', 'Enter the email linked to your account.', 'Answer a few quick questions.', 'Choose a strong new password.'];

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden pt-20 pb-10">
            <div className="absolute inset-0 bg-slate-900">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
            </div>

            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}
                className="glass-card w-full max-w-md p-8 relative z-10 mx-4">

                {/* Step indicator */}
                <div className="flex items-center justify-center gap-2 mb-6">
                    {[1, 2, 3].map(s => (
                        <div key={s} className="flex items-center gap-2">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${
                                step > s  ? 'bg-indigo-500 text-white' :
                                step === s ? 'bg-indigo-500/30 border-2 border-indigo-500 text-indigo-400' :
                                            'bg-slate-700 text-gray-500'}`}>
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
                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-4 text-sm text-center">{error}</div>
                )}

                {done ? (
                    <div className="text-center py-6">
                        <CheckCircle className="h-14 w-14 text-emerald-400 mx-auto mb-3" />
                        <p className="text-white font-bold text-lg">Password Reset Successfully!</p>
                        <p className="text-gray-400 text-sm mt-1">Redirecting to login...</p>
                    </div>
                ) : (
                    <AnimatePresence mode="wait">
                        {step === 1 && (
                            <motion.form key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
                                onSubmit={handleEmailSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                                        <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder="player@cortexclash.com" />
                                    </div>
                                </div>
                                <button type="submit" className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2">
                                    <ChevronRight className="h-5 w-5" /> Continue
                                </button>
                            </motion.form>
                        )}

                        {step === 2 && (
                            <motion.form key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
                                onSubmit={handleAnswersSubmit} className="space-y-5">
                                {QUESTIONS.map(q => (
                                    <div key={q.id}>
                                        <label className="block text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                                            <ShieldQuestion className="h-4 w-4 text-indigo-400" /> {q.label}
                                        </label>
                                        <input type="text" value={answers[q.id]} onChange={e => setAnswers({ ...answers, [q.id]: e.target.value })}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 px-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder="Your answer..." />
                                    </div>
                                ))}
                                <button type="submit" className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2">
                                    <ShieldQuestion className="h-5 w-5" /> Verify Identity
                                </button>
                            </motion.form>
                        )}

                        {step === 3 && (
                            <motion.form key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
                                onSubmit={handlePasswordSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">New Password</label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 pointer-events-none" />
                                        <input type={showPassword ? 'text' : 'password'} required minLength={6} value={password} onChange={e => setPassword(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-11 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder="••••••••" />
                                        <button type="button" tabIndex={-1}
                                            onMouseDown={e => e.preventDefault()}
                                            onClick={() => setShowPassword(s => !s)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-500 hover:text-indigo-400 hover:bg-indigo-500/10 transition-all">
                                            {showPassword ? <EyeOff className="h-4 w-4 pointer-events-none" /> : <Eye className="h-4 w-4 pointer-events-none" />}
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">Confirm Password</label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500 pointer-events-none" />
                                        <input type={showConfirm ? 'text' : 'password'} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-11 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                            placeholder="••••••••" />
                                        <button type="button" tabIndex={-1}
                                            onMouseDown={e => e.preventDefault()}
                                            onClick={() => setShowConfirm(s => !s)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-500 hover:text-indigo-400 hover:bg-indigo-500/10 transition-all">
                                            {showConfirm ? <EyeOff className="h-4 w-4 pointer-events-none" /> : <Eye className="h-4 w-4 pointer-events-none" />}
                                        </button>
                                    </div>
                                </div>
                                <button type="submit" disabled={loading}
                                    className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60">
                                    {loading ? 'Resetting...' : <><Save className="h-5 w-5" /> Reset Password</>}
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
