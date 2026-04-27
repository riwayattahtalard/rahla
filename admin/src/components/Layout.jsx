import React from 'react';
import Sidebar from './Sidebar';

export default function Layout({ children, activeTab, setActiveTab, onLogout }) {
  return (
    <div className="min-h-screen flex">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} onLogout={onLogout} />
      
      <main className="flex-1 pl-64 transition-all duration-300">
        {/* Top Header / Search */}
        <header className="h-20 flex items-center justify-end px-12 gap-6 sticky top-0 z-40 bg-[hsl(var(--background))]/80 backdrop-blur-md">
          <div className="flex items-center gap-4">
             <div className="flex flex-col items-end">
                <span className="text-sm font-bold">Admin User</span>
                <span className="text-[10px] text-primary uppercase font-bold tracking-widest">Super Moderator</span>
             </div>
             <div className="w-10 h-10 rounded-full premium-gradient p-[2px]">
                <div className="w-full h-full rounded-full bg-[hsl(var(--background))] flex items-center justify-center">
                   <span className="text-xs font-bold">AU</span>
                </div>
             </div>
          </div>
        </header>

        <div className="px-12 py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
