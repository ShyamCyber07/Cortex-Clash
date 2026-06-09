import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Search, Filter, MessageSquare, ArrowLeft, 
    Clock, Tag, HelpCircle, FileText, CheckCircle2, 
    X, AlertTriangle, ShieldAlert
} from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import Table from '../../components/Admin/Table';

const API_URL = import.meta.env.VITE_API_URL;

const SupportManagement = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [tickets, setTickets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedTicket, setSelectedTicket] = useState(null);
    const [singleTicketLoading, setSingleTicketLoading] = useState(false);
    
    // Filters & Search
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');

    // Reply Form states
    const [adminReply, setAdminReply] = useState('');
    const [ticketStatus, setTicketStatus] = useState('open');
    const [submittingReply, setSubmittingReply] = useState(false);

    const token = localStorage.getItem('token');

    const fetchTickets = useCallback(async () => {
        const userStr = localStorage.getItem('user');
        let user = null;
        try {
            if (userStr) user = JSON.parse(userStr);
        } catch (e) {}
        if (!user?._id || !token) {
            setLoading(false);
            return;
        }

        setLoading(true);
        try {
            const queryParams = new URLSearchParams();
            if (categoryFilter !== 'all') queryParams.append('category', categoryFilter);
            if (statusFilter !== 'all') queryParams.append('status', statusFilter);
            if (priorityFilter !== 'all') queryParams.append('priority', priorityFilter);
            if (search.trim()) queryParams.append('search', search.trim());

            const response = await fetch(`${API_URL}/api/v1/support/admin/tickets?${queryParams.toString()}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                setTickets(data);
            }
        } catch (err) {
            console.error('[SupportManagement] Error fetching support tickets:', err);
        } finally {
            setLoading(false);
        }
    }, [categoryFilter, statusFilter, priorityFilter, search, token]);

    useEffect(() => {
        fetchTickets();
    }, [fetchTickets]);

    // Sync ticket ID from URL with drawer state
    useEffect(() => {
        if (!id) {
            setSelectedTicket(null);
            return;
        }

        // If it's already the selected ticket, don't do anything
        if (selectedTicket && selectedTicket._id === id) {
            return;
        }

        // If the ticket is in our list, use it
        const existingTicket = tickets.find(t => t._id === id);
        if (existingTicket) {
            setSelectedTicket(existingTicket);
            setAdminReply(existingTicket.adminReply || '');
            setTicketStatus(existingTicket.status);
            return;
        }

        // Otherwise, fetch it from the API
        const fetchSingleTicket = async () => {
            setSingleTicketLoading(true);
            try {
                const response = await fetch(`${API_URL}/api/v1/support/admin/tickets/${id}`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                if (response.ok) {
                    const ticket = await response.json();
                    setSelectedTicket(ticket);
                    setAdminReply(ticket.adminReply || '');
                    setTicketStatus(ticket.status);
                } else {
                    console.error('[SupportManagement] Failed to fetch single ticket');
                    navigate('/admin/support');
                }
            } catch (err) {
                console.error('[SupportManagement] Error fetching single ticket:', err);
                navigate('/admin/support');
            } finally {
                setSingleTicketLoading(false);
            }
        };

        if (token) {
            fetchSingleTicket();
        }
    }, [id, tickets, selectedTicket, token, navigate]);

    const handleSelectTicket = (ticket) => {
        navigate(`/admin/support/${ticket._id}`);
    };

    const handleSubmitReply = async (e) => {
        e.preventDefault();
        if (!selectedTicket) return;

        const userStr = localStorage.getItem('user');
        let user = null;
        try {
            if (userStr) user = JSON.parse(userStr);
        } catch (e) {}
        if (!user?._id || !token) return;

        setSubmittingReply(true);
        try {
            const response = await fetch(`${API_URL}/api/v1/support/admin/tickets/${selectedTicket._id}/reply`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    adminReply,
                    status: ticketStatus
                })
            });

            if (response.ok) {
                const updatedTicket = await response.json();
                // Update ticket in main list
                setTickets(prev => prev.map(t => t._id === updatedTicket._id ? updatedTicket : t));
                navigate('/admin/support');
            } else {
                const data = await response.json();
                alert(data.message || 'Failed to submit reply.');
            }
        } catch (err) {
            console.error('[SupportManagement] Error replying to ticket:', err);
            alert('Server error while saving reply.');
        } finally {
            setSubmittingReply(false);
        }
    };

    const columns = ['Ticket ID', 'Player', 'Category', 'Priority', 'Subject', 'Status', 'Submitted'];

    return (
        <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen pb-16">
            
            {/* Header */}
            <div className="mb-8 flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-display font-bold text-white flex items-center gap-3">
                        <ShieldAlert className="h-8 w-8 text-indigo-500 animate-pulse" /> Support Center Inbox
                    </h1>
                    <p className="text-gray-400 mt-1 text-sm">Review user tickets, change inquiry status, and submit replies.</p>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="glass-card p-4 mb-6 grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
                {/* Search */}
                <div className="relative md:col-span-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-gray-500" />
                    <input
                        type="text"
                        placeholder="Search ticket ID or subject..."
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 transition-colors"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                {/* Category Filter */}
                <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-gray-500 shrink-0" />
                    <select
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                        <option value="all">All Categories</option>
                        <option value="Tournament">Tournament</option>
                        <option value="Billing">Billing</option>
                        <option value="Bug Report">Bug Report</option>
                        <option value="Account">Account</option>
                        <option value="Other">Other</option>
                    </select>
                </div>

                {/* Priority Filter */}
                <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-gray-500 shrink-0" />
                    <select
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
                        value={priorityFilter}
                        onChange={(e) => setPriorityFilter(e.target.value)}
                    >
                        <option value="all">All Priorities</option>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                    </select>
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-gray-500 shrink-0" />
                    <select
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="all">All Statuses</option>
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                    </select>
                </div>
            </div>

            {/* Support Tickets Table */}
            {loading ? (
                <div className="text-center text-indigo-400 py-12 font-bold animate-pulse">Loading tickets from inbox...</div>
            ) : (
                <Table
                    headers={columns}
                    data={tickets}
                    emptyMessage="No tickets match the active filters."
                    renderRow={(ticket) => (
                        <>
                            {/* Ticket ID */}
                            <td className="p-4 font-mono text-xs font-semibold text-slate-400">
                                {ticket.ticketId}
                            </td>
                            {/* User details */}
                            <td className="p-4">
                                <div>
                                    <div className="font-bold text-xs text-white">{ticket.userId?.username || 'Unknown'}</div>
                                    <div className="text-[10px] text-slate-500">{ticket.userId?.email || 'N/A'}</div>
                                </div>
                            </td>
                            {/* Category */}
                            <td className="p-4 text-xs font-semibold text-gray-300">
                                {ticket.category}
                            </td>
                            {/* Priority Badge */}
                            <td className="p-4">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize
                                    ${ticket.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                                      ticket.priority === 'medium' ? 'bg-amber-500/20 text-amber-400' :
                                      'bg-blue-500/20 text-blue-400'}`}>
                                    {ticket.priority}
                                </span>
                            </td>
                            {/* Subject */}
                            <td className="p-4 text-xs text-white max-w-[180px] truncate" title={ticket.subject}>
                                {ticket.subject}
                            </td>
                            {/* Status Badge */}
                            <td className="p-4">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize 
                                    ${ticket.status === 'open' ? 'bg-indigo-500/20 text-indigo-400' :
                                      ticket.status === 'in_progress' ? 'bg-amber-500/20 text-amber-400' :
                                      ticket.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' :
                                      'bg-slate-700 text-gray-400'}`}>
                                    {ticket.status.replace('_', ' ')}
                                </span>
                            </td>
                            {/* Date */}
                            <td className="p-4 text-[10px] text-slate-500">
                                {new Date(ticket.createdAt).toLocaleString(undefined, {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                })}
                            </td>
                        </>
                    )}
                    renderCard={(ticket) => (
                        <div className="space-y-2 text-xs">
                            <div className="flex justify-between items-start">
                                <div>
                                    <span className="text-[10px] font-mono text-indigo-400">{ticket.ticketId}</span>
                                    <div className="font-bold text-white text-sm mt-0.5">{ticket.subject}</div>
                                </div>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize 
                                    ${ticket.status === 'open' ? 'bg-indigo-500/20 text-indigo-400' :
                                      ticket.status === 'in_progress' ? 'bg-amber-500/20 text-amber-400' :
                                      ticket.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' :
                                      'bg-slate-700 text-gray-400'}`}>
                                    {ticket.status.replace('_', ' ')}
                                </span>
                            </div>
                            <div className="flex justify-between items-center border-t border-slate-700/50 pt-2 mt-2">
                                <span className="text-gray-500 uppercase font-semibold tracking-wider text-[9px]">Player:</span>
                                <span className="text-white font-medium">{ticket.userId?.username || 'Unknown'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500 uppercase font-semibold tracking-wider text-[9px]">Email:</span>
                                <span className="text-slate-400 font-medium truncate max-w-[180px]">{ticket.userId?.email || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500 uppercase font-semibold tracking-wider text-[9px]">Category:</span>
                                <span className="text-gray-300 font-semibold">{ticket.category}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500 uppercase font-semibold tracking-wider text-[9px]">Priority:</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize
                                    ${ticket.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                                      ticket.priority === 'medium' ? 'bg-amber-500/20 text-amber-400' :
                                      'bg-blue-500/20 text-blue-400'}`}>
                                    {ticket.priority}
                                </span>
                            </div>
                            <div className="flex justify-between items-center text-[10px] text-slate-500 pt-1">
                                <span>Submitted:</span>
                                <span>{new Date(ticket.createdAt).toLocaleString()}</span>
                            </div>
                        </div>
                    )}
                    actions={(ticket) => (
                        <button
                            onClick={() => handleSelectTicket(ticket)}
                            className="p-1.5 hover:bg-slate-700 rounded-lg text-indigo-400 hover:text-white transition-colors cursor-pointer inline-flex items-center gap-1.5 text-xs font-bold"
                            title="Open ticket details and reply"
                        >
                            <MessageSquare className="h-4 w-4" /> Reply
                        </button>
                    )}
                />
            )}

            {/* Ticket Detail & Reply Sliding Drawer */}
            <AnimatePresence>
                {(selectedTicket || singleTicketLoading) && (
                    <>
                        {/* Backdrop */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 0.6 }}
                            exit={{ opacity: 0 }}
                            onClick={() => navigate('/admin/support')}
                            className="fixed inset-0 bg-black/70 z-50 backdrop-blur-sm"
                        />
                        {/* Side Drawer */}
                        <motion.div
                            initial={{ x: '100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '100%' }}
                            transition={{ type: 'spring', damping: 24, stiffness: 180 }}
                            className="fixed top-0 right-0 bottom-0 w-full sm:w-[500px] bg-slate-900 border-l border-slate-800 shadow-2xl z-50 flex flex-col p-6 overflow-hidden"
                        >
                            {/* Drawer Header */}
                            <div className="flex justify-between items-start border-b border-slate-800 pb-4 mb-4">
                                {singleTicketLoading ? (
                                    <div>
                                        <h3 className="text-lg font-bold text-white mt-1">Loading Ticket...</h3>
                                    </div>
                                ) : (
                                    <div>
                                        <span className="text-xs font-mono text-indigo-400">{selectedTicket?.ticketId}</span>
                                        <h3 className="text-lg font-bold text-white mt-1">{selectedTicket?.subject}</h3>
                                    </div>
                                )}
                                <button 
                                    onClick={() => navigate('/admin/support')}
                                    className="p-1 text-gray-500 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>

                            {singleTicketLoading ? (
                                <div className="flex-1 flex items-center justify-center text-indigo-400 font-bold animate-pulse">
                                    Loading details...
                                </div>
                            ) : (
                                <>
                                    {/* Ticket Attributes Grid */}
                                    <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
                                        <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-800">
                                            <span className="text-slate-500 block mb-0.5">Player</span>
                                            <span className="font-bold text-white">{selectedTicket?.userId?.username || 'Unknown'}</span>
                                            <span className="text-slate-400 text-[10px] block mt-0.5">{selectedTicket?.userId?.email || 'N/A'}</span>
                                        </div>
                                        <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-800">
                                            <span className="text-slate-505 block mb-0.5">Category</span>
                                            <span className="font-bold text-white flex items-center gap-1">
                                                <Tag className="h-3 w-3 text-indigo-400" /> {selectedTicket?.category}
                                            </span>
                                        </div>
                                        <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-800">
                                            <span className="text-slate-500 block mb-0.5">Priority</span>
                                            <span className={`font-bold capitalize
                                                ${selectedTicket?.priority === 'high' ? 'text-red-400' :
                                                  selectedTicket?.priority === 'medium' ? 'text-amber-400' :
                                                  'text-blue-400'}`}>
                                                {selectedTicket?.priority}
                                            </span>
                                        </div>
                                        <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-800">
                                            <span className="text-slate-500 block mb-0.5">Submitted On</span>
                                            <span className="text-white font-medium">
                                                {selectedTicket?.createdAt ? new Date(selectedTicket.createdAt).toLocaleString() : ''}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Ticket Description Message */}
                                    <div className="flex-1 overflow-y-auto space-y-4 pr-1 custom-scrollbar mb-4">
                                        <div className="bg-slate-950/40 border border-slate-800 rounded-xl p-4">
                                            <h4 className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">Original Message</h4>
                                            <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{selectedTicket?.message}</p>
                                        </div>

                                        {/* Form to compose Admin Reply */}
                                        <form onSubmit={handleSubmitReply} className="space-y-4 border-t border-slate-800 pt-4">
                                            <div>
                                                <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-1.5">Change Status</label>
                                                <div className="flex gap-2">
                                                    {['open', 'in_progress', 'resolved', 'closed'].map(st => (
                                                        <button
                                                            key={st}
                                                            type="button"
                                                            onClick={() => setTicketStatus(st)}
                                                            className={`flex-1 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-all cursor-pointer ${
                                                                ticketStatus === st 
                                                                    ? 'bg-indigo-650 border-indigo-500 text-white shadow-md shadow-indigo-500/20' 
                                                                    : 'bg-slate-850 border-slate-800 text-slate-400 hover:border-slate-700'
                                                            }`}
                                                        >
                                                            {st.replace('_', ' ')}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div>
                                                <label className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block mb-1.5">Compose Reply</label>
                                                <textarea
                                                    value={adminReply}
                                                    onChange={(e) => setAdminReply(e.target.value)}
                                                    rows={6}
                                                    placeholder="Write your official response to the player here..."
                                                    className="w-full bg-slate-950/60 border border-slate-700/60 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500 resize-none leading-relaxed"
                                                    required
                                                />
                                            </div>

                                            <div className="flex gap-3 pt-2">
                                                <button
                                                    type="button"
                                                    onClick={() => navigate('/admin/support')}
                                                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700/50 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    type="submit"
                                                    disabled={submittingReply || !adminReply.trim()}
                                                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                                >
                                                    {submittingReply ? 'Saving...' : 'Submit Reply & Alert Player'}
                                                </button>
                                            </div>
                                        </form>
                                    </div>
                                </>
                            )}
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
};

export default SupportManagement;
