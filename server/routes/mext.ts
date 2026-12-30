import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

export const mextRouter = Router();
mextRouter.use(requireAuth);

mextRouter.get('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const domains = db.prepare('SELECT * FROM mext_domains WHERE user_id = ? ORDER BY id ASC').all(userId);
  const universities = db.prepare('SELECT * FROM mext_universities WHERE user_id = ? ORDER BY id DESC').all(userId);
  const checklist = db.prepare('SELECT * FROM mext_checklist WHERE user_id = ? ORDER BY due_date ASC, id ASC').all(userId);
  const academics = db.prepare('SELECT * FROM mext_academics WHERE user_id = ?').get(userId);
  res.json({ domains, universities, checklist, academics });
});

mextRouter.patch('/domains/:id', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const existing = db.prepare('SELECT * FROM mext_domains WHERE id = ? AND user_id = ?').get(id, userId) as
    | Record<string, string | number>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Domain not found' });
    return;
  }

  db.prepare(
    `UPDATE mext_domains SET
      interest_score = ?,
      feasibility_score = ?,
      research_potential_score = ?,
      lab_availability_score = ?,
      pros = ?,
      cons = ?,
      notes = ?,
      is_shortlisted = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    b.interest_score !== undefined ? Number(b.interest_score) : existing.interest_score,
    b.feasibility_score !== undefined ? Number(b.feasibility_score) : existing.feasibility_score,
    b.research_potential_score !== undefined ? Number(b.research_potential_score) : existing.research_potential_score,
    b.lab_availability_score !== undefined ? Number(b.lab_availability_score) : existing.lab_availability_score,
    b.pros !== undefined ? String(b.pros) : existing.pros,
    b.cons !== undefined ? String(b.cons) : existing.cons,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    b.is_shortlisted !== undefined ? (b.is_shortlisted ? 1 : 0) : existing.is_shortlisted,
    id,
    userId
  );

  res.json({ domain: db.prepare('SELECT * FROM mext_domains WHERE id = ?').get(id) });
});

mextRouter.post('/universities', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const {
    university_name,
    location = '',
    lab_name = '',
    professor_name = '',
    research_domain = '',
    website = '',
    contact_status = 'researching',
    notes = '',
  } = req.body ?? {};
  if (!university_name || typeof university_name !== 'string') {
    res.status(400).json({ error: 'University name is required' });
    return;
  }
  const result = db
    .prepare(
      `INSERT INTO mext_universities (user_id, university_name, location, lab_name, professor_name, research_domain, website, contact_status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, university_name.trim(), location, lab_name, professor_name, research_domain, website, contact_status, notes);
  res.status(201).json({
    university: db.prepare('SELECT * FROM mext_universities WHERE id = ?').get(Number(result.lastInsertRowid)),
  });
});

mextRouter.patch('/universities/:id', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM mext_universities WHERE id = ? AND user_id = ?').get(id, userId) as
    | Record<string, string | number>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'University not found' });
    return;
  }
  const b = req.body ?? {};
  db.prepare(
    `UPDATE mext_universities SET
      contact_status = ?, notes = ?, professor_name = ?, lab_name = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    b.contact_status !== undefined ? String(b.contact_status) : existing.contact_status,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    b.professor_name !== undefined ? String(b.professor_name) : existing.professor_name,
    b.lab_name !== undefined ? String(b.lab_name) : existing.lab_name,
    id,
    userId
  );
  res.json({ university: db.prepare('SELECT * FROM mext_universities WHERE id = ?').get(id) });
});

mextRouter.delete('/universities/:id', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  db.prepare('DELETE FROM mext_universities WHERE id = ? AND user_id = ?').run(id, userId);
  res.json({ ok: true });
});

mextRouter.post('/checklist', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const { category = 'Application', title, due_date = null, date_confirmed = false, notes = '' } = req.body ?? {};
  if (!title || typeof title !== 'string') {
    res.status(400).json({ error: 'Title is required' });
    return;
  }
  const result = db
    .prepare(
      'INSERT INTO mext_checklist (user_id, category, title, due_date, date_confirmed, completed, notes) VALUES (?, ?, ?, ?, ?, 0, ?)'
    )
    .run(userId, category, title.trim(), due_date || null, date_confirmed ? 1 : 0, notes);
  res.status(201).json({
    item: db.prepare('SELECT * FROM mext_checklist WHERE id = ?').get(Number(result.lastInsertRowid)),
  });
});

mextRouter.patch('/checklist/:id', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM mext_checklist WHERE id = ? AND user_id = ?').get(id, userId) as
    | Record<string, string | number | null>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Checklist item not found' });
    return;
  }
  const b = req.body ?? {};
  db.prepare(
    `UPDATE mext_checklist SET
      completed = ?, due_date = ?, date_confirmed = ?, notes = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    b.completed !== undefined ? (b.completed ? 1 : 0) : existing.completed,
    b.due_date !== undefined ? (b.due_date ? String(b.due_date) : null) : existing.due_date,
    b.date_confirmed !== undefined ? (b.date_confirmed ? 1 : 0) : existing.date_confirmed,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    id,
    userId
  );
  res.json({ item: db.prepare('SELECT * FROM mext_checklist WHERE id = ?').get(id) });
});

mextRouter.put('/academics', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const b = req.body ?? {};
  const existing = db.prepare('SELECT * FROM mext_academics WHERE user_id = ?').get(userId) as Record<
    string,
    string | number
  >;

  db.prepare(
    `UPDATE mext_academics SET
      gpa_scale = ?, current_cgpa = ?, mext_score_estimate = ?,
      transcript_status = ?, recommendation_letters_count = ?, proposal_status = ?, notes = ?
     WHERE user_id = ?`
  ).run(
    b.gpa_scale !== undefined ? Number(b.gpa_scale) : existing.gpa_scale,
    b.current_cgpa !== undefined ? Number(b.current_cgpa) : existing.current_cgpa,
    b.mext_score_estimate !== undefined ? Number(b.mext_score_estimate) : existing.mext_score_estimate,
    b.transcript_status !== undefined ? String(b.transcript_status) : existing.transcript_status,
    b.recommendation_letters_count !== undefined
      ? Number(b.recommendation_letters_count)
      : existing.recommendation_letters_count,
    b.proposal_status !== undefined ? String(b.proposal_status) : existing.proposal_status,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    userId
  );
  res.json({ academics: db.prepare('SELECT * FROM mext_academics WHERE user_id = ?').get(userId) });
});
