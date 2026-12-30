import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Flame, CalendarClock, ArrowRight, Compass } from 'lucide-react';
import { api, type Task } from '../lib/api';
import type { NavKey } from '../components/Layout';

interface DashboardData {
  today: string;
  todayTasks: Task[];
  completedToday: number;
  pendingToday: number;
  dailyPct: number;
  weekly: { done: number; total: number; pct: number };
  monthly: { done: number; total: number; pct: number };
  currentPhase: { id: number; order_index: number; title: string; description: string };
  upcomingDeadlines: Array<{ id: number; title: string; deadline: string; priority: string; category: string }>;
  overdueCount: number;
  streak: number;
  insight: string;
}

interface Props {
  onNavigate: (key: NavKey) => void;
}

export const Dashboard: React.FC<Props> = ({ onNavigate }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get<DashboardData>('/api/analytics/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleTask = async (task: Task) => {
    await api.patch(`/api/tasks/${task.id}`, { completed: task.completed === 0 });
    await load();
  };

  if (loading) return <div className="text-sm text-slate-500">Loading dashboard...</div>;
  if (error || !data) return <div className="text-sm text-rose-500">{error || 'Unable to load dashboard'}</div>;

  const formattedDate = new Date(`${data.today}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{formattedDate}</p>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        </div>
        <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 w-fit">
          <Flame className="w-4 h-4 text-amber-500" />
          <span className="font-medium">{data.streak} day streak</span>
        </div>
      </div>

      {/* Contextual insight */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-700 dark:text-slate-300 flex items-center justify-between gap-3">
        <span>{data.insight}</span>
        <button
          type="button"
          onClick={() => onNavigate('daily')}
          className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
        >
          <span>Open Tasks</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Daily Progress</div>
          <div className="text-2xl font-semibold mt-1">{data.dailyPct}%</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {data.completedToday} done · {data.pendingToday} pending
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-sky-600" style={{ width: `${data.dailyPct}%` }} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Weekly Progress</div>
          <div className="text-2xl font-semibold mt-1">{data.weekly.pct}%</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {data.weekly.done} / {data.weekly.total} tasks
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: `${data.weekly.pct}%` }} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Monthly Progress</div>
          <div className="text-2xl font-semibold mt-1">{data.monthly.pct}%</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {data.monthly.done} / {data.monthly.total} tasks
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-indigo-500" style={{ width: `${data.monthly.pct}%` }} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Compass className="w-3.5 h-3.5" />
            <span>Current Phase</span>
          </div>
          <div className="text-sm font-semibold mt-1.5 line-clamp-2">
            {data.currentPhase.order_index}. {data.currentPhase.title}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('roadmap')}
            className="text-xs text-sky-600 dark:text-sky-400 hover:underline mt-2 inline-block"
          >
            View roadmap
          </button>
        </div>
      </div>

      {/* Main content split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's tasks */}
        <section className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Today&apos;s Tasks</h2>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline"
            >
              Manage all
            </button>
          </div>

          {data.todayTasks.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              <p>No tasks scheduled for today yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('daily')}
                className="mt-3 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
              >
                Go to Daily Tasks
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.todayTasks.map((t) => (
                <div key={t.id} className="py-2.5 flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleTask(t)}
                    className="mt-0.5 text-slate-400 hover:text-sky-500"
                    aria-label="Toggle completion"
                  >
                    {t.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium ${t.completed ? 'line-through text-slate-400' : ''}`}>
                      {t.title}
                    </div>
                    {t.instructions && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {t.instructions}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {t.estimated_minutes}m
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming deadlines */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-2 mb-3">
            <CalendarClock className="w-4 h-4 text-slate-500" />
            <h2 className="text-sm font-semibold">Upcoming Deadlines</h2>
          </div>
          {data.upcomingDeadlines.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No upcoming deadlines set on pending tasks.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.upcomingDeadlines.map((d) => (
                <div
                  key={d.id}
                  className="rounded-lg border border-slate-100 dark:border-slate-800 p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{d.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{d.deadline}</div>
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      d.priority === 'high'
                        ? 'bg-rose-500/10 text-rose-500'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {d.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
