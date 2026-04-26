import React, { useState, useEffect } from 'react';
import { 
  Upload, Music, CheckCircle, AlertCircle, Loader2, BookOpen, 
  Heart, BarChart3, Users, Clock, Flame, Type, Plus, Hash
} from 'lucide-react';
import axios from 'axios';

// Set VITE_API_URL in admin/.env for your environment.
// Default falls back to localhost for local development.
const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('content'); // 'content' or 'analytics'

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col items-center">
      {/* Header */}
      <header className="w-full emerald-gradient pt-12 pb-20 px-6 shadow-2xl flex flex-col items-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none overflow-hidden">
             <div className="absolute -top-24 -left-24 w-96 h-96 border-[40px] border-cream-50 rounded-full blur-3xl opacity-20"></div>
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border-[1px] border-cream-100/10 rounded-full"></div>
        </div>

        <h1 className="font-serif text-5xl text-cream-50 italic relative z-10">Quarn Admin</h1>
        <p className="text-gold-500 tracking-[0.3em] font-medium mt-2 text-xs uppercase relative z-10">Spiritual CMS & Analytics</p>
        
        {/* Tab Switcher */}
        <div className="flex bg-emerald-900/40 p-1 rounded-2xl mt-8 relative z-10 backdrop-blur-md border border-white/5 overflow-x-auto max-w-full">
          <button 
            onClick={() => setActiveTab('content')}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${activeTab === 'content' ? 'bg-cream-50 text-emerald-900 shadow-lg' : 'text-cream-100/60 hover:text-white'}`}
          >
            <BookOpen size={16} />
            <span>Content CMS</span>
          </button>
          <button 
            onClick={() => setActiveTab('ecosystem')}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${activeTab === 'ecosystem' ? 'bg-cream-50 text-emerald-900 shadow-lg' : 'text-cream-100/60 hover:text-white'}`}
          >
            <Flame size={16} />
            <span>Ecosystem</span>
          </button>
          <button 
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${activeTab === 'analytics' ? 'bg-cream-50 text-emerald-900 shadow-lg' : 'text-cream-100/60 hover:text-white'}`}
          >
            <BarChart3 size={16} />
            <span>Analytics</span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl w-full -mt-12 px-4 pb-20 relative z-20">
        {activeTab === 'content' && <ContentView />}
        {activeTab === 'ecosystem' && <EcosystemView />}
        {activeTab === 'analytics' && <AnalyticsView />}
        
        {/* Footer Meta */}
        <div className="mt-12 flex flex-col items-center gap-2 opacity-30">
           <Heart size={20} className="text-emerald-800" />
           <p className="text-[10px] font-bold tracking-[0.2em] text-emerald-800 uppercase">Authenticated Session · Admin v2.1</p>
        </div>
      </main>
    </div>
  );
}

function ContentView() {
  const [mode, setMode] = useState('audio'); // 'audio', 'surah', 'azkar', 'manage', 'categories'
  const [categories, setCategories] = useState([]);

  const [preFill, setPreFill] = useState(null);

  const fetchCategories = () => {
    axios.get(`${BASE_URL}/admin/azkar/categories`)
      .then(res => setCategories(Array.isArray(res.data) ? res.data : []))
      .catch(console.error);
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      <div className="flex gap-4 mb-4 overflow-x-auto pb-2">
        <SubTab active={mode === 'audio'} onClick={() => setMode('audio')} icon={Music} label="Store Audio" />
        <SubTab active={mode === 'manage'} onClick={() => setMode('manage')} icon={BarChart3} label="Manage Azkar" />
        <SubTab active={mode === 'categories'} onClick={() => setMode('categories')} icon={Plus} label="Categories & Sections" />
        <SubTab active={mode === 'azkar'} onClick={() => setMode('azkar')} icon={Plus} label="New Azkar" />
        <SubTab active={mode === 'surah'} onClick={() => setMode('surah')} icon={Plus} label="New Surah" />
        <SubTab active={mode === 'quran_manage'} onClick={() => setMode('quran_manage')} icon={BookOpen} label="Manage Quran" />
        <SubTab active={mode === 'languages'} onClick={() => setMode('languages')} icon={Hash} label="Language Manager" />
      </div>


      <div className="glass-card rounded-[2.5rem] shadow-2xl p-10 border border-emerald-800/10">
        {mode === 'audio' && <AudioUploadForm categories={categories} preFill={preFill} />}
        {mode === 'surah' && <SurahForm />}
        {mode === 'quran_manage' && <QuranManager onUploadShortcut={(id) => { setPreFill({ type: 'surah', id }); setMode('audio'); }} />}
        {mode === 'azkar' && <AzkarForm categories={categories} />}
        {mode === 'manage' && <AzkarManager categories={categories} onUploadShortcut={(id) => { setPreFill({ type: 'azkar_item', id }); setMode('audio'); }} />}
        {mode === 'categories' && <CategoryManager categories={categories} onUpdate={fetchCategories} />}
        {mode === 'languages' && <LanguageManager />}
      </div>

    </div>
  );
}

function SubTab({ active, onClick, icon: Icon, label }) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all border shrink-0 ${active ? 'bg-emerald-800 text-cream-50 border-emerald-800 shadow-md' : 'bg-white text-emerald-800/40 border-emerald-800/10'}`}
    >
      <Icon size={14} />
      <span>{label}</span>
    </button>
  );
}

