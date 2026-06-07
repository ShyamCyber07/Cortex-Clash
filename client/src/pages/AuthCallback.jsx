import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Handles the redirect from Google OAuth callback
// URL: /#/auth/callback?token=...&user=...
const AuthCallback = () => {
    const [searchParams] = useSearchParams();
    const { login } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const token = searchParams.get('token');
        const userStr = searchParams.get('user');

        if (token && userStr) {
            try {
                const userData = JSON.parse(decodeURIComponent(userStr));
                login(userData, token);
                if (userData.isVerified === false) {
                    navigate('/verify-email', { replace: true });
                } else if (userData.isProfileComplete === false) {
                    navigate('/complete-profile', { replace: true });
                } else {
                    navigate('/dashboard', { replace: true });
                }
            } catch (e) {
                console.error('Google auth callback parse error:', e);
                navigate('/login?error=google', { replace: true });
            }
        } else {
            // No token — something went wrong
            navigate('/login?error=google', { replace: true });
        }
    }, []);

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-900">
            <div className="flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-gray-400 text-sm">Signing you in...</p>
            </div>
        </div>
    );
};

export default AuthCallback;
