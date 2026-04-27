import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  BookOpen, 
  Edit2, 
  Trash2, 
  ChevronRight, 
  Play,
  CheckCircle2,
  X,
  Layers,
  Star
} from 'lucide-react';
import api from '../api';
import { motion, AnimatePresence } from 'framer-motion';
import { FormItem, Input, Select, TextArea, SubmitButton, StatusMessage } from '../components/UI';
import AlphabetExerciseManager from './AlphabetExerciseManager';

export default function AlphabetAdmin() {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [selectedLesson, setSelectedLesson] = useState(null);

  const fetchLessons = async () => {
    try {
      const res = await api.get(`/alphabet/lessons`);
      setLessons(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch alphabet lessons:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLessons(); }, []);

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this lesson? This will remove all associated exercises.')) return;
    try {
      await api.delete(`/admin/alphabet/lessons/${id}`);
      fetchLessons();
    } catch (err) {
      alert('Failed to delete lesson');
    }
  };

  const filtered = lessons.filter(l => 
    l.title.toLowerCase().includes(search.toLowerCase()) || 
    l.letter_focus.includes(search)
  );

  if (selectedLesson) {
    return <AlphabetExerciseManager lesson={selectedLesson} onBack={() => setSelectedLesson(null)} />;
  }

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-3xl font-serif font-bold mb-1">Alphabet Curriculum</h2>
          <p className="text-muted-foreground">Manage characters, lessons, and interactive exercises.</p>
        </div>
        <button 
          onClick={() => { setEditingLesson(null); setIsModalOpen(true); }}
          className="premium-gradient px-6 py-3 rounded-xl text-white font-bold flex items-center gap-2 shadow-lg shadow-primary/20 hover:scale-105 transition-all"
        >
          <Plus size={20} />
          <span>New Lesson</span>
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex gap-4 items-center">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input 
            className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 outline-none focus:border-primary/50" 
            placeholder="Search lessons or letters..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Grid of Lesson Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {loading ? (
          Array.from({length: 8}).map((_, i) => (
            <div key={i} className="glass-card h-48 animate-pulse bg-white/5" />
          ))
        ) : filtered.map((lesson) => (
          <LessonCard 
            key={lesson.id} 
            lesson={lesson} 
            onEdit={() => { setEditingLesson(lesson); setIsModalOpen(true); }}
            onDelete={() => handleDelete(lesson.id)}
            onManage={() => setSelectedLesson(lesson)}
          />
        ))}
      </div>

      <LessonModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        lesson={editingLesson}
        onSuccess={fetchLessons}
      />
    </div>
  );
}

function LessonCard({ lesson, onEdit, onDelete, onManage }) {
  return (
    <motion.div 
      layout
      className="glass-card group hover:border-primary/30 transition-all p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex justify-between items-start mb-4">
          <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-3xl font-serif text-primary">
            {lesson.letter_focus}
          </div>
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={onEdit} className="p-2 hover:bg-primary/20 text-muted-foreground hover:text-primary rounded-lg transition-colors">
              <Edit2 size={16} />
            </button>
            <button onClick={onDelete} className="p-2 hover:bg-red-500/20 text-muted-foreground hover:text-red-400 rounded-lg transition-colors">
              <Trash2 size={16} />
            </button>
          </div>
        </div>
        <h3 className="font-bold text-lg mb-1">{lesson.title}</h3>
        <p className="text-xs text-muted-foreground line-clamp-2 italic">{lesson.description}</p>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-white/5 pt-4">
        <div className="flex gap-4">
           <span className="text-[10px] font-bold text-muted-foreground uppercase flex items-center gap-1">
             <Layers size={10} /> {lesson.total_exercises} Tasks
           </span>
           <span className="text-[10px] font-bold text-primary uppercase flex items-center gap-1">
             <Star size={10} /> {lesson.difficulty}
           </span>
        </div>
        <button 
          onClick={onManage}
          className="p-2 bg-primary/10 text-primary rounded-lg hover:bg-primary hover:text-white transition-all"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </motion.div>
  );
}

function LessonModal({ isOpen, onClose, lesson, onSuccess }) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    letter_focus: '',
    difficulty: 'beginner',
    order_index: 0
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    if (lesson) {
      setFormData({
        title: lesson.title,
        description: lesson.description,
        letter_focus: lesson.letter_focus,
        difficulty: lesson.difficulty,
        order_index: lesson.order_index
      });
    } else {
      setFormData({ title: '', description: '', letter_focus: '', difficulty: 'beginner', order_index: 0 });
    }
  }, [lesson, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (lesson) {
        await api.put(`/admin/alphabet/lessons/${lesson.id}`, formData);
        setStatus({ type: 'success', message: 'Lesson Updated Successfully' });
      } else {
        await api.post(`/admin/alphabet/lessons`, formData);
        setStatus({ type: 'success', message: 'New Lesson Cultivated!' });
      }
      setTimeout(() => {
        onSuccess();
        onClose();
        setStatus({ type: '', message: '' });
      }, 1000);
    } catch (err) {
      setStatus({ type: 'error', message: 'Failed to save lesson' });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="glass-card w-full max-w-xl p-10 border-white/10 relative"
      >
        <button onClick={onClose} className="absolute right-6 top-6 text-muted-foreground hover:text-white transition-colors">
          <X size={20} />
        </button>

        <h3 className="font-serif text-3xl mb-8">{lesson ? 'Edit Lesson' : 'Create New Lesson'}</h3>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <FormItem label="Focus Character">
              <Input 
                value={formData.letter_focus} 
                onChange={e => setFormData({...formData, letter_focus: e.target.value})} 
                placeholder="e.g. أ"
                required
              />
            </FormItem>
            <FormItem label="Difficulty">
              <Select value={formData.difficulty} onChange={e => setFormData({...formData, difficulty: e.target.value})}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </Select>
            </FormItem>
          </div>

          <FormItem label="Lesson Title">
            <Input 
              value={formData.title} 
              onChange={e => setFormData({...formData, title: e.target.value})} 
              placeholder="e.g. Introduction to Alif"
              required
            />
          </FormItem>

          <FormItem label="Curriculum Description">
            <TextArea 
              value={formData.description} 
              onChange={e => setFormData({...formData, description: e.target.value})} 
              rows={3}
              placeholder="Explain what the student will learn..."
            />
          </FormItem>

          <div className="pt-4 flex gap-4">
            <SubmitButton loading={loading} label={lesson ? 'Update Lesson' : 'Create Lesson'} />
          </div>
          <StatusMessage status={status} />
        </form>
      </motion.div>
    </div>
  );
}
