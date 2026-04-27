import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Flame, 
  Clock, 
  Plus, 
  Trash2, 
  Search,
  Globe,
  TrendingUp,
  BarChart3
} from 'lucide-react';
import api from '../api';
import { motion } from 'framer-motion';

export default function Ecosystem() {
  const [circles, setCircles] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        api.get('/admin/circles'),
        api.get('/admin/ecosystem/stats')
      ]);
      setCircles(cRes.data || []);
      setStats(sRes.data);
    } catch (err) {
      console.error('Failed to fetch ecosystem data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const deleteCircle = async (id) => {
    if (!confirm('Delete this circle and all its history?')) return;
    try {
      await api.delete(`/admin/circles/${id}`);
      fetchData();
    } catch (err) {
      alert('Delete failed');
    }
  };

  const filteredCircles = circles.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    c.invite_code.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="p-20 text-center text-muted-foreground animate-pulse font-serif italic text-xl">Synchronizing Community Hub...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-12">
      <div>
        <h2 className="text-3xl font-serif font-bold mb-1 text-foreground">Community Ecosystem</h2>
        <p className="text-muted-foreground text-sm">Monitor spiritual circles, community growth, and global engagement.</p>
      </div>

      {/* Hero Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="premium-gradient p-8 rounded-[2rem] text-white shadow-2xl relative overflow-hidden group">
            <Globe className="absolute -right-4 -bottom-4 w-32 h-32 opacity-10 group-hover:scale-110 transition-transform duration-700" />
            <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60 mb-2">Global Community Impact</p>
            <p className="text-4xl font-serif">{stats?.total_pages?.toLocaleString() || 0}</p>
            <p className="text-xs mt-1 opacity-70 font-medium">Total Quran Pages Recited</p>
            <div className="mt-6 flex items-center gap-2">
                <span className="w-2 h-2 bg-accent rounded-full animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.8)]"></span>
                <span className="text-[9px] font-bold uppercase tracking-widest text-accent">Live Pulse Active</span>
            </div>
        </div>

        <div className="glass-card p-8 border-white/5">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-2">Active Circles</p>
            <p className="text-4xl font-serif text-foreground">{circles.length}</p>
            <div className="mt-4 flex items-center gap-2 text-primary">
                <TrendingUp size={14} />
                <span className="text-[10px] font-bold uppercase tracking-widest">↑ 4 new this week</span>
            </div>
        </div>

        <div className="glass-card p-8 border-white/5">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground mb-2">Avg. Engagement</p>
            <p className="text-4xl font-serif text-foreground">{stats?.avg_streak?.toFixed(1) || 0}d</p>
            <p className="text-[10px] text-muted-foreground mt-4 uppercase tracking-widest font-bold">Community Streak Average</p>
        </div>
      </div>

      {/* Management Area */}
      <div className="glass-card p-10 border-white/5 shadow-2xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
            <div>
                <h3 className="font-serif text-2xl text-foreground">Spiritual Circles</h3>
                <p className="text-xs text-muted-foreground mt-1 uppercase font-bold tracking-widest">Moderation & Community Discovery</p>
            </div>
            <div className="flex gap-4 w-full md:w-auto">
                <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50" size={16} />
                    <input 
                        type="text" 
                        placeholder="Search circles or invite codes..." 
                        className="bg-white/5 border border-white/10 rounded-xl py-2.5 pl-12 pr-4 text-sm w-full md:w-64 outline-none focus:border-primary/50"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                </div>
                <button onClick={fetchData} className="p-2.5 bg-white/5 hover:bg-white/10 rounded-xl transition-all">
                    <Clock size={18} className="text-muted-foreground" />
                </button>
            </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {filteredCircles.length === 0 ? (
            <div className="text-center py-20 border-2 border-dashed border-white/5 rounded-3xl">
                <Users size={48} className="mx-auto mb-4 text-muted-foreground/20" />
                <p className="text-muted-foreground font-bold uppercase tracking-widest text-xs">No active circles found</p>
            </div>
          ) : filteredCircles.map(c => (
            <motion.div 
                key={c.id} 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white/5 hover:bg-white/[0.08] p-6 rounded-[1.5rem] border border-white/5 flex items-center justify-between group transition-all"
            >
                <div className="flex items-center gap-6">
                    <div className="w-14 h-14 rounded-2xl premium-gradient flex items-center justify-center text-white shadow-lg">
                        <Users size={24} />
                    </div>
                    <div>
                        <div className="flex items-center gap-3">
                            <h4 className="font-bold text-foreground text-lg">{c.name}</h4>
                            <span className="px-2 py-0.5 bg-accent/20 text-accent text-[9px] font-black uppercase rounded-md tracking-widest">{c.invite_code}</span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1 italic">{c.description || 'No description provided.'}</p>
                        <div className="flex gap-4 mt-3">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                                <Users size={12} className="text-primary" /> {c.member_count} Members
                            </span>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                                <TrendingUp size={12} className="text-accent" /> {c.goal_count || 0} active goals
                            </span>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-3 bg-white/5 text-muted-foreground rounded-xl hover:bg-primary/20 hover:text-primary transition-colors">
                        <BarChart3 size={18}/>
                    </button>
                    <button 
                        onClick={() => deleteCircle(c.id)} 
                        className="p-3 bg-white/5 text-muted-foreground rounded-xl hover:bg-red-500/20 hover:text-red-400 transition-colors"
                    >
                        <Trash2 size={18}/>
                    </button>
                </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
