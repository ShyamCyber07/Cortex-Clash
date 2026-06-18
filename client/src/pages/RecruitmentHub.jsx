import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, Search, Plus, Edit2, Trash, Shield, User, 
  Star, Briefcase, Clock, Check, X, ShieldAlert, 
  Sparkles, Brain, Award, Trophy, ChevronRight, RefreshCw 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import UnlockAIModal from '../components/UnlockAIModal';
import SEO from '../components/SEO';

const API = import.meta.env.VITE_API_URL || '';

// Rank tier helper
const getRank = (elo) => {
  if (elo >= 2400) return { label: 'Grandmaster', color: 'from-amber-500 to-yellow-600', icon: '👑' };
  if (elo >= 2000) return { label: 'Master',      color: 'from-purple-500 to-indigo-600', icon: '💎' };
  if (elo >= 1600) return { label: 'Diamond',     color: 'from-blue-500 to-indigo-500', icon: '🔷' };
  if (elo >= 1300) return { label: 'Platinum',    color: 'from-emerald-400 to-teal-600', icon: '🟢' };
  if (elo >= 1100) return { label: 'Gold',        color: 'from-amber-400 to-yellow-500', icon: '🥇' };
  if (elo >= 900)  return { label: 'Silver',      color: 'from-slate-400 to-gray-500', icon: '🥈' };
  return { label: 'Bronze',      color: 'from-orange-700 to-amber-900', icon: '🥉' };
};

