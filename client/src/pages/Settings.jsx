import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Settings as SettingsIcon, Shield, Brain, Sparkles, Check, 
  Trash2, Key, Info, RefreshCw, KeyRound, AlertCircle, User, Bell
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { subscribeUserToPush, unsubscribeUserFromPush } from '../utils/pushNotifications';
import SEO from '../components/SEO';

const API = import.meta.env.VITE_API_URL || '';

const Settings = () => {
  const { user, updateUser } = useAuth();
  
  // Profile settings state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  // BYOK state
  const [status, setStatus] = useState(null);
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  
  // Push settings state
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      setPushSupported(true);
      navigator.serviceWorker.ready.then(reg => {
        reg.pushManager.getSubscription().then(sub => {
          setPushSubscribed(!!sub);
        });
      });
    }
  }, []);

  const handlePushToggle = async () => {
    setPushLoading(true);
    try {
      if (pushSubscribed) {
        const success = await unsubscribeUserFromPush();
        if (success) setPushSubscribed(false);
      } else {
        const success = await subscribeUserToPush();
        if (success) setPushSubscribed(true);
      }
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to update push subscription settings.');
    } finally {
      setPushLoading(false);
    }
  };

  useEffect(() => {
    fetchKeyStatus();
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhoneNumber(user.phoneNumber || '');
      setBio(user.bio || '');
      setAvatar(user.avatar || '');
    }
  }, [user]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !phoneNumber.trim()) return;

    setProfileSubmitting(true);
    setProfileSuccess('');
    setProfileError('');

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API}/api/v1/users/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneNumber: phoneNumber.trim(),
          bio: bio.trim(),
          avatar: avatar.trim()
        })
      });

      const data = await res.json();

      if (res.ok) {
        setProfileSuccess('Profile details updated successfully.');
        updateUser(data.user);
      } else {
        throw new Error(data.message || 'Failed to update profile details.');
      }
    } catch (err) {
      console.error(err);
      setProfileError(err.message);
    } finally {
      setProfileSubmitting(false);
    }
  };

  const fetchKeyStatus = async () => {
    const token = localStorage.getItem('token');
    if (!user?._id || !token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/v1/ai/key-status`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setStatus(await res.json());
      }
    } catch (e) {
      console.error('Failed to fetch API key status', e);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectOrUpdate = async (e, isUpdate = false) => {
    e.preventDefault();
    if (!geminiApiKey.trim()) return;

    const token = localStorage.getItem('token');
    if (!user?._id || !token) return;

    setSubmitting(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const endpoint = isUpdate ? 'update-key' : 'connect-key';
      const method = isUpdate ? 'PUT' : 'POST';

      const res = await fetch(`${API}/api/v1/ai/${endpoint}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ geminiApiKey: geminiApiKey.trim() })
      });

      const data = await res.json();

      if (res.ok) {
        setSuccessMsg(data.message || 'Key connected successfully.');
        setGeminiApiKey('');
        fetchKeyStatus();
      } else {
        throw new Error(data.message || 'Key verification failed.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async () => {
    if (!confirm('Are you sure you want to remove your personal Gemini API key? Your usage will fall back to platform limits.')) {
      return;
    }

    const token = localStorage.getItem('token');
    if (!user?._id || !token) return;

    setSubmitting(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      const res = await fetch(`${API}/api/v1/ai/remove-key`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setSuccessMsg(data.message || 'Personal key removed.');
        fetchKeyStatus();
      } else {
        throw new Error(data.message || 'Failed to remove key.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SEO 
        title="Account Settings"
        description="Manage your Cortex Clash account details, security credentials, personalized configurations, push notifications, and Gemini API keys."
        keywords="account settings, profile settings, credentials, BYOK, push notifications, Gemini API settings, security settings"
      />
      <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto min-h-screen pb-16 space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-slate-800 pb-6">
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
          <SettingsIcon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Account Settings</h1>
          <p className="text-sm text-gray-400">Manage your credentials, preferences, and personalized configurations.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left Side: Configuration Card */}
        <div className="md:col-span-2 space-y-6">
          {/* Profile Settings Card */}
          <div className="glass-card bg-slate-900/40 border-slate-800/80 p-6 space-y-6">
            <div className="flex items-center gap-3">
              <User className="h-5 w-5 text-indigo-400" />
              <h2 className="text-lg font-display font-bold text-white">Profile Settings</h2>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              Update your personal details, bio, and profile picture avatar.
            </p>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-400 block">Full Name *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full bg-slate-950 border border-slate-850 text-xs text-white rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 placeholder-slate-600 transition-colors"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-400 block">Phone Number *</label>
                  <input
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full bg-slate-950 border border-slate-850 text-xs text-white rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 placeholder-slate-600 transition-colors"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-400 block">Avatar Image URL (Optional)</label>
                <input
                  type="url"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="w-full bg-slate-950 border border-slate-850 text-xs text-white rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 placeholder-slate-600 transition-colors"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-400 block">Bio (Optional)</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Tell other players about yourself..."
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-850 text-xs text-white rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 placeholder-slate-600 transition-colors resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={profileSubmitting || !fullName.trim() || !phoneNumber.trim()}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-indigo-600/10 cursor-pointer"
              >
                {profileSubmitting ? 'Saving Profile...' : 'Save Profile Details'}
              </button>
            </form>

            {profileSuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-xl flex items-center gap-2">
                <Check className="h-4 w-4" /> {profileSuccess}
              </div>
            )}

            {profileError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-semibold rounded-xl flex items-center gap-2">
                <AlertCircle className="h-4 w-4" /> {profileError}
              </div>
            )}
          </div>

          {/* Push Notifications Card */}
          <div className="glass-card bg-slate-900/40 border-slate-800/80 p-6 space-y-6">
            <div className="flex items-center gap-3">
              <Bell className="h-5 w-5 text-indigo-400" />
              <h2 className="text-lg font-display font-bold text-white">Push Notifications</h2>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              Stay updated in real-time. Enable web push notifications to receive immediate alerts when matches are scheduled, tournaments start, invitations arrive, or badges are unlocked.
            </p>

            {pushSupported ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950/40 border border-slate-850">
                  <div>
                    <span className="text-xs text-gray-500 font-semibold block uppercase tracking-wider">Status</span>
                    <span className="text-sm font-bold text-white mt-1 block">
                      {pushSubscribed ? 'Subscribed to Push Alerts' : 'Push Alerts Disabled'}
                    </span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    pushSubscribed 
                      ? 'bg-emerald-500/15 border border-emerald-500/20 text-emerald-400' 
                      : 'bg-slate-500/15 border border-slate-500/20 text-slate-400'
                  }`}>
                    {pushSubscribed ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <button
                  onClick={handlePushToggle}
                  disabled={pushLoading}
                  className={`px-5 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer border
                    ${pushSubscribed 
                      ? 'bg-red-500/5 hover:bg-red-500/10 text-red-400 border-red-500/15' 
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white border-transparent'}`}
                >
                  {pushLoading ? 'Updating...' : pushSubscribed ? 'Disable Push Alerts' : 'Enable Push Alerts'}
                </button>
              </div>
            ) : (
              <div className="p-4 bg-slate-950/40 border border-slate-850 rounded-xl text-xs text-slate-500">
                Push notifications are not supported on this browser. Try Chrome, Edge, or Safari on desktop or mobile.
              </div>
            )}
          </div>

          <div className="glass-card bg-slate-900/40 border-slate-800/80 p-6 space-y-6">

            <div className="flex items-center gap-3">
              <KeyRound className="h-5 w-5 text-indigo-400" />
              <h2 className="text-lg font-display font-bold text-white">Gemini API Configuration (BYOK)</h2>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              Connect your own personal Google Gemini key to enjoy unlimited, high-priority access to chatbot, diagnostic coach diagnostics, and predictive engines. Keys are encrypted securely and never sent to the browser in plain text.
            </p>

            {loading ? (
              <div className="h-24 bg-slate-800/40 rounded-xl animate-pulse" />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950/40 border border-slate-850">
                  <div>
                    <span className="text-xs text-gray-500 font-semibold block uppercase tracking-wider">Active Provider</span>
                    <span className="text-sm font-bold text-white mt-1 block">
                      {status?.hasCustomGeminiKey ? 'Personal Gemini API Key' : 'Platform Default Key (Limited)'}
                    </span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                    status?.hasCustomGeminiKey 
                      ? 'bg-emerald-500/15 border border-emerald-500/20 text-emerald-400' 
                      : 'bg-indigo-500/15 border border-indigo-500/20 text-indigo-400'
                  }`}>
                    {status?.hasCustomGeminiKey ? 'Unlimited Connected' : 'Platform Shared'}
                  </span>
                </div>

                {/* Form to connect or update key */}
                <form 
                  onSubmit={(e) => handleConnectOrUpdate(e, status?.hasCustomGeminiKey)}
                  className="space-y-3"
                >
                  <label className="text-xs font-semibold text-gray-400 block">
                    {status?.hasCustomGeminiKey ? 'Update Gemini Key' : 'Enter Gemini Key'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={geminiApiKey}
                      onChange={(e) => setGeminiApiKey(e.target.value)}
                      placeholder={status?.hasCustomGeminiKey ? '••••••••••••••••••••••••••••••••' : 'AIzaSy...'}
                      className="flex-1 bg-slate-950 border border-slate-850 text-xs text-white rounded-xl px-4 py-3 focus:outline-none focus:border-indigo-500 placeholder-slate-600 transition-colors"
                      required
                    />
                    <button
                      type="submit"
                      disabled={submitting || !geminiApiKey.trim()}
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-indigo-600/10 cursor-pointer"
                    >
                      {submitting ? 'Connecting...' : status?.hasCustomGeminiKey ? 'Update Key' : 'Connect Key'}
                    </button>
                  </div>
                </form>

                {status?.hasCustomGeminiKey && (
                  <button
                    onClick={handleRemove}
                    disabled={submitting}
                    className="flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300 transition-colors cursor-pointer bg-red-500/5 hover:bg-red-500/10 border border-red-500/15 px-3.5 py-2 rounded-xl"
                  >
                    <Trash2 className="h-4 w-4" /> Remove Key
                  </button>
                )}

                {successMsg && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-xl flex items-center gap-2">
                    <Check className="h-4 w-4" /> {successMsg}
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-semibold rounded-xl flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" /> {errorMsg}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Usage Dashboard Card */}
        <div className="space-y-6">
          <div className="glass-card bg-slate-900/40 border-slate-800/80 p-6 flex flex-col justify-between h-full min-h-[300px]">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <Brain className="h-5 w-5 text-pink-400" />
                <h3 className="text-md font-display font-bold text-white">AI Limits Usage</h3>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">
                Daily limits usage status. Limits reset automatically at midnight daily.
              </p>

              {loading ? (
                <div className="space-y-3 pt-4">
                  <div className="h-4 bg-slate-850/40 rounded-lg animate-pulse" />
                  <div className="h-7 bg-slate-850/40 rounded-lg animate-pulse" />
                </div>
              ) : status?.hasCustomGeminiKey ? (
                <div className="pt-6 space-y-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                    <Sparkles className="h-6 w-6 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-2xl font-display font-extrabold text-white">Unlimited Usage</span>
                    <span className="text-xs text-gray-400 block mt-1">Personal Key Connected</span>
                  </div>
                </div>
              ) : (
                <div className="pt-6 space-y-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-bold text-indigo-400">Daily Free Limit</span>
                    <span className="text-xl font-display font-extrabold text-white">
                      {status?.aiRequestsToday || 0} / 20 <span className="text-xs text-gray-500 font-semibold">used</span>
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-850">
                    <div 
                      className={`h-full transition-all duration-500 rounded-full ${
                        (status?.aiRequestsToday || 0) >= 18 
                          ? 'bg-rose-500' 
                          : (status?.aiRequestsToday || 0) >= 12 
                          ? 'bg-amber-500' 
                          : 'bg-indigo-500'
                      }`}
                      style={{ width: `${Math.min(((status?.aiRequestsToday || 0) / 20) * 100, 100)}%` }}
                    />
                  </div>

                  <span className="text-[10px] text-gray-600 leading-relaxed block bg-slate-950/40 p-2.5 rounded-lg border border-slate-900">
                    Once the 20-request limit is reached, AI features will be locked. Upgrade or connect a personal key to unlock unlimited access.
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between text-[10px] text-gray-500 font-bold uppercase tracking-wider">
              <span>Cortex Clash Engine</span>
              <button 
                onClick={fetchKeyStatus}
                className="text-indigo-400 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RefreshCw className="h-3 w-3" /> Sync stats
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </>
  );
};

export default Settings;
