import React, { useState, useEffect } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import { 
  Users, 
  BookOpen, 
  Activity, 
  TrendingUp, 
  Clock,
  CheckCircle2
} from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api';

const DATA = [
  { name: 'Mon', users: 400, lessons: 240 },
  { name: 'Tue', users: 300, lessons: 139 },
  { name: 'Wed', users: 200, lessons: 980 },
  { name: 'Thu', users: 278, lessons: 390 },
  { name: 'Fri', users: 189, lessons: 480 },
  { name: 'Sat', users: 239, lessons: 380 },
  { name: 'Sun', users: 349, lessons: 430 },
];

const LESSON_STATS = [
  { name: 'Alif', completed: 85, color: '#10B981' },
  { name: 'Baa', completed: 72, color: '#10B981' },
  { name: 'Taa', completed: 64, color: '#FBBF24' },
  { name: 'Thaa', completed: 45, color: '#FBBF24' },
  { name: 'Jeem', completed: 30, color: '#F44336' },
];

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get('/admin/ecosystem/stats')
      .then(res => setStats(res.data))
      .catch(err => console.error("Failed to fetch analytics:", err));
  }, []);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-serif font-bold mb-1">Ecosystem Insights</h2>
        <p className="text-muted-foreground">Real-time performance and user engagement metrics.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard icon={Users} label="Active Users" value={stats?.total_users || "2,840"} trend="+12%" />
        <StatCard icon={CheckCircle2} label="Pages Read" value={stats?.total_pages?.toLocaleString() || "14,201"} trend="+8%" color="emerald" />
        <StatCard icon={Activity} label="Live Sessions" value={stats?.avg_streak?.toFixed(1) || "142"} trend="Streak" color="gold" pulse />
        <StatCard icon={Clock} label="Avg. Practice" value="18m" trend="+2m" />
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User Growth Chart */}
        <div className="lg:col-span-2 glass-card h-[400px] flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="font-bold text-lg flex items-center gap-2">
              <TrendingUp size={20} className="text-primary" />
              Community Growth
            </h3>
            <select className="bg-white/5 border-none text-xs rounded-lg px-2 py-1 outline-none">
              <option>Last 7 Days</option>
              <option>Last 30 Days</option>
            </select>
          </div>
          <div className="flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={DATA}>
                <defs>
                  <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} dy={10} />
                <YAxis hide />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#111827', border: '1px solid #ffffff10', borderRadius: '12px' }}
                  itemStyle={{ color: '#10B981' }}
                />
                <Area type="monotone" dataKey="users" stroke="#10B981" strokeWidth={3} fillOpacity={1} fill="url(#colorUsers)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Lesson Retention */}
        <div className="glass-card h-[400px] flex flex-col">
          <h3 className="font-bold text-lg mb-8 flex items-center gap-2">
            <BookOpen size={20} className="text-accent" />
            Alphabet Progress
          </h3>
          <div className="flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={LESSON_STATS} layout="vertical">
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{fill: '#fff', fontSize: 12, fontWeight: 'bold'}} width={60} />
                <Tooltip 
                   cursor={{fill: 'transparent'}}
                   contentStyle={{ backgroundColor: '#111827', border: '1px solid #ffffff10', borderRadius: '12px' }}
                />
                <Bar dataKey="completed" radius={[0, 4, 4, 0]} barSize={20}>
                  {LESSON_STATS.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, trend, color = 'emerald', pulse = false }) {
  const isEmerald = color === 'emerald';
  return (
    <motion.div 
      whileHover={{ y: -4 }}
      className="glass-card relative overflow-hidden"
    >
      {pulse && (
        <div className="absolute top-4 right-4 w-2 h-2 rounded-full bg-accent animate-ping" />
      )}
      <div className={cn(
        "w-12 h-12 rounded-xl mb-4 flex items-center justify-center",
        isEmerald ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
      )}>
        <Icon size={24} />
      </div>
      <p className="text-muted-foreground text-sm font-medium">{label}</p>
      <div className="flex items-end justify-between mt-1">
        <h4 className="text-2xl font-bold">{value}</h4>
        <span className={cn(
          "text-[10px] font-bold px-2 py-0.5 rounded-full",
          isEmerald ? "bg-primary/20 text-primary" : "bg-accent/20 text-accent"
        )}>
          {trend}
        </span>
      </div>
    </motion.div>
  );
}

function cn(...inputs) {
  return inputs.filter(Boolean).join(' ');
}
