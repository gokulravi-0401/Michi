import React, { useEffect, useState } from 'react';
import { api, type Settings, type User } from './lib/api';
import { AuthScreen } from './components/AuthScreen';
import { Layout, type NavKey } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { DailyTasks } from './pages/DailyTasks';
import { Roadmap } from './pages/Roadmap';
import { WeeklyPlan } from './pages/WeeklyPlan';
import { MonthlyPlan } from './pages/MonthlyPlan';
import { Analytics } from './pages/Analytics';
import { MextTracker } from './pages/MextTracker';
import { JapaneseTracker } from './pages/JapaneseTracker';
import { Settings as SettingsPage } from './pages/Settings';
import { checkAndTriggerReminders, registerServiceWorker } from './lib/notifications';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [hasUsers, setHasUsers] = useState(true);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<NavKey>('dashboard');
  const [darkMode, setDarkMode] = useState(true);
  const [settings, setSettings] = useState<Settings | null>(null);

  const bootstrap = async () => {
    try {
      const status = await api.get<{ hasUsers: boolean }>('/api/auth/status');
      setHasUsers(status.hasUsers);
      try {
        const me = await api.get<{ user: User }>('/api/auth/me');
        setUser(me.user);
        const s = await api.get<{ settings: Settings }>('/api/settings');
        setSettings(s.settings);
        setDarkMode(Boolean(s.settings.dark_mode));
      } catch {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    registerServiceWorker();
    bootstrap();
  }, []);

  useEffect(() => {
    if (!user || !settings) return;
    checkAndTriggerReminders(settings);
    const id = window.setInterval(() => checkAndTriggerReminders(settings), 30000);
    return () => window.clearInterval(id);
  }, [user, settings]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const toggleDark = async () => {
    const next = !darkMode;
    setDarkMode(next);
    if (user) {
      await api.put('/api/settings', { dark_mode: next });
    }
  };

  const handleLogout = async () => {
    await api.post('/api/auth/logout');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading Michi...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        hasUsers={hasUsers}
        onAuthenticated={async (u) => {
          setUser(u);
          const s = await api.get<{ settings: Settings }>('/api/settings');
          setDarkMode(Boolean(s.settings.dark_mode));
        }}
      />
    );
  }

  const renderPage = () => {
    switch (active) {
      case 'dashboard':
        return <Dashboard onNavigate={setActive} />;
      case 'daily':
        return <DailyTasks />;
      case 'roadmap':
        return <Roadmap />;
      case 'weekly':
        return <WeeklyPlan />;
      case 'monthly':
        return <MonthlyPlan />;
      case 'analytics':
        return <Analytics />;
      case 'mext':
        return <MextTracker />;
      case 'japanese':
        return <JapaneseTracker />;
      case 'settings':
        return (
          <SettingsPage
            onSettingsUpdated={(s) => {
              setSettings(s);
              setDarkMode(Boolean(s.dark_mode));
            }}
          />
        );
      default:
        return (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500">
            Module &quot;{active}&quot; is being implemented next.
          </div>
        );
    }
  };

  return (
    <Layout
      active={active}
      onNavigate={setActive}
      user={user}
      darkMode={darkMode}
      onToggleDark={toggleDark}
      onLogout={handleLogout}
    >
      {renderPage()}
    </Layout>
  );
};

export default App;
