import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Phone, FileText, Image, LogOut, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const CompleteProfile = () => {
    const navigate = useNavigate();
    const { user, updateUser, logout } = useAuth();
    const [fullName, setFullName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [bio, setBio] = useState('');
    const [avatar, setAvatar] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        // Redirection checks:
        if (!user) {
            navigate('/login', { replace: true });
        } else if (user.isVerified === false) {
            navigate('/verify-email', { replace: true });
        } else if (user.isProfileComplete !== false) {
            navigate('/dashboard', { replace: true });
        }
    }, [user, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!fullName.trim()) return setError('Full Name is required');
        if (!phoneNumber.trim()) return setError('Phone Number is required');
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/users/profile`, {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ 
                    fullName: fullName.trim(), 
                    phoneNumber: phoneNumber.trim(),
                    bio: bio.trim(),
                    avatar: avatar.trim()
                }),
            });

            const data = await response.json();

            if (response.ok) {
                setSuccess('Profile completed successfully!');
                updateUser(data.user);
                setTimeout(() => {
                    navigate('/dashboard', { replace: true });
                }, 1000);
            } else {
                setError(data.message || 'Failed to update profile details');
            }
        } catch (err) {
            setError('Failed to connect to the server');
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login', { replace: true });
    };

    return (
        <div className="min-h-screen flex items-center justify-center relative overflow-hidden pt-24 pb-10">
            <div className="absolute inset-0 bg-slate-900">
                <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/2" />
            </div>

            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }} 
                animate={{ opacity: 1, scale: 1 }} 
                transition={{ duration: 0.4 }}
                className="glass-card w-full max-w-lg p-8 relative z-10 mx-4 border border-slate-700/50 bg-slate-800/40 backdrop-blur-xl rounded-2xl"
            >
                <div className="text-center mb-8">
                    <div className="mx-auto w-12 h-12 bg-indigo-500/10 rounded-full flex items-center justify-center mb-4">
                        <Sparkles className="h-6 w-6 text-indigo-400" />
                    </div>
                    <h2 className="text-3xl font-display font-bold text-white mb-2">Complete Your Profile</h2>
                    <p className="text-gray-400 text-sm mt-2">
                        Please fill in your profile details to unlock all tournament features on CortexClash.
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

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Full Name *</label>
                        <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                            <input 
                                type="text" 
                                required 
                                value={fullName} 
                                onChange={e => setFullName(e.target.value)}
                                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                placeholder="John Doe" 
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Phone Number *</label>
                        <div className="relative">
                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                            <input 
                                type="tel" 
                                required 
                                value={phoneNumber} 
                                onChange={e => setPhoneNumber(e.target.value)}
                                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                placeholder="+1 (555) 000-0000" 
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Bio (Optional)</label>
                        <div className="relative">
                            <FileText className="absolute left-3 top-3 h-5 w-5 text-gray-500" />
                            <textarea 
                                value={bio} 
                                onChange={e => setBio(e.target.value)}
                                rows={3}
                                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none"
                                placeholder="Tell other players about yourself..." 
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">Avatar Image URL (Optional)</label>
                        <div className="relative">
                            <Image className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                            <input 
                                type="url" 
                                value={avatar} 
                                onChange={e => setAvatar(e.target.value)}
                                className="w-full bg-slate-900/50 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                                placeholder="https://example.com/avatar.jpg" 
                            />
                        </div>
                    </div>
                    
                    <button 
                        type="submit" 
                        disabled={loading} 
                        className="w-full btn-primary py-3 rounded-lg font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60 hover:scale-[1.02] transition-all bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 mt-2"
                    >
                        {loading ? 'Saving details...' : 'Save Profile & Continue'}
                    </button>
                </form>

                <div className="mt-6 text-center">
                    <button 
                        onClick={handleLogout}
                        className="text-sm text-gray-400 hover:text-gray-300 transition-colors flex items-center justify-center gap-1.5 mx-auto"
                    >
                        <LogOut className="h-4 w-4" />
                        Log out / Switch Account
                    </button>
                </div>
            </motion.div>
        </div>
    );
};

export default CompleteProfile;
