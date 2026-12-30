import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, ChevronDown, ChevronRight, FileText, Flag } from 'lucide-react';
import { api } from '../lib/api';

interface RoadmapTopic {
  id: number;
  phase_id: number;
  order_index: number;
  title: string;
  description: string;
  task_type: string;
  estimated_minutes: number;
  completed: number;
  notes: string;
}

interface RoadmapPhase {
  id: number;
  order_index: number;
  title: string;
  description: string;
  target_hours: number;
  completedCount: number;
  totalCount: number;
  progressPct: number;
  topics: RoadmapTopic[];
}

interface RoadmapResponse {
  currentPhaseId: number;
  pdfName: string;
  pdfNotes: string;
  phases: RoadmapPhase[];
}

export const Roadmap: React.FC = () => {
  const [data, setData] = useState<RoadmapResponse | null>(null);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [pdfName, setPdfName] = useState('');
  const [pdfNotes, setPdfNotes] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const load = async () => {
    const res = await api.get<RoadmapResponse>('/api/roadmap');
    setData(res);
    setPdfName(res.pdfName);
    setPdfNotes(res.pdfNotes);
    setExpanded((prev) => ({ ...prev, [res.currentPhaseId]: prev[res.currentPhaseId] ?? true }));
  };

  useEffect(() => {
    load();
  }, []);

  const setActivePhase = async (phaseId: number) => {
    await api.put('/api/roadmap/current-phase', { phaseId });
    await load();
  };

  const toggleTopic = async (topic: RoadmapTopic) => {
    await api.patch(`/api/roadmap/topics/${topic.id}`, { completed: topic.completed === 0 });
    await load();
  };

  const savePdfReference = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.put('/api/roadmap/pdf-reference', { pdfName, pdfNotes });
    setSavedMsg('Roadmap PDF reference saved.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPdfName(file.name);
    }
  };

  if (!data) return <div className="text-sm text-slate-500">Loading roadmap...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Learning Roadmap</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          12-phase ordered curriculum for Cybersecurity, DevOps, Job Readiness, MEXT &amp; Languages
        </p>
      </div>

      {/* Optional PDF Reference */}
      <form
        onSubmit={savePdfReference}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="w-4 h-4 text-sky-500" />
            <span>Reference Roadmap PDF</span>
          </div>
          <label className="text-xs text-sky-600 dark:text-sky-400 hover:underline cursor-pointer">
            Select PDF File
            <input type="file" accept=".pdf" onChange={handleFileSelect} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input
            type="text"
            value={pdfName}
            onChange={(e) => setPdfName(e.target.value)}
            placeholder="PDF filename (e.g. Cybersecurity_Roadmap_2027.pdf)"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
          />
          <input
            type="text"
            value={pdfNotes}
            onChange={(e) => setPdfNotes(e.target.value)}
            placeholder="Key custom notes or section adjustments from your PDF..."
            className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-emerald-500">{savedMsg}</span>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium"
          >
            Save Reference
          </button>
        </div>
      </form>

      {/* Phases list */}
      <div className="space-y-3">
        {data.phases.map((phase) => {
          const isOpen = !!expanded[phase.id];
          const isCurrent = phase.id === data.currentPhaseId;
          return (
            <div
              key={phase.id}
              className={`rounded-xl border bg-white dark:bg-slate-900 overflow-hidden ${
                isCurrent ? 'border-sky-500/60' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="p-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setExpanded((p) => ({ ...p, [phase.id]: !isOpen }))}
                  className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                >
                  {isOpen ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold">
                        {phase.order_index}. {phase.title}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-500 font-medium">
                          Current Phase
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{phase.description}</p>
                  </div>
                </button>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-semibold">{phase.progressPct}%</div>
                    <div className="text-[11px] text-slate-500">
                      {phase.completedCount}/{phase.totalCount}
                    </div>
                  </div>
                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => setActivePhase(phase.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs"
                    >
                      <Flag className="w-3 h-3" />
                      <span>Set Active</span>
                    </button>
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                  {phase.topics.map((topic) => (
                    <div key={topic.id} className="px-4 py-3 flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleTopic(topic)}
                        className="mt-0.5 text-slate-400 hover:text-sky-500"
                      >
                        {topic.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-medium ${topic.completed ? 'line-through text-slate-400' : ''}`}>
                            {topic.title}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {topic.task_type}
                          </span>
                          <span className="text-[10px] text-slate-500">{topic.estimated_minutes}m</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{topic.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
