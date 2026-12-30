import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

export const tasksRouter = Router();
tasksRouter.use(requireAuth);

function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function logHistory(userId: number, taskId: number | null, taskTitle: string, action: string, details = '') {
  db.prepare('INSERT INTO task_history (user_id, task_id, task_title, action, details) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    taskId,
    taskTitle,
    action,
    details
  );
}

tasksRouter.get('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const { date, from, to } = req.query;
  let sql = 'SELECT * FROM tasks WHERE user_id = ?';
  const params: (string | number)[] = [userId];

  if (typeof date === 'string' && date) {
    sql += ' AND scheduled_date = ?';
    params.push(date);
  } else if (typeof from === 'string' && typeof to === 'string' && from && to) {
    sql += ' AND scheduled_date >= ? AND scheduled_date <= ?';
    params.push(from, to);
  }

  sql += " ORDER BY completed ASC, CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, id ASC";
  const rows = db.prepare(sql).all(...params);
  res.json({ tasks: rows });
});

tasksRouter.get('/history', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const rows = db
    .prepare('SELECT * FROM task_history WHERE user_id = ? ORDER BY id DESC LIMIT 100')
    .all(userId);
  res.json({ history: rows });
});

tasksRouter.post('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const {
    title,
    instructions = '',
    expected_outcome = '',
    category = 'custom',
    priority = 'medium',
    estimated_minutes = 45,
    scheduled_date = todayStr(),
    deadline = null,
    notes = '',
    roadmap_topic_id = null,
  } = req.body ?? {};

  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Task title is required' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO tasks (user_id, title, instructions, expected_outcome, category, priority, estimated_minutes, scheduled_date, deadline, notes, roadmap_topic_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      title.trim(),
      String(instructions),
      String(expected_outcome),
      String(category),
      String(priority),
      Number(estimated_minutes) || 45,
      String(scheduled_date),
      deadline ? String(deadline) : null,
      String(notes),
      roadmap_topic_id ? Number(roadmap_topic_id) : null
    );

  const created = db.prepare('SELECT * FROM tasks WHERE id = ?').get(Number(result.lastInsertRowid)) as {
    id: number;
    title: string;
  };
  logHistory(userId, created.id, created.title, 'created', `Scheduled for ${scheduled_date}`);
  res.status(201).json({ task: created });
});

tasksRouter.patch('/:id', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, userId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  const body = req.body ?? {};
  const nextTitle = typeof body.title === 'string' ? body.title.trim() : (existing.title as string);
  if (!nextTitle) {
    res.status(400).json({ error: 'Title cannot be empty' });
    return;
  }

  const completedProvided = typeof body.completed === 'boolean';
  const nextCompleted = completedProvided ? (body.completed ? 1 : 0) : (existing.completed as number);
  const nextCompletedAt = completedProvided
    ? body.completed
      ? new Date().toISOString()
      : null
    : (existing.completed_at as string | null);

  db.prepare(
    `UPDATE tasks
     SET title = ?, instructions = ?, expected_outcome = ?, category = ?, priority = ?,
         estimated_minutes = ?, scheduled_date = ?, deadline = ?, notes = ?,
         completed = ?, completed_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    nextTitle,
    body.instructions !== undefined ? String(body.instructions) : (existing.instructions as string),
    body.expected_outcome !== undefined ? String(body.expected_outcome) : (existing.expected_outcome as string),
    body.category !== undefined ? String(body.category) : (existing.category as string),
    body.priority !== undefined ? String(body.priority) : (existing.priority as string),
    body.estimated_minutes !== undefined ? Number(body.estimated_minutes) : (existing.estimated_minutes as number),
    body.scheduled_date !== undefined ? String(body.scheduled_date) : (existing.scheduled_date as string),
    body.deadline !== undefined ? (body.deadline ? String(body.deadline) : null) : (existing.deadline as string | null),
    body.notes !== undefined ? String(body.notes) : (existing.notes as string),
    nextCompleted,
    nextCompletedAt,
    id,
    userId
  );

  // Sync roadmap topic completion if linked
  if (completedProvided && existing.roadmap_topic_id) {
    const topicId = Number(existing.roadmap_topic_id);
    if (nextCompleted === 1) {
      db.prepare(
        `INSERT INTO user_topic_progress (user_id, topic_id, completed, completed_at)
         VALUES (?, ?, 1, datetime('now'))
         ON CONFLICT(user_id, topic_id) DO UPDATE SET completed = 1, completed_at = datetime('now')`
      ).run(userId, topicId);
    }
  }

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (completedProvided) {
    logHistory(userId, id, nextTitle, nextCompleted ? 'completed' : 'uncompleted');
  } else {
    logHistory(userId, id, nextTitle, 'edited');
  }
  res.json({ task: updated });
});

tasksRouter.post('/:id/postpone', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const days = Math.max(1, Math.min(30, Number(req.body?.days ?? 1)));
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, userId) as
    | { id: number; title: string; scheduled_date: string; postponed_count: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }

  const baseDate = existing.scheduled_date < todayStr() ? todayStr() : existing.scheduled_date;
  const nextDate = addDays(baseDate, days);
  db.prepare('UPDATE tasks SET scheduled_date = ?, postponed_count = postponed_count + 1 WHERE id = ? AND user_id = ?').run(
    nextDate,
    id,
    userId
  );
  logHistory(userId, id, existing.title, 'postponed', `Moved to ${nextDate}`);
  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.json({ task: updated });
});

tasksRouter.delete('/:id', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, title FROM tasks WHERE id = ? AND user_id = ?').get(id, userId) as
    | { id: number; title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found' });
    return;
  }
  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, userId);
  logHistory(userId, null, existing.title, 'deleted');
  res.json({ ok: true });
});
