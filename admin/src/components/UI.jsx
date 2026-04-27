import React from 'react';
import { Loader2, Plus, CheckCircle2, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function FormItem({ label, children, className }) {
  return (
    <div className={cn("space-y-2", className)}>
      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-1">
        {label}
      </label>
      {children}
    </div>
  );
}

export function Input(props) {
  return (
    <input 
      {...props}
      className={cn(
        "w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-primary/50 transition-colors placeholder:text-muted-foreground/30",
        props.className
      )}
    />
  );
}

export function Select(props) {
  return (
    <select 
      {...props}
      className={cn(
        "w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-primary/50 transition-colors appearance-none",
        props.className
      )}
    />
  );
}

export function TextArea(props) {
  return (
    <textarea 
      {...props}
      className={cn(
        "w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-primary/50 transition-colors placeholder:text-muted-foreground/30",
        props.className
      )}
    />
  );
}

export function SubmitButton({ loading, label, icon: Icon = Plus, variant = 'primary' }) {
  const isPrimary = variant === 'primary';
  return (
    <button 
      type="submit" 
      disabled={loading} 
      className={cn(
        "w-full py-4 rounded-xl font-bold transition-all flex items-center justify-center gap-3 disabled:opacity-50",
        isPrimary ? "premium-gradient text-white shadow-lg shadow-primary/20" : "bg-white/5 hover:bg-white/10 text-foreground"
      )}
    >
      {loading ? <Loader2 className="animate-spin" size={20} /> : <><Icon size={18} /><span>{label}</span></>}
    </button>
  );
}

export function StatusMessage({ status }) {
  if (!status?.message) return null;
  const isSuccess = status.type === 'success';
  return (
    <div className={cn(
      "flex items-center gap-3 p-4 rounded-xl border animate-in slide-in-from-top-2",
      isSuccess ? "bg-primary/10 border-primary/20 text-primary" : "bg-red-500/10 border-red-500/20 text-red-400"
    )}>
      {isSuccess ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
      <p className="text-sm font-bold">{status.message}</p>
    </div>
  );
}
