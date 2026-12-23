import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Edit2, Trash2, ChevronRight, ChevronLeft, X, Mic, Eye, EyeOff, GraduationCap, Save, Users, Activity, Target, Clock, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api';
import { FormItem, Input, Select, TextArea, SubmitButton, StatusMessage } from '../components/UI';

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

// Quran learning curriculum: courses → lessons (a surah + ayah range each).
export default function LearnAdmin() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [courseModal, setCourseModal] = useState({ open: false, course: null });
  const [selected, setSelected] = useState(null);

  const fetchCourses = async () => {
    try {
      const res = await api.get('/admin/learn/courses');
      setCourses(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to fetch courses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCourses(); }, []);

  const deleteCourse = async (course) => {
    if (!confirm(`Delete "${course.title}" and all its lessons? Student progress on them is lost.`)) return;
    try {
      await api.delete(`/admin/learn/courses/${course.id}`);
      fetchCourses();
    } catch (err) {
      alert(errorMessage(err, 'Failed to delete course'));
    }
  };

  if (selected) {
    return <LessonManager course={selected} onBack={() => { setSelected(null); fetchCourses(); }} />;
  }

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-3xl font-serif font-bold mb-1">Quran Courses</h2>
          <p className="text-muted-foreground">Courses and lessons students recite and get corrected on.</p>
        </div>
        <button
          onClick={() => setCourseModal({ open: true, course: null })}
          className="premium-gradient px-6 py-3 rounded-xl text-white font-bold flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-105 transition-all"
        >
          <Plus size={20} />
          <span>New Course</span>
        </button>
      </div>

      <LearnStats />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="glass-card h-48 animate-pulse bg-white/5" />)
          : courses.map((c) => (
              <motion.div key={c.id} layout className="glass-card group hover:border-primary/30 transition-all p-6 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-primary">
                      <GraduationCap size={24} />
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setCourseModal({ open: true, course: c })} className="p-2 hover:bg-primary/20 text-muted-foreground hover:text-primary rounded-lg transition-colors">
                        <Edit2 size={16} />
                      </button>
                      <button onClick={() => deleteCourse(c)} className="p-2 hover:bg-red-500/20 text-muted-foreground hover:text-red-400 rounded-lg transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-lg">{c.title}</h3>
                  {c.title_ar && <p className="font-serif text-primary text-lg" dir="rtl">{c.title_ar}</p>}
                  <p className="text-xs text-muted-foreground line-clamp-2 italic mt-1">{c.description}</p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-white/5 pt-4">
                  <div className="flex gap-4 items-center">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase">{c.lesson_count} lessons</span>
                    <span className="text-[10px] font-bold text-primary uppercase">{c.level}</span>
                    <span className={`text-[10px] font-bold uppercase flex items-center gap-1 ${c.is_published ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {c.is_published ? <Eye size={10} /> : <EyeOff size={10} />}
                      {c.is_published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <button onClick={() => setSelected(c)} className="p-2 bg-primary/10 text-primary rounded-lg hover:bg-primary hover:text-white transition-all">
                    <ChevronRight size={16} />
                  </button>
                </div>
              </motion.div>
            ))}
      </div>

      <CourseModal
        isOpen={courseModal.open}
        course={courseModal.course}
        nextOrder={courses.length + 1}
        onClose={() => setCourseModal({ open: false, course: null })}
        onSuccess={fetchCourses}
      />
    </div>
  );
}

// Teaching overview: activity this week and the words students miss most.
function LearnStats() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get('/admin/learn/stats')
      .then(res => setStats(res.data))
      .catch(() => setError(true));
  }, []);

  if (error) return <div className="glass-card p-6 text-sm text-muted-foreground">Learning statistics are unavailable.</div>;
  if (!stats) return <div className="glass-card h-32 animate-pulse bg-white/5" />;

  const kpis = [
    { label: 'Active learners (7d)', value: stats.active_learners_7d, icon: Users },
    { label: 'Sessions (7d)', value: stats.sessions_7d, icon: Activity },
    { label: 'Avg. accuracy (7d)', value: `${Math.round((stats.avg_score_7d || 0) * 100)}%`, icon: Target },
    { label: 'Reviews due now', value: stats.due_reviews, icon: Clock },
  ];
  const practised = (stats.lessons || []).filter(l => l.attempts > 0).sort((a, b) => a.avg_score - b.avg_score).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <div key={label} className="glass-card p-5">
            <div className="flex items-center gap-2 text-muted-foreground text-[10px] font-bold uppercase tracking-widest"><Icon size={12} />{label}</div>
            <div className="text-3xl font-bold mt-2">{value}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <h3 className="font-bold mb-4 flex items-center gap-2"><AlertTriangle size={16} className="text-amber-400" />Most-missed words</h3>
          {stats.hardest_words?.length ? (
            <table className="w-full text-sm">
              <tbody>
                {stats.hardest_words.slice(0, 8).map((w, i) => (
                  <tr key={i} className="border-b border-white/5">
                    <td className="py-2 font-serif text-lg text-primary" dir="rtl">{w.word}</td>
                    <td className="py-2 text-muted-foreground">{w.surah_number}:{w.ayah_number}</td>
                    <td className="py-2 text-right">{Math.round(w.miss_rate * 100)}% <span className="text-muted-foreground text-xs">({w.misses}/{w.seen})</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-muted-foreground">Not enough recitations yet (a word needs 3 attempts).</p>}
        </div>
        <div className="glass-card p-6">
          <h3 className="font-bold mb-4">Hardest lessons</h3>
          {practised.length ? (
            <table className="w-full text-sm">
              <tbody>
                {practised.map(l => (
                  <tr key={l.lesson_id} className="border-b border-white/5">
                    <td className="py-2">{l.title}<div className="text-xs text-muted-foreground">{l.course_title}</div></td>
                    <td className="py-2 text-muted-foreground">{l.learners} learners · {l.attempts} attempts</td>
                    <td className="py-2 text-right font-bold">{Math.round(l.avg_score * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-sm text-muted-foreground">No lesson practised yet.</p>}
        </div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass-card w-full max-w-xl p-10 border-white/10 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute right-6 top-6 text-muted-foreground hover:text-white transition-colors">
          <X size={20} />
        </button>
        <h3 className="font-serif text-3xl mb-8">{title}</h3>
        {children}
      </motion.div>
    </div>
  );
}

function CourseModal({ isOpen, course, nextOrder, onClose, onSuccess }) {
  const empty = useMemo(() => ({ title: '', title_ar: '', description: '', level: 'beginner', order_index: nextOrder, is_published: true }), [nextOrder]);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    setForm(course ? { ...empty, ...course } : empty);
    setStatus({ type: '', message: '' });
  }, [course, isOpen, empty]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const body = { ...form, order_index: Number(form.order_index) || 0 };
    try {
      if (course) await api.put(`/admin/learn/courses/${course.id}`, body);
      else await api.post('/admin/learn/courses', body);
      setStatus({ type: 'success', message: course ? 'Course updated' : 'Course created' });
      setTimeout(() => { onSuccess(); onClose(); }, 700);
    } catch (err) {
      setStatus({ type: 'error', message: errorMessage(err, 'Failed to save course') });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;
  return (
    <Modal title={course ? 'Edit Course' : 'New Course'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <FormItem label="Title">
            <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Juz 'Amma" required />
          </FormItem>
          <FormItem label="Arabic title">
            <Input dir="rtl" value={form.title_ar} onChange={e => setForm({ ...form, title_ar: e.target.value })} placeholder="جزء عمّ" />
          </FormItem>
        </div>
        <FormItem label="Description">
          <TextArea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What will the student learn?" />
        </FormItem>
        <div className="grid grid-cols-3 gap-6">
          <FormItem label="Level">
            <Select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
              {LEVELS.map(l => <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>)}
            </Select>
          </FormItem>
          <FormItem label="Order">
            <Input type="number" min="0" value={form.order_index} onChange={e => setForm({ ...form, order_index: e.target.value })} />
          </FormItem>
          <FormItem label="Visibility">
            <Select value={form.is_published ? '1' : '0'} onChange={e => setForm({ ...form, is_published: e.target.value === '1' })}>
              <option value="1">Published</option>
              <option value="0">Draft</option>
            </Select>
          </FormItem>
        </div>
        <SubmitButton loading={loading} label={course ? 'Update Course' : 'Create Course'} icon={course ? Save : Plus} />
        <StatusMessage status={status} />
      </form>
    </Modal>
  );
}

function LessonManager({ course, onBack }) {
  const [lessons, setLessons] = useState([]);
  const [surahs, setSurahs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState({ open: false, lesson: null });

  const fetchLessons = useCallback(async () => {
    try {
      const res = await api.get(`/admin/learn/courses/${course.id}/lessons`);
      setLessons(Array.isArray(res.data) ? res.data : []);
    } finally {
      setLoading(false);
    }
  }, [course.id]);

  useEffect(() => {
    fetchLessons();
    api.get('/quran/surahs').then(res => setSurahs(Array.isArray(res.data) ? res.data : [])).catch(() => {});
  }, [fetchLessons]);

  const deleteLesson = async (lesson) => {
    if (!confirm(`Delete lesson "${lesson.title}"?`)) return;
    try {
      await api.delete(`/admin/learn/lessons/${lesson.id}`);
      fetchLessons();
    } catch (err) {
      alert(errorMessage(err, 'Failed to delete lesson'));
    }
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <button onClick={onBack} className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 mb-3">
            <ChevronLeft size={16} /> All courses
          </button>
          <h2 className="text-3xl font-serif font-bold mb-1">{course.title}</h2>
          <p className="text-muted-foreground">Each lesson is a range of ayahs the student listens to, reads, then recites from memory.</p>
        </div>
        <button
          onClick={() => setModal({ open: true, lesson: null })}
          className="premium-gradient px-6 py-3 rounded-xl text-white font-bold flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-105 transition-all"
        >
          <Plus size={20} />
          <span>New Lesson</span>
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-widest text-muted-foreground border-b border-white/5">
              <th className="p-4">#</th>
              <th className="p-4">Lesson</th>
              <th className="p-4">Surah</th>
              <th className="p-4">Ayahs</th>
              <th className="p-4">Pass score</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Loading…</td></tr>
            ) : lessons.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No lessons yet.</td></tr>
            ) : lessons.map((l) => (
              <tr key={l.id} className="border-b border-white/5 hover:bg-white/5 group">
                <td className="p-4 text-muted-foreground">{l.order_index}</td>
                <td className="p-4 font-bold flex items-center gap-2"><Mic size={14} className="text-primary" />{l.title}</td>
                <td className="p-4">{l.surah_number}. {l.surah_name_en} <span className="font-serif text-primary ml-1">{l.surah_name_ar}</span></td>
                <td className="p-4">{l.ayah_start === l.ayah_end ? l.ayah_start : `${l.ayah_start}–${l.ayah_end}`}</td>
                <td className="p-4">{Math.round(l.pass_score * 100)}%</td>
                <td className="p-4">
                  <div className="flex gap-1 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => setModal({ open: true, lesson: l })} className="p-2 hover:bg-primary/20 text-muted-foreground hover:text-primary rounded-lg"><Edit2 size={16} /></button>
                    <button onClick={() => deleteLesson(l)} className="p-2 hover:bg-red-500/20 text-muted-foreground hover:text-red-400 rounded-lg"><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <LessonModal
        isOpen={modal.open}
        lesson={modal.lesson}
        course={course}
        surahs={surahs}
        nextOrder={lessons.length + 1}
        onClose={() => setModal({ open: false, lesson: null })}
        onSuccess={fetchLessons}
      />
    </div>
  );
}

function LessonModal({ isOpen, lesson, course, surahs, nextOrder, onClose, onSuccess }) {
  const empty = useMemo(() => ({ title: '', surah_number: 1, ayah_start: 1, ayah_end: 1, order_index: nextOrder, pass_score: 80 }), [nextOrder]);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    setForm(lesson ? { ...lesson, pass_score: Math.round(lesson.pass_score * 100) } : empty);
    setStatus({ type: '', message: '' });
  }, [lesson, isOpen, empty]);

  const surah = surahs.find(s => s.number === Number(form.surah_number));
  const maxAyah = surah?.ayahs_count || 286;

  const pickSurah = (n) => {
    const s = surahs.find(x => x.number === Number(n));
    setForm(f => ({
      ...f,
      surah_number: Number(n),
      ayah_start: 1,
      ayah_end: Math.min(s?.ayahs_count || 1, 7),
      title: f.title || s?.name_en || '',
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const body = {
      course_id: course.id,
      title: form.title,
      surah_number: Number(form.surah_number),
      ayah_start: Number(form.ayah_start),
      ayah_end: Number(form.ayah_end),
      order_index: Number(form.order_index) || 0,
      pass_score: Number(form.pass_score) / 100,
    };
    try {
      if (lesson) await api.put(`/admin/learn/lessons/${lesson.id}`, body);
      else await api.post('/admin/learn/lessons', body);
      setStatus({ type: 'success', message: lesson ? 'Lesson updated' : 'Lesson created' });
      setTimeout(() => { onSuccess(); onClose(); }, 700);
    } catch (err) {
      setStatus({ type: 'error', message: errorMessage(err, 'Failed to save lesson') });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;
  return (
    <Modal title={lesson ? 'Edit Lesson' : 'New Lesson'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-6">
        <FormItem label="Surah">
          <Select value={form.surah_number} onChange={e => pickSurah(e.target.value)}>
            {surahs.map(s => (
              <option key={s.number} value={s.number}>{s.number}. {s.name_en} — {s.name_ar} ({s.ayahs_count})</option>
            ))}
          </Select>
        </FormItem>
        <div className="grid grid-cols-2 gap-6">
          <FormItem label={`From ayah (1–${maxAyah})`}>
            <Input type="number" min="1" max={maxAyah} value={form.ayah_start} onChange={e => setForm({ ...form, ayah_start: e.target.value })} required />
          </FormItem>
          <FormItem label="To ayah">
            <Input type="number" min={form.ayah_start} max={maxAyah} value={form.ayah_end} onChange={e => setForm({ ...form, ayah_end: e.target.value })} required />
          </FormItem>
        </div>
        <FormItem label="Lesson title">
          <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Al-Mulk (1–5)" required />
        </FormItem>
        <div className="grid grid-cols-2 gap-6">
          <FormItem label="Order">
            <Input type="number" min="0" value={form.order_index} onChange={e => setForm({ ...form, order_index: e.target.value })} />
          </FormItem>
          <FormItem label="Pass score (%) — from memory">
            <Input type="number" min="30" max="100" value={form.pass_score} onChange={e => setForm({ ...form, pass_score: e.target.value })} />
          </FormItem>
        </div>
        <SubmitButton loading={loading} label={lesson ? 'Update Lesson' : 'Create Lesson'} icon={lesson ? Save : Plus} />
        <StatusMessage status={status} />
      </form>
    </Modal>
  );
}
