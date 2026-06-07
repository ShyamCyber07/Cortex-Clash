import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShieldCheck, ChevronRight } from 'lucide-react';

const VerifyOtp = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const email = location.state?.email;

    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRefs = useRef([]);

    useEffect(() => {
        if (!email) {
            navigate('/forgot-password', { replace: true });
        }
    }, [email, navigate]);

    const handleChange = (index, value) => {
        // Only allow numbers
        if (value && !/^\d+$/.test(value)) return;

        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);

        // Auto focus next input
        if (value && index < 5) {
            inputRefs.current[index + 1].focus();
        }
    };

    const handleKeyDown = (index, e) => {
        // Auto focus previous input on backspace
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            inputRefs.current[index - 1].focus();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text/plain').trim();
        if (/^\d{6}$/.test(pastedData)) {
            const pastedOtp = pastedData.split('');
            setOtp(pastedOtp);
            inputRefs.current[5].focus();
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const otpString = otp.join('');
        if (otpString.length !== 6) {
            return setError('Please enter the full 6-digit code');
        }

        setError('');
        setLoading(true);

        try {
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/auth/verify-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, otp: otpString }),
            });

            const data = await response.json();

            if (response.ok) {
                // Route to Reset Password page, pass the email and OTP
                navigate('/reset-password', { state: { email, otp: otpString } });
            } else {
                setError(data.message || 'Invalid or expired OTP');
                // Clear the OTP inputs on error
                setOtp(['', '', '', '', '', '']);
                if (inputRefs.current[0]) inputRefs.current[0].focus();
            }
        } catch (err) {
            setError('Failed to connect to the server');
        } finally {
            setLoading(false);
        }
    };

    if (!email) return null;

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden pt-20 pb-10">
            <div className="absolute inset-0 bg-slate-900">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
            </div>

            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}
                className="glass-card w-full max-w-md p-8 relative z-10 mx-4">

                <div className="text-center mb-8">
                    <h2 className="text-3xl font-display font-bold text-white mb-2">Verify Code</h2>
                    <p className="text-gray-400 text-sm">We've sent a 6-digit verification code to <span className="text-indigo-400 font-semibold">{email}</span></p>
                </div>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-6 text-sm text-center">{error}</div>
                )}

                <form onSubmit={handleSubmit} className="space-y-8">
                    <div className="flex justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
                        {otp.map((digit, index) => (
                            <input
                                key={index}
                                ref={(el) => (inputRefs.current[index] = el)}
                                type="text"
                                maxLength={1}
                                value={digit}
                                onChange={(e) => handleChange(index, e.target.value)}
                                onKeyDown={(e) => handleKeyDown(index, e)}
                                className="w-12 h-14 sm:w-14 sm:h-16 text-center text-2xl font-bold bg-slate-900/50 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all placeholder-slate-600"
                                placeholder="•"
                            />
                        ))}
                    </div>
                    
                    <button type="submit" disabled={loading} className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 hover:scale-[1.02] transition-transform">
                        {loading ? 'Verifying...' : <><ShieldCheck className="h-5 w-5" /> Verify Code</>}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm text-gray-400">
                    <span className="mr-1">Didn't receive the code?</span>
                    <Link to="/forgot-password" className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors">Resend Code</Link>
                </div>
            </motion.div>
        </div>
    );
};

export default VerifyOtp;
