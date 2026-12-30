import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
  Clock,
  Calendar as CalendarIcon,
  List,
  History,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { api, type Task } from '../lib/api';
import { TaskModal } from '../components/TaskModal';

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface HistoryItem {
  id: number;
  task_title: string;
  action: string;
  details: string;
  created_at: string;
}

export const DailyTasks: React.FC = () => {
  const today = useMemo(() => formatLocalDate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(today);
  const [view, setView] = useState<'list' | 'calendar' | 'history'>('list');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [monthTasks, setMonthTasks] = useState<Task[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | undefined>(undefined);
  const [statusMsg, setStatusMsg] = useState('');

  const monthKey = selectedDate.slice(0, 7);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const [dayRes, monthRes] = await Promise.all([
        api.get<{ tasks: Task[] }>(`/api/tasks?date=${selectedDate}`),
        api.get<{ tasks: Task[] }>(`/api/tasks?from=${monthKey}-01&to=${monthKey}-31`),
      ]);
      setTasks(dayRes.tasks);
      setMonthTasks(monthRes.tasks);
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = async () => {
    const res = await api.get<{ history: HistoryItem[] }>('/api/tasks/history');
    setHistory(res.history);
  };

  useEffect(() => {
    loadTasks();
  }, [selectedDate]);

  useEffect(() => {
    if (view === 'history') loadHistory();
  }, [view]);

  const handleSave = async (payload: Partial<Task>) => {
    if (editing) {
      await api.patch(`/api/tasks/${editing.id}`, payload);
    } else {
      await api.post('/api/tasks', payload);
    }
    setEditing(undefined);
    await loadTasks();
  };

  const toggleComplete = async (task: Task) => {
    await api.patch(`/api/tasks/${task.id}`, { completed: task.completed === 0 });
    await loadTasks();
  };

  const postponeTask = async (task: Task, days = 1) => {
    await api.post(`/api/tasks/${task.id}/postpone`, { days });
    setStatusMsg(`Postponed "${task.title}" by ${days} day.`);
    await loadTasks();
  };

  const deleteTask = async (task: Task) => {
    await api.del(`/api/tasks/${task.id}`);
    await loadTasks();
  };

  const generateDaily = async () => {
    setStatusMsg('');
    try {
      const res = await api.post<{ created: number; message: string }>('/api/roadmap/generate-daily', {
        date: selectedDate,
      });
      setStatusMsg(res.message);
      await loadTasks();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not generate daily plan');
    }
  };

  const smartReschedule = async () => {
    setStatusMsg('');
    try {
      const res = await api.post<{ rescheduled: number; message: string }>('/api/roadmap/reschedule-missed', {
        targetDate: today,
      });
      setStatusMsg(res.message);
      await loadTasks();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not reschedule missed tasks');
    }
  };

  // Build calendar grid for monthKey
  const calendarDays = useMemo(() => {
    const [y, m] = monthKey.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1);
    const lastDay = new Date(y, m, 0);
    const startPad = firstDay.getDay(); // 0=Sun
    const cells: Array<{ date: string | null; count: number; done: number }> = [];
    for (let i = 0; i < startPad; i++) cells.push({ date: null, count: 0, done: 0 });
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const ds = `${monthKey}-${String(d).padStart(2, '0')}`;
      const dayItems = monthTasks.filter((t) => t.scheduled_date === ds);
      cells.push({
        date: ds,
        count: dayItems.length,
        done: dayItems.filter((t) => t.completed === 1).length,
      });
    }
    return cells;
  }, [monthKey, monthTasks]);

  const totalMinutes = tasks.reduce((acc, t) => acc + t.estimated_minutes, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Daily Tasks</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tasks.length} tasks scheduled ({totalMinutes} mins total) for {selectedDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={generateDaily}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-500" />
            <span>Auto-Generate</span>
          </button>
          <button
            type="button"
            onClick={smartReschedule}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
          >
            <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
            <span>Reschedule Missed</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(undefined);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-600 dark:text-sky-400">
          {statusMsg}
        </div>
      )}

      {/* View switcher */}
      <div className="flex gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 p-1 w-fit text-xs">
        <button
          type="button"
          onClick={() => setView('list')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
            view === 'list' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          <List className="w-3.5 h-3.5" />
          <span>List View</span>
        </button>
        <button
          type="button"
          onClick={() => setView('calendar')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
            view === 'calendar' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          <CalendarIcon className="w-3.5 h-3.5" />
          <span>Calendar</span>
        </button>
        <button
          type="button"
          onClick={() => setView('history')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
            view === 'history' ? 'bg-white dark:bg-slate-900 shadow-xs' : 'text-slate-500'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>History</span>
        </button>
      </div>

      {view === 'list' && (
        <div className="space-y-2.5">
          {loading ? (
            <div className="text-sm text-slate-500">Loading tasks...</div>
          ) : tasks.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              No tasks for {selectedDate}. Click &quot;Auto-Generate&quot; for a balanced 2–3h plan or &quot;Add Task&quot;.
            </div>
          ) : (
            tasks.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-start gap-3"
              >
                <button
                  type="button"
                  onClick={() => toggleComplete(t)}
                  className="mt-0.5 text-slate-400 hover:text-sky-500"
                  aria-label="Toggle task"
                >
                  {t.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm font-semibold ${t.completed ? 'line-through text-slate-400' : ''}`}>
                      {t.title}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {t.category}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                        t.priority === 'high'
                          ? 'bg-rose-500/10 text-rose-500'
                          : t.priority === 'medium'
                          ? 'bg-amber-500/10 text-amber-500'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {t.priority}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Clock className="w-3 h-3" /> {t.estimated_minutes}m
                    </span>
                    {t.deadline && (
                      <span className="text-[11px] text-rose-500">Due {t.deadline}</span>
                    )}
                  </div>

                  {t.instructions && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5">{t.instructions}</p>
                  )}
                  {t.expected_outcome && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      <span className="font-medium">Outcome:</span> {t.expected_outcome}
                    </p>
                  )}
                  {t.notes && (
                    <p className="text-xs text-sky-600 dark:text-sky-400 mt-1">
                      <span className="font-medium">Note:</span> {t.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!t.completed && (
                    <button
                      type="button"
                      onClick={() => postponeTask(t, 1)}
                      className="px-2 py-1 rounded-md text-[11px] border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Postpone by 1 day"
                    >
                      +1d
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(t);
                      setModalOpen(true);
                    }}
                    className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(t)}
                    className="p-1.5 rounded-md hover:bg-rose-500/10 text-rose-500"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {view === 'calendar' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-sm font-semibold mb-3">{monthKey}</div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-500 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) =>
              cell.date ? (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.date!);
                    setView('list');
                  }}
                  className={`p-2 rounded-lg border text-left transition-colors ${
                    cell.date === selectedDate
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-xs font-medium">{Number(cell.date.slice(8))}</div>
                  {cell.count > 0 && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      {cell.done}/{cell.count} done
                    </div>
                  )}
                </button>
              ) : (
                <div key={`empty-${idx}`} />
              )
            )}
          </div>
        </div>
      )}

      {view === 'history' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {history.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">No task history recorded yet.</div>
          ) : (
            history.map((h) => (
              <div key={h.id} className="px-4 py-2.5 flex items-center justify-between text-xs gap-2">
                <div>
                  <span className="font-medium">{h.task_title}</span>{' '}
                  <span className="text-slate-500">— {h.action}</span>
                  {h.details && <span className="text-slate-400"> ({h.details})</span>}
                </div>
                <span className="text-slate-400 shrink-0">{h.created_at.slice(0, 16).replace('T', ' ')}</span>
              </div>
            ))
          )}
        </div>
      )}

      {modalOpen && (
        <TaskModal
          initial={editing}
          defaultDate={selectedDate}
          onClose={() => {
            setModalOpen(false);
            setEditing(undefined);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
};
