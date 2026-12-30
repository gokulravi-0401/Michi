import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2, Star } from 'lucide-react';
import { api } from '../lib/api';

interface Domain {
  id: number;
  name: string;
  interest_score: number;
  feasibility_score: number;
  research_potential_score: number;
  lab_availability_score: number;
  pros: string;
  cons: string;
  notes: string;
  is_shortlisted: number;
}

interface University {
  id: number;
  university_name: string;
  location: string;
  lab_name: string;
  professor_name: string;
  research_domain: string;
  website: string;
  contact_status: string;
  notes: string;
}

interface ChecklistItem {
  id: number;
  category: string;
  title: string;
  due_date: string | null;
  date_confirmed: number;
  completed: number;
  notes: string;
}

interface Academics {
  gpa_scale: number;
  current_cgpa: number;
  mext_score_estimate: number;
  transcript_status: string;
  recommendation_letters_count: number;
  proposal_status: string;
  notes: string;
}

export const MextTracker: React.FC = () => {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [academics, setAcademics] = useState<Academics | null>(null);
  const [uniForm, setUniForm] = useState({
    university_name: '',
    location: '',
    lab_name: '',
    professor_name: '',
    research_domain: 'Cybersecurity and SOC',
  });

  const load = async () => {
    const res = await api.get<{
      domains: Domain[];
      universities: University[];
      checklist: ChecklistItem[];
      academics: Academics;
    }>('/api/mext');
    setDomains(res.domains);
    setUniversities(res.universities);
    setChecklist(res.checklist);
    setAcademics(res.academics);
  };

  useEffect(() => {
    load();
  }, []);

  const updateDomainScore = async (id: number, field: string, value: number | boolean) => {
    await api.patch(`/api/mext/domains/${id}`, { [field]: value });
    await load();
  };

  const addUniversity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uniForm.university_name.trim()) return;
    await api.post('/api/mext/universities', uniForm);
    setUniForm({
      university_name: '',
      location: '',
      lab_name: '',
      professor_name: '',
      research_domain: 'Cybersecurity and SOC',
    });
    await load();
  };

  const updateUniStatus = async (id: number, contact_status: string) => {
    await api.patch(`/api/mext/universities/${id}`, { contact_status });
    await load();
  };

  const deleteUni = async (id: number) => {
    await api.del(`/api/mext/universities/${id}`);
    await load();
  };

  const toggleChecklist = async (item: ChecklistItem) => {
    await api.patch(`/api/mext/checklist/${item.id}`, { completed: item.completed === 0 });
    await load();
  };

  const updateChecklistDate = async (item: ChecklistItem, due_date: string, date_confirmed: boolean) => {
    await api.patch(`/api/mext/checklist/${item.id}`, { due_date, date_confirmed });
    await load();
  };

  const saveAcademics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!academics) return;
    await api.put('/api/mext/academics', academics);
    await load();
  };

  if (!academics) return <div className="text-sm text-slate-500">Loading MEXT Tracker...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">MEXT Scholarship Tracker</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Target: 2028 application preparation for likely 2029 intake. All dates are editable; unconfirmed dates are marked clearly.
        </p>
      </div>

      {/* Research Domain Comparison Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Research Domain Evaluation (Compare, Don&apos;t Guess)</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Score each domain (1–5) to compare fit across interest, feasibility, research potential, and Japanese lab availability.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {domains.map((d) => {
            const total =
              d.interest_score + d.feasibility_score + d.research_potential_score + d.lab_availability_score;
            return (
              <div
                key={d.id}
                className={`rounded-lg border p-3.5 space-y-2.5 ${
                  d.is_shortlisted ? 'border-sky-500/60 bg-sky-500/5' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{d.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-sky-500">{total}/20</span>
                    <button
                      type="button"
                      onClick={() => updateDomainScore(d.id, 'is_shortlisted', !d.is_shortlisted)}
                      className={`p-1 rounded ${d.is_shortlisted ? 'text-amber-500' : 'text-slate-400'}`}
                      title="Shortlist domain"
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['interest_score', 'Interest'],
                      ['feasibility_score', 'Feasibility'],
                      ['research_potential_score', 'Research Potential'],
                      ['lab_availability_score', 'Lab Availability'],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field} className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">{label}</span>
                      <select
                        value={d[field]}
                        onChange={(e) => updateDomainScore(d.id, field, Number(e.target.value))}
                        className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                  <div>
                    <span className="font-medium text-emerald-500">Pros:</span> {d.pros}
                  </div>
                  <div>
                    <span className="font-medium text-rose-500">Cons:</span> {d.cons}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Academic & CGPA Tracking */}
      <form
        onSubmit={saveAcademics}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
      >
        <h2 className="text-sm font-semibold">Academic Transcript, CGPA &amp; Documents</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">GPA Scale</label>
            <input
              type="number"
              step="0.1"
              value={academics.gpa_scale}
              onChange={(e) => setAcademics({ ...academics, gpa_scale: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Current CGPA</label>
            <input
              type="number"
              step="0.01"
              value={academics.current_cgpa}
              onChange={(e) => setAcademics({ ...academics, current_cgpa: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">MEXT 3.0 Est.</label>
            <input
              type="number"
              step="0.01"
              value={academics.mext_score_estimate}
              onChange={(e) => setAcademics({ ...academics, mext_score_estimate: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Rec. Letters</label>
            <input
              type="number"
              min={0}
              max={5}
              value={academics.recommendation_letters_count}
              onChange={(e) =>
                setAcademics({ ...academics, recommendation_letters_count: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Transcript Status</label>
            <select
              value={academics.transcript_status}
              onChange={(e) => setAcademics({ ...academics, transcript_status: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
            >
              <option value="not_started">Not Started</option>
              <option value="requested">Requested</option>
              <option value="verified">Verified</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Proposal Status</label>
            <select
              value={academics.proposal_status}
              onChange={(e) => setAcademics({ ...academics, proposal_status: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
            >
              <option value="exploring">Exploring</option>
              <option value="outline">Outline Ready</option>
              <option value="drafting">Drafting</option>
              <option value="reviewed">Reviewed</option>
              <option value="final">Finalized</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
            >
              Save Academic Profile
            </button>
          </div>
        </div>
      </form>

      {/* Universities & Professors */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <h2 className="text-sm font-semibold">Japanese Universities &amp; Professors</h2>
        <form onSubmit={addUniversity} className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
          <input
            type="text"
            required
            placeholder="University (e.g. Univ. of Tokyo)"
            value={uniForm.university_name}
            onChange={(e) => setUniForm({ ...uniForm, university_name: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
          />
          <input
            type="text"
            placeholder="Lab Name"
            value={uniForm.lab_name}
            onChange={(e) => setUniForm({ ...uniForm, lab_name: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
          />
          <input
            type="text"
            placeholder="Professor"
            value={uniForm.professor_name}
            onChange={(e) => setUniForm({ ...uniForm, professor_name: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
          />
          <select
            value={uniForm.research_domain}
            onChange={(e) => setUniForm({ ...uniForm, research_domain: e.target.value })}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
          >
            <option>Cybersecurity and SOC</option>
            <option>Cloud Security and DevSecOps</option>
            <option>Network Security</option>
            <option>AI for Cybersecurity</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium py-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </form>

        {universities.length === 0 ? (
          <p className="text-xs text-slate-500">No universities added yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {universities.map((u) => (
              <div key={u.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-medium">
                    {u.university_name} {u.lab_name ? `· ${u.lab_name}` : ''}
                  </div>
                  <div className="text-slate-500">
                    {u.professor_name || 'Prof. TBD'} · {u.research_domain}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={u.contact_status}
                    onChange={(e) => updateUniStatus(u.id, e.target.value)}
                    className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                  >
                    <option value="researching">Researching</option>
                    <option value="shortlisted">Shortlisted</option>
                    <option value="contacted">Contacted</option>
                    <option value="responded">Responded</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteUni(u.id)}
                    className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Application & Exam Checklist */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <h2 className="text-sm font-semibold">Application, Exam &amp; Interview Timeline (2028 Prep)</h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {checklist.map((item) => (
            <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleChecklist(item)}
                  className="mt-0.5 text-slate-400 hover:text-sky-500"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Circle className="w-4 h-4" />
                  )}
                </button>
                <div>
                  <div className={`font-medium ${item.completed ? 'line-through text-slate-400' : ''}`}>
                    [{item.category}] {item.title}
                  </div>
                  <div className="text-slate-500">{item.notes}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                <input
                  type="date"
                  value={item.due_date ?? ''}
                  onChange={(e) => updateChecklistDate(item, e.target.value, Boolean(item.date_confirmed))}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1"
                />
                <button
                  type="button"
                  onClick={() => updateChecklistDate(item, item.due_date ?? '', !item.date_confirmed)}
                  className={`px-2 py-1 rounded text-[11px] font-medium ${
                    item.date_confirmed
                      ? 'bg-emerald-500/10 text-emerald-500'
                      : 'bg-amber-500/10 text-amber-500'
                  }`}
                >
                  {item.date_confirmed ? 'Confirmed' : 'Unconfirmed'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
