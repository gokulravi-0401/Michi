import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Plus, Sparkles } from 'lucide-react';
import { api } from '../lib/api';

interface JapaneseProgress {
  target_level: string;
  hiragana_mastered: number;
  katakana_mastered: number;
  vocab_learned: number;
  kanji_learned: number;
  grammar_topics_completed: number;
  study_minutes_total: number;
}

interface JapaneseSkill {
  id: number;
  skill: string;
  level: string;
  topic: string;
  completed: number;
  notes: string;
}

interface JapaneseTest {
  id: number;
  level: string;
  test_name: string;
  score: number;
  max_score: number;
  test_date: string;
}

export const JapaneseTracker: React.FC = () => {
  const [progress, setProgress] = useState<JapaneseProgress | null>(null);
  const [skills, setSkills] = useState<JapaneseSkill[]>([]);
  const [tests, setTests] = useState<JapaneseTest[]>([]);
  const [taskMsg, setTaskMsg] = useState('');
  const [testForm, setTestForm] = useState({
    level: 'N5',
    test_name: '',
    score: 0,
    max_score: 180,
    test_date: new Date().toISOString().slice(0, 10),
  });

  const load = async () => {
    const res = await api.get<{
      progress: JapaneseProgress;
      skills: JapaneseSkill[];
      tests: JapaneseTest[];
    }>('/api/japanese');
    setProgress(res.progress);
    setSkills(res.skills);
    setTests(res.tests);
  };

  useEffect(() => {
    load();
  }, []);

  const saveProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!progress) return;
    await api.put('/api/japanese/progress', progress);
    await load();
  };

  const toggleSkill = async (s: JapaneseSkill) => {
    await api.patch(`/api/japanese/skills/${s.id}`, { completed: s.completed === 0 });
    await load();
  };

  const addTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testForm.test_name.trim()) return;
    await api.post('/api/japanese/tests', testForm);
    setTestForm({ ...testForm, test_name: '', score: 0 });
    await load();
  };

  const generateDaily = async () => {
    const res = await api.post<{ message: string }>('/api/japanese/generate-daily-task');
    setTaskMsg(res.message);
  };

  if (!progress) return <div className="text-sm text-slate-500">Loading Japanese tracker...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Japanese Language Tracker</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Milestones: 2027 N5 foundations · H1 2028 N4 · Later N3 if practical
          </p>
        </div>
        <button
          type="button"
          onClick={generateDaily}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium w-fit"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Generate 25m Daily Task</span>
        </button>
      </div>

      {taskMsg && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-500">
          {taskMsg}
        </div>
      )}

      {/* Core Metrics */}
      <form
        onSubmit={saveProgress}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-slate-500 mb-1">Current Target</label>
            <select
              value={progress.target_level}
              onChange={(e) => setProgress({ ...progress, target_level: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
            >
              <option value="N5">N5 (2027)</option>
              <option value="N4">N4 (H1 2028)</option>
              <option value="N3">N3 (Later)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Vocabulary Learned</label>
            <input
              type="number"
              min={0}
              value={progress.vocab_learned}
              onChange={(e) => setProgress({ ...progress, vocab_learned: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Kanji Learned</label>
            <input
              type="number"
              min={0}
              value={progress.kanji_learned}
              onChange={(e) => setProgress({ ...progress, kanji_learned: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Grammar Topics</label>
            <input
              type="number"
              min={0}
              value={progress.grammar_topics_completed}
              onChange={(e) => setProgress({ ...progress, grammar_topics_completed: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(progress.hiragana_mastered)}
                onChange={(e) => setProgress({ ...progress, hiragana_mastered: e.target.checked ? 1 : 0 })}
              />
              <span>Hiragana Mastered</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(progress.katakana_mastered)}
                onChange={(e) => setProgress({ ...progress, katakana_mastered: e.target.checked ? 1 : 0 })}
              />
              <span>Katakana Mastered</span>
            </label>
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium"
          >
            Save Progress
          </button>
        </div>
      </form>

      {/* Skills Checklist */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
        <h2 className="text-sm font-semibold">JLPT Skill Milestones</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {skills.map((s) => (
            <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <button type="button" onClick={() => toggleSkill(s)} className="text-slate-400 hover:text-sky-500">
                  {s.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </button>
                <div>
                  <span className="font-semibold text-sky-500 mr-1.5">[{s.level}]</span>
                  <span className={s.completed ? 'line-through text-slate-400' : ''}>{s.topic}</span>
                </div>
              </div>
              <span className="text-[11px] text-slate-500 shrink-0">{s.notes}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Practice Tests */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <h2 className="text-sm font-semibold">JLPT Practice Test Scores</h2>
        <form onSubmit={addTest} className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <select
            value={testForm.level}
            onChange={(e) => setTestForm({ ...testForm, level: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
          >
            <option>N5</option>
            <option>N4</option>
            <option>N3</option>
          </select>
          <input
            type="text"
            required
            placeholder="Test name (e.g. N5 Mock #1)"
            value={testForm.test_name}
            onChange={(e) => setTestForm({ ...testForm, test_name: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
          />
          <input
            type="number"
            min={0}
            placeholder="Score"
            value={testForm.score}
            onChange={(e) => setTestForm({ ...testForm, score: Number(e.target.value) })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
          />
          <input
            type="date"
            value={testForm.test_date}
            onChange={(e) => setTestForm({ ...testForm, test_date: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
          />
          <button
            type="submit"
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium py-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Log Score
          </button>
        </form>

        {tests.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {tests.map((t) => (
              <div key={t.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-semibold">[{t.level}]</span> {t.test_name}
                </div>
                <div className="text-slate-500">
                  {t.score}/{t.max_score} · {t.test_date}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
