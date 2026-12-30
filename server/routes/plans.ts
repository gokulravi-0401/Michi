import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';
import {
  generateWeeklyPlan,
  generateWeeklyReport,
  generateMonthlyPlan,
  generateMonthlyReport,
} from '../services/reports.js';

export const plansRouter = Router();
plansRouter.use(requireAuth);

function currentMonday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

plansRouter.get('/weekly', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const weekStart = typeof req.query.weekStart === 'string' && req.query.weekStart ? req.query.weekStart : currentMonday();
  let plan: unknown = db.prepare('SELECT * FROM weekly_plans WHERE user_id = ? AND week_start = ?').get(userId, weekStart);
  if (!plan) {
    plan = generateWeeklyPlan(userId, weekStart);
  }
  const history = db
    .prepare('SELECT week_start, report_json FROM weekly_plans WHERE user_id = ? ORDER BY week_start DESC LIMIT 8')
    .all(userId);
  res.json({ plan, history });
});

plansRouter.post('/weekly/generate', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const weekStart = typeof req.body?.weekStart === 'string' && req.body.weekStart ? req.body.weekStart : currentMonday();
  const plan = generateWeeklyPlan(userId, weekStart);
  res.json({ plan });
});

plansRouter.post('/weekly/report', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const weekStart = typeof req.body?.weekStart === 'string' && req.body.weekStart ? req.body.weekStart : currentMonday();
  const report = generateWeeklyReport(userId, weekStart);
  res.json({ report });
});

plansRouter.get('/monthly', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const monthKey = typeof req.query.monthKey === 'string' && req.query.monthKey ? req.query.monthKey : currentMonthKey();
  let plan: unknown = db.prepare('SELECT * FROM monthly_plans WHERE user_id = ? AND month_key = ?').get(userId, monthKey);
  if (!plan) {
    plan = generateMonthlyPlan(userId, monthKey);
  }
  const history = db
    .prepare('SELECT month_key, report_json FROM monthly_plans WHERE user_id = ? ORDER BY month_key DESC LIMIT 8')
    .all(userId);
  res.json({ plan, history });
});

plansRouter.post('/monthly/generate', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const monthKey = typeof req.body?.monthKey === 'string' && req.body.monthKey ? req.body.monthKey : currentMonthKey();
  const plan = generateMonthlyPlan(userId, monthKey);
  res.json({ plan });
});

plansRouter.post('/monthly/report', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const monthKey = typeof req.body?.monthKey === 'string' && req.body.monthKey ? req.body.monthKey : currentMonthKey();
  const report = generateMonthlyReport(userId, monthKey);
  res.json({ report });
});
