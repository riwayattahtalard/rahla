import React, { useEffect, useState } from 'react';
import { Flag, CheckCircle2, Trash2, Eye, Users } from 'lucide-react';
import api from '../api';

const ago = (d) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
};

// Reflections reported by circle members. From 3 open reports a reflection is
// hidden from everyone but its author until it is reviewed here.
export default function ReportsAdmin() {
  const [reports, setReports] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = () => {
    api.get('/admin/reports')
      .then(res => setReports(Array.isArray(res.data) ? res.data : []))
      .catch(() => setReports([]));
  };
  useEffect(load, []);

  const resolve = async (id, action) => {
    if (action === 'delete' && !window.confirm('Delete this reflection for everyone?')) return;
    setBusy(id);
    try {
      await api.post(`/admin/reports/${id}/resolve`, { action });
      load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div>
        <h2 className="text-3xl font-serif font-bold mb-1">Reports</h2>
        <p className="text-muted-foreground">
          Reflections reported in circles. Keep one to restore it, delete it to remove it for everyone.
          From 3 reports a reflection is hidden until reviewed.
        </p>
      </div>

      {reports === null ? (
        <div className="glass-card h-40 animate-pulse bg-white/5" />
      ) : reports.length === 0 ? (
        <div className="glass-card p-10 text-center text-muted-foreground">
          <CheckCircle2 className="mx-auto mb-3 text-emerald-400" size={32} />
          Nothing to review.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map(r => (
            <div key={r.reflection_id} className="glass-card p-5">
              <div className="flex items-start gap-4">
                <Flag className={r.reports >= 3 ? 'text-red-400 mt-1' : 'text-amber-400 mt-1'} size={18} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm whitespace-pre-wrap break-words">{r.content}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    by <b>{r.author_name}</b> ({r.author_email}) · <Users size={11} className="inline" /> {r.circle_name} · posted {ago(r.posted_at)}
                  </p>
                  <p className="text-xs mt-2">
                    <span className={r.reports >= 3 ? 'text-red-400 font-bold' : 'text-amber-400 font-bold'}>
                      {r.reports} report{r.reports > 1 ? 's' : ''}{r.reports >= 3 ? ' · hidden' : ''}
                    </span>
                    <span className="text-muted-foreground"> · first {ago(r.first_reported_at)}
                      {r.reasons?.some(Boolean) ? ` · ${[...new Set(r.reasons.filter(Boolean))].join(', ')}` : ''}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <button disabled={busy === r.reflection_id} onClick={() => resolve(r.reflection_id, 'dismiss')}
                    className="px-3 py-2 rounded-lg bg-primary/10 text-primary text-xs font-bold hover:bg-primary hover:text-white transition-all flex items-center gap-1">
                    <Eye size={13} /> Keep
                  </button>
                  <button disabled={busy === r.reflection_id} onClick={() => resolve(r.reflection_id, 'delete')}
                    className="px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-xs font-bold hover:bg-red-500 hover:text-white transition-all flex items-center gap-1">
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
