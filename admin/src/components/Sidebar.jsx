import React from 'react';
import { 
  LayoutDashboard, 
  BookOpen, 
  Type, 
  Settings, 
  Users, 
  Music,
  ChevronLeft,
  ChevronRight,
  LogOut, GraduationCap, Bug, Map, Flag, Library, Moon, ScrollText } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'content', label: 'Quran & Azkar', icon: BookOpen },
  { id: 'alphabet', label: 'Alphabet', icon: Type },
  { id: 'learn', label: 'Quran Courses', icon: GraduationCap },
  { id: 'stories', label: 'Prophet Stories', icon: Library },
  { id: 'insights', label: 'Path & Kids', icon: Map },
  { id: 'ramadan', label: 'Ramadan', icon: Moon },
  { id: 'hadiths', label: 'Hadiths', icon: ScrollText },
  { id: 'crashes', label: 'Crashes', icon: Bug },
  { id: 'reports', label: 'Reports', icon: Flag },
  { id: 'audio', label: 'Audio Library', icon: Music },
  { id: 'users', label: 'Community', icon: Users },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ activeTab, setActiveTab, onLogout }) {
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  return (
    <aside className={cn(
      "fixed left-0 top-0 h-full glass border-r z-50 transition-all duration-300 flex flex-col",
      isCollapsed ? "w-20" : "w-64"
    )}>
      {/* Logo Area */}
      <div className="h-20 flex items-center px-6 gap-3">
        <div className="w-10 h-10 rounded-xl premium-gradient flex items-center justify-center shadow-lg shadow-primary/20 shrink-0">
          <span className="font-serif text-2xl font-bold text-white">Q</span>
        </div>
        {!isCollapsed && (
          <div className="flex flex-col">
            <span className="font-serif text-xl font-bold tracking-tight">Quarn</span>
            <span className="text-[10px] uppercase tracking-widest text-primary font-bold">Admin Panel</span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "sidebar-link w-full relative group",
                isActive && "active",
                isCollapsed && "justify-center px-0"
              )}
            >
              <Icon size={20} className={isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"} />
              {!isCollapsed && <span className="font-medium">{item.label}</span>}
              {isActive && !isCollapsed && (
                <div className="absolute right-0 w-1 h-6 bg-primary rounded-l-full" />
              )}
              {isCollapsed && (
                <div className="absolute left-full ml-4 px-2 py-1 bg-popover text-popover-foreground text-xs rounded border opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap">
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer / Collapse Toggle */}
      <div className="p-4 border-t border-white/5 space-y-2">
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-full flex items-center gap-3 px-4 py-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          {isCollapsed ? <ChevronRight size={18} /> : <div className="flex items-center gap-3"><ChevronLeft size={18} /> <span className="text-xs font-bold uppercase tracking-widest">Collapse</span></div>}
        </button>
        <button 
          onClick={onLogout}
          className="w-full sidebar-link text-red-400/70 hover:text-red-400 hover:bg-red-400/5"
        >
          <LogOut size={18} />
          {!isCollapsed && <span className="font-medium">Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
