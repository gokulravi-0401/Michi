import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { generateDailyPlanForUser, rescheduleMissedTasksForUser } from '../services/planner.js';

export const roadmapRouter = Router();
roadmapRouter.use(requireAuth);

roadmapRouter.get('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const settings = db
    .prepare('SELECT current_phase_id, roadmap_pdf_name, roadmap_pdf_notes FROM settings WHERE user_id = ?')
    .get(userId) as { current_phase_id: number; roadmap_pdf_name: string; roadmap_pdf_notes: string };

  const phases = db.prepare('SELECT * FROM roadmap_phases ORDER BY order_index ASC').all() as Array<{
    id: number;
    order_index: number;
    title: string;
    description: string;
    target_hours: number;
  }>;

  const topics = db
    .prepare(
      `SELECT t.*, COALESCE(utp.completed, 0) as completed, utp.completed_at, COALESCE(utp.notes, '') as notes
       FROM roadmap_topics t
       LEFT JOIN user_topic_progress utp ON utp.topic_id = t.id AND utp.user_id = ?
       ORDER BY t.phase_id ASC, t.order_index ASC`
    )
    .all(userId) as Array<{
    id: number;
    phase_id: number;
    order_index: number;
    title: string;
    description: string;
    task_type: string;
    estimated_minutes: number;
    completed: number;
    completed_at: string | null;
    notes: string;
  }>;

  const grouped = phases.map((p) => {
    const phaseTopics = topics.filter((t) => t.phase_id === p.id);
    const done = phaseTopics.filter((t) => t.completed === 1).length;
    return {
      ...p,
      completedCount: done,
      totalCount: phaseTopics.length,
      progressPct: phaseTopics.length > 0 ? Math.round((done / phaseTopics.length) * 100) : 0,
      topics: phaseTopics,
    };
  });

  res.json({
    currentPhaseId: settings.current_phase_id,
    pdfName: settings.roadmap_pdf_name,
    pdfNotes: settings.roadmap_pdf_notes,
    phases: grouped,
  });
});

roadmapRouter.put('/current-phase', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const phaseId = Number(req.body?.phaseId);
  const exists = db.prepare('SELECT id FROM roadmap_phases WHERE id = ?').get(phaseId);
  if (!exists) {
    res.status(404).json({ error: 'Phase not found' });
    return;
  }
  db.prepare('UPDATE settings SET current_phase_id = ? WHERE user_id = ?').run(phaseId, userId);
  res.json({ currentPhaseId: phaseId });
});

roadmapRouter.put('/pdf-reference', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const { pdfName = '', pdfNotes = '' } = req.body ?? {};
  db.prepare('UPDATE settings SET roadmap_pdf_name = ?, roadmap_pdf_notes = ? WHERE user_id = ?').run(
    String(pdfName),
    String(pdfNotes),
    userId
  );
  res.json({ pdfName: String(pdfName), pdfNotes: String(pdfNotes) });
});

roadmapRouter.patch('/topics/:topicId', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const topicId = Number(req.params.topicId);
  const topic = db.prepare('SELECT id FROM roadmap_topics WHERE id = ?').get(topicId);
  if (!topic) {
    res.status(404).json({ error: 'Topic not found' });
    return;
  }

  const { completed, notes } = req.body ?? {};
  const existing = db
    .prepare('SELECT completed, notes FROM user_topic_progress WHERE user_id = ? AND topic_id = ?')
    .get(userId, topicId) as { completed: number; notes: string } | undefined;

  const nextCompleted = completed !== undefined ? (completed ? 1 : 0) : (existing?.completed ?? 0);
  const nextNotes = notes !== undefined ? String(notes) : (existing?.notes ?? '');
  const completedAt = nextCompleted ? new Date().toISOString() : null;

  db.prepare(
    `INSERT INTO user_topic_progress (user_id, topic_id, completed, completed_at, notes)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, topic_id) DO UPDATE SET completed = excluded.completed, completed_at = excluded.completed_at, notes = excluded.notes`
  ).run(userId, topicId, nextCompleted, completedAt, nextNotes);

  res.json({ topicId, completed: nextCompleted, notes: nextNotes });
});

roadmapRouter.post('/generate-daily', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const dateStr = typeof req.body?.date === 'string' && req.body.date ? req.body.date : today;
  const result = generateDailyPlanForUser(userId, dateStr);
  res.json(result);
});

roadmapRouter.post('/reschedule-missed', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const targetDate = typeof req.body?.targetDate === 'string' && req.body.targetDate ? req.body.targetDate : today;
  const result = rescheduleMissedTasksForUser(userId, targetDate);
  res.json(result);
});
