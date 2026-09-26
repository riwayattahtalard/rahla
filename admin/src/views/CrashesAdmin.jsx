import React, { useEffect, useState } from 'react';
import { Bug, CheckCircle2, ChevronDown, ChevronRight, Smartphone, Users, AlertOctagon } from 'lucide-react';
import api from '../api';

const ago = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
};

// Crash groups reported by the mobile app to our own API.
export default function CrashesAdmin() {
  const [crashes, setCrashes] = useState(null);
  const [showResolved, setShowResolved] = useState(false);
  const [open, setOpen] = useState(null);

  const load = () => {
    api.get(`/admin/crashes?resolved=${showResolved}`)
      .then(res => setCrashes(Array.isArray(res.data) ? res.data : []))
      .catch(() => setCrashes([]));
  };
  useEffect(load, [showResolved]);

  const resolve = async (id) => {
    await api.post(`/admin/crashes/${id}/resolve`);
    load();
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-3xl font-serif font-bold mb-1">Crashes</h2>
          <p className="text-muted-foreground">Errors reported by the mobile app, grouped by cause. A resolved crash reopens if it happens again.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <input type="checkbox" checked={showResolved} onChange={e => setShowResolved(e.target.checked)} />
          Show resolved
        </label>
      </div>

      {crashes === null ? (
        <div className="glass-card h-40 animate-pulse bg-white/5" />
      ) : crashes.length === 0 ? (
        <div className="glass-card p-10 text-center text-muted-foreground">
          <CheckCircle2 className="mx-auto mb-3 text-emerald-400" size={32} />
          No open crashes.
        </div>
      ) : (
        <div className="space-y-3">
          {crashes.map(c => (
            <div key={c.id} className={`glass-card p-5 ${c.resolved_at ? 'opacity-60' : ''}`}>
              <div className="flex items-start gap-4">
                <button onClick={() => setOpen(open === c.id ? null : c.id)} className="mt-1 text-muted-foreground">
                  {open === c.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {c.is_fatal
                      ? <span className="text-[10px] font-bold uppercase text-red-400 flex items-center gap-1"><AlertOctagon size={12} />Fatal</span>
                      : <span className="text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1"><Bug size={12} />Error</span>}
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1"><Smartphone size={12} />{c.platform} · v{c.app_version}</span>
                  </div>
                  <p className="font-mono text-sm mt-2 break-words">{c.message}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {c.occurrences}× · <Users size={11} className="inline" /> {c.affected_users} users · last {ago(c.last_seen)} · first {ago(c.first_seen)}
                  </p>
                </div>
                {!c.resolved_at && (
                  <button onClick={() => resolve(c.id)} className="px-3 py-2 rounded-lg bg-primary/10 text-primary text-xs font-bold hover:bg-primary hover:text-white transition-all">
                    Mark resolved
                  </button>
                )}
              </div>
              {open === c.id && (
                <div className="mt-4 space-y-3">
                  <pre className="text-xs bg-black/30 rounded-xl p-4 overflow-x-auto whitespace-pre-wrap">{c.stack || '(no stack trace)'}</pre>
                  <pre className="text-xs bg-black/20 rounded-xl p-4 overflow-x-auto">{JSON.stringify(JSON.parse(c.context || '{}'), null, 2)}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
