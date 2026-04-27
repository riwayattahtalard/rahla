import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  ArrowLeft,
  Settings,
  Type,
  Mic,
  Eye,
  X,
  GripVertical
} from 'lucide-react';
import api from '../api';
import { motion, AnimatePresence } from 'framer-motion';
import { FormItem, Input, Select, SubmitButton, StatusMessage } from '../components/UI';

export default function AlphabetExerciseManager({ lesson, onBack }) {
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEx, setEditingEx] = useState(null);

  const fetchExercises = async () => {
    try {
      const res = await api.get(`/admin/alphabet/lessons/${lesson.id}/exercises`);
      setExercises(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch exercises:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchExercises(); }, [lesson.id]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this exercise?')) return;
    try {
      await api.delete(`/admin/alphabet/exercises/${id}`);
      fetchExercises();
    } catch (err) {
      alert('Delete failed');
    }
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
      <div className="flex items-center gap-6">
        <button onClick={onBack} className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h2 className="text-3xl font-serif font-bold mb-1">
            <span className="text-primary mr-2">{lesson.letter_focus}</span> 
            {lesson.title}
          </h2>
          <p className="text-muted-foreground text-sm uppercase tracking-widest font-bold">Exercise Sequence Manager</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Exercise List */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold">Active Sequence</h3>
            <button 
              onClick={() => { setEditingEx(null); setIsModalOpen(true); }}
              className="bg-primary/10 text-primary px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-primary hover:text-white transition-all"
            >
              <Plus size={14} /> Add Task
            </button>
          </div>

          <AnimatePresence>
            {exercises.length === 0 ? (
              <div className="text-center py-20 glass-card border-dashed">
                <p className="text-muted-foreground italic">No tasks added to this curriculum yet.</p>
              </div>
            ) : exercises.map((ex, index) => (
              <motion.div 
                key={ex.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="glass-card flex items-center justify-between p-6 group hover:border-primary/20 transition-all"
              >
                <div className="flex items-center gap-6">
                  <div className="text-muted-foreground/20 font-black text-2xl w-8">0{index + 1}</div>
                  <div className={`p-4 rounded-2xl ${
                    ex.type === 'speaking' ? 'bg-red-500/10 text-red-400' : 
                    ex.type === 'writing' ? 'bg-primary/10 text-primary' : 
                    'bg-accent/10 text-accent'
                  }`}>
                    {ex.type === 'speaking' ? <Mic size={20} /> : ex.type === 'writing' ? <Type size={20} /> : <Eye size={20} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                       <h4 className="font-bold">{ex.question}</h4>
                       <span className="text-[9px] font-black uppercase px-2 py-0.5 bg-white/5 rounded border border-white/5 text-muted-foreground">{ex.type}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Expected: <span className="text-foreground font-mono">{ex.expected_text}</span> · {ex.points} Points</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => { setEditingEx(ex); setIsModalOpen(true); }} className="p-2 hover:bg-white/5 rounded-lg text-muted-foreground"><Settings size={18} /></button>
                  <button onClick={() => handleDelete(ex.id)} className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"><Trash2 size={18} /></button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Info / Tips Sidebar */}
        <div className="space-y-6">
          <div className="glass-card p-6 bg-primary/5 border-primary/10">
            <h4 className="font-bold text-sm mb-4 uppercase tracking-widest text-primary">Lesson Health</h4>
            <div className="space-y-4">
              <HealthItem label="Tasks" value={exercises.length} total={10} />
              <HealthItem label="Avg Score" value="84%" />
            </div>
          </div>
        </div>
      </div>

      <ExerciseModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        lessonID={lesson.id}
        exercise={editingEx}
        onSuccess={fetchExercises}
      />
    </div>
  );
}

function HealthItem({ label, value, total }) {
  return (
    <div>
      <div className="flex justify-between text-[10px] font-bold uppercase mb-1">
        <span>{label}</span>
        <span>{value} {total && `/ ${total}`}</span>
      </div>
      <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
        <div className="h-full bg-primary" style={{ width: total ? `${(value/total)*100}%` : '84%' }} />
      </div>
    </div>
  );
}

function ExerciseModal({ isOpen, onClose, lessonID, exercise, onSuccess }) {
  const [formData, setFormData] = useState({
    type: 'recognition',
    question: '',
    expected_text: '',
    points: 10,
    order_index: 0,
    options: []
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    if (exercise) {
      setFormData({
        type: exercise.type,
        question: exercise.question,
        expected_text: exercise.expected_text,
        points: exercise.points,
        order_index: exercise.order_index,
        options: exercise.options || []
      });
    } else {
      setFormData({ type: 'recognition', question: '', expected_text: '', points: 10, order_index: 0, options: [] });
    }
  }, [exercise, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...formData, lesson_id: lessonID };
      if (exercise) {
        await api.put(`/admin/alphabet/exercises/${exercise.id}`, payload);
      } else {
        await api.post(`/admin/alphabet/exercises`, payload);
      }
      onSuccess();
      onClose();
    } catch (err) {
      setStatus({ type: 'error', message: 'Failed to save exercise' });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="glass-card w-full max-w-lg p-10 border-white/10 relative"
      >
        <button onClick={onClose} className="absolute right-6 top-6 text-muted-foreground hover:text-white transition-colors">
          <X size={20} />
        </button>

        <h3 className="font-serif text-3xl mb-8">{exercise ? 'Refine Task' : 'New Curated Task'}</h3>

        <form onSubmit={handleSubmit} className="space-y-6">
          <FormItem label="Task Type">
            <Select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
              <option value="recognition">Multiple Choice (Recognition)</option>
              <option value="writing">Tracing (Writing)</option>
              <option value="speaking">Pronunciation (Speaking)</option>
            </Select>
          </FormItem>

          <FormItem label="Question / Prompt">
            <Input 
              value={formData.question} 
              onChange={e => setFormData({...formData, question: e.target.value})} 
              placeholder="e.g. Which letter is Alif?"
              required
            />
          </FormItem>

          <FormItem label="Expected Answer">
            <Input 
              value={formData.expected_text} 
              onChange={e => setFormData({...formData, expected_text: e.target.value})} 
              placeholder="e.g. أ"
              required
            />
          </FormItem>

          <div className="grid grid-cols-2 gap-6">
            <FormItem label="Points Value">
              <Input 
                type="number"
                value={formData.points} 
                onChange={e => setFormData({...formData, points: parseInt(e.target.value)})} 
              />
            </FormItem>
            <FormItem label="Sequence Order">
              <Input 
                type="number"
                value={formData.order_index} 
                onChange={e => setFormData({...formData, order_index: parseInt(e.target.value)})} 
              />
            </FormItem>
          </div>

          <SubmitButton loading={loading} label={exercise ? 'Update Task' : 'Link Task to Curriculum'} />
          <StatusMessage status={status} />
        </form>
      </motion.div>
    </div>
  );
}
