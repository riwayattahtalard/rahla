import React, { useState } from 'react';
import { Mail, Lock, Loader2, ShieldCheck } from 'lucide-react';
import api from '../api';
import { Input, FormItem, SubmitButton, StatusMessage } from '../components/UI';
import { motion } from 'framer-motion';

export default function Login({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: '', message: '' });

    try {
      const res = await api.post('/auth/login', { email, password });
      const { access_token, refresh_token } = res.data;
      
      if (access_token) {
        const profile = await api.get('/auth/profile', {
          headers: { Authorization: `Bearer ${access_token}` },
        });
        if (!profile.data?.is_admin) {
          setStatus({ type: 'error', message: 'This account does not have admin access.' });
          return;
        }
        localStorage.setItem('admin_token', access_token);
        if (refresh_token) localStorage.setItem('admin_refresh_token', refresh_token);
        setStatus({ type: 'success', message: 'Access Granted. Entering Sanctuary...' });
        setTimeout(onLoginSuccess, 1000);
      }
    } catch (err) {
      setStatus({ 
        type: 'error', 
        message: err.response?.data?.message || err.response?.data?.error || 'Invalid credentials or network error.' 
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-6 bg-[hsl(var(--background))] relative overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-primary/5 rounded-full blur-[120px]" />
      <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-accent/5 rounded-full blur-[120px]" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl premium-gradient mx-auto mb-6 flex items-center justify-center shadow-xl shadow-primary/20">
            <ShieldCheck size={32} className="text-white" />
          </div>
          <h1 className="text-4xl font-serif font-bold tracking-tight mb-2">Quarn Admin</h1>
          <p className="text-muted-foreground uppercase text-[10px] font-bold tracking-[0.3em]">Secure Portal Access</p>
        </div>

        <div className="glass-card p-8 border-white/10">
          <form onSubmit={handleSubmit} className="space-y-6">
            <FormItem label="Email Address">
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50" size={18} />
                <Input 
                  type="email" 
                  className="pl-12" 
                  placeholder="admin@quarn.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>
            </FormItem>

            <FormItem label="Access Key">
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50" size={18} />
                <Input 
                  type="password" 
                  className="pl-12" 
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
              </div>
            </FormItem>

            <SubmitButton 
              loading={loading} 
              label="Authenticate" 
              icon={ShieldCheck} 
            />

            <StatusMessage status={status} />
          </form>
        </div>

        <p className="mt-8 text-center text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-30">
          Proprietary Intelligence System · Quarn v2.5
        </p>
      </motion.div>
    </div>
  );
}
