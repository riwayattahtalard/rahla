import React, { useEffect, useState } from 'react';
import { ScrollText, Eye, EyeOff } from 'lucide-react';
import api from '../api';

// Hadith collections imported with backend/scripts/import_hadiths.js. A
// collection reaches the app only once published here, after review.
export default function HadithsAdmin() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    api.get('/admin/hadiths/collections')
      .then(res => setList(Array.isArray(res.data) ? res.data : []))
      .catch(() => setList([]));
  };
  useEffect(load, []);

  const toggle = async (c) => {
    if (!c.published && !confirm(`Publish "${c.name_en}" (${c.count} hadiths) in the app?\n\nOnly after a scholar has reviewed the texts, translations and grades.`)) return;
    setError('');
    try {
      await api.put(`/admin/hadiths/collections/${c.slug}/published`, { published: !c.published });
      load();
    } catch (e) {
      setError(e.response?.data?.message || 'Request failed');
    }
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div>
        <h2 className="text-3xl font-serif font-bold mb-1">Hadiths</h2>
        <p className="text-muted-foreground">
          Collections imported with <code>backend/scripts/import_hadiths.js</code>. Each names its source and licence;
          a collection stays hidden from the app until it is published here.
        </p>
      </div>
      {error && <p className="text-red-500 text-sm">{error}</p>}
      {list === null ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : list.length === 0 ? (
        <div className="glass-card p-8 text-center text-muted-foreground">
          <ScrollText className="mx-auto mb-3 opacity-50" />
          No collection imported yet. Choose a source whose terms allow publishing, then run the import script.
        </div>
      ) : (
        <div className="space-y-3">
          {list.map(c => (
            <div key={c.slug} className="glass-card p-5 flex flex-col md:flex-row md:items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-3 flex-wrap">
                  <span className="font-bold">{c.name_en}</span>
                  <span className="font-arabic text-lg" dir="rtl">{c.name_ar}</span>
                  <span className="text-xs text-muted-foreground">{c.slug} · {c.count} hadiths</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">Source: {c.source}</p>
                <p className="text-sm text-muted-foreground">Licence: {c.licence}</p>
              </div>
              <button onClick={() => toggle(c)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold ${c.published ? 'bg-primary text-white' : 'border border-border'}`}>
                {c.published ? <Eye size={16} /> : <EyeOff size={16} />}
                {c.published ? 'Published' : 'Hidden'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
