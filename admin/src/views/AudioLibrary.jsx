import React, { useState, useEffect } from 'react';
import { 
  Music, 
  Mic2, 
  Play, 
  Trash2, 
  Search, 
  Settings,
  Plus,
  Filter,
  Activity,
  HardDrive,
  FileAudio,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import api from '../api';
import { motion, AnimatePresence } from 'framer-motion';
import { FormItem, Input, Select, SubmitButton, StatusMessage } from '../components/UI';

export default function AudioLibrary() {
  const [activeTab, setActiveTab] = useState('assets'); // 'assets' | 'reciters'
  const [assets, setAssets] = useState([]);
  const [reciters, setReciters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [aRes, rRes] = await Promise.all([
        api.get('/admin/audio/library'),
        api.get('/admin/reciters')
      ]);
      setAssets(aRes.data || []);
      setReciters(rRes.data || []);
    } catch (err) {
      console.error('Failed to fetch library data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const deleteAsset = async (id) => {
    if (!confirm('Delete this master asset?')) return;
    try {
      await api.delete(`/admin/audio/library/${id}`);
      fetchData();
    } catch (err) {
      alert('Delete failed');
    }
  };

  const filteredAssets = assets.filter(a => 
    a.entity_type.toLowerCase().includes(search.toLowerCase()) || 
    a.entity_id.toString().includes(search) ||
    (a.reciter_name && a.reciter_name.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-3xl font-serif font-bold mb-1">Audio Library Manager</h2>
          <p className="text-muted-foreground">Orchestrate recitations, studio masters, and reciter profiles.</p>
        </div>
        <div className="flex bg-white/5 p-1 rounded-2xl border border-white/10">
          <TabButton active={activeTab === 'assets'} onClick={() => setActiveTab('assets')} label="Masters" icon={<FileAudio size={16}/>} />
          <TabButton active={activeTab === 'reciters'} onClick={() => setActiveTab('reciters')} label="Reciters" icon={<Mic2 size={16}/>} />
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatMini label="Total Assets" value={assets.length} icon={<Music size={14}/>} color="primary" />
        <StatMini label="Storage" value="1.2 GB" icon={<HardDrive size={14}/>} color="accent" />
        <StatMini label="Reciters" value={reciters.length} icon={<Mic2 size={14}/>} color="primary" />
        <StatMini label="Sync Health" value="98%" icon={<CheckCircle2 size={14}/>} color="emerald" />
      </div>

      {activeTab === 'assets' ? (
        <div className="glass-card p-10 border-white/5">
           <div className="flex flex-col md:flex-row justify-between items-center mb-10 gap-6">
              <h3 className="font-serif text-2xl">Master Asset Browser</h3>
              <div className="relative w-full md:w-80">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
                <input 
                  type="text" 
                  placeholder="Filter by entity or reciter..." 
                  className="bg-white/5 border border-white/10 rounded-xl py-2.5 pl-12 pr-4 w-full text-sm outline-none focus:border-primary/50"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
           </div>

           <div className="overflow-x-auto">
             <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <th className="pb-4">Entity</th>
                    <th className="pb-4">Reciter</th>
                    <th className="pb-4">Duration</th>
                    <th className="pb-4">Size</th>
                    <th className="pb-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredAssets.map((asset) => (
                    <tr key={asset.id} className="group hover:bg-white/5 transition-all">
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-[10px]">
                            {asset.entity_type.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold capitalize">{asset.entity_type}</p>
                            <p className="text-[10px] text-muted-foreground">ID: {asset.entity_id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 text-sm font-medium">{asset.reciter_name || 'System Master'}</td>
                      <td className="py-4 text-xs text-muted-foreground">{Math.floor(asset.duration / 60)}:{(asset.duration % 60).toString().padStart(2, '0')}</td>
                      <td className="py-4 text-xs text-muted-foreground">{(asset.file_size / (1024 * 1024)).toFixed(1)} MB</td>
                      <td className="py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button className="p-2 bg-white/5 hover:bg-primary/20 text-muted-foreground hover:text-primary rounded-lg transition-all">
                            <Play size={14} />
                          </button>
                          <button 
                            onClick={() => deleteAsset(asset.id)}
                            className="p-2 bg-white/5 hover:bg-red-500/20 text-muted-foreground hover:text-red-400 rounded-lg transition-all"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
             </table>
           </div>
        </div>
      ) : (
        <ReciterManager reciters={reciters} onUpdate={fetchData} />
      )}
    </div>
  );
}

function ReciterManager({ reciters, onUpdate }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="font-serif text-2xl">Vocal Profiles</h3>
        <button 
          onClick={() => { setEditing(null); setIsModalOpen(true); }}
          className="bg-primary/10 text-primary px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-primary hover:text-white transition-all shadow-lg shadow-primary/10"
        >
          <Plus size={18} /> Add Reciter
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reciters.map(rec => (
          <motion.div 
            layout
            key={rec.id} 
            className="glass-card p-6 flex flex-col group hover:border-primary/30 transition-all"
          >
            <div className="flex items-center gap-4 mb-6">
              <img src={rec.avatar_url || 'https://via.placeholder.com/150'} className="w-16 h-16 rounded-2xl object-cover border border-white/10 shadow-xl" />
              <div>
                <h4 className="font-bold text-lg">{rec.name}</h4>
                <p className="text-[10px] font-black uppercase tracking-widest text-primary">{rec.style}</p>
              </div>
            </div>
            
            <div className="space-y-3 mb-8">
              <ReciterStat label="Audio Offset" value={`${rec.audio_offset_ms}ms`} />
              <ReciterStat label="Status" value={rec.is_active ? 'Active' : 'Inactive'} status={rec.is_active} />
            </div>

            <div className="mt-auto flex gap-3">
              <button 
                onClick={() => { setEditing(rec); setIsModalOpen(true); }}
                className="flex-1 bg-white/5 hover:bg-white/10 py-2.5 rounded-xl text-xs font-bold transition-all border border-white/5"
              >
                Edit Profile
              </button>
              <button className="p-2.5 bg-white/5 hover:bg-white/10 rounded-xl transition-all border border-white/5">
                <Settings size={14} className="text-muted-foreground" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      <ReciterModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        reciter={editing}
        onSuccess={onUpdate}
      />
    </div>
  );
}

function ReciterStat({ label, value, status }) {
  return (
    <div className="flex justify-between items-center text-[10px]">
      <span className="font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      <span className={`font-black uppercase tracking-widest ${status === true ? 'text-emerald-400' : status === false ? 'text-red-400' : 'text-foreground'}`}>
        {value}
      </span>
    </div>
  );
}

function ReciterModal({ isOpen, onClose, reciter, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    style: 'Murattal',
    avatar_url: '',
    audio_url_template: '',
    audio_offset_ms: 0,
    is_active: true
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (reciter) setFormData({ ...reciter });
    else setFormData({ name: '', slug: '', style: 'Murattal', avatar_url: '', audio_url_template: '', audio_offset_ms: 0, is_active: true });
  }, [reciter, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (reciter) await api.put(`/admin/reciters/${reciter.id}`, formData);
      else await api.post('/admin/reciters', formData);
      onSuccess();
      onClose();
    } catch (err) {
      alert('Save failed');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-card w-full max-w-xl p-10 border-white/10">
        <h3 className="font-serif text-3xl mb-8">{reciter ? 'Update Reciter' : 'New Spiritual Voice'}</h3>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <FormItem label="Reciter Name"><Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Sheikh Sudais" required /></FormItem>
            <FormItem label="Unique Slug"><Input value={formData.slug} onChange={e => setFormData({...formData, slug: e.target.value})} placeholder="e.g. sudais" required /></FormItem>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <FormItem label="Style"><Select value={formData.style} onChange={e => setFormData({...formData, style: e.target.value})}><option value="Murattal">Murattal</option><option value="Mujawwad">Mujawwad</option></Select></FormItem>
            <FormItem label="Offset (MS)"><Input type="number" value={formData.audio_offset_ms} onChange={e => setFormData({...formData, audio_offset_ms: parseInt(e.target.value)})} /></FormItem>
          </div>
          <FormItem label="Avatar URL"><Input value={formData.avatar_url} onChange={e => setFormData({...formData, avatar_url: e.target.value})} /></FormItem>
          <FormItem label="Audio URL Template"><Input value={formData.audio_url_template} onChange={e => setFormData({...formData, audio_url_template: e.target.value})} placeholder="e.g. https://cdn.com/{id}.mp3" /></FormItem>
          <SubmitButton loading={loading} label={reciter ? 'Update Profile' : 'Link Reciter'} />
        </form>
      </motion.div>
    </div>
  );
}

function StatMini({ label, value, icon, color }) {
  return (
    <div className="glass-card p-4 flex items-center justify-between border-white/5">
      <div>
        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{label}</p>
        <p className="text-xl font-serif text-foreground">{value}</p>
      </div>
      <div className={`w-10 h-10 rounded-xl bg-${color}/10 text-${color} flex items-center justify-center`}>
        {icon}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, label, icon }) {
  return (
    <button 
      onClick={onClick}
      className={`px-6 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${active ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-muted-foreground hover:text-white'}`}
    >
      {icon}
      {label}
    </button>
  );
}
