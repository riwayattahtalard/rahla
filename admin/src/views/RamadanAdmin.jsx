import React, { useEffect, useState } from 'react';
import { Moon, Coins, Megaphone, Trash2, Plus } from 'lucide-react';
import api from '../api';

const HIJRI_MONTHS = ['Muharram', 'Safar', "Rabi' I", "Rabi' II", 'Jumada I', 'Jumada II', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'];
const field = 'bg-white/5 border border-white/10 rounded-xl py-2.5 px-3 text-sm outline-none focus:border-primary/50';
const btn = 'px-4 py-2.5 rounded-xl bg-primary/10 text-primary text-sm font-bold hover:bg-primary hover:text-white transition-all flex items-center gap-2';
const errorOf = (e) => e?.response?.data?.message || e?.message || 'Error';

function Section({ icon: Icon, title, hint, children }) {
  return (
    <div className="glass-card p-6 space-y-4">
      <div className="flex items-start gap-3">
        <Icon className="text-primary mt-1" size={20} />
        <div>
          <h3 className="text-xl font-serif font-bold">{title}</h3>
          <p className="text-sm text-muted-foreground mt-1">{hint}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

// The day each Hijri month starts, per country, as the authorities announce it.
function MonthStarts() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ country_code: '*', hijri_year: 1448, hijri_month: 9, starts_on: '', note: '' });
  const [msg, setMsg] = useState('');
  const load = () => api.get('/admin/season/month-starts').then(r => setList(r.data || [])).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  const save = async () => {
    setMsg('');
    try {
      await api.put('/admin/season/month-starts', { ...form, hijri_year: Number(form.hijri_year), hijri_month: Number(form.hijri_month) });
      setForm(f => ({ ...f, starts_on: '', note: '' }));
      load();
    } catch (e) { setMsg(errorOf(e)); }
  };
  const remove = async (m) => {
    if (!window.confirm(`Delete ${HIJRI_MONTHS[m.hijri_month - 1]} ${m.hijri_year} for ${m.country_code}?`)) return;
    await api.delete(`/admin/season/month-starts/${encodeURIComponent(m.country_code)}/${m.hijri_year}/${m.hijri_month}`);
    load();
  };

  return (
    <Section icon={Moon} title="Start of the month" hint="Once the crescent is sighted (or the authority announces it), enter the day the month begins. The app shifts its calendar to match within minutes. Country * = every country without its own entry. Do it for Ramadan (month 9) and Shawwal (month 10, the day of Eid).">
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-xs text-muted-foreground">Country<br />
          <input className={`${field} w-20 uppercase`} maxLength={2} value={form.country_code} onChange={e => setForm({ ...form, country_code: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground">Hijri year<br />
          <input className={`${field} w-24`} type="number" value={form.hijri_year} onChange={e => setForm({ ...form, hijri_year: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground">Month<br />
          <select className={field} value={form.hijri_month} onChange={e => setForm({ ...form, hijri_month: e.target.value })}>
            {HIJRI_MONTHS.map((m, i) => <option key={m} value={i + 1}>{i + 1}. {m}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">First day<br />
          <input className={field} type="date" value={form.starts_on} onChange={e => setForm({ ...form, starts_on: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground flex-1 min-w-48">Source / note<br />
          <input className={`${field} w-full`} placeholder="e.g. Ministry of Religious Affairs, 7 Feb evening" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
        </label>
        <button className={btn} onClick={save} disabled={!form.starts_on}><Plus size={16} />Save</button>
      </div>
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground text-xs uppercase"><tr><th className="py-2">Country</th><th>Month</th><th>First day</th><th>Note</th><th /></tr></thead>
        <tbody>
          {list.map(m => (
            <tr key={`${m.country_code}-${m.hijri_year}-${m.hijri_month}`} className="border-t border-white/5">
              <td className="py-2 font-bold">{m.country_code}</td>
              <td>{HIJRI_MONTHS[m.hijri_month - 1]} {m.hijri_year}</td>
              <td>{m.starts_on}</td>
              <td className="text-muted-foreground">{m.note}</td>
              <td className="text-right"><button onClick={() => remove(m)} className="text-red-400 p-2"><Trash2 size={14} /></button></td>
            </tr>
          ))}
          {!list.length && <tr><td colSpan={5} className="py-4 text-muted-foreground">No entry yet: the app uses its calculated calendar.</td></tr>}
        </tbody>
      </table>
    </Section>
  );
}

// Zakat al-Fitr per person, as fixed by each country's authority.
function ZakatFitr() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ country_code: '', amount: '', currency: '', source: '', hijri_year: 1448 });
  const [msg, setMsg] = useState('');
  const load = () => api.get('/admin/season/zakat-fitr').then(r => setList(r.data || [])).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  const save = async () => {
    setMsg('');
    try {
      await api.put('/admin/season/zakat-fitr', { ...form, amount: Number(form.amount), hijri_year: Number(form.hijri_year) });
      setForm({ country_code: '', amount: '', currency: '', source: '', hijri_year: form.hijri_year });
      load();
    } catch (e) { setMsg(errorOf(e)); }
  };
  const remove = async (z) => {
    if (!window.confirm(`Delete the amount for ${z.country_code}?`)) return;
    await api.delete(`/admin/season/zakat-fitr/${z.country_code}`);
    load();
  };

  return (
    <Section icon={Coins} title="Zakat al-Fitr" hint="Only the amount announced by the country's authority, with its source: the app shows both. Countries without an amount let the user type the one of their mosque.">
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-xs text-muted-foreground">Country<br />
          <input className={`${field} w-20 uppercase`} maxLength={2} value={form.country_code} onChange={e => setForm({ ...form, country_code: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground">Amount / person<br />
          <input className={`${field} w-28`} type="number" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground">Currency<br />
          <input className={`${field} w-20 uppercase`} maxLength={3} placeholder="EUR" value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground">Hijri year<br />
          <input className={`${field} w-24`} type="number" value={form.hijri_year} onChange={e => setForm({ ...form, hijri_year: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground flex-1 min-w-48">Source (required)<br />
          <input className={`${field} w-full`} placeholder="e.g. Conseil théologique musulman de France" value={form.source} onChange={e => setForm({ ...form, source: e.target.value })} />
        </label>
        <button className={btn} onClick={save} disabled={!form.country_code || !form.amount || !form.source}><Plus size={16} />Save</button>
      </div>
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <table className="w-full text-sm">
        <tbody>
          {list.map(z => (
            <tr key={z.country_code} className="border-t border-white/5">
              <td className="py-2 font-bold w-16">{z.country_code}</td>
              <td>{z.amount} {z.currency}</td>
              <td className="text-muted-foreground">{z.source}</td>
              <td>{z.hijri_year || ''}</td>
              <td className="text-right"><button onClick={() => remove(z)} className="text-red-400 p-2"><Trash2 size={14} /></button></td>
            </tr>
          ))}
          {!list.length && <tr><td className="py-4 text-muted-foreground">No amount yet.</td></tr>}
        </tbody>
      </table>
    </Section>
  );
}

// Messages the app shows as notifications (fetched in the background).
function Announcements() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ title: '', body: '', lang: '', country_code: '', starts_at: '', ends_at: '' });
  const [msg, setMsg] = useState('');
  const load = () => api.get('/admin/announcements').then(r => setList(r.data || [])).catch(() => setList([]));
  useEffect(() => { load(); }, []);

  const send = async () => {
    setMsg('');
    const when = (v) => (v ? new Date(v).toISOString() : undefined);
    try {
      await api.post('/admin/announcements', { ...form, starts_at: when(form.starts_at), ends_at: when(form.ends_at) });
      setForm({ title: '', body: '', lang: form.lang, country_code: form.country_code, starts_at: '', ends_at: '' });
      load();
    } catch (e) { setMsg(errorOf(e)); }
  };
  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.title}"? Phones that already showed it keep it.`)) return;
    await api.delete(`/admin/announcements/${a.id}`);
    load();
  };

  return (
    <Section icon={Megaphone} title="Announcements" hint="Shown as a notification on every matching phone, usually within 15 minutes to a few hours (Android decides when background work runs), and at the latest when the app is opened. Write one per language. Keep them rare: a few per Ramadan.">
      <div className="grid md:grid-cols-2 gap-3">
        <input className={field} placeholder="Title (120 max)" maxLength={120} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
        <div className="flex gap-3">
          <select className={field} value={form.lang} onChange={e => setForm({ ...form, lang: e.target.value })}>
            <option value="">All languages</option><option value="fr">Français</option><option value="en">English</option><option value="ar">العربية</option>
          </select>
          <input className={`${field} w-28 uppercase`} maxLength={2} placeholder="Country" value={form.country_code} onChange={e => setForm({ ...form, country_code: e.target.value })} />
        </div>
        <textarea className={`${field} md:col-span-2`} rows={2} placeholder="Text (500 max)" maxLength={500} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} />
        <label className="text-xs text-muted-foreground">From (empty = now)<br />
          <input className={`${field} w-full`} type="datetime-local" value={form.starts_at} onChange={e => setForm({ ...form, starts_at: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground">Until (optional)<br />
          <input className={`${field} w-full`} type="datetime-local" value={form.ends_at} onChange={e => setForm({ ...form, ends_at: e.target.value })} />
        </label>
      </div>
      <button className={btn} onClick={send} disabled={!form.title.trim()}><Megaphone size={16} />Publish</button>
      {msg && <p className="text-sm text-red-400">{msg}</p>}
      <div className="space-y-2">
        {list.map(a => (
          <div key={a.id} className="flex items-start gap-3 border-t border-white/5 pt-3">
            <div className="flex-1">
              <p className="font-bold">{a.title}</p>
              {a.body && <p className="text-sm text-muted-foreground">{a.body}</p>}
              <p className="text-xs text-muted-foreground mt-1">
                #{a.id} · {a.lang || 'all languages'} · {a.country_code || 'all countries'} · from {new Date(a.starts_at).toLocaleString()}{a.ends_at ? ` until ${new Date(a.ends_at).toLocaleString()}` : ''}
              </p>
            </div>
            <button onClick={() => remove(a)} className="text-red-400 p-2"><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function RamadanAdmin() {
  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div>
        <h2 className="text-3xl font-serif font-bold mb-1">Ramadan</h2>
        <p className="text-muted-foreground">What changes from one country to the next, and the messages sent to the app.</p>
      </div>
      <MonthStarts />
      <ZakatFitr />
      <Announcements />
    </div>
  );
}
