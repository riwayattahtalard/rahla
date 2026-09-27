import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { Users, BookOpen, Activity, TrendingUp, Flame, Globe2 } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api';

// Overview: real numbers only. When a figure can't be loaded it shows "—",
// never an invented value.

const tooltip = { backgroundColor: '#111827', border: '1px solid #ffffff10', borderRadius: '12px' };
const fmt = (n) => (typeof n === 'number' ? n.toLocaleString() : '—');

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [insights, setInsights] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/admin/ecosystem/stats'), api.get('/admin/insights')])
      .then(([s, i]) => { setStats(s.data); setInsights(i.data); })
      .catch(() => setError(true));
  }, []);

  const sections = (insights?.sections || []).map((s, i) => ({ name: `${i + 1}. ${s.title}`, started: s.started, finished: s.finished }));

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div>
        <h2 className="text-3xl font-serif font-bold mb-1">Ecosystem Insights</h2>
        <p className="text-muted-foreground">Engagement across the app. Details of the learning path are in “Path & Kids”.</p>
        {error && <p className="text-sm text-red-400 mt-2">Some figures could not be loaded.</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard icon={Users} label="Registered users" value={fmt(stats?.total_users)} note={stats ? `${fmt(stats.active_7d)} active this week` : null} />
        <StatCard icon={BookOpen} label="Surahs opened" value={fmt(stats?.total_pages)} note="all time" />
        <StatCard icon={Flame} label="Average streak" value={stats ? `${stats.avg_streak.toFixed(1)} d` : '—'} note="learners with a streak" color="gold" />
        <StatCard icon={Globe2} label="Countries" value={fmt(stats?.total_countries)} note={stats ? `${fmt(stats.total_circles)} circles` : null} color="gold" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card h-[400px] flex flex-col">
          <h3 className="font-bold text-lg flex items-center gap-2 mb-8">
            <TrendingUp size={20} className="text-primary" />
            XP earned per day (14 days)
          </h3>
          <div className="flex-1">
            {insights ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={insights.xp_by_day}>
                  <defs>
                    <linearGradient id="colorXp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                  <XAxis dataKey="day" tickFormatter={(d) => d.slice(5)} axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} dy={10} />
                  <YAxis hide />
                  <Tooltip contentStyle={tooltip} itemStyle={{ color: '#10B981' }} />
                  <Area type="monotone" dataKey="value" name="XP" stroke="#10B981" strokeWidth={3} fillOpacity={1} fill="url(#colorXp)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <div className="h-full animate-pulse bg-white/5 rounded-xl" />}
          </div>
        </div>

        <div className="glass-card h-[400px] flex flex-col">
          <h3 className="font-bold text-lg mb-8 flex items-center gap-2">
            <Activity size={20} className="text-accent" />
            Learners per Path section
          </h3>
          <div className="flex-1">
            {insights ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sections} layout="vertical">
                  <XAxis type="number" hide allowDecimals={false} />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#fff', fontSize: 11 }} width={130} />
                  <Tooltip cursor={{ fill: 'transparent' }} contentStyle={tooltip} />
                  <Bar dataKey="started" name="started" radius={[0, 4, 4, 0]} barSize={12}>
                    {sections.map((s) => <Cell key={s.name} fill="#10B981" fillOpacity={0.8} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="h-full animate-pulse bg-white/5 rounded-xl" />}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, note, color = 'emerald' }) {
  const isEmerald = color === 'emerald';
  return (
    <motion.div whileHover={{ y: -4 }} className="glass-card relative overflow-hidden">
      <div className={cn('w-12 h-12 rounded-xl mb-4 flex items-center justify-center', isEmerald ? 'bg-primary/10 text-primary' : 'bg-accent/10 text-accent')}>
        <Icon size={24} />
      </div>
      <p className="text-muted-foreground text-sm font-medium">{label}</p>
      <h4 className="text-2xl font-bold mt-1">{value}</h4>
      {note && <p className="text-xs text-muted-foreground mt-1">{note}</p>}
    </motion.div>
  );
}

function cn(...inputs) {
  return inputs.filter(Boolean).join(' ');
}
