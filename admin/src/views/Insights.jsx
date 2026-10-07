import React, { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { Flame, Users, Target, Gift, Baby, Star, TrendingDown, RefreshCw, Repeat } from 'lucide-react';
import api from '../api';

// Path & kids analytics: engagement, streaks, leagues, where learners stop,
// which lessons are hardest, and how children progress through the Qaida.

const LEAGUE_COLORS = { seed: '#A87C4F', sprout: '#2E9E63', palm: '#137A72', lantern: '#D9731A', crescent: '#4A52C6', star: '#E0B43A' };
const UNIT_LABELS = {
  letters: 'Letters', forms: 'Shapes', fatha: 'Fatha', kasra: 'Kasra', damma: 'Damma',
  harakat: 'A-I-U', tanween: 'Tanween', sukun: 'Sukun', madd: 'Long sounds', words: 'First words',
};
const tooltip = { backgroundColor: '#111827', border: '1px solid #ffffff10', borderRadius: '12px' };
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const rate = (r) => (r === null || r === undefined ? '–' : `${Math.round(r * 100)}%`);
// A cohort's day N: "40% (4/10)", or "–" while that day isn't over for anyone.
const cell = (back, eligible) => (eligible ? `${pct(back, eligible)}% (${back}/${eligible})` : '–');

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="glass-card">
      <div className="flex items-center gap-2 text-muted-foreground text-sm mb-3"><Icon size={16} className="text-accent" />{label}</div>
      <div className="text-3xl font-bold">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

function Bars({ data, colors, height = 220, layout = 'horizontal' }) {
  const vertical = layout === 'vertical';
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={layout}>
        {vertical ? <XAxis type="number" hide /> : <XAxis dataKey="label" tick={{ fill: '#9CA3AF', fontSize: 12 }} axisLine={false} tickLine={false} />}
        {vertical
          ? <YAxis dataKey="label" type="category" width={110} tick={{ fill: '#E5E7EB', fontSize: 12 }} axisLine={false} tickLine={false} />
          : <YAxis allowDecimals={false} tick={{ fill: '#9CA3AF', fontSize: 12 }} axisLine={false} tickLine={false} width={30} />}
        <Tooltip cursor={{ fill: 'transparent' }} contentStyle={tooltip} />
        <Bar dataKey="count" radius={vertical ? [0, 6, 6, 0] : [6, 6, 0, 0]} barSize={vertical ? 16 : 28}>
          {data.map((d, i) => <Cell key={d.label} fill={colors?.[d.label] || ['#10B981', '#34D399', '#FBBF24', '#F97316', '#EF4444'][i % 5]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function Insights() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  const load = () => {
    setError(false);
    api.get('/admin/insights').then(res => setData(res.data)).catch(() => setError(true));
  };
  useEffect(load, []);

  if (error) {
    return (
      <div className="glass-card p-10 text-center text-muted-foreground">
        Could not load the insights. <button onClick={load} className="text-accent font-bold ml-2">Retry</button>
      </div>
    );
  }
  if (!data) return <div className="glass-card h-64 animate-pulse bg-white/5" />;

  const e = data.engagement;
  const kids = data.kids;

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div className="flex justify-between items-start gap-6">
        <div>
          <h2 className="text-3xl font-serif font-bold mb-1">Path & Kids</h2>
          <p className="text-muted-foreground">How learners progress on the Path, where they stop, and how children advance through the Qaida.</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon={Users} label="Learners" value={e.learners} sub={`${e.active_7d} active this week`} />
        <Stat icon={Target} label="Goal met today" value={e.goal_met_today} sub={`${pct(e.goal_met_today, e.active_today)}% of today's ${e.active_today} active`} />
        <Stat icon={Flame} label="Average streak" value={`${e.avg_streak.toFixed(1)} d`} sub="among learners with a streak" />
        <Stat icon={Gift} label="Quests claimed" value={e.quests_claimed_7d} sub="last 7 days" />
      </div>

      {/* Retention */}
      <div className="glass-card">
        <h3 className="font-bold text-lg mb-1 flex items-center gap-2"><Repeat size={18} className="text-accent" />Retention</h3>
        <p className="text-sm text-muted-foreground mb-6">Of the people who signed up, how many opened the app again 1, 7 and 30 days later (UTC days, last 10 weeks of sign-ups). A day counts once it is over.</p>
        <div className="grid grid-cols-3 gap-4 mb-6">
          <Stat icon={Repeat} label="Day 1" value={rate(data.retention?.d1)} sub="back the next day" />
          <Stat icon={Repeat} label="Day 7" value={rate(data.retention?.d7)} sub="back a week later" />
          <Stat icon={Repeat} label="Day 30" value={rate(data.retention?.d30)} sub="back a month later" />
        </div>
        {(data.retention?.cohorts || []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No sign-ups in the last 10 weeks.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-2 font-medium">Week of</th><th className="font-medium">Sign-ups</th>
                <th className="font-medium">Day 1</th><th className="font-medium">Day 7</th><th className="font-medium">Day 30</th>
              </tr>
            </thead>
            <tbody>
              {data.retention.cohorts.map(c => (
                <tr key={c.week} className="border-t border-white/5">
                  <td className="py-2">{c.week}</td>
                  <td>{c.signups}</td>
                  <td>{cell(c.d1, c.d1_eligible)}</td>
                  <td>{cell(c.d7, c.d7_eligible)}</td>
                  <td>{cell(c.d30, c.d30_eligible)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="glass-card">
        <h3 className="font-bold text-lg mb-6">XP earned per day (14 days)</h3>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data.xp_by_day}>
            <defs>
              <linearGradient id="xp" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="day" tickFormatter={d => d.slice(5)} tick={{ fill: '#9CA3AF', fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#9CA3AF', fontSize: 12 }} axisLine={false} tickLine={false} width={40} />
            <Tooltip contentStyle={tooltip} />
            <Area type="monotone" dataKey="value" name="XP" stroke="#10B981" strokeWidth={2} fill="url(#xp)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="glass-card"><h3 className="font-bold mb-4">Streaks (days)</h3><Bars data={data.streak_bands} /></div>
        <div className="glass-card"><h3 className="font-bold mb-4">Leagues</h3><Bars data={data.leagues} colors={LEAGUE_COLORS} /></div>
        <div className="glass-card"><h3 className="font-bold mb-4">Daily goals chosen</h3><Bars data={data.daily_goals} /></div>
      </div>

      {/* The Path funnel */}
      <div className="glass-card">
        <h3 className="font-bold text-lg mb-1">The Path, section by section</h3>
        <p className="text-sm text-muted-foreground mb-6">Started = at least one lesson attempted · Finished = every surah mastered · Challenge = section challenge passed. A sharp drop shows where learners stop.</p>
        <div className="space-y-4">
          {data.sections.map((s, i) => {
            const base = Math.max(1, data.sections[0]?.started || 1);
            return (
              <div key={s.course_id}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium">{i + 1}. {s.title} <span className="text-muted-foreground">· {s.lessons} lessons</span></span>
                  <span className="text-muted-foreground">{s.started} started · {s.finished} finished · {s.challenge_passed} passed{s.avg_challenge_best ? ` (avg best ${Math.round(s.avg_challenge_best * 100)}%)` : ''}</span>
                </div>
                <div className="h-3 rounded-full bg-white/5 overflow-hidden flex">
                  <div className="h-full bg-emerald-500/40" style={{ width: `${pct(s.started, base)}%` }}>
                    <div className="h-full bg-emerald-400" style={{ width: `${pct(s.finished, s.started)}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="glass-card">
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><TrendingDown size={18} className="text-orange-400" />Hardest lessons</h3>
          {data.hardest_lessons.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not enough data yet (a lesson needs 3 learners).</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="text-muted-foreground text-left"><th className="pb-2">Lesson</th><th>Avg</th><th>Learners</th><th>Mastered</th></tr></thead>
              <tbody>
                {data.hardest_lessons.map(l => (
                  <tr key={l.lesson_id} className="border-t border-white/5">
                    <td className="py-2"><div className="font-medium">{l.title}</div><div className="text-xs text-muted-foreground">{l.course_title}</div></td>
                    <td className={l.avg_score < 0.6 ? 'text-red-400 font-bold' : ''}>{Math.round(l.avg_score * 100)}%</td>
                    <td>{l.learners}</td>
                    <td>{l.completions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="glass-card">
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2"><Baby size={18} className="text-pink-400" />Kids mode</h3>
          <div className="grid grid-cols-3 gap-3 mb-6 text-center">
            <div><div className="text-2xl font-bold">{kids.profiles}</div><div className="text-xs text-muted-foreground">children · {kids.families} families</div></div>
            <div><div className="text-2xl font-bold">{kids.lessons_done_7d}</div><div className="text-xs text-muted-foreground">lessons this week</div></div>
            <div><div className="text-2xl font-bold flex items-center justify-center gap-1">{kids.avg_stars.toFixed(1)}<Star size={16} className="text-yellow-400" /></div><div className="text-xs text-muted-foreground">avg stars</div></div>
          </div>
          <p className="text-sm text-muted-foreground mb-2">Children who finished each Qaida unit</p>
          <Bars data={(kids.by_unit || []).map(u => ({ ...u, label: UNIT_LABELS[u.label] || u.label }))} layout="vertical" height={300} />
        </div>
      </div>
    </div>
  );
}
