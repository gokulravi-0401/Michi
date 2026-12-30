import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMondayOfWeek(d: Date): string {
  const copy = new Date(d);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return formatDate(copy);
}

function calculateStreak(userId: number, today: string): number {
  const rows = db
    .prepare(
      `SELECT DISTINCT scheduled_date
       FROM tasks
       WHERE user_id = ? AND completed = 1 AND scheduled_date <= ?
       ORDER BY scheduled_date DESC`
    )
    .all(userId, today) as Array<{ scheduled_date: string }>;

  if (rows.length === 0) return 0;

  const dateSet = new Set(rows.map((r) => r.scheduled_date));
  let streak = 0;
  const cursor = new Date(`${today}T00:00:00`);

  // If nothing completed today yet, start checking from yesterday so an active streak isn't zeroed mid-day
  if (!dateSet.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (true) {
    const key = formatDate(cursor);
    if (dateSet.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function buildContextualInsight(params: {
  dailyPct: number;
  pendingToday: number;
  streak: number;
  phaseTitle: string;
  overdueCount: number;
}): string {
  const { dailyPct, pendingToday, streak, phaseTitle, overdueCount } = params;
  if (overdueCount > 0) {
    return `${overdueCount} earlier task${overdueCount === 1 ? '' : 's'} missed — use Smart Reschedule to fold them into your 2–3h window without overload.`;
  }
  if (pendingToday === 0 && dailyPct === 100) {
    return `Today's ${phaseTitle} block is complete. Protect your recovery time and start fresh tomorrow.`;
  }
  if (streak >= 5) {
    return `${streak}-day consistency streak active. Steady 2-hour blocks compound faster than weekend cramming.`;
  }
  if (dailyPct > 0) {
    return `${dailyPct}% of today's plan finished. Complete one high-priority ${phaseTitle} task next.`;
  }
  return `Focus on ${phaseTitle} today — aim for one core concept, one hands-on lab, and a short review.`;
}

analyticsRouter.get('/dashboard', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const now = new Date();
  const today = formatDate(now);
  const weekStart = getMondayOfWeek(now);
  const monthPrefix = today.slice(0, 7);

  const settings = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId) as {
    current_phase_id: number;
    daily_study_minutes: number;
  };

  const currentPhase = db
    .prepare('SELECT * FROM roadmap_phases WHERE id = ?')
    .get(settings.current_phase_id) as { id: number; order_index: number; title: string; description: string };

  const todayTasks = db
    .prepare(
      `SELECT * FROM tasks WHERE user_id = ? AND scheduled_date = ?
       ORDER BY completed ASC, CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, id ASC`
    )
    .all(userId, today) as Array<{ completed: number; estimated_minutes: number }>;

  const completedToday = todayTasks.filter((t) => t.completed === 1).length;
  const pendingToday = todayTasks.length - completedToday;
  const dailyPct = todayTasks.length > 0 ? Math.round((completedToday / todayTasks.length) * 100) : 0;

  const weekRow = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
       FROM tasks WHERE user_id = ? AND scheduled_date >= ? AND scheduled_date <= ?`
    )
    .get(userId, weekStart, today) as { total: number; done: number | null };
  const weekTotal = weekRow.total || 0;
  const weekDone = weekRow.done || 0;
  const weeklyPct = weekTotal > 0 ? Math.round((weekDone / weekTotal) * 100) : 0;

  const monthRow = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
       FROM tasks WHERE user_id = ? AND scheduled_date LIKE ?`
    )
    .get(userId, `${monthPrefix}%`) as { total: number; done: number | null };
  const monthTotal = monthRow.total || 0;
  const monthDone = monthRow.done || 0;
  const monthlyPct = monthTotal > 0 ? Math.round((monthDone / monthTotal) * 100) : 0;

  const overdueRow = db
    .prepare('SELECT COUNT(*) as c FROM tasks WHERE user_id = ? AND completed = 0 AND scheduled_date < ?')
    .get(userId, today) as { c: number };

  const upcomingDeadlines = db
    .prepare(
      `SELECT id, title, deadline, priority, category
       FROM tasks
       WHERE user_id = ? AND completed = 0 AND deadline IS NOT NULL AND deadline >= ?
       ORDER BY deadline ASC LIMIT 5`
    )
    .all(userId, today);

  const streak = calculateStreak(userId, today);

  res.json({
    today,
    todayTasks,
    completedToday,
    pendingToday,
    dailyPct,
    weekly: { done: weekDone, total: weekTotal, pct: weeklyPct },
    monthly: { done: monthDone, total: monthTotal, pct: monthlyPct },
    currentPhase,
    upcomingDeadlines,
    overdueCount: overdueRow.c,
    streak,
    insight: buildContextualInsight({
      dailyPct,
      pendingToday,
      streak,
      phaseTitle: currentPhase?.title || 'your roadmap',
      overdueCount: overdueRow.c,
    }),
  });
});

analyticsRouter.get('/overview', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const now = new Date();
  const today = formatDate(now);

  // Last 14 days daily productivity
  const dailySeries: Array<{ date: string; completed: number; total: number; pct: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const ds = formatDate(d);
    const row = db
      .prepare(
        `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
         FROM tasks WHERE user_id = ? AND scheduled_date = ?`
      )
      .get(userId, ds) as { total: number; done: number | null };
    const total = row.total || 0;
    const completed = row.done || 0;
    dailySeries.push({
      date: ds.slice(5),
      completed,
      total,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    });
  }

  // Last 4 weeks completion
  const weeklySeries: Array<{ week: string; completed: number; total: number; pct: number }> = [];
  for (let w = 3; w >= 0; w--) {
    const d = new Date(now);
    d.setDate(d.getDate() - w * 7);
    const start = getMondayOfWeek(d);
    const endD = new Date(`${start}T00:00:00`);
    endD.setDate(endD.getDate() + 6);
    const end = formatDate(endD);
    const row = db
      .prepare(
        `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
         FROM tasks WHERE user_id = ? AND scheduled_date >= ? AND scheduled_date <= ?`
      )
      .get(userId, start, end) as { total: number; done: number | null };
    const total = row.total || 0;
    const completed = row.done || 0;
    weeklySeries.push({
      week: start.slice(5),
      completed,
      total,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    });
  }

  // Last 6 months progress
  const monthlySeries: Array<{ month: string; completed: number; total: number; pct: number }> = [];
  for (let m = 5; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const row = db
      .prepare(
        `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
         FROM tasks WHERE user_id = ? AND scheduled_date LIKE ?`
      )
      .get(userId, `${key}%`) as { total: number; done: number | null };
    const total = row.total || 0;
    const completed = row.done || 0;
    monthlySeries.push({
      month: key,
      completed,
      total,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    });
  }

  // Roadmap section completion
  const roadmapSeries = db
    .prepare(
      `SELECT p.id, p.order_index, p.title,
              COUNT(t.id) as total_topics,
              SUM(CASE WHEN utp.completed = 1 THEN 1 ELSE 0 END) as done_topics
       FROM roadmap_phases p
       LEFT JOIN roadmap_topics t ON t.phase_id = p.id
       LEFT JOIN user_topic_progress utp ON utp.topic_id = t.id AND utp.user_id = ?
       GROUP BY p.id
       ORDER BY p.order_index ASC`
    )
    .all(userId) as Array<{ id: number; order_index: number; title: string; total_topics: number; done_topics: number | null }>;

  const roadmapFormatted = roadmapSeries.map((r) => {
    const done = r.done_topics || 0;
    const total = r.total_topics || 0;
    return {
      phase: `P${r.order_index}`,
      title: r.title,
      done,
      total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  });

  // Japanese progress
  const jpRow = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
       FROM japanese_skills WHERE user_id = ?`
    )
    .get(userId) as { total: number; done: number | null };
  const jpPct = jpRow.total > 0 ? Math.round(((jpRow.done || 0) / jpRow.total) * 100) : 0;

  // MEXT progress
  const mextRow = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
       FROM mext_checklist WHERE user_id = ?`
    )
    .get(userId) as { total: number; done: number | null };
  const mextPct = mextRow.total > 0 ? Math.round(((mextRow.done || 0) / mextRow.total) * 100) : 0;

  // Falling behind areas
  const overdueTasks = db
    .prepare('SELECT COUNT(*) as c FROM tasks WHERE user_id = ? AND completed = 0 AND scheduled_date < ?')
    .get(userId, today) as { c: number };

  const behindAreas: string[] = [];
  if (overdueTasks.c > 0) {
    behindAreas.push(`${overdueTasks.c} overdue task(s) from earlier dates need rescheduling.`);
  }
  const lowCompletionWeek = weeklySeries[weeklySeries.length - 1];
  if (lowCompletionWeek && lowCompletionWeek.total > 0 && lowCompletionWeek.pct < 50) {
    behindAreas.push(`This week's task completion is ${lowCompletionWeek.pct}% — reduce extra tasks and focus on core items.`);
  }
  if (jpPct === 0) {
    behindAreas.push('No Japanese skill milestones checked off yet — aim for one 25-minute session today.');
  }

  res.json({
    dailySeries,
    weeklySeries,
    monthlySeries,
    roadmapSeries: roadmapFormatted,
    japanese: { done: jpRow.done || 0, total: jpRow.total, pct: jpPct },
    mext: { done: mextRow.done || 0, total: mextRow.total, pct: mextPct },
    behindAreas,
  });
});
