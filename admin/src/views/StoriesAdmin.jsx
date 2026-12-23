import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Edit2, Trash2, ChevronRight, ChevronLeft, X, Eye, EyeOff, Save, Upload, Image as ImageIcon, Mic, BookOpen } from 'lucide-react';
import { motion } from 'framer-motion';
import api, { mediaUrl } from '../api';
import { FormItem, Input, Select, TextArea, SubmitButton, StatusMessage, cn } from '../components/UI';

const LANGS = [
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
];
const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

// Sends a picture or a narration to the server; returns its URL.
async function uploadFile(file, kind) {
  const body = new FormData();
  body.append('kind', kind);
  body.append('file', file);
  const res = await api.post('/admin/stories/upload', body);
  return res.data.url;
}

// Stories of the prophets: stories → chapters (narration in ar/en/fr + a Quran passage).
export default function StoriesAdmin() {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, story: null });
  const [selected, setSelected] = useState(null);

  const fetchStories = async () => {
    try {
      const res = await api.get('/admin/stories');
      setStories(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to fetch stories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStories(); }, []);

  const deleteStory = async (story) => {
    if (!confirm(`Delete the story of ${story.name_en || story.name_ar} and all its chapters?`)) return;
    try {
      await api.delete(`/admin/stories/${story.id}`);
      fetchStories();
    } catch (err) {
      alert(errorMessage(err, 'Failed to delete story'));
    }
  };

  if (selected) {
    return <ChapterManager story={selected} onBack={() => { setSelected(null); fetchStories(); }} />;
  }

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-3xl font-serif font-bold mb-1">Stories of the Prophets</h2>
          <p className="text-muted-foreground">قصص الأنبياء — each chapter is a narration in three languages and the Quran passage it retells.</p>
        </div>
        <button
          onClick={() => setModal({ open: true, story: null })}
          className="premium-gradient px-6 py-3 rounded-xl text-white font-bold flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-105 transition-all"
        >
          <Plus size={20} />
          <span>New Story</span>
        </button>
      </div>

      <div className="glass-card p-4 text-sm text-muted-foreground">
        Pictures show places and signs of the story, never a prophet. Without a narration recording, the app reads the text with the phone's voice.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="glass-card h-64 animate-pulse bg-white/5" />)
          : stories.map((s) => (
              <motion.div key={s.id} layout className="glass-card group hover:border-primary/30 transition-all overflow-hidden flex flex-col">
                <div className="relative aspect-[16/10] bg-white/5">
                  {s.image_url
                    ? <img src={mediaUrl(s.image_url)} alt="" className="w-full h-full object-cover" />
                    : <div className="w-full h-full flex items-center justify-center text-muted-foreground"><ImageIcon size={32} /></div>}
                  <span className="absolute top-3 left-3 bg-black/50 text-white text-xs font-bold rounded-full px-2.5 py-1">{s.order_index}</span>
                  <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => setModal({ open: true, story: s })} className="p-2 bg-black/50 hover:bg-primary text-white rounded-lg transition-colors"><Edit2 size={14} /></button>
                    <button onClick={() => deleteStory(s)} className="p-2 bg-black/50 hover:bg-red-500 text-white rounded-lg transition-colors"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-bold text-lg">{s.name_en}</h3>
                      <p className="font-serif text-primary text-2xl" dir="rtl">{s.name_ar}</p>
                    </div>
                    <p className="text-xs text-muted-foreground italic mt-1">{s.epithet_en}</p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-white/5 pt-4">
                    <div className="flex gap-4 items-center">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase">{s.chapter_count} chapters</span>
                      <span className={`text-[10px] font-bold uppercase flex items-center gap-1 ${s.is_published ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {s.is_published ? <Eye size={10} /> : <EyeOff size={10} />}
                        {s.is_published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <button onClick={() => setSelected(s)} className="p-2 bg-primary/10 text-primary rounded-lg hover:bg-primary hover:text-white transition-all">
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
      </div>

      <StoryModal
        isOpen={modal.open}
        story={modal.story}
        nextOrder={stories.length + 1}
        onClose={() => setModal({ open: false, story: null })}
        onSuccess={fetchStories}
      />
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-card w-full max-w-3xl p-10 border-white/10 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute right-6 top-6 text-muted-foreground hover:text-white transition-colors">
          <X size={20} />
        </button>
        <h3 className="font-serif text-3xl mb-8">{title}</h3>
        {children}
      </motion.div>
    </div>
  );
}

function LangTabs({ lang, setLang, filled }) {
  return (
    <div className="flex gap-2">
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code)}
          className={cn(
            'px-4 py-2 rounded-xl text-sm font-bold border transition-colors flex items-center gap-2',
            lang === l.code ? 'bg-primary/15 border-primary/40 text-primary' : 'border-white/10 text-muted-foreground hover:text-foreground',
          )}
        >
          {l.label}
          <span className={cn('w-1.5 h-1.5 rounded-full', filled(l.code) ? 'bg-emerald-400' : 'bg-amber-400')} />
        </button>
      ))}
    </div>
  );
}

// A URL field with an upload button; shows the picture or a player.
function MediaField({ label, kind, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onChange(await uploadFile(file, kind));
    } catch (err) {
      setError(errorMessage(err, 'Upload failed'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <FormItem label={label}>
      <div className="flex gap-3">
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={kind === 'image' ? '/static/images/… or upload' : 'Optional: upload a recording'} />
        <label className={cn('shrink-0 px-4 rounded-xl border border-white/10 flex items-center gap-2 cursor-pointer hover:bg-white/5 text-sm font-bold', busy && 'opacity-50 pointer-events-none')}>
          <Upload size={16} />
          {busy ? 'Uploading…' : 'Upload'}
          <input type="file" className="hidden" accept={kind === 'image' ? '.jpg,.jpeg,.png,.webp' : '.mp3,.m4a,.mp4,.wav,.ogg,.aac'} onChange={pick} />
        </label>
        {!!value && (
          <button type="button" onClick={() => onChange('')} className="shrink-0 px-3 rounded-xl border border-white/10 text-muted-foreground hover:text-red-400" title="Remove">
            <X size={16} />
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-400 px-1">{error}</p>}
      {value && kind === 'image' && <img src={mediaUrl(value)} alt="" className="mt-2 w-full max-h-48 object-cover rounded-xl border border-white/10" />}
      {value && kind === 'audio' && <audio src={mediaUrl(value)} controls className="mt-2 w-full" />}
    </FormItem>
  );
}

const linesToList = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean);

function StoryModal({ isOpen, story, nextOrder, onClose, onSuccess }) {
  const empty = useMemo(() => ({
    slug: '', order_index: nextOrder, is_published: true, image_url: '',
    name_ar: '', name_en: '', name_fr: '', epithet_ar: '', epithet_en: '', epithet_fr: '',
    summary_ar: '', summary_en: '', summary_fr: '', lessons_ar: '', lessons_en: '', lessons_fr: '',
  }), [nextOrder]);
  const [form, setForm] = useState(empty);
  const [lang, setLang] = useState('ar');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    setForm(story
      ? { ...empty, ...story, lessons_ar: (story.lessons_ar || []).join('\n'), lessons_en: (story.lessons_en || []).join('\n'), lessons_fr: (story.lessons_fr || []).join('\n') }
      : empty);
    setLang('ar');
    setStatus({ type: '', message: '' });
  }, [story, isOpen, empty]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const dir = LANGS.find((l) => l.code === lang).dir;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const body = {
      ...form,
      order_index: Number(form.order_index) || 0,
      lessons_ar: linesToList(form.lessons_ar),
      lessons_en: linesToList(form.lessons_en),
      lessons_fr: linesToList(form.lessons_fr),
    };
    try {
      if (story) await api.put(`/admin/stories/${story.id}`, body);
      else await api.post('/admin/stories', body);
      setStatus({ type: 'success', message: story ? 'Story updated' : 'Story created' });
      setTimeout(() => { onSuccess(); onClose(); }, 700);
    } catch (err) {
      setStatus({ type: 'error', message: errorMessage(err, 'Failed to save story') });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;
  return (
    <Modal title={story ? `Edit ${story.name_en || story.name_ar}` : 'New Story'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-6">
        <div className="grid grid-cols-3 gap-6">
          <FormItem label="Slug (URL)">
            <Input value={form.slug} onChange={set('slug')} placeholder="e.g. yusuf" required />
          </FormItem>
          <FormItem label="Order">
            <Input type="number" min="0" value={form.order_index} onChange={set('order_index')} />
          </FormItem>
          <FormItem label="Visibility">
            <Select value={form.is_published ? '1' : '0'} onChange={(e) => setForm({ ...form, is_published: e.target.value === '1' })}>
              <option value="1">Published</option>
              <option value="0">Draft</option>
            </Select>
          </FormItem>
        </div>
        <MediaField label="Picture (a place or a sign, never a figure)" kind="image" value={form.image_url} onChange={(v) => setForm({ ...form, image_url: v })} />

        <LangTabs lang={lang} setLang={setLang} filled={(l) => !!form[`name_${l}`]?.trim() && !!form[`summary_${l}`]?.trim()} />
        <div className="grid grid-cols-2 gap-6">
          <FormItem label={`Name (${lang})${lang === 'ar' ? ' — required' : ''}`}>
            <Input dir={dir} value={form[`name_${lang}`]} onChange={set(`name_${lang}`)} required={lang === 'ar'} />
          </FormItem>
          <FormItem label={`Epithet (${lang})`}>
            <Input dir={dir} value={form[`epithet_${lang}`]} onChange={set(`epithet_${lang}`)} placeholder={lang === 'ar' ? 'خليل الله' : 'The friend of Allah'} />
          </FormItem>
        </div>
        <FormItem label={`Summary (${lang})`}>
          <TextArea dir={dir} rows={4} value={form[`summary_${lang}`]} onChange={set(`summary_${lang}`)} />
        </FormItem>
        <FormItem label={`Lessons (${lang}) — one per line`}>
          <TextArea dir={dir} rows={4} value={form[`lessons_${lang}`]} onChange={set(`lessons_${lang}`)} />
        </FormItem>

        <SubmitButton loading={loading} label={story ? 'Update Story' : 'Create Story'} icon={story ? Save : Plus} />
        <StatusMessage status={status} />
      </form>
    </Modal>
  );
}

function ChapterManager({ story, onBack }) {
  const [chapters, setChapters] = useState([]);
  const [surahs, setSurahs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, chapter: null });

  const fetchChapters = useCallback(async () => {
    try {
      const res = await api.get(`/admin/stories/${story.id}/chapters`);
      setChapters(Array.isArray(res.data) ? res.data : []);
    } finally {
      setLoading(false);
    }
  }, [story.id]);

  useEffect(() => {
    fetchChapters();
    api.get('/quran/surahs').then((res) => setSurahs(Array.isArray(res.data) ? res.data : [])).catch(() => {});
  }, [fetchChapters]);

  const deleteChapter = async (chapter) => {
    if (!confirm(`Delete chapter "${chapter.title_en || chapter.title_ar}"?`)) return;
    try {
      await api.delete(`/admin/stories/chapters/${chapter.id}`);
      fetchChapters();
    } catch (err) {
      alert(errorMessage(err, 'Failed to delete chapter'));
    }
  };

  const recordings = (c) => LANGS.filter((l) => c[`audio_url_${l.code}`]).map((l) => l.code.toUpperCase());

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <button onClick={onBack} className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 mb-3">
            <ChevronLeft size={16} /> All stories
          </button>
          <h2 className="text-3xl font-serif font-bold mb-1">{story.name_en} <span className="text-primary" dir="rtl">{story.name_ar}</span></h2>
          <p className="text-muted-foreground">Chapters are read in this order. Each one retells a passage of the Quran, shown and recited under the text.</p>
        </div>
        <button
          onClick={() => setModal({ open: true, chapter: null })}
          className="premium-gradient px-6 py-3 rounded-xl text-white font-bold flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-105 transition-all"
        >
          <Plus size={20} />
          <span>New Chapter</span>
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-widest text-muted-foreground border-b border-white/5">
              <th className="p-4">#</th>
              <th className="p-4">Chapter</th>
              <th className="p-4">Passage</th>
              <th className="p-4">Translations</th>
              <th className="p-4">Recordings</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Loading…</td></tr>
            ) : chapters.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No chapters yet.</td></tr>
            ) : chapters.map((c) => (
              <tr key={c.id} className="border-b border-white/5 hover:bg-white/5 group">
                <td className="p-4 text-muted-foreground">{c.order_index}</td>
                <td className="p-4">
                  <div className="font-bold flex items-center gap-2"><BookOpen size={14} className="text-primary" />{c.title_en || c.title_ar}</div>
                  <div className="font-serif text-primary" dir="rtl">{c.title_ar}</div>
                </td>
                <td className="p-4">{c.surah_number ? `${c.surah_name_en} ${c.surah_number}:${c.ayah_start}–${c.ayah_end}` : <span className="text-muted-foreground">—</span>}</td>
                <td className="p-4">
                  {LANGS.map((l) => (
                    <span key={l.code} className={`mr-2 text-[10px] font-bold ${c[`body_${l.code}`] ? 'text-emerald-400' : 'text-amber-400'}`}>{l.code.toUpperCase()}</span>
                  ))}
                </td>
                <td className="p-4">
                  {recordings(c).length
                    ? <span className="flex items-center gap-1 text-primary"><Mic size={12} />{recordings(c).join(' · ')}</span>
                    : <span className="text-muted-foreground text-xs">Phone voice</span>}
                </td>
                <td className="p-4">
                  <div className="flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => setModal({ open: true, chapter: c })} className="p-2 hover:bg-primary/20 text-muted-foreground hover:text-primary rounded-lg"><Edit2 size={16} /></button>
                    <button onClick={() => deleteChapter(c)} className="p-2 hover:bg-red-500/20 text-muted-foreground hover:text-red-400 rounded-lg"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ChapterModal
        isOpen={modal.open}
        chapter={modal.chapter}
        story={story}
        surahs={surahs}
        nextOrder={chapters.length + 1}
        onClose={() => setModal({ open: false, chapter: null })}
        onSuccess={fetchChapters}
      />
    </div>
  );
}

function ChapterModal({ isOpen, chapter, story, surahs, nextOrder, onClose, onSuccess }) {
  const empty = useMemo(() => ({
    order_index: nextOrder, surah_number: 0, ayah_start: 1, ayah_end: 1, image_url: '',
    title_ar: '', title_en: '', title_fr: '', body_ar: '', body_en: '', body_fr: '',
    audio_url_ar: '', audio_url_en: '', audio_url_fr: '',
  }), [nextOrder]);
  const [form, setForm] = useState(empty);
  const [lang, setLang] = useState('ar');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    setForm(chapter ? { ...empty, ...chapter, surah_number: chapter.surah_number || 0, ayah_start: chapter.ayah_start || 1, ayah_end: chapter.ayah_end || 1 } : empty);
    setLang('ar');
    setStatus({ type: '', message: '' });
  }, [chapter, isOpen, empty]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const dir = LANGS.find((l) => l.code === lang).dir;
  const surah = surahs.find((s) => s.number === Number(form.surah_number));
  const maxAyah = surah?.ayahs_count || 286;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const hasPassage = Number(form.surah_number) > 0;
    const body = {
      ...form,
      prophet_id: story.id,
      order_index: Number(form.order_index) || 0,
      surah_number: hasPassage ? Number(form.surah_number) : null,
      ayah_start: hasPassage ? Number(form.ayah_start) : null,
      ayah_end: hasPassage ? Number(form.ayah_end) : null,
    };
    try {
      if (chapter) await api.put(`/admin/stories/chapters/${chapter.id}`, body);
      else await api.post('/admin/stories/chapters', body);
      setStatus({ type: 'success', message: chapter ? 'Chapter updated' : 'Chapter created' });
      setTimeout(() => { onSuccess(); onClose(); }, 700);
    } catch (err) {
      setStatus({ type: 'error', message: errorMessage(err, 'Failed to save chapter') });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;
  return (
    <Modal title={chapter ? 'Edit Chapter' : 'New Chapter'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-6">
        <div className="grid grid-cols-4 gap-6">
          <FormItem label="Quran passage" className="col-span-2">
            <Select value={form.surah_number} onChange={(e) => setForm({ ...form, surah_number: Number(e.target.value), ayah_start: 1, ayah_end: 1 })}>
              <option value={0}>No passage</option>
              {surahs.map((s) => <option key={s.number} value={s.number}>{s.number}. {s.name_en} — {s.name_ar} ({s.ayahs_count})</option>)}
            </Select>
          </FormItem>
          <FormItem label={`From (1–${maxAyah})`}>
            <Input type="number" min="1" max={maxAyah} value={form.ayah_start} onChange={set('ayah_start')} disabled={!Number(form.surah_number)} />
          </FormItem>
          <FormItem label="To">
            <Input type="number" min={form.ayah_start} max={maxAyah} value={form.ayah_end} onChange={set('ayah_end')} disabled={!Number(form.surah_number)} />
          </FormItem>
        </div>
        <div className="grid grid-cols-4 gap-6">
          <FormItem label="Order">
            <Input type="number" min="0" value={form.order_index} onChange={set('order_index')} />
          </FormItem>
          <div className="col-span-3">
            <MediaField label="Picture (optional — the story's picture otherwise)" kind="image" value={form.image_url} onChange={(v) => setForm({ ...form, image_url: v })} />
          </div>
        </div>

        <LangTabs lang={lang} setLang={setLang} filled={(l) => !!form[`title_${l}`]?.trim() && !!form[`body_${l}`]?.trim()} />
        <FormItem label={`Title (${lang})${lang === 'ar' ? ' — required' : ''}`}>
          <Input dir={dir} value={form[`title_${lang}`]} onChange={set(`title_${lang}`)} required={lang === 'ar'} />
        </FormItem>
        <FormItem label={`Narration (${lang}) — retell only what the passage says`}>
          <TextArea dir={dir} rows={7} value={form[`body_${lang}`]} onChange={set(`body_${lang}`)} />
        </FormItem>
        <MediaField label={`Narration recording (${lang})`} kind="audio" value={form[`audio_url_${lang}`]} onChange={(v) => setForm({ ...form, [`audio_url_${lang}`]: v })} />

        <SubmitButton loading={loading} label={chapter ? 'Update Chapter' : 'Create Chapter'} icon={chapter ? Save : Plus} />
        <StatusMessage status={status} />
      </form>
    </Modal>
  );
}