const RecruitmentHub = () => {
  const { user } = useAuth();
  const token = localStorage.getItem('token');
  const fetchedTeamRef = useRef(false);

  // Tabs: 'players' (Looking for Team), 'posts' (Looking for Players), 'ai' (AI Matchmaking)
  const [activeTab, setActiveTab] = useState('posts');
  
  // Lists & Choices
  const [games, setGames] = useState([]);
  const [team, setTeam] = useState(null);
  const [isCaptain, setIsCaptain] = useState(false);
  
  // Core lists
  const [playersList, setPlayersList] = useState([]);
  const [postsList, setPostsList] = useState([]);
  
  // AI Suggestions state
  const [aiReport, setAiReport] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);

  // Filters
  const [filterGame, setFilterGame] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterAvailability, setFilterAvailability] = useState('');
  const [filterExperience, setFilterExperience] = useState('');

  // Modals / Drawers state
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [showPostDrawer, setShowPostDrawer] = useState(false);
  const [editingPost, setEditingPost] = useState(null);

  // Profile configuration Form states
  const [profileLookingForTeam, setProfileLookingForTeam] = useState(true);
  const [profileBio, setProfileBio] = useState('');
  const [profileRoles, setProfileRoles] = useState('');
  const [profileGames, setProfileGames] = useState([]);
  const [profileAvailability, setProfileAvailability] = useState('Flexible');
  const [profileExperience, setProfileExperience] = useState('Casual');

  // Recruitment Post Form states
  const [postTitle, setPostTitle] = useState('');
  const [postDescription, setPostDescription] = useState('');
  const [postGameId, setPostGameId] = useState('');
  const [postRoles, setPostRoles] = useState('');
  const [postStatus, setPostStatus] = useState('open');

  // Status & error states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Fetch games
  useEffect(() => {
    const fetchGames = async () => {
      try {
        const res = await fetch(`${API}/api/v1/games`);
        if (res.ok) {
          const data = await res.json();
          setGames(data);
        }
      } catch (err) {
        console.error('Failed to fetch games list', err);
      }
    };
    fetchGames();
  }, []);

  // Fetch user's team details to verify captain role
  useEffect(() => {
    const fetchTeamDetails = async () => {
      if (!user?._id || !token) return;
      if (fetchedTeamRef.current) return;
      fetchedTeamRef.current = true;
      try {
        const res = await fetch(`${API}/api/v1/teams/my-team`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setTeam(data);
          // check if user is captain
          const userIdStr = user._id || user.id;
          const captainIdStr = data.captain?._id || data.captain;
          if (userIdStr && captainIdStr && userIdStr.toString() === captainIdStr.toString()) {
            setIsCaptain(true);
          } else {
            setIsCaptain(false);
          }
        } else {
          setTeam(null);
          setIsCaptain(false);
        }
      } catch (err) {
        console.error('Failed to fetch my-team', err);
        setTeam(null);
        setIsCaptain(false);
      }
    };
    fetchTeamDetails();
  }, [user?._id, token]);

  // Load user's recruitment profile (if exists)
  const loadMyProfile = useCallback(async () => {
    if (!user?._id || !token) return;
    try {
      const res = await fetch(`${API}/api/v1/recruitment/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const profile = await res.json();
        setProfileLookingForTeam(profile.lookingForTeam);
        setProfileBio(profile.bio || '');
        setProfileRoles(profile.roles ? profile.roles.join(', ') : '');
        setProfileGames(profile.games ? profile.games.map(g => g._id || g) : []);
        setProfileAvailability(profile.availability || 'Flexible');
        setProfileExperience(profile.experience || 'Casual');
      }
    } catch (err) {
      console.error('Could not load profile', err);
    }
  }, [token]);

  useEffect(() => {
    if (user) {
      loadMyProfile();
    }
  }, [user?._id, loadMyProfile]);

  // Fetch players list
  const fetchPlayers = useCallback(async () => {
    if (!user?._id || !token) return;
    setLoading(true);
    setError(null);
    try {
      const queryParams = new URLSearchParams();
      if (filterGame) queryParams.append('gameId', filterGame);
      if (filterRole) queryParams.append('role', filterRole);
      if (filterAvailability) queryParams.append('availability', filterAvailability);
      if (filterExperience) queryParams.append('experience', filterExperience);

      const res = await fetch(`${API}/api/v1/recruitment/players?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load players recruitment data.');
      const data = await res.json();
      setPlayersList(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filterGame, filterRole, filterAvailability, filterExperience, token]);

  // Fetch posts list
  const fetchPosts = useCallback(async () => {
    if (!user?._id || !token) return;
    setLoading(true);
    setError(null);
    try {
      const queryParams = new URLSearchParams();
      if (filterGame) queryParams.append('gameId', filterGame);
      if (filterRole) queryParams.append('role', filterRole);

      const res = await fetch(`${API}/api/v1/recruitment/posts?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load vacancy listings.');
      const data = await res.json();
      setPostsList(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filterGame, filterRole, token]);

  // Trigger list loads when filters or tabs change
  useEffect(() => {
    if (activeTab === 'players') {
      fetchPlayers();
    } else if (activeTab === 'posts') {
      fetchPosts();
    }
  }, [activeTab, fetchPlayers, fetchPosts]);

  // Fetch AI Matchmaking recommendations
  const fetchAiMatches = async (forceRefetch = false) => {
    if (!user?._id || !token) return;
    if (aiReport && !forceRefetch) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch(`${API}/api/v1/recruitment/ai-matches`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 429) {
        setIsLimitModalOpen(true);
        throw new Error('Daily AI limit reached. Please configure your custom Gemini API key in settings.');
      }

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Failed to fetch AI compatible match insights');
      }

      const data = await res.json();
      setAiReport(data);
    } catch (err) {
      console.error(err);
      setAiError(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'ai') {
      fetchAiMatches();
    }
  }, [activeTab]);

  // Save Player Profile
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const parsedRoles = profileRoles
        .split(',')
        .map(r => r.trim())
        .filter(r => r.length > 0);

      const res = await fetch(`${API}/api/v1/recruitment/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          lookingForTeam: profileLookingForTeam,
          bio: profileBio,
          roles: parsedRoles,
          games: profileGames,
          availability: profileAvailability,
          experience: profileExperience
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Failed to update recruitment profile');
      }

      setSuccessMsg('Recruitment profile updated successfully.');
      setTimeout(() => setSuccessMsg(null), 4000);
      setShowProfileDrawer(false);
      loadMyProfile();
      if (activeTab === 'players') fetchPlayers();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Create or Update Post
  const handleSavePost = async (e) => {
    e.preventDefault();
    if (!team || !isCaptain) {
      setError('Only team captains are permitted to configure vacancy listings.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const parsedRoles = postRoles
        .split(',')
        .map(r => r.trim())
        .filter(r => r.length > 0);

      const isEdit = !!editingPost;
      const url = isEdit 
        ? `${API}/api/v1/recruitment/posts/${editingPost._id}`
        : `${API}/api/v1/recruitment/posts`;

      const method = isEdit ? 'PUT' : 'POST';

      const bodyContent = isEdit 
        ? {
            title: postTitle,
            description: postDescription,
            gameId: postGameId,
            rolesRequired: parsedRoles,
            status: postStatus
          }
        : {
            teamId: team._id,
            title: postTitle,
            description: postDescription,
            gameId: postGameId,
            rolesRequired: parsedRoles
          };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(bodyContent)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Failed to save recruitment post');
      }

      setSuccessMsg(isEdit ? 'Recruitment post updated successfully.' : 'Recruitment vacancy post created successfully.');
      setTimeout(() => setSuccessMsg(null), 4000);
      setShowPostDrawer(false);
      setEditingPost(null);
      
      // Reset form states
      setPostTitle('');
      setPostDescription('');
      setPostGameId('');
      setPostRoles('');
      setPostStatus('open');

      if (activeTab === 'posts') fetchPosts();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Delete Post
  const handleDeletePost = async (postId) => {
    if (!window.confirm('Are you sure you want to delete this recruitment vacancy post?')) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`${API}/api/v1/recruitment/posts/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || 'Failed to delete recruitment post');
      }

      setSuccessMsg('Recruitment post deleted successfully.');
      setTimeout(() => setSuccessMsg(null), 4000);
      if (activeTab === 'posts') fetchPosts();
    } catch (err) {
      setError(err.message);
    }
  };

  // Open Create Modal
  const openCreatePost = () => {
    setEditingPost(null);
    setPostTitle('');
    setPostDescription('');
    setPostGameId(games[0]?._id || '');
    setPostRoles('');
    setPostStatus('open');
    setShowPostDrawer(true);
  };

  // Open Edit Modal
  const openEditPost = (post) => {
    setEditingPost(post);
    setPostTitle(post.title);
    setPostDescription(post.description);
    setPostGameId(post.gameId?._id || post.gameId);
    setPostRoles(post.rolesRequired ? post.rolesRequired.join(', ') : '');
    setPostStatus(post.status || 'open');
    setShowPostDrawer(true);
  };

  const handleGameCheckboxChange = (gameId) => {
    setProfileGames(prev => {
      if (prev.includes(gameId)) {
        return prev.filter(id => id !== gameId);
      } else {
        return [...prev, gameId];
      }
    });
  };

  return (
    <>
      <SEO 
        title="Esports Recruitment Hub"
        description="Discover elite talent and find the perfect esports team in the Cortex Clash Recruitment Hub. Connect with teams and players today."
        keywords="esports recruitment, find team, hire players, esports vacancies, free agents"
      />
      <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
        
        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Users className="h-5 w-5 text-indigo-400" />
              <span className="text-xs text-indigo-400 font-semibold tracking-wider uppercase">Team Recruits & Agent Hub</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold text-white leading-tight">
              Recruitment <span className="text-gradient">Hub</span>
            </h1>
            <p className="text-xs text-gray-400 mt-1 max-w-2xl">
              Post vacant positions for your esports squad, search free agent listings, or leverage Gemini AI to compute compatibility fits.
            </p>
          </div>
          
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                loadMyProfile();
                setShowProfileDrawer(true);
              }}
              className="px-4 py-2 bg-slate-900 border border-white/10 hover:border-indigo-500/40 text-gray-200 text-sm font-semibold rounded-xl flex items-center gap-2 cursor-pointer transition-all"
            >
              <Edit2 className="h-4 w-4 text-indigo-400" />
              <span>Edit My Profile</span>
            </button>
            
            {isCaptain && (
              <button
                onClick={openCreatePost}
                className="btn-primary px-4 py-2 text-sm font-bold rounded-xl flex items-center gap-2 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create Post</span>
              </button>
            )}
          </div>
        </div>

        {/* Global Notifications */}
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 5 }} 
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm"
          >
            <ShieldAlert className="h-5 w-5 flex-shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}

        {successMsg && (
          <motion.div 
            initial={{ opacity: 0, y: 5 }} 
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-4 rounded-xl text-sm"
          >
            <Check className="h-5 w-5 flex-shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}

        {/* Tabs Bar */}
        <div className="flex border-b border-white/5 space-x-6 overflow-x-auto flex-nowrap scrollbar-none pb-0.5">
          <button
            onClick={() => setActiveTab('posts')}
            className={`pb-4 text-sm font-semibold relative tracking-wide transition-colors whitespace-nowrap ${
              activeTab === 'posts' ? 'text-indigo-400 font-bold' : 'text-gray-400 hover:text-white'
            }`}
          >
            Looking for Players
            {activeTab === 'posts' && (
              <motion.div layoutId="activeRecruitmentTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500" />
            )}
          </button>
          
          <button
            onClick={() => setActiveTab('players')}
            className={`pb-4 text-sm font-semibold relative tracking-wide transition-colors whitespace-nowrap ${
              activeTab === 'players' ? 'text-indigo-400 font-bold' : 'text-gray-400 hover:text-white'
            }`}
          >
            Looking for Team
            {activeTab === 'players' && (
              <motion.div layoutId="activeRecruitmentTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500" />
            )}
          </button>
          
          <button
            onClick={() => setActiveTab('ai')}
            className={`pb-4 text-sm font-semibold relative tracking-wide flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeTab === 'ai' ? 'text-indigo-400 font-bold' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Brain className="h-4 w-4 flex-shrink-0" />
            AI Compatibility Match
            {activeTab === 'ai' && (
              <motion.div layoutId="activeRecruitmentTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500" />
            )}
          </button>
        </div>

        {/* Filters Panel (Only visible for lists) */}
        {activeTab !== 'ai' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-5 glass-card bg-slate-900/40 border-white/5">
            {/* Game filter */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Game Category</label>
              <select
                value={filterGame}
                onChange={(e) => setFilterGame(e.target.value)}
                className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl p-2.5 focus:outline-none focus:border-indigo-500 transition-colors"
              >
                <option value="">All Games</option>
                {games.map(g => (
                  <option key={g._id} value={g._id}>{g.name}</option>
                ))}
              </select>
            </div>

            {/* Role filter */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Search Roles</label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="e.g. support, sniper"
                  value={filterRole}
                  onChange={(e) => setFilterRole(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl pl-9 pr-3 p-2.5 focus:outline-none focus:border-indigo-500 transition-colors"
                />
                <Search className="absolute left-3 top-3 h-3.5 w-3.5 text-gray-500" />
              </div>
            </div>

            {/* Additional Looking for Team Filters */}
            {activeTab === 'players' && (
              <>
                {/* Availability filter */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Availability</label>
                  <select
                    value={filterAvailability}
                    onChange={(e) => setFilterAvailability(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl p-2.5 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">Any Availability</option>
                    <option value="Flexible">Flexible</option>
                    <option value="Weekends">Weekends</option>
                    <option value="Evenings">Evenings</option>
                    <option value="Full Time">Full Time</option>
                  </select>
                </div>

                {/* Experience filter */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Experience Level</label>
                  <select
                    value={filterExperience}
                    onChange={(e) => setFilterExperience(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl p-2.5 focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="">Any Experience</option>
                    <option value="Casual">Casual</option>
                    <option value="Competitive">Competitive</option>
                    <option value="Semi-Pro">Semi-Pro</option>
                    <option value="Pro">Pro</option>
                  </select>
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab Contents */}
        <div>
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400 space-y-3">
              <RefreshCw className="h-8 w-8 animate-spin text-indigo-400" />
              <span className="text-sm font-semibold">Loading listings...</span>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              
              {/* LOOKING FOR PLAYERS (POSTS) */}
              {activeTab === 'posts' && (
                <motion.div
                  key="tab-posts"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-6"
                >
                  {postsList.length === 0 ? (
                    <div className="glass-card p-12 text-center text-gray-500 border-white/5 bg-slate-900/20">
                      <Trophy className="h-10 w-10 text-gray-650 mx-auto mb-3" />
                      <h3 className="text-md font-bold text-gray-300">No Open Vacancies</h3>
                      <p className="text-xs text-gray-500 max-w-md mx-auto mt-2">
                        There are no team recruitment posts matching your filters right now. If you are a captain, click "Create Post" to publish a role opening.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {postsList.map(post => {
                        const isMyPost = user && post.captainId && (post.captainId._id === user._id || post.captainId === user._id);
                        return (
                          <motion.div
                            key={post._id}
                            layout
                            className="glass-card bg-slate-900/40 relative border-indigo-500/5 hover:border-indigo-500/20 transition-all flex flex-col justify-between"
                          >
                            <div className="space-y-4">
                              {/* Post Header */}
                              <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                  <span className="text-[10px] font-bold text-indigo-400 tracking-wider uppercase font-display bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/25">
                                    {post.gameId?.name || 'Esports'}
                                  </span>
                                  <h3 className="text-lg font-bold text-white mt-1.5 leading-snug">{post.title}</h3>
                                  <span className="text-xs text-gray-500 block font-semibold">
                                    Team: <span className="text-gray-350">{post.teamId?.name || 'Recruits'}</span>
                                  </span>
                                </div>

                                {isMyPost && (
                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <button
                                      onClick={() => openEditPost(post)}
                                      className="p-2 rounded-lg bg-slate-950 border border-white/5 hover:border-indigo-500/40 text-gray-400 hover:text-white cursor-pointer transition-colors"
                                      title="Edit Vacancy"
                                    >
                                      <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeletePost(post._id)}
                                      className="p-2 rounded-lg bg-red-950/20 border border-red-500/10 hover:border-red-500/40 text-red-400 hover:text-red-350 cursor-pointer transition-colors"
                                      title="Delete Vacancy"
                                    >
                                      <Trash className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Post Body */}
                              <p className="text-xs text-gray-400 leading-relaxed font-sans min-h-12">
                                {post.description}
                              </p>

                              {/* Required Roles list */}
                              {post.rolesRequired && post.rolesRequired.length > 0 && (
                                <div className="space-y-1.5">
                                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Roles Needed</span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {post.rolesRequired.map((role, idx) => (
                                      <span key={idx} className="text-[10px] font-semibold text-gray-300 bg-white/5 border border-white/10 px-2 py-0.5 rounded-md">
                                        {role}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Footer info */}
                            <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between gap-4">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-slate-950 border border-white/10 flex items-center justify-center text-[10px] text-gray-400 overflow-hidden font-bold">
                                  {post.captainId?.avatar ? (
                                    <img src={post.captainId.avatar} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    post.captainId?.username?.substring(0, 2).toUpperCase() || 'CP'
                                  )}
                                </div>
                                <span className="text-[11px] font-medium text-gray-400">
                                  Captain: <span className="text-gray-300 font-semibold">{post.captainId?.username || 'Captain'}</span>
                                </span>
                              </div>

                              <span className="text-[10px] font-mono text-gray-500">
                                {new Date(post.createdAt).toLocaleDateString()}
                              </span>
                            </div>

                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}

              {/* LOOKING FOR TEAM (PLAYERS) */}
              {activeTab === 'players' && (
                <motion.div
                  key="tab-players"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-6"
                >
                  {playersList.length === 0 ? (
                    <div className="glass-card p-12 text-center text-gray-500 border-white/5 bg-slate-900/20">
                      <User className="h-10 w-10 text-gray-650 mx-auto mb-3" />
                      <h3 className="text-md font-bold text-gray-300">No Free Agents Found</h3>
                      <p className="text-xs text-gray-500 max-w-md mx-auto mt-2">
                        There are no players looking for teams matching your specific filters. Try adjusting game/role search filters.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {playersList.map(profile => {
                        if (!profile.userId) return null;
                        const elo = profile.userId.stats?.rankPoints || 1000;
                        const rank = getRank(elo);
                        const wins = profile.userId.stats?.wins || 0;
                        const losses = profile.userId.stats?.losses || 0;
                        const total = wins + losses;
                        const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

                        return (
                          <motion.div
                            key={profile._id}
                            layout
                            className="glass-card bg-slate-900/40 relative border-indigo-500/5 hover:border-indigo-500/20 transition-all flex flex-col justify-between"
                          >
                            <div className="space-y-5">
                              {/* Player Header */}
                              <div className="flex items-start gap-3.5">
                                <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 flex-shrink-0 overflow-hidden shadow-md">
                                  {profile.userId.avatar ? (
                                    <img src={profile.userId.avatar} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <User className="h-6 w-6" />
                                  )}
                                </div>
                                <div className="space-y-1">
                                  <h3 className="text-base font-bold text-white flex items-center gap-1.5 leading-snug">
                                    {profile.userId.username}
                                  </h3>
                                  <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-gradient-to-r ${rank.color} text-white`}>
                                    <span>{rank.icon}</span>
                                    <span>{rank.label} ({elo})</span>
                                  </div>
                                </div>
                              </div>

                              {/* Bio */}
                              <p className="text-xs text-gray-400 leading-relaxed font-sans min-h-10 italic">
                                "{profile.bio || 'Player has not configured a bio description.'}"
                              </p>

                              {/* Roles & Games */}
                              <div className="space-y-3 pt-2">
                                {/* Games */}
                                {profile.games && profile.games.length > 0 && (
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Games Played</span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {profile.games.map(g => (
                                        <span key={g._id} className="text-[10px] font-semibold text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md">
                                          {g.name}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Roles */}
                                {profile.roles && profile.roles.length > 0 && (
                                  <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Preferred Roles</span>
                                    <div className="flex flex-wrap gap-1.5">
                                      {profile.roles.map((r, idx) => (
                                        <span key={idx} className="text-[10px] font-semibold text-gray-300 bg-white/5 border border-white/10 px-2 py-0.5 rounded-md">
                                          {r}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Player telemetry & details */}
                            <div className="mt-6 pt-4 border-t border-white/5 space-y-3.5">
                              {/* Metadata columns */}
                              <div className="grid grid-cols-2 gap-2 text-[10px] font-semibold text-gray-400">
                                <div className="flex items-center gap-1.5">
                                  <Clock className="h-3.5 w-3.5 text-indigo-400" />
                                  <span>Availability: <span className="text-white font-bold">{profile.availability}</span></span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <Briefcase className="h-3.5 w-3.5 text-indigo-400" />
                                  <span>Experience: <span className="text-white font-bold">{profile.experience}</span></span>
                                </div>
                              </div>

                              {/* Stats table */}
                              <div className="grid grid-cols-3 gap-2 bg-slate-950/50 p-2.5 rounded-xl border border-white/5 text-center">
                                <div>
                                  <span className="text-[8px] font-bold text-gray-500 uppercase tracking-wider block">Wins</span>
                                  <span className="text-xs font-bold font-mono text-gray-300">{wins}</span>
                                </div>
                                <div>
                                  <span className="text-[8px] font-bold text-gray-500 uppercase tracking-wider block">Losses</span>
                                  <span className="text-xs font-bold font-mono text-gray-300">{losses}</span>
                                </div>
                                <div>
                                  <span className="text-[8px] font-bold text-gray-500 uppercase tracking-wider block">Win Rate</span>
                                  <span className="text-xs font-extrabold font-mono text-emerald-450">{winRate}%</span>
                                </div>
                              </div>
                            </div>

                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}

              {/* AI COMPATIBILITY MATCHES */}
              {activeTab === 'ai' && (
                <motion.div
                  key="tab-ai"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-8"
                >
                  {aiLoading ? (
                    <div className="glass-card p-16 text-center border-white/5 space-y-6 flex flex-col items-center justify-center bg-slate-900/20">
                      <div className="relative">
                        <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full blur opacity-30 animate-pulse"></div>
                        <div className="relative w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                          <Brain className="h-9 w-9 animate-spin" style={{ animationDuration: '4s' }} />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-lg font-bold text-white">Gemini AI Matchmaker Processing</h3>
                        <p className="text-xs text-gray-400 max-w-sm mx-auto">
                          Analyzing ELO proximity levels, role synergy combinations, active play histories, and game selections to compile custom compatible teammates.
                        </p>
                      </div>
                    </div>
                  ) : aiError ? (
                    <div className="glass-card p-8 text-center text-red-400 border-red-500/20 bg-slate-900/20 space-y-4">
                      <ShieldAlert className="h-10 w-10 mx-auto" />
                      <h3 className="text-md font-bold text-white">AI Evaluation Error</h3>
                      <p className="text-xs text-gray-400 max-w-md mx-auto">{aiError}</p>
                      <button
                        onClick={() => fetchAiMatches(true)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                      >
                        Retry Evaluation
                      </button>
                    </div>
                  ) : !aiReport || aiReport.recommendations?.length === 0 ? (
                    <div className="glass-card p-12 text-center text-gray-500 border-white/5 bg-slate-900/20">
                      <Sparkles className="h-10 w-10 text-gray-650 mx-auto mb-3" />
                      <h3 className="text-md font-bold text-gray-300">No Compatible Teammates Available</h3>
                      <p className="text-xs text-gray-500 max-w-md mx-auto mt-2">
                        {aiReport?.explanation || 'No other active players configured as looking for a group are currently registered. Adjust your profile and check back later.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-8">
                      {/* AI Diagnostic Overview Card */}
                      <div className="glass-card bg-gradient-to-r from-indigo-900/30 via-slate-950/60 to-purple-900/30 p-6 border-indigo-500/20 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="absolute inset-0 bg-grid-white/[0.02] bg-[size:20px_20px] pointer-events-none"></div>
                        <div className="space-y-2 relative">
                          <div className="flex items-center gap-2 text-indigo-400 font-bold uppercase tracking-wider text-xs">
                            <Sparkles className="h-4 w-4 animate-pulse text-indigo-300" />
                            <span>Gemini AI Matchmaking Diagnostics</span>
                          </div>
                          <h4 className="text-lg font-bold text-white">Global Recruitment Recommendation</h4>
                          <p className="text-xs text-gray-300 leading-relaxed max-w-3xl">
                            {aiReport.explanation}
                          </p>
                        </div>

                        <button
                          onClick={() => fetchAiMatches(true)}
                          className="px-4 py-2.5 bg-indigo-500/10 border border-indigo-500/20 hover:bg-indigo-500/20 text-indigo-300 font-semibold text-xs rounded-xl flex items-center gap-2 flex-shrink-0 self-start md:self-center cursor-pointer transition-all"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Recalculate Matches</span>
                        </button>
                      </div>

                      {/* Suggestions list */}
                      <div className="space-y-6">
                        <h4 className="text-md font-bold text-white flex items-center gap-2">
                          <Users className="h-4 w-4 text-indigo-400" />
                          <span>Suggested Compatible Partners</span>
                        </h4>
                        
                        <div className="grid grid-cols-1 gap-6">
                          {aiReport.recommendations.map((rec, idx) => (
                            <motion.div
                              key={rec.userId || idx}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.1 }}
                              className="glass-card bg-slate-900/40 border-indigo-500/5 hover:border-indigo-500/20 transition-all p-6 flex flex-col md:flex-row items-center md:items-start justify-between gap-6"
                            >
                              <div className="flex flex-col md:flex-row gap-5 items-center md:items-start text-center md:text-left">
                                {/* Rank indicator */}
                                <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border-2 border-indigo-500/20 flex items-center justify-center text-indigo-400 text-xl font-bold flex-shrink-0">
                                  {idx + 1}
                                </div>
                                
                                <div className="space-y-2 max-w-xl">
                                  <h5 className="text-base font-bold text-white flex items-center justify-center md:justify-start gap-2">
                                    {rec.username}
                                  </h5>
                                  <p className="text-xs text-gray-350 leading-relaxed">
                                    {rec.reason}
                                  </p>
                                </div>
                              </div>

                              {/* Progress rings */}
                              <div className="flex gap-6 flex-shrink-0">
                                {/* Match Percentage ring */}
                                <div className="flex flex-col items-center gap-1.5">
                                  <div className="relative w-16 h-16 flex items-center justify-center">
                                    <svg className="w-full h-full transform -rotate-90">
                                      <circle cx="32" cy="32" r="28" className="stroke-slate-800" strokeWidth="4" fill="transparent" />
                                      <circle cx="32" cy="32" r="28" className="stroke-indigo-500" strokeWidth="4" fill="transparent"
                                              strokeDasharray={175.9} strokeDashoffset={175.9 - (175.9 * (rec.matchPercentage || 0)) / 100}
                                              strokeLinecap="round" />
                                    </svg>
                                    <span className="absolute text-xs font-black text-white font-mono">{rec.matchPercentage}%</span>
                                  </div>
                                  <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Match score</span>
                                </div>

                                {/* Compatibility Score ring */}
                                <div className="flex flex-col items-center gap-1.5">
                                  <div className="relative w-16 h-16 flex items-center justify-center">
                                    <svg className="w-full h-full transform -rotate-90">
                                      <circle cx="32" cy="32" r="28" className="stroke-slate-800" strokeWidth="4" fill="transparent" />
                                      <circle cx="32" cy="32" r="28" className="stroke-purple-500" strokeWidth="4" fill="transparent"
                                              strokeDasharray={175.9} strokeDashoffset={175.9 - (175.9 * (rec.compatibilityScore || 0)) / 100}
                                              strokeLinecap="round" />
                                    </svg>
                                    <span className="absolute text-xs font-black text-white font-mono">{rec.compatibilityScore}%</span>
                                  </div>
                                  <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Chemistry</span>
                                </div>
                              </div>

                            </motion.div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

            </AnimatePresence>
          )}
        </div>
      </div>

      {/* DRAWERS / MODALS FOR USER INTERACTION */}

      {/* PROFILE CONFIG DRAWER */}
      <AnimatePresence>
        {showProfileDrawer && (
          <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowProfileDrawer(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-pointer"
            />
            {/* Panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-lg bg-slate-900 border-l border-white/10 h-full p-6 sm:p-8 flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                  <h3 className="text-xl font-display font-extrabold text-white flex items-center gap-2">
                    <User className="h-5 w-5 text-indigo-400" />
                    Configure Recruitment Profile
                  </h3>
                  <button
                    onClick={() => setShowProfileDrawer(false)}
                    className="p-2 rounded-lg bg-slate-950 border border-white/5 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-5">
                  {/* Looking For Team Checkbox */}
                  <div className="flex items-center justify-between bg-slate-950/50 p-4 rounded-xl border border-white/5">
                    <div className="space-y-0.5">
                      <label className="text-xs font-bold text-gray-200">Looking For Team</label>
                      <p className="text-[10px] text-gray-500">Flag yourself as an active free agent searching for squads</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={profileLookingForTeam}
                        onChange={(e) => setProfileLookingForTeam(e.target.checked)}
                        className="sr-only peer" 
                      />
                      <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-gray-300 after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-650"></div>
                    </label>
                  </div>

                  {/* Bio */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Biography Description</label>
                    <textarea
                      placeholder="Share your competitive experiences, playstyles, and tournament plans..."
                      value={profileBio}
                      onChange={(e) => setProfileBio(e.target.value)}
                      rows={3}
                      className="w-full bg-slate-950 border border-white/10 text-gray-250 text-xs font-semibold rounded-xl p-3 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  {/* Preferred Roles */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Play Roles (Comma Separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. Entry Fragger, IGL, Support"
                      value={profileRoles}
                      onChange={(e) => setProfileRoles(e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 text-gray-250 text-xs font-semibold rounded-xl p-3 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  {/* Games Played Checklist */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Select Active Games</label>
                    <div className="grid grid-cols-2 gap-3 max-h-40 overflow-y-auto bg-slate-950/50 p-3 rounded-xl border border-white/5 custom-scrollbar">
                      {games.map(g => {
                        const checked = profileGames.includes(g._id);
                        return (
                          <label key={g._id} className="flex items-center gap-2.5 text-xs text-gray-300 hover:text-white cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleGameCheckboxChange(g._id)}
                              className="w-3.5 h-3.5 rounded accent-indigo-500 bg-slate-950 border-white/10"
                            />
                            <span>{g.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Metadata fields */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Availability</label>
                      <select
                        value={profileAvailability}
                        onChange={(e) => setProfileAvailability(e.target.value)}
                        className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl p-2.5 focus:outline-none focus:border-indigo-500 transition-colors"
                      >
                        <option value="Flexible">Flexible</option>
                        <option value="Weekends">Weekends</option>
                        <option value="Evenings">Evenings</option>
                        <option value="Full Time">Full Time</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Experience Level</label>
                      <select
                        value={profileExperience}
                        onChange={(e) => setProfileExperience(e.target.value)}
                        className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl p-2.5 focus:outline-none focus:border-indigo-500 transition-colors"
                      >
                        <option value="Casual">Casual</option>
                        <option value="Competitive">Competitive</option>
                        <option value="Semi-Pro">Semi-Pro</option>
                        <option value="Pro">Pro</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-6 border-t border-white/5 mt-6">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 btn-primary py-3 px-4 text-xs font-bold rounded-xl transition-all cursor-pointer text-center"
                    >
                      Save Configuration
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowProfileDrawer(false)}
                      className="flex-1 py-3 px-4 bg-slate-950 hover:bg-slate-850 text-gray-400 hover:text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center border border-white/5"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* VACANCY POST CREATION / EDIT DRAWER */}
      <AnimatePresence>
        {showPostDrawer && (
          <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPostDrawer(false)}
              className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm cursor-pointer"
            />
            {/* Panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-lg bg-slate-900 border-l border-white/10 h-full p-6 sm:p-8 flex flex-col justify-between overflow-y-auto"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                  <h3 className="text-xl font-display font-extrabold text-white flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-indigo-400" />
                    {editingPost ? 'Update Recruitment vacancy' : 'Post Recruitment Vacancy'}
                  </h3>
                  <button
                    onClick={() => setShowPostDrawer(false)}
                    className="p-2 rounded-lg bg-slate-950 border border-white/5 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleSavePost} className="space-y-5">
                  {/* Game select */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Game Category</label>
                    <select
                      value={postGameId}
                      onChange={(e) => setPostGameId(e.target.value)}
                      required
                      className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl p-3 focus:outline-none focus:border-indigo-500 transition-colors"
                    >
                      <option value="" disabled>Select Game</option>
                      {games.map(g => (
                        <option key={g._id} value={g._id}>{g.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Title */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Vacancy Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Recruiting IGL for CS2 ESEA Open Season"
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      required
                      className="w-full bg-slate-950 border border-white/10 text-gray-250 text-xs font-semibold rounded-xl p-3 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Vacancy Description</label>
                    <textarea
                      placeholder="Detail team targets, practice schedule routines, player requirements, tournaments participating in..."
                      value={postDescription}
                      onChange={(e) => setPostDescription(e.target.value)}
                      required
                      rows={5}
                      className="w-full bg-slate-950 border border-white/10 text-gray-250 text-xs font-semibold rounded-xl p-3 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  {/* Roles needed */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Roles Required (Comma Separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. Awper, Entry, Lurker"
                      value={postRoles}
                      onChange={(e) => setPostRoles(e.target.value)}
                      className="w-full bg-slate-950 border border-white/10 text-gray-250 text-xs font-semibold rounded-xl p-3 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  {/* Status (Only on edit) */}
                  {editingPost && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Status</label>
                      <select
                        value={postStatus}
                        onChange={(e) => setPostStatus(e.target.value)}
                        className="w-full bg-slate-950 border border-white/10 text-gray-300 text-xs font-semibold rounded-xl p-3 focus:outline-none focus:border-indigo-500 transition-colors"
                      >
                        <option value="open">Open</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  )}

                  <div className="flex gap-3 pt-6 border-t border-white/5 mt-6">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 btn-primary py-3 px-4 text-xs font-bold rounded-xl transition-all cursor-pointer text-center"
                    >
                      {editingPost ? 'Update Vacancy' : 'Create Vacancy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPostDrawer(false)}
                      className="flex-1 py-3 px-4 bg-slate-950 hover:bg-slate-850 text-gray-400 hover:text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer text-center border border-white/5"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <UnlockAIModal isOpen={isLimitModalOpen} onClose={() => setIsLimitModalOpen(false)} />
    </>
  );
};

export default RecruitmentHub;
