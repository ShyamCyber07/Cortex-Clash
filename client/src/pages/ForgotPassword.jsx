import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, ChevronRight } from 'lucide-react';

const ForgotPassword = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleEmailSubmit = async (e) => {
        e.preventDefault();
        if (!email.trim()) return setError('Please enter your email');
        setError('');
        setLoading(true);

        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim() }),
            });

            const data = await response.json();

            if (response.ok) {
                // Route to Verify OTP page, pass the email
                navigate('/verify-otp', { state: { email: email.trim() } });
            } else {
                setError(data.message || 'Failed to request password reset');
            }
        } catch (err) {
            setError('Failed to connect to the server');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden pt-20 pb-10">
            <div className="absolute inset-0 bg-slate-900">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
            </div>

            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}
                className="glass-card w-full max-w-md p-8 relative z-10 mx-4">

                <div className="text-center mb-8">
                    <h2 className="text-3xl font-display font-bold text-white mb-2">Forgot Password</h2>
                    <p className="text-gray-400 text-sm">Enter the email linked to your account. We'll send you a 6-digit verification code.</p>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-6 text-sm text-center">{error}</div>
                )}

                <form onSubmit={handleEmailSubmit} className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Email Address</label>
                        <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                placeholder="player@cortexclash.com" />
                        </div>
                    </div>
                    
                    <button type="submit" disabled={loading} className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 hover:scale-[1.02] transition-transform">
                        {loading ? 'Sending...' : <><ChevronRight className="h-5 w-5" /> Send Code</>}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm text-gray-400">
                    <Link to="/login" className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors">Back to Login</Link>
                </div>
            </motion.div>
        </div>
    );
};

export default ForgotPassword;
