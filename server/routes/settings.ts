import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const row = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
  res.json({ settings: row });
});

settingsRouter.put('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const b = req.body ?? {};
  const current = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId) as Record<
    string,
    string | number
  >;

  db.prepare(
    `UPDATE settings SET
      daily_study_minutes = ?,
      japanese_daily_minutes = ?,
      dark_mode = ?,
      current_phase_id = ?,
      reminder_daily_enabled = ?,
      reminder_daily_time = ?,
      reminder_incomplete_enabled = ?,
      reminder_incomplete_time = ?,
      reminder_weekly_enabled = ?,
      reminder_weekly_day = ?,
      reminder_weekly_time = ?,
      reminder_monthly_enabled = ?,
      reminder_deadline_enabled = ?,
      deadline_lead_days = ?,
      roadmap_pdf_name = ?,
      roadmap_pdf_notes = ?
     WHERE user_id = ?`
  ).run(
    b.daily_study_minutes !== undefined ? Number(b.daily_study_minutes) : current.daily_study_minutes,
    b.japanese_daily_minutes !== undefined ? Number(b.japanese_daily_minutes) : current.japanese_daily_minutes,
    b.dark_mode !== undefined ? (b.dark_mode ? 1 : 0) : current.dark_mode,
    b.current_phase_id !== undefined ? Number(b.current_phase_id) : current.current_phase_id,
    b.reminder_daily_enabled !== undefined ? (b.reminder_daily_enabled ? 1 : 0) : current.reminder_daily_enabled,
    b.reminder_daily_time !== undefined ? String(b.reminder_daily_time) : current.reminder_daily_time,
    b.reminder_incomplete_enabled !== undefined ? (b.reminder_incomplete_enabled ? 1 : 0) : current.reminder_incomplete_enabled,
    b.reminder_incomplete_time !== undefined ? String(b.reminder_incomplete_time) : current.reminder_incomplete_time,
    b.reminder_weekly_enabled !== undefined ? (b.reminder_weekly_enabled ? 1 : 0) : current.reminder_weekly_enabled,
    b.reminder_weekly_day !== undefined ? Number(b.reminder_weekly_day) : current.reminder_weekly_day,
    b.reminder_weekly_time !== undefined ? String(b.reminder_weekly_time) : current.reminder_weekly_time,
    b.reminder_monthly_enabled !== undefined ? (b.reminder_monthly_enabled ? 1 : 0) : current.reminder_monthly_enabled,
    b.reminder_deadline_enabled !== undefined ? (b.reminder_deadline_enabled ? 1 : 0) : current.reminder_deadline_enabled,
    b.deadline_lead_days !== undefined ? Number(b.deadline_lead_days) : current.deadline_lead_days,
    b.roadmap_pdf_name !== undefined ? String(b.roadmap_pdf_name) : current.roadmap_pdf_name,
    b.roadmap_pdf_notes !== undefined ? String(b.roadmap_pdf_notes) : current.roadmap_pdf_notes,
    userId
  );

  const updated = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
  res.json({ settings: updated });
});

settingsRouter.get('/export', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    settings: db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId),
    topicProgress: db.prepare('SELECT * FROM user_topic_progress WHERE user_id = ?').all(userId),
    tasks: db.prepare('SELECT * FROM tasks WHERE user_id = ?').all(userId),
    weeklyPlans: db.prepare('SELECT * FROM weekly_plans WHERE user_id = ?').all(userId),
    monthlyPlans: db.prepare('SELECT * FROM monthly_plans WHERE user_id = ?').all(userId),
    mextDomains: db.prepare('SELECT * FROM mext_domains WHERE user_id = ?').all(userId),
    mextUniversities: db.prepare('SELECT * FROM mext_universities WHERE user_id = ?').all(userId),
    mextChecklist: db.prepare('SELECT * FROM mext_checklist WHERE user_id = ?').all(userId),
    mextAcademics: db.prepare('SELECT * FROM mext_academics WHERE user_id = ?').get(userId),
    japaneseProgress: db.prepare('SELECT * FROM japanese_progress WHERE user_id = ?').get(userId),
    japaneseSkills: db.prepare('SELECT * FROM japanese_skills WHERE user_id = ?').all(userId),
    japaneseTests: db.prepare('SELECT * FROM japanese_tests WHERE user_id = ?').all(userId),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="roadmap-companion-backup.json"');
  res.json(payload);
});
