import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import Dashboard from './views/Dashboard';
import ContentCMS from './views/ContentCMS';
import AlphabetAdmin from './views/AlphabetAdmin';
import LearnAdmin from './views/LearnAdmin';
import StoriesAdmin from './views/StoriesAdmin';
import CrashesAdmin from './views/CrashesAdmin';
import RamadanAdmin from './views/RamadanAdmin';
import ReportsAdmin from './views/ReportsAdmin';
import Insights from './views/Insights';
import Ecosystem from './views/Ecosystem';
import AudioLibrary from './views/AudioLibrary';
import Login from './views/Login';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    // Check if token exists on load
    const token = localStorage.getItem('admin_token');
    if (token) {
      setIsAuthenticated(true);
    }
    setCheckingAuth(false);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_refresh_token');
    setIsAuthenticated(false);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[hsl(var(--background))] flex items-center justify-center">
        <div className="w-12 h-12 rounded-2xl premium-gradient animate-pulse" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login onLoginSuccess={() => setIsAuthenticated(true)} />;
  }

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab} onLogout={handleLogout}>
      {activeTab === 'dashboard' && <Dashboard />}
      {activeTab === 'content' && <ContentCMS />}
      {activeTab === 'alphabet' && <AlphabetAdmin />}
      {activeTab === 'learn' && <LearnAdmin />}
      {activeTab === 'stories' && <StoriesAdmin />}
      {activeTab === 'insights' && <Insights />}
      {activeTab === 'ramadan' && <RamadanAdmin />}
      {activeTab === 'crashes' && <CrashesAdmin />}
      {activeTab === 'reports' && <ReportsAdmin />}
      
      {/* Fallbacks for other tabs */}
      {activeTab === 'audio' && <AudioLibrary />}
      {activeTab === 'users' && <Ecosystem />}
      {activeTab === 'settings' && (
        <div className="py-20 text-center glass-card">
          <h2 className="text-xl font-bold mb-2">System Settings</h2>
          <p className="text-muted-foreground">Configuration panel coming soon.</p>
        </div>
      )}
    </Layout>
  );
}
