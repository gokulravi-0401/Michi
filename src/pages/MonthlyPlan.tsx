import React, { useEffect, useState } from 'react';
import { RefreshCw, FileBarChart } from 'lucide-react';
import { api } from '../lib/api';

interface MonthlyPlanRow {
  month_key: string;
  objectives_json: string;
  topics_json: string;
  milestones_json: string;
  skills_json: string;
  career_milestone: string;
  mext_milestone: string;
  japanese_milestone: string;
  report_json: string | null;
}

interface MonthlyReport {
  monthKey: string;
  totalTasks: number;
  completedCount: number;
  missedCount: number;
  progressPct: number;
  hoursCompleted: number;
  adjustment: string;
}

export const MonthlyPlan: React.FC = () => {
  const [plan, setPlan] = useState<MonthlyPlanRow | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ plan: MonthlyPlanRow }>('/api/plans/monthly');
      setPlan(res.plan);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const regenerate = async () => {
    const res = await api.post<{ plan: MonthlyPlanRow }>('/api/plans/monthly/generate', {
      monthKey: plan?.month_key,
    });
    setPlan(res.plan);
  };

  const runReport = async () => {
    await api.post('/api/plans/monthly/report', { monthKey: plan?.month_key });
    await load();
  };

  if (loading || !plan) return <div className="text-sm text-slate-500">Loading monthly plan...</div>;

  const objectives: string[] = JSON.parse(plan.objectives_json);
  const topics: string[] = JSON.parse(plan.topics_json);
  const milestones: string[] = JSON.parse(plan.milestones_json);
  const skills: string[] = JSON.parse(plan.skills_json);
  const report: MonthlyReport | null = plan.report_json ? JSON.parse(plan.report_json) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Monthly Plan</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Month: {plan.month_key}</p>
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
            <span>Generate Month Report</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Monthly Objectives</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {objectives.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Important Topics to Master</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {topics.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Projects &amp; Milestones</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {milestones.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-semibold">Skills to Demonstrate</h2>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {skills.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Career Prep</h2>
          <p className="text-xs text-slate-700 dark:text-slate-300">{plan.career_milestone}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">MEXT Prep</h2>
          <p className="text-xs text-slate-700 dark:text-slate-300">{plan.mext_milestone}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Japanese Progress</h2>
          <p className="text-xs text-slate-700 dark:text-slate-300">{plan.japanese_milestone}</p>
        </div>
      </div>

      {report && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">End-of-Month Progress Report</h2>
            <span className="text-sm font-semibold text-sky-500">
              {report.progressPct}% ({report.hoursCompleted}h logged)
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Completed {report.completedCount} of {report.totalTasks} scheduled tasks.
          </p>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
            <span className="font-semibold">Next Month Adjustment: </span>
            {report.adjustment}
          </div>
        </div>
      )}
    </div>
  );
};
