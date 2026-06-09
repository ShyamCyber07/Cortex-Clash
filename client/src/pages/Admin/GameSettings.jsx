import { useState, useEffect, useRef } from 'react';
import { Plus, Edit2, Trash2, Upload, ImageIcon } from 'lucide-react';
import { adminService } from '../../services/adminService';
import Table from '../../components/Admin/Table';

// Compress and convert image to base64 (max 400px, quality 0.7) — keeps payload small
const compressImageToBase64 = (file) => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
            const MAX = 400;
            const scale = Math.min(MAX / img.width, MAX / img.height, 1);
            const canvas = document.createElement('canvas');
            canvas.width  = Math.round(img.width  * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(objectUrl);
            resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = reject;
        img.src = objectUrl;
    });
};

// Upload image — tries Cloudinary first, falls back to compressed base64
const uploadImageToCloudinary = async (file) => {
    const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

    if (CLOUD_NAME && UPLOAD_PRESET) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('upload_preset', UPLOAD_PRESET);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
            method: 'POST',
            body: formData,
        });
        if (res.ok) {
            const data = await res.json();
            return data.secure_url;
        }
    }

    // Fallback: compress to base64
    return compressImageToBase64(file);
};

const GameSettings = () => {
    const [games, setGames] = useState([]);
    const [editingGame, setEditingGame] = useState(null);
    const [isCreating, setIsCreating] = useState(false);
    const [formData, setFormData] = useState({});
    const [iconPreview, setIconPreview] = useState('');
    const [iconUploading, setIconUploading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const fileInputRef = useRef(null);

    const loadGames = async () => {
        try {
            const data = await adminService.getGames();
            setGames(data);
        } catch (error) {
            console.error(error);
        }
    };

    useEffect(() => {
        loadGames();
    }, []);

    const handleEdit = (game) => {
        setEditingGame(game._id);
        const { _id, __v, createdAt, updatedAt, ...editableData } = game;
        setFormData({
            ...editableData,
            supportedFormats: editableData.supportedFormats.join(', '),
        });
        setIconPreview(game.icon || '');
        setIsCreating(false);
    };

    const handleCreate = () => {
        setEditingGame('new');
        setFormData({
            name: '', slug: '', description: '',
            supportedFormats: '5v5', maxPlayersPerTeam: 5,
            scoringType: 'win-loss', defaultRules: '',
            icon: '', banner: '', status: 'active'
        });
        setIconPreview('');
        setIsCreating(true);
    };

    const handleIconFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setIconUploading(true);
        try {
            const url = await uploadImageToCloudinary(file);
            setFormData(prev => ({ ...prev, icon: url }));
            setIconPreview(url);
        } catch {
            alert('Failed to upload image. Please try again.');
        } finally {
            setIconUploading(false);
        }
    };

    const handleSave = async () => {
        setSaveError('');
        setSaving(true);
        try {
            const payload = {
                ...formData,
                supportedFormats: formData.supportedFormats
                    ? formData.supportedFormats.split(',').map(s => s.trim()).filter(Boolean)
                    : []
            };

            if (isCreating) {
                await adminService.createGame(payload);
            } else {
                await adminService.updateGame(editingGame, payload);
            }
            setEditingGame(null);
            setSaveError('');
            loadGames();
        } catch (error) {
            setSaveError(error.message || 'Failed to save game. Check all fields and try again.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this game? This will break tournaments using it.')) return;
        try {
            await adminService.deleteGame(id);
            setGames(games.filter(g => g._id !== id));
        } catch (error) {
            alert('Failed to delete game');
        }
    };

    
    const columns = ['Name', 'Slug', 'Type', 'Formats', 'Status'];

    return (
        <div className="pt-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-display font-bold text-white mb-2">Game Settings</h1>
                    <p className="text-gray-400">Configure supported esports titles.</p>
                </div>
                <button
                    onClick={handleCreate}
                    className="btn-primary py-2 px-4 rounded-lg font-bold flex items-center gap-2"
                >
                    <Plus className="h-5 w-5" /> Add Game
                </button>
            </div>

            {}
            {editingGame && (
                <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
                    <div className="bg-slate-900 border border-slate-700 rounded-xl p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <h2 className="text-2xl font-bold text-white mb-6">
                            {isCreating ? 'Add New Game' : 'Edit Game'}
                        </h2>

                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm text-gray-400">Name</label>
                                    <input
                                        className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white"
                                        value={formData.name || ''}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="text-sm text-gray-400">Slug (URL)</label>
                                    <input
                                        className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white"
                                        value={formData.slug || ''}
                                        onChange={e => setFormData({ ...formData, slug: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-sm text-gray-400">Description</label>
                                <textarea
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white h-20"
                                    value={formData.description || ''}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm text-gray-400">Scoring Type</label>
                                    <select
                                        className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white"
                                        value={formData.scoringType || 'win-loss'}
                                        onChange={e => setFormData({ ...formData, scoringType: e.target.value })}
                                    >
                                        <option value="win-loss">Win/Loss</option>
                                        <option value="round-based">Round Based (Valorant/CS)</option>
                                        <option value="points-based">Points Based (Battle Royale)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-sm text-gray-400">Max Team Size</label>
                                    <input
                                        type="number"
                                        className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white"
                                        value={formData.maxPlayersPerTeam || 1}
                                        onChange={e => setFormData({ ...formData, maxPlayersPerTeam: parseInt(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="text-sm text-gray-400">Formats (comma separated)</label>
                                <input
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white"
                                    value={formData.supportedFormats || ''}
                                    onChange={e => setFormData({ ...formData, supportedFormats: e.target.value })}
                                    placeholder="5v5, 1v1"
                                />
                            </div>

                            <div>
                                <label className="text-sm text-gray-400">Game Status</label>
                                <div className="flex gap-3 mt-2">
                                    {[
                                        { value: 'active',   label: 'Active',   color: 'emerald' },
                                        { value: 'upcoming', label: 'Upcoming', color: 'blue'    },
                                        { value: 'inactive', label: 'Inactive', color: 'gray'    },
                                    ].map(opt => (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, status: opt.value })}
                                            className={`flex-1 py-2 rounded-lg text-sm font-semibold border transition-all ${
                                                formData.status === opt.value
                                                    ? opt.color === 'emerald' ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-400'
                                                    : opt.color === 'blue'    ? 'bg-blue-500/20 border-blue-500/60 text-blue-400'
                                                    :                           'bg-gray-700/60 border-gray-500/60 text-gray-300'
                                                    : 'bg-slate-800 border-slate-700 text-gray-500 hover:border-slate-500'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-sm text-gray-400">Game Icon</label>
                                {/* Hidden file input */}
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleIconFileChange}
                                />
                                <div className="flex items-center gap-3 mt-1">
                                    {/* Preview */}
                                    <div className="w-14 h-14 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                        {iconPreview
                                            ? <img src={iconPreview} alt="icon" className="w-full h-full object-cover" />
                                            : <ImageIcon className="h-6 w-6 text-gray-600" />}
                                    </div>
                                    <div className="flex-1">
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={iconUploading}
                                            className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 border border-slate-600 rounded-lg text-sm text-white transition-colors disabled:opacity-50"
                                        >
                                            <Upload className="h-4 w-4" />
                                            {iconUploading ? 'Uploading...' : 'Browse Image'}
                                        </button>
                                        <p className="text-xs text-gray-500 mt-1">PNG, JPG, SVG up to 2MB</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-4 mt-8">
                            {saveError && (
                                <p className="text-red-400 text-sm flex-1 flex items-center">{saveError}</p>
                            )}
                            <button
                                onClick={() => { setEditingGame(null); setSaveError(''); }}
                                className="px-4 py-2 text-gray-400 hover:text-white"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={saving || iconUploading}
                                className="btn-primary px-6 py-2 rounded-lg font-bold text-white disabled:opacity-60 flex items-center gap-2"
                            >
                                {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <Table
                headers={columns}
                data={games}
                renderRow={(game) => (
                    <>
                        <td className="p-4 font-bold text-white">
                            <div className="flex items-center gap-3">
                                {game.icon
                                    ? <img src={game.icon} alt={game.name} className="w-8 h-8 rounded-lg object-cover border border-slate-700 flex-shrink-0" />
                                    : <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center flex-shrink-0 text-xs font-bold text-gray-400">{game.name[0]}</div>
                                }
                                {game.name}
                            </div>
                        </td>
                        <td className="p-4 text-gray-400 font-mono text-sm">{game.slug}</td>
                        <td className="p-4 text-gray-300">{game.scoringType}</td>
                        <td className="p-4 text-gray-400">{game.supportedFormats.join(', ')}</td>
                        <td className="p-4">
                            {(() => {
                                const s = game.status || 'active';
                                const cfg = {
                                    active:   { label: 'Active',   cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
                                    upcoming: { label: 'Upcoming', cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20'         },
                                    inactive: { label: 'Inactive', cls: 'bg-gray-700/50 text-gray-400 border-gray-600/30'         },
                                }[s] || { label: s, cls: 'bg-gray-700/50 text-gray-400' };
                                return (
                                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${cfg.cls}`}>
                                        {cfg.label}
                                    </span>
                                );
                            })()}
                        </td>
                    </>
                )}
                renderCard={(game) => (
                    <div className="space-y-2 text-xs">
                        <div className="flex items-center gap-3">
                            {game.icon
                                ? <img src={game.icon} alt={game.name} className="w-8 h-8 rounded-lg object-cover border border-slate-700 flex-shrink-0" />
                                : <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center flex-shrink-0 text-xs font-bold text-gray-400">{game.name[0]}</div>
                            }
                            <div>
                                <div className="font-bold text-white text-sm">{game.name}</div>
                                <div className="text-gray-500 font-mono text-[10px]">{game.slug}</div>
                            </div>
                        </div>
                        <div className="flex justify-between items-center border-t border-slate-700/50 pt-2 mt-2">
                            <span className="text-gray-500 uppercase font-semibold tracking-wider text-[9px]">Type:</span>
                            <span className="text-gray-300 capitalize">{game.scoringType}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-500 uppercase font-semibold tracking-wider text-[9px]">Formats:</span>
                            <span className="text-gray-300">{game.supportedFormats.join(', ')}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-500 uppercase font-semibold tracking-wider text-[9px]">Status:</span>
                            {(() => {
                                const s = game.status || 'active';
                                const cfg = {
                                    active:   { label: 'Active',   cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
                                    upcoming: { label: 'Upcoming', cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20'         },
                                    inactive: { label: 'Inactive', cls: 'bg-gray-700/50 text-gray-400 border-gray-600/30'         },
                                }[s] || { label: s, cls: 'bg-gray-700/50 text-gray-400' };
                                return (
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.cls}`}>
                                        {cfg.label}
                                    </span>
                                );
                            })()}
                        </div>
                    </div>
                )}
                actions={(game) => (
                    <div className="flex justify-end gap-2">
                        <button onClick={() => handleEdit(game)} className="p-2 text-indigo-400 hover:bg-slate-700 rounded">
                            <Edit2 className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDelete(game._id)} className="p-2 text-red-400 hover:bg-slate-700 rounded">
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                )}
            />
        </div>
    );
};

export default GameSettings;
