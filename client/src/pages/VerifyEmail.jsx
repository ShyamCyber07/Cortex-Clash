import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldAlert, KeyRound, RefreshCw, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const VerifyEmail = () => {
    const navigate = useNavigate();
    const { user, updateUser, logout } = useAuth();
    const [otp, setOtp] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const [resendLoading, setResendLoading] = useState(false);
    const [cooldown, setCooldown] = useState(0);

    useEffect(() => {
        // Redirection checks: if already verified, proceed to profile completion or dashboard
        if (user && user.isVerified !== false) {
            if (user.isProfileComplete === false) {
                navigate('/complete-profile', { replace: true });
            } else {
                navigate('/dashboard', { replace: true });
            }
        }
    }, [user, navigate]);

    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    const handleVerify = async (e) => {
        e.preventDefault();
        if (otp.length !== 6) return setError('OTP must be exactly 6 digits');
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/users/verify-email`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ otp: otp.trim() }),
            });

            const data = await response.json();

            if (response.ok) {
                setSuccess('Email verified successfully!');
                updateUser(data.user);
                setTimeout(() => {
                    navigate('/complete-profile', { replace: true });
                }, 1000);
            } else {
                setError(data.message || 'Verification failed');
            }
        } catch (err) {
            setError('Failed to connect to the server');
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        if (cooldown > 0) return;
        setError('');
        setSuccess('');
        setResendLoading(true);

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/users/resend-verification`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (response.ok) {
                setSuccess('A new 6-digit verification code has been sent to your email.');
                setCooldown(60);
            } else {
                setError(data.message || 'Failed to resend verification code');
            }
        } catch (err) {
            setError('Failed to connect to the server');
        } finally {
            setResendLoading(false);
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login', { replace: true });
    };

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden pt-20 pb-10">
            <div className="absolute inset-0 bg-slate-900">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/2" />
            </div>

            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }} 
                animate={{ opacity: 1, scale: 1 }} 
                transition={{ duration: 0.4 }}
                className="glass-card w-full max-w-md p-8 relative z-10 mx-4 border border-slate-700/50 bg-slate-800/40 backdrop-blur-xl rounded-2xl"
            >
                <div className="text-center mb-8">
                    <div className="mx-auto w-12 h-12 bg-indigo-500/10 rounded-full flex items-center justify-center mb-4">
                        <ShieldAlert className="h-6 w-6 text-indigo-400" />
                    </div>
                    <h2 className="text-3xl font-display font-bold text-white mb-2">Verify Your Email</h2>
                    <p className="text-gray-400 text-sm mt-2">
                        We sent a 6-digit verification code to <br />
                        <strong className="text-gray-200">{user?.email}</strong>
                    </p>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-6 text-sm text-center">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="bg-emerald-500/10 border border-emerald-500/50 text-emerald-400 p-3 rounded-lg mb-6 text-sm text-center">
                        {success}
                    </div>
                )}

                <form onSubmit={handleVerify} className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">6-Digit Verification Code</label>
                        <div className="relative">
                            <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                            <input 
                                type="text" 
                                required 
                                maxLength={6}
                                value={otp} 
                                onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all tracking-[0.2em] font-mono text-center text-lg"
                                placeholder="000000" 
                            />
                        </div>
                    </div>
                    
                    <button 
                        type="submit" 
                        disabled={loading || otp.length !== 6} 
                        className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 hover:scale-[1.02] transition-all bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20"
                    >
                        {loading ? 'Verifying...' : 'Verify Code'}
                    </button>
                </form>

                <div className="mt-8 flex flex-col gap-4 items-center">
                    <button 
                        onClick={handleResend} 
                        disabled={resendLoading || cooldown > 0}
                        className="text-sm text-indigo-400 hover:text-indigo-300 font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50"
                    >
                        <RefreshCw className={`h-4 w-4 ${resendLoading ? 'animate-spin' : ''}`} />
                        {cooldown > 0 ? `Resend Code in ${cooldown}s` : 'Resend Code'}
                    </button>

                    <button 
                        onClick={handleLogout}
                        className="text-sm text-gray-400 hover:text-gray-300 transition-colors flex items-center gap-1.5 mt-2"
                    >
                        <LogOut className="h-4 w-4" />
                        Log out / Switch Account
                    </button>
                </div>
            </motion.div>
        </div>
    );
};

export default VerifyEmail;