function AudioUploadForm({ categories, preFill }) {
  const [formData, setFormData] = useState({
    entity_type: preFill?.type || 'surah',
    entity_id: preFill?.id || '',
    reciter_name: 'Mishary Alafasy',
  });

  useEffect(() => {
    if (preFill) {
      setFormData(prev => ({ ...prev, entity_type: preFill.type, entity_id: preFill.id }));
    }
  }, [preFill]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return setStatus({ type: 'error', message: 'Please select an audio file' });
    const data = new FormData();
    data.append('audio_file', file);
    data.append('entity_type', formData.entity_type);
    data.append('entity_id', formData.entity_id);
    data.append('reciter_name', formData.reciter_name);

    setLoading(true);
    try {
      await axios.post(`${BASE_URL}/admin/audio/upload`, data);
      setStatus({ type: 'success', message: 'Master Recording Synced!' });
      setFile(null);
    } catch (err) {
      setStatus({ type: 'error', message: 'Upload Failed. Check connection.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleUpload} className="space-y-8">
      <div className="grid grid-cols-2 gap-6">
        <FormItem label="Target Entity">
           <select className="form-select" value={formData.entity_type} onChange={e => setFormData({...formData, entity_type: e.target.value})}>
              <option value="surah">Surah</option>
              <option value="ayah">Ayah</option>
              <option value="azkar_item">Azkar Item</option>
           </select>
        </FormItem>
        <FormItem label="Unique ID / #">
           <input className="form-input font-mono" value={formData.entity_id} onChange={e => setFormData({...formData, entity_id: e.target.value})} placeholder="e.g. 1" />
        </FormItem>
      </div>
      <FormItem label="Reciter Artist">
         <input className="form-input" value={formData.reciter_name} onChange={e => setFormData({...formData, reciter_name: e.target.value})} />
      </FormItem>
      <div className={`mt-2 border-2 border-dashed rounded-[2rem] p-12 flex flex-col items-center transition-all ${file ? 'border-emerald-600 bg-emerald-50/50' : 'border-emerald-800/10 hover:border-gold-500/40 bg-cream-100/50'}`}>
        <input type="file" id="au" className="hidden" onChange={e => setFile(e.target.files[0])} />
        <label htmlFor="au" className="cursor-pointer flex flex-col items-center">
          <div className={`p-5 rounded-full mb-4 shadow-xl ${file ? 'bg-emerald-600' : 'bg-gold-500/20 text-gold-600'}`}><Upload size={32} /></div>
          <p className="text-sm font-bold text-emerald-900">{file ? file.name : "Drop Studio Master Here"}</p>
        </label>
      </div>
      <SubmitButton loading={loading} label="Finalize Media Link" />
      <StatusMessage status={status} />
    </form>
  );
}

function SurahForm({ initialData, onComplete }) {
  const [formData, setFormData] = useState(initialData || { number: '', name_ar: '', name_en: '', revelation_type: 'meccan', ayahs_count: '' });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (initialData) {
        await axios.put(`${BASE_URL}/admin/quran/surah`, {...formData, number: parseInt(formData.number), ayahs_count: parseInt(formData.ayahs_count)});
      } else {
        await axios.post(`${BASE_URL}/admin/quran/surah`, {...formData, number: parseInt(formData.number), ayahs_count: parseInt(formData.ayahs_count)});
      }
      setStatus({ type: 'success', message: initialData ? 'Surah updated!' : 'Surah metadata injected!' });
      if (onComplete) setTimeout(onComplete, 1500);
    } catch (err) {
      setStatus({ type: 'error', message: 'Action failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-6">
        <FormItem label="Surah Number"><input disabled={!!initialData} className="form-input opacity-50" type="number" value={formData.number} onChange={e => setFormData({...formData, number: e.target.value})} /></FormItem>
        <FormItem label="Revelation"><select className="form-select" value={formData.revelation_type} onChange={e => setFormData({...formData, revelation_type: e.target.value})}><option value="meccan">Meccan</option><option value="medinan">Medinan</option></select></FormItem>
        <FormItem label="Name (Arabic)"><input className="form-input text-right font-serif text-xl" value={formData.name_ar} onChange={e => setFormData({...formData, name_ar: e.target.value})} /></FormItem>
        <FormItem label="Name (English)"><input className="form-input" value={formData.name_en} onChange={e => setFormData({...formData, name_en: e.target.value})} /></FormItem>
      </div>
      <FormItem label="Total Ayahs"><input className="form-input" type="number" value={formData.ayahs_count} onChange={e => setFormData({...formData, ayahs_count: e.target.value})} /></FormItem>
      <SubmitButton loading={loading} label={initialData ? "Update Surah" : "Inject Surah Metadata"} />
      <StatusMessage status={status} />
    </form>
  );
}

function QuranManager({ onUploadShortcut }) {
  const [surahs, setSurahs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingSurah, setEditingSurah] = useState(null);
  const [managingAyahsFor, setManagingAyahsFor] = useState(null);
  const [search, setSearch] = useState('');

  const fetchSurahs = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/admin/quran/surahs`);
      setSurahs(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSurahs(); }, []);

  const handleDelete = async (num) => {
    if (!confirm(`Permanently delete Surah ${num}? This will delete all its Ayahs too.`)) return;
    try {
      await axios.delete(`${BASE_URL}/admin/quran/surah/${num}`);
      fetchSurahs();
    } catch (err) {
      alert("Deletion failed.");
    }
  };

  const filtered = surahs.filter(s => 
    s.name_en.toLowerCase().includes(search.toLowerCase()) || 
    s.name_ar.includes(search) || 
    s.number.toString() === search
  );

  if (editingSurah) return (
    <div className="space-y-6">
      <button onClick={() => setEditingSurah(null)} className="mb-4 text-emerald-800 flex items-center gap-2 font-bold uppercase text-[10px] tracking-widest"><Plus size={14} className="rotate-45" /> Back to Surahs</button>
      <SurahForm initialData={editingSurah} onComplete={() => { setEditingSurah(null); fetchSurahs(); }} />
    </div>
  );

  if (managingAyahsFor) return (
    <AyahManager surah={managingAyahsFor} onBack={() => setManagingAyahsFor(null)} />
  );

  return (
    <div className="space-y-6">
      <div className="flex gap-4 items-center">
          <div className="flex-1">
              <input 
                className="form-input py-2.5 text-sm" 
                placeholder="Search Surah name or number..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
          </div>
          <button onClick={fetchSurahs} className="p-3 bg-emerald-100 text-emerald-800 rounded-xl hover:bg-emerald-200 transition-colors">
              <Clock size={16} />
          </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-emerald-800/10">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-emerald-800/5">
              <th className="p-4 text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest">Surah</th>
              <th className="p-4 text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest">Revelation</th>
              <th className="p-4 text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest text-center">Audio Status</th>
              <th className="p-4 text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {loading ? (
              <tr><td colSpan="4" className="p-10 text-center text-emerald-800/20 font-bold uppercase tracking-widest">Synchronizing Quran Gateway...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="4" className="p-10 text-center text-emerald-800/20 font-bold uppercase tracking-widest">No surahs found match your search</td></tr>
            ) : filtered.map(s => (
              <tr key={s.number} className="border-t border-emerald-800/5 hover:bg-emerald-50/30 transition-colors">
                <td className="p-4">
                  <p className="font-bold text-emerald-900">{s.number}. {s.name_en}</p>
                  <p className="font-serif text-emerald-800/60 text-sm">{s.name_ar} · {s.ayahs_count} Ayahs</p>
                </td>
                <td className="p-4">
                   <span className="text-[9px] font-black uppercase text-emerald-800/40 tracking-widest">{s.revelation_type}</span>
                </td>
                <td className="p-4 text-center">
                    {s.has_audio ? (
                        <div className="mx-auto flex items-center justify-center gap-2 text-emerald-600 bg-emerald-100 px-3 py-1.5 rounded-xl w-fit">
                            <Music size={12} />
                            <span className="text-[9px] font-bold uppercase tracking-tighter">Master Ready</span>
                        </div>
                    ) : (
                        <div className="mx-auto flex items-center justify-center gap-2 text-red-300 bg-red-50/50 px-3 py-1.5 rounded-xl w-fit">
                            <Music size={12} />
                            <span className="text-[9px] font-bold uppercase tracking-tighter italic">Pending Audio</span>
                        </div>
                    )}
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-3">
                    <button onClick={() => setManagingAyahsFor(s)} className="p-2.5 bg-emerald-50 text-emerald-800 rounded-xl hover:bg-emerald-100 shadow-sm" title="Manage Verses">
                        <BookOpen size={16} />
                    </button>
                    <button onClick={() => onUploadShortcut(s.number)} className="p-2.5 bg-gold-50 text-gold-600 rounded-xl hover:bg-gold-100 shadow-sm" title="Audio Link">
                        <Music size={16} />
                    </button>
                    <button onClick={() => setEditingSurah(s)} className="p-2.5 bg-emerald-50 text-emerald-800 rounded-xl hover:bg-emerald-100 shadow-sm" title="Edit Meta">
                        <Type size={16} />
                    </button>
                    <button onClick={() => handleDelete(s.number)} className="p-2.5 bg-red-50 text-red-400 rounded-xl hover:bg-red-100 shadow-sm">
                        <Plus size={16} className="rotate-45" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AyahManager({ surah, onBack }) {
  const [ayahs, setAyahs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingAyah, setEditingAyah] = useState(null);

  const fetchAyahs = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/admin/quran/surahs/${surah.number}/ayahs`);
      setAyahs(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAyahs(); }, [surah.number]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this verse?")) return;
    await axios.delete(`${BASE_URL}/admin/quran/ayah/${id}`);
    fetchAyahs();
  };

  if (showAddForm || editingAyah) return (
    <AyahForm 
      surah={surah} 
      initialData={editingAyah} 
      nextNumber={ayahs.length + 1}
      onComplete={() => { setShowAddForm(false); setEditingAyah(null); fetchAyahs(); }} 
      onBack={() => { setShowAddForm(false); setEditingAyah(null); }}
    />
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <button onClick={onBack} className="text-emerald-800 flex items-center gap-2 font-bold uppercase text-[10px] tracking-widest"><Plus size={14} className="rotate-45" /> Back</button>
        <button onClick={() => setShowAddForm(true)} className="bg-emerald-800 text-white px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest">Add New Verse</button>
      </div>

      <div className="bg-emerald-50/50 p-6 rounded-3xl mb-6">
        <h3 className="font-serif text-2xl text-emerald-900 border-b border-emerald-800/10 pb-2">{surah.name_en} - {surah.name_ar}</h3>
        <p className="text-[10px] font-bold text-emerald-800/40 uppercase mt-2 tracking-widest">{surah.ayahs_count} Verses Metadata · {surah.revelation_type}</p>
      </div>

      <div className="space-y-4">
        {loading ? (
          <p className="text-center p-10 text-emerald-800/20 font-bold uppercase tracking-widest">Fetching Verses...</p>
        ) : ayahs.map(a => (
          <div key={a.id} className="bg-white p-6 rounded-[2rem] border border-emerald-800/10 flex gap-6 items-start shadow-sm hover:shadow-md transition-shadow">
            <div className="bg-emerald-800 text-white w-10 h-10 rounded-full items-center justify-center flex font-bold shrink-0">{a.number_in_surah}</div>
            <div className="flex-1 space-y-4">
              <p className="font-serif text-2xl text-right text-emerald-900 leading-loose" dir="rtl">{a.text_ar}</p>
              <p className="text-emerald-800/70 italic text-sm border-t border-emerald-800/5 pt-4">{a.text_en}</p>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setEditingAyah(a)} className="p-2 text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors"><Type size={16} /></button>
                <button onClick={() => handleDelete(a.id)} className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors"><Plus size={16} className="rotate-45" /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AyahForm({ surah, initialData, nextNumber, onComplete, onBack }) {
  const [formData, setFormData] = useState(initialData || { 
    surah_number: surah.number, 
    number_in_surah: nextNumber, 
    text_ar: '', 
    text_en: '', 
    juz_number: '1' 
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (initialData) {
        await axios.put(`${BASE_URL}/admin/quran/ayah`, {...formData, juz_number: parseInt(formData.juz_number)});
      } else {
        await axios.post(`${BASE_URL}/admin/quran/ayah`, {...formData, juz_number: parseInt(formData.juz_number)});
      }
      onComplete();
    } catch (err) {
      alert("Failed to save ayah");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-serif text-xl">{initialData ? 'Edit Verse' : 'Add Verse to ' + surah.name_en}</h3>
        <button type="button" onClick={onBack} className="text-emerald-800/40"><Plus size={24} className="rotate-45" /></button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <FormItem label="Verse Number">
          <input className="form-input" type="number" value={formData.number_in_surah} onChange={e => setFormData({...formData, number_in_surah: parseInt(e.target.value)})} />
        </FormItem>
        <FormItem label="Juz / Para">
          <input className="form-input" type="number" value={formData.juz_number} onChange={e => setFormData({...formData, juz_number: e.target.value})} />
        </FormItem>
      </div>

      <FormItem label="Arabic Text">
        <textarea className="form-input text-right font-serif text-3xl leading-loose h-48 py-6" dir="rtl" value={formData.text_ar} onChange={e => setFormData({...formData, text_ar: e.target.value})} />
      </FormItem>

      <FormItem label="English Meaning">
        <textarea className="form-input h-32" value={formData.text_en} onChange={e => setFormData({...formData, text_en: e.target.value})} />
      </FormItem>

      <SubmitButton loading={loading} label={initialData ? "Apply Changes" : "Inject Verse"} />
    </form>
  );
}

function AzkarForm({ categories, initialData = null, onComplete }) {
  const [formData, setFormData] = useState(initialData || { category_id: 'morning', text_ar: '', text_en: '', reference: '', target_count: '1', steps: [] });
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState({ type: '', message: '' });

  // Group categories for the dropdown
  const sections = categories ? [...new Set(categories.map(c => c.section_name))] : [];

  const addStep = () => {
      setFormData({ ...formData, steps: [...(formData.steps || []), { text_ar: '', text_en: '' }] });
  };

  const removeStep = (idx) => {
      const newSteps = [...formData.steps];
      newSteps.splice(idx, 1);
      setFormData({ ...formData, steps: newSteps });
  };

  const updateStep = (idx, field, val) => {
      const newSteps = [...formData.steps];
      newSteps[idx][field] = val;
      setFormData({ ...formData, steps: newSteps });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {...formData, target_count: parseInt(formData.target_count)};
      if (initialData?.id) {
          await axios.put(`${BASE_URL}/admin/azkar/item`, payload);
      } else {
          await axios.post(`${BASE_URL}/admin/azkar/item`, payload);
      }
      setStatus({ type: 'success', message: initialData ? 'Item updated!' : 'Azkar item added to cloud!' });
      if (!initialData) setFormData({...formData, text_ar: '', text_en: '', reference: '', steps: []});
      if (onComplete) setTimeout(onComplete, 1500);
    } catch (err) {
      setStatus({ type: 'error', message: 'Action failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="grid grid-cols-2 gap-6">
        <FormItem label="Section & Category">
            <select className="form-select" value={formData.category_id} onChange={e => setFormData({...formData, category_id: e.target.value})}>
                {sections.map(section => (
                    <optgroup key={section} label={section || 'Global'}>
                        {categories.filter(c => c.section_name === section).map(c => (
                            <option key={c.id} value={c.id}>{c.name_en}</option>
                        ))}
                    </optgroup>
                ))}
            </select>
        </FormItem>
        <FormItem label="Target Count"><input className="form-input" type="number" value={formData.target_count} onChange={e => setFormData({...formData, target_count: e.target.value})} /></FormItem>
      </div>

      <div className="bg-emerald-50/30 p-6 rounded-3xl border border-emerald-800/5">
          <div className="flex justify-between items-center mb-6">
              <h4 className="text-[11px] font-bold text-emerald-800 uppercase tracking-widest">Main Content (Step 1)</h4>
              {!formData.steps?.length && <button type="button" onClick={addStep} className="text-[10px] bg-emerald-800 text-white px-3 py-1.5 rounded-full font-bold uppercase transition-transform hover:scale-105">Add Multiple Steps</button>}
          </div>
          <div className="space-y-4">
              <textarea className="form-input text-right font-serif text-xl h-32 py-4" placeholder="Arabic text..." value={formData.text_ar} onChange={e => setFormData({...formData, text_ar: e.target.value})} />
              <textarea className="form-input h-24" placeholder="English translation..." value={formData.text_en} onChange={e => setFormData({...formData, text_en: e.target.value})} />
          </div>
      </div>

      {formData.steps?.map((step, idx) => (
          <div key={idx} className="bg-white p-6 rounded-3xl border-2 border-emerald-800/10 shadow-sm relative group animate-in slide-in-from-bottom-4 duration-300">
              <div className="flex justify-between items-center mb-4">
                  <h4 className="text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest">Step {idx + 2}</h4>
                  <button type="button" onClick={() => removeStep(idx)} className="text-red-400 p-1 hover:bg-red-50 rounded-full transition-colors"><Plus size={14} className="rotate-45"/></button>
              </div>
              <div className="space-y-4">
                  <textarea className="form-input text-right font-serif text-xl h-32 py-4 bg-emerald-50/10" placeholder={`Arabic Step ${idx+2}...`} value={step.text_ar} onChange={e => updateStep(idx, 'text_ar', e.target.value)} />
                  <textarea className="form-input h-24 bg-emerald-50/10" placeholder={`English Step ${idx+2}...`} value={step.text_en} onChange={e => updateStep(idx, 'text_en', e.target.value)} />
              </div>
          </div>
      ))}

      {formData.steps?.length > 0 && (
          <button type="button" onClick={addStep} className="w-full border-2 border-dashed border-emerald-800/20 py-4 rounded-2xl text-emerald-800/40 flex items-center justify-center gap-2 hover:border-emerald-800/40 hover:text-emerald-800/60 transition-all">
              <Plus size={16} /> <span className="text-[10px] font-bold uppercase tracking-widest">Add Another Step</span>
          </button>
      )}

      <div className="pt-4 border-t border-emerald-800/5">
        <FormItem label="Scriptural Reference"><input className="form-input" value={formData.reference} onChange={e => setFormData({...formData, reference: e.target.value})} placeholder="e.g. Bukhari 123" /></FormItem>
      </div>

      <SubmitButton loading={loading} label={initialData ? "Update Remembrance" : "Inject Azkar Item"} />
      <StatusMessage status={status} />
    </form>
  );
}

function CategoryManager({ categories, onUpdate }) {
    const [formData, setFormData] = useState({ id: '', name_en: '', name_ar: '', section_name: 'Daily', icon: 'book' });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await axios.post(`${BASE_URL}/admin/azkar/category`, formData);
            setFormData({ id: '', name_en: '', name_ar: '', section_name: 'Daily', icon: 'book' });
            onUpdate();
        } catch (err) {
            alert('Failed to add category');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-12">
            <div className="bg-emerald-50/50 p-8 rounded-3xl border border-emerald-800/5">
                <h3 className="font-serif text-xl mb-6 flex items-center gap-2">
                    <Plus size={20} className="text-emerald-800" /> Define New Category
                </h3>
                <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-6">
                    <FormItem label="Category ID (unique)"><input className="form-input font-mono" value={formData.id} onChange={e => setFormData({...formData, id: e.target.value})} placeholder="e.g. morning_new" /></FormItem>
                    <FormItem label="Section Name"><input className="form-input" value={formData.section_name} onChange={e => setFormData({...formData, section_name: e.target.value})} placeholder="e.g. Daily or Special" /></FormItem>
                    <FormItem label="Name (English)"><input className="form-input" value={formData.name_en} onChange={e => setFormData({...formData, name_en: e.target.value})} /></FormItem>
                    <FormItem label="Name (Arabic)"><input className="form-input text-right font-serif" value={formData.name_ar} onChange={e => setFormData({...formData, name_ar: e.target.value})} /></FormItem>
                    <div className="col-span-2">
                        <SubmitButton loading={loading} label="Register Category" />
                    </div>
                </form>
            </div>

            <div className="space-y-4">
                <h3 className="font-serif text-xl px-2">Active Categories</h3>
                <div className="grid grid-cols-3 gap-4">
                    {categories.map(c => (
                        <div key={c.id} className="bg-white p-4 rounded-2xl border border-emerald-800/10 shadow-sm flex flex-col justify-between">
                            <div>
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-[9px] font-black uppercase text-emerald-800/40 tracking-[0.15em]">{c.section_name}</span>
                                    <Ionicons name="trash-outline" size={12} className="text-red-300 pointer-events-none" />
                                </div>
                                <p className="font-bold text-emerald-900">{c.name_en}</p>
                                <p className="font-serif text-emerald-800/60 text-sm mt-1">{c.name_ar}</p>
                            </div>
                            <span className="mt-4 font-mono text-[9px] text-emerald-800/30">ID: {c.id}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function AzkarManager({ categories, onUploadShortcut }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ category: 'all', search: '' });
  const [editingItem, setEditingItem] = useState(null);

  const fetchItems = () => {
    setLoading(true);
    axios.get(`${BASE_URL}/admin/azkar/items`)
      .then(res => setItems(Array.isArray(res.data) ? res.data : []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchItems(); }, []);

  const handleDelete = async (id) => {
    if (!confirm("Are you sure?")) return;
    await axios.delete(`${BASE_URL}/admin/azkar/item/${id}`);
    fetchItems();
  };

  const SECTIONS = [
    { title: 'Daily', ids: ['morning', 'evening'] },
    { title: 'Rest & Rise', ids: ['sleep', 'wake'] },
    { title: 'Salah & Supplication', ids: ['after', 'dua'] },
    { title: 'Others', ids: [] }
  ];

  const filtered = items.filter(i => {
    const matchesCat = filter.category === 'all' || i.category_id === filter.category;
    const matchesSearch = i.text_en.toLowerCase().includes(filter.search.toLowerCase()) || i.text_ar.includes(filter.search);
    return matchesCat && matchesSearch;
  });

  // Group items for display
  const groupedItems = SECTIONS.map(s => {
      const sectionItems = filtered.filter(i => s.ids.includes(i.category_id) || (s.title === 'Others' && !SECTIONS.some(os => os.ids.includes(i.category_id))));
      return { ...s, items: sectionItems };
  }).filter(s => s.items.length > 0);

  if (editingItem) {
      return (
          <div>
              <button onClick={() => setEditingItem(null)} className="mb-6 text-emerald-800 flex items-center gap-2 font-bold uppercase text-[10px] tracking-widest bg-emerald-50 px-4 py-2 rounded-full">
                  <Plus size={14} className="rotate-45" /> Back to List
              </button>
              <AzkarForm categories={categories} initialData={editingItem} onComplete={() => setEditingItem(null) || fetchItems()} />
          </div>
      );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-4 items-center">
          <div className="flex-1">
              <input 
                className="form-input py-2.5 text-sm" 
                placeholder="Search text or translation..." 
                value={filter.search}
                onChange={e => setFilter({...filter, search: e.target.value})}
              />
          </div>
          <select 
            className="form-select w-48 py-2.5 text-sm" 
            value={filter.category}
            onChange={e => setFilter({...filter, category: e.target.value})}
          >
              <option value="all">All Categories</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name_en}</option>)}
          </select>
          <button onClick={fetchItems} className="p-3 bg-emerald-100 text-emerald-800 rounded-xl hover:bg-emerald-200 transition-colors">
              <Clock size={16} />
          </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-emerald-800/10">
        <table className="w-full text-left border-collapse">
            <thead>
                <tr className="bg-emerald-800/5">
                    <th className="p-4 text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest">Remembrance (Arabic / English)</th>
                    <th className="p-4 text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest">Audio Status</th>
                    <th className="p-4 text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest text-right">Actions</th>
                </tr>
            </thead>
            <tbody className="bg-white">
                {loading ? (
                    <tr><td colSpan="3" className="p-10 text-center text-emerald-800/20 font-bold uppercase tracking-widest">Synchronizing Database...</td></tr>
                ) : groupedItems.length === 0 ? (
                    <tr><td colSpan="3" className="p-10 text-center text-emerald-800/20 font-bold uppercase tracking-widest">No matching records found</td></tr>
                ) : groupedItems.map(section => (
                    <React.Fragment key={section.title}>
                        <tr className="bg-emerald-50/50">
                            <td colSpan="3" className="px-4 py-2 text-[10px] font-black text-emerald-900/40 uppercase tracking-[0.2em]">
                                Section: {section.title}
                            </td>
                        </tr>
                        {section.items.map(item => (
                            <tr key={item.id} className="border-t border-emerald-800/5 hover:bg-emerald-50/30 transition-colors">
                                <td className="p-4 max-w-sm">
                                    <div className="flex justify-between items-start mb-1">
                                        <div className="flex items-center gap-2">
                                            <span className="bg-emerald-100 text-emerald-800 text-[8px] font-bold px-2 py-0.5 rounded-full uppercase">{item.category_id}</span>
                                            <span className="text-[8px] font-black text-emerald-800/30">ID: {item.id}</span>
                                            {item.steps?.length > 0 && <span className="bg-gold-100 text-gold-700 text-[8px] font-bold px-2 py-0.5 rounded-full uppercase">Multi-Part</span>}
                                        </div>
                                        <p className="font-serif text-right text-emerald-900 flex-1 leading-relaxed" dir="rtl">{item.text_ar.substring(0, 80)}...</p>
                                    </div>
                                    <p className="text-[11px] text-emerald-800/60 line-clamp-2 italic">{item.text_en}</p>
                                </td>
                                <td className="p-4">
                                    {item.has_audio ? (
                                        <div className="flex items-center gap-2 text-emerald-600 bg-emerald-100 px-3 py-1.5 rounded-xl w-fit">
                                            <Music size={14} />
                                            <span className="text-[10px] font-bold uppercase">Master Ready</span>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2 text-red-400 bg-red-50 px-3 py-1.5 rounded-xl w-fit opacity-60">
                                            <Music size={14} />
                                            <span className="text-[10px] font-bold uppercase">Missing Audio</span>
                                        </div>
                                    )}
                                </td>
                                <td className="py-4 px-4">
                                    <div className="flex justify-end gap-3">
                                        <button onClick={() => onUploadShortcut(item.id)} className="p-2.5 bg-gold-50 hover:bg-gold-100 rounded-xl text-gold-600 transition-colors shadow-sm" title="Upload Audio">
                                            <Music size={16} />
                                        </button>
                                        <button onClick={() => setEditingItem(item)} className="p-2.5 bg-emerald-50 hover:bg-emerald-100 rounded-xl text-emerald-800 transition-colors shadow-sm">
                                            <Type size={16} />
                                        </button>
                                        <button onClick={() => handleDelete(item.id)} className="p-2.5 bg-red-50 hover:bg-red-100 rounded-xl text-red-500 transition-colors shadow-sm">
                                            <Plus size={16} className="rotate-45" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </React.Fragment>
                ))}
            </tbody>
        </table>
      </div>
    </div>
  );
}

/* UI Components */
function LanguageManager() {
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState({}); // { 'fr': true }

  const handleSync = async (code) => {
    setSyncing(prev => ({ ...prev, [code]: true }));
    try {
      await axios.post(`${BASE_URL}/admin/languages/sync`, { language_code: code });
      setTimeout(fetchStats, 2000); // Poll soon
    } catch (err) {
      alert("Sync trigger failed: " + err.message);
    } finally {
      setSyncing(prev => ({ ...prev, [code]: false }));
    }
  };


  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BASE_URL}/admin/languages/status`);
      setStats(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchStats(); }, []);

  const LANGUAGES = [
    { code: 'en', name: 'English', icon: '🇺🇸' },
    { code: 'fr', name: 'French', icon: '🇫🇷' },
    { code: 'ur', name: 'Urdu', icon: '🇵🇰' },
    { code: 'id', name: 'Indonesian', icon: '🇮🇩' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h3 className="font-serif text-2xl text-emerald-900">Multi-Language Core</h3>
        <button onClick={fetchStats} className="p-2 text-emerald-800 bg-emerald-50 rounded-lg"><Clock size={16} /></button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {LANGUAGES.map(lang => {
          const stat = stats.find(s => s.language_code === lang.code) || { count: 0 };
          const progress = (stat.count / 6236) * 100;
          
          return (
            <div key={lang.code} className="bg-white p-6 rounded-[2rem] border border-emerald-800/10 shadow-sm relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform">
                <span className="text-6xl">{lang.icon}</span>
              </div>
              
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-4">
                  <span className="text-2xl">{lang.icon}</span>
                  <div>
                    <p className="font-bold text-emerald-900">{lang.name}</p>
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-800/40">{lang.code.toUpperCase()} Data Cluster</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-end">
                    <p className="text-sm font-bold text-emerald-800">{stat.count.toLocaleString()} / 6,236 Ayahs</p>
                    <p className="text-[10px] font-black text-gold-600">{progress.toFixed(1)}%</p>
                  </div>
                  <div className="w-full h-2 bg-emerald-50 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-1000 ${progress === 100 ? 'bg-emerald-500' : 'bg-gold-500'}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                <div className="mt-6 flex gap-2">
                  <button 
                    onClick={() => handleSync(lang.code)}
                    className={`flex-1 bg-emerald-800 text-white py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest disabled:opacity-50 flex items-center justify-center gap-2`} 
                    disabled={progress === 100 || syncing[lang.code]}
                  >
                    {syncing[lang.code] ? <Loader2 className="animate-spin" size={12} /> : (progress > 0 ? 'Resync Data' : 'Initialize Sync')}
                  </button>
                  <button className="px-4 bg-emerald-50 text-emerald-800 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest">
                    Config
                  </button>
                </div>

              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-gold-50/50 p-6 rounded-[2rem] border border-gold-200/50">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-gold-500/20 rounded-2xl text-gold-600"><AlertCircle size={20} /></div>
          <div>
            <p className="font-bold text-emerald-900 text-sm">System Intelligence</p>
            <p className="text-xs text-emerald-800/60 mt-1 leading-relaxed">
              Translation data is pulled from the **Quran.com v4 API**. Initializing a sync will fetch all 6,236 ayahs in background batches. Ensure your server has active internet connectivity.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function FormItem({ label, children }) {

  return (
    <div>
      <label className="block text-[10px] font-bold text-emerald-800/50 uppercase tracking-widest mb-2 px-1">{label}</label>
      {children}
    </div>
  );
}

function SubmitButton({ loading, label }) {
  return (
    <button type="submit" disabled={loading} className="w-full bg-emerald-800 hover:bg-emerald-900 text-cream-50 font-bold py-5 rounded-2xl shadow-xl transition-all flex items-center justify-center gap-3 disabled:opacity-50">
       {loading ? <Loader2 className="animate-spin" size={20} /> : <><Plus size={20} /><span>{label}</span></>}
    </button>
  );
}

function StatusMessage({ status }) {
  if (!status.message) return null;
  return (
    <div className={`flex items-center gap-3 p-4 rounded-xl border ${status.type === 'success' ? 'bg-emerald-50 border-emerald-500/20 text-emerald-900' : 'bg-red-50 border-red-500/20 text-red-900'}`}>
       <CheckCircle size={18} />
       <p className="text-sm font-bold">{status.message}</p>
    </div>
  );
}

function AnalyticsView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { axios.get(`${BASE_URL}/analytics/stats`).then(res => setData(res.data)).finally(() => setLoading(false)); }, []);

  if (loading) return <div className="p-20 text-center text-emerald-800/30 font-bold uppercase tracking-widest">Synchronizing...</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-6">
        <KPIItem icon={Users} label="Daily Active" value={data?.active_today || 0} color="emerald" />
        <KPIItem icon={BookOpen} label="Registered" value={data?.total_users || 0} color="gold" />
        <KPIItem icon={Clock} label="Session" value="4m 20s" color="emerald" />
        <KPIItem icon={Flame} label="Peak Hours" value="06:00" color="gold" />
      </div>
      <div className="grid grid-cols-2 gap-6 pb-20">
        <div className="glass-card rounded-[2rem] p-8 border border-emerald-800/10">
           <h3 className="font-serif text-xl mb-6">Activity Heatmap</h3>
           <div className="flex items-end h-40 gap-1">
              {Array.from({length: 24}).map((_, i) => (
                <div key={i} className="flex-1 bg-emerald-800/5 rounded-t-sm relative group" style={{ height: `${Math.random() * 80 + 20}%` }}>
                   <div className="absolute inset-0 bg-gold-500 scale-y-0 group-hover:scale-y-100 transition-transform origin-bottom duration-500"></div>
                </div>
              ))}
           </div>
        </div>
        <div className="glass-card rounded-[2rem] p-8 border border-emerald-800/10">
           <h3 className="font-serif text-xl mb-6">Popular Adhkar</h3>
           <div className="space-y-3">
              {data?.most_popular_azkar?.map((item, i) => (
                <div key={i} className="flex justify-between items-center p-3 rounded-xl bg-white/50">
                   <span className="text-sm font-bold text-emerald-900">#{i+1} {item.name}</span>
                   <span className="text-xs font-bold text-gold-600">{item.count}</span>
                </div>
              ))}
           </div>
        </div>
      </div>
    </div>
  );
}

function EcosystemView() {
  const [circles, setCircles] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        axios.get(`${BASE_URL}/admin/circles`),
        axios.get(`${BASE_URL}/admin/ecosystem/stats`)
      ]);
      setCircles(cRes.data);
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
      await axios.delete(`${BASE_URL}/admin/circles/${id}`);
      fetchData();
    } catch (err) {
      alert('Delete failed');
    }
  };

  if (loading) return <div className="p-20 text-center text-emerald-800/20 font-bold uppercase tracking-widest">Loading Spiritual Ecosystem...</div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Ecosystem Stats */}
      <div className="grid grid-cols-3 gap-6">
        <div className="bg-emerald-800 p-8 rounded-[2.5rem] text-cream-50 shadow-2xl relative overflow-hidden">
            <Flame className="absolute -right-4 -bottom-4 w-32 h-32 opacity-10" />
            <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60 mb-2">Total Pages Read</p>
            <p className="text-4xl font-serif">{stats?.total_pages?.toLocaleString() || 0}</p>
            <div className="mt-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-gold-500 rounded-full animate-pulse"></span>
                <span className="text-[9px] font-bold uppercase tracking-widest text-gold-500">Live Community Data</span>
            </div>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-emerald-800/10 shadow-xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-800/40 mb-2">Active Circles</p>
            <p className="text-4xl font-serif text-emerald-900">{circles.length}</p>
            <p className="text-[10px] font-bold text-emerald-800/60 mt-4 uppercase tracking-widest">Across {stats?.total_countries || 1} Countries</p>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border border-emerald-800/10 shadow-xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-800/40 mb-2">Avg. User Streak</p>
            <p className="text-4xl font-serif text-emerald-900">{stats?.avg_streak?.toFixed(1) || 0}d</p>
            <p className="text-[10px] font-bold text-emerald-600 mt-4 uppercase tracking-widest">↑ 12% from last month</p>
        </div>
      </div>

      {/* Circles Management */}
      <div className="glass-card rounded-[2.5rem] p-10 border border-emerald-800/10 shadow-2xl">
        <div className="flex justify-between items-center mb-10">
            <div>
                <h3 className="font-serif text-2xl text-emerald-900">Spiritual Circles</h3>
                <p className="text-xs text-emerald-800/40 mt-1 uppercase font-bold tracking-widest">Moderation & Community Hub</p>
            </div>
            <button onClick={fetchData} className="p-3 bg-emerald-50 text-emerald-800 rounded-2xl hover:bg-emerald-100 transition-colors">
                <Clock size={18} />
            </button>
        </div>

        <div className="space-y-4">
          {circles.length === 0 ? (
            <p className="text-center py-10 text-emerald-800/20 font-bold uppercase tracking-widest border-2 border-dashed border-emerald-800/5 rounded-3xl">No active circles found</p>
          ) : circles.map(c => (
            <div key={c.id} className="bg-white/60 hover:bg-white p-6 rounded-3xl border border-emerald-800/5 flex items-center justify-between group transition-all hover:shadow-lg hover:-translate-y-1">
                <div className="flex items-center gap-6">
                    <div className="w-14 h-14 rounded-2xl emerald-gradient flex items-center justify-center text-cream-50 shadow-lg">
                        <Users size={24} />
                    </div>
                    <div>
                        <div className="flex items-center gap-3">
                            <h4 className="font-bold text-emerald-900 text-lg">{c.name}</h4>
                            <span className="px-2 py-0.5 bg-gold-100 text-gold-700 text-[9px] font-black uppercase rounded-md tracking-tighter">{c.invite_code}</span>
                        </div>
                        <p className="text-sm text-emerald-800/60 mt-1 italic">{c.description}</p>
                        <div className="flex gap-4 mt-3">
                            <span className="text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest flex items-center gap-1">
                                <Users size={10} /> {c.member_count} Members
                            </span>
                            <span className="text-[10px] font-bold text-emerald-800/40 uppercase tracking-widest flex items-center gap-1">
                                <CheckCircle size={10} /> {c.goal_count || 0} Goals
                            </span>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-3 bg-emerald-50 text-emerald-800 rounded-xl hover:bg-emerald-100"><BarChart3 size={16}/></button>
                    <button onClick={() => deleteCircle(c.id)} className="p-3 bg-red-50 text-red-400 rounded-xl hover:bg-red-100"><Plus size={16} className="rotate-45"/></button>
                </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function KPIItem({ icon: Icon, label, value, color }) {
  return (
    <div className="glass-card rounded-3xl p-6 border border-emerald-800/10 flex items-center gap-4">
      <div className={`p-3 rounded-xl ${color === 'emerald' ? 'bg-emerald-800 text-cream-50' : 'bg-gold-500/20 text-gold-600'}`}><Icon size={20} /></div>
      <div><p className="text-[9px] font-bold text-emerald-800/30 uppercase tracking-widest">{label}</p><p className="text-xl font-serif text-emerald-900">{value}</p></div>
    </div>
  );
}
