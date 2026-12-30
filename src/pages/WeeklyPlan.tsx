import React, { useEffect, useState } from 'react';
import { RefreshCw, FileBarChart } from 'lucide-react';
import { api } from '../lib/api';

interface WeeklyPlanRow {
  week_start: string;
  objectives_json: string;
  topics_json: string;
  labs_json: string;
  revision_json: string;
  japanese_goal: string;
  english_goal: string;
  assessment: string;
  report_json: string | null;
}

interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  totalTasks: number;
  completedCount: number;
  missedCount: number;
  progressPct: number;
  completedTitles: string[];
  missedTitles: string[];
  areasToImprove: string[];
}

export const WeeklyPlan: React.FC = () => {
  const [plan, setPlan] = useState<WeeklyPlanRow | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ plan: WeeklyPlanRow }>('/api/plans/weekly');
      setPlan(res.plan);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const regenerate = async () => {
    const res = await api.post<{ plan: WeeklyPlanRow }>('/api/plans/weekly/generate', {
      weekStart: plan?.week_start,
    });
    setPlan(res.plan);
  };

  const runReport = async () => {
    await api.post('/api/plans/weekly/report', { weekStart: plan?.week_start });
    await load();
  };

  if (loading || !plan) return <div className="text-sm text-slate-500">Loading weekly plan...</div>;

  const objectives: string[] = JSON.parse(plan.objectives_json);
  const topics: string[] = JSON.parse(plan.topics_json);
  const labs: string[] = JSON.parse(plan.labs_json);
  const revision: string[] = JSON.parse(plan.revision_json);
  const report: WeeklyReport | null = plan.report_json ? JSON.parse(plan.report_json) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Weekly Plan</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Week starting {plan.week_start}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={regenerate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Plan</span>
          </button>
          <button
            type="button"
            onClick={runReport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
          >
            <FileBarChart className="w-3.5 h-3.5" />
            <span>Generate Week Report</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Weekly Objectives</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {objectives.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Topics to Complete</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {topics.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Practical Labs / Projects</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {labs.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Revision Sessions</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {revision.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Japanese Goal</h2>
          <p className="text-xs text-slate-700 dark:text-slate-300">{plan.japanese_goal}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">English Practice Goal</h2>
          <p className="text-xs text-slate-700 dark:text-slate-300">{plan.english_goal}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Weekly Assessment</h2>
          <p className="text-xs text-slate-700 dark:text-slate-300">{plan.assessment}</p>
        </div>
      </div>

      {report && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">End-of-Week Report</h2>
            <span className="text-sm font-semibold text-sky-500">{report.progressPct}% Completed</span>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
              <div className="text-lg font-semibold">{report.totalTasks}</div>
              <div className="text-slate-500">Total Tasks</div>
            </div>
            <div className="rounded-lg bg-emerald-500/10 p-3 text-emerald-500">
              <div className="text-lg font-semibold">{report.completedCount}</div>
              <div>Completed</div>
            </div>
            <div className="rounded-lg bg-rose-500/10 p-3 text-rose-500">
              <div className="text-lg font-semibold">{report.missedCount}</div>
              <div>Missed</div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold mb-1.5">Areas Needing Improvement</h3>
            <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {report.areasToImprove.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
