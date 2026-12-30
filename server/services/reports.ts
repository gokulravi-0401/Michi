import { db } from '../db.js';

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateWeeklyPlan(userId: number, weekStart: string) {
  const settings = db.prepare('SELECT current_phase_id FROM settings WHERE user_id = ?').get(userId) as {
    current_phase_id: number;
  };
  const phase = db.prepare('SELECT * FROM roadmap_phases WHERE id = ?').get(settings.current_phase_id) as {
    id: number;
    order_index: number;
    title: string;
  };

  const uncompleted = db
    .prepare(
      `SELECT t.title, t.task_type
       FROM roadmap_topics t
       LEFT JOIN user_topic_progress utp ON utp.topic_id = t.id AND utp.user_id = ?
       WHERE t.phase_id >= ? AND COALESCE(utp.completed, 0) = 0
       ORDER BY t.phase_id ASC, t.order_index ASC LIMIT 8`
    )
    .all(userId, settings.current_phase_id) as Array<{ title: string; task_type: string }>;

  const jp = db.prepare('SELECT target_level FROM japanese_progress WHERE user_id = ?').get(userId) as {
    target_level: string;
  };

  const learningTopics = uncompleted.filter((t) => t.task_type === 'learning').slice(0, 3).map((t) => t.title);
  const labTopics = uncompleted.filter((t) => t.task_type === 'lab' || t.task_type === 'project').slice(0, 2).map((t) => t.title);
  const revTopics = uncompleted.filter((t) => t.task_type === 'revision').slice(0, 2).map((t) => t.title);

  const objectives = [
    `Advance Phase ${phase.order_index}: ${phase.title}`,
    'Complete at least 5 focused 2–3h study blocks this week',
    'Document hands-on lab outputs in your GitHub or study notes',
  ];
  const topics = learningTopics.length > 0 ? learningTopics : [`Continue core modules in ${phase.title}`];
  const labs = labTopics.length > 0 ? labTopics : ['Build or test one practical lab exercise from current phase'];
  const revision = revTopics.length > 0 ? revTopics : ['2x 30-minute active recall & spaced repetition reviews'];
  const japaneseGoal = `Complete 5x 25-minute ${jp?.target_level || 'N5'} sessions (kana/kanji, vocab, grammar, listening).`;
  const englishGoal = 'Practice 2x 15-minute spoken technical walkthroughs + 1 written summary.';
  const assessment = `End-of-week self-test: explain ${topics[0]} from memory and verify all lab commands/scripts run cleanly.`;

  db.prepare(
    `INSERT INTO weekly_plans (user_id, week_start, objectives_json, topics_json, labs_json, revision_json, japanese_goal, english_goal, assessment)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, week_start) DO UPDATE SET
       objectives_json = excluded.objectives_json,
       topics_json = excluded.topics_json,
       labs_json = excluded.labs_json,
       revision_json = excluded.revision_json,
       japanese_goal = excluded.japanese_goal,
       english_goal = excluded.english_goal,
       assessment = excluded.assessment`
  ).run(
    userId,
    weekStart,
    JSON.stringify(objectives),
    JSON.stringify(topics),
    JSON.stringify(labs),
    JSON.stringify(revision),
    japaneseGoal,
    englishGoal,
    assessment
  );

  return db.prepare('SELECT * FROM weekly_plans WHERE user_id = ? AND week_start = ?').get(userId, weekStart);
}

export function generateWeeklyReport(userId: number, weekStart: string) {
  const weekEnd = addDays(weekStart, 6);
  const tasks = db
    .prepare('SELECT id, title, completed, category, scheduled_date FROM tasks WHERE user_id = ? AND scheduled_date >= ? AND scheduled_date <= ?')
    .all(userId, weekStart, weekEnd) as Array<{ id: number; title: string; completed: number; category: string; scheduled_date: string }>;

  const completed = tasks.filter((t) => t.completed === 1);
  const missed = tasks.filter((t) => t.completed === 0);
  const pct = tasks.length > 0 ? Math.round((completed.length / tasks.length) * 100) : 0;

  const areasToImprove: string[] = [];
  if (tasks.length === 0) {
    areasToImprove.push('No tasks were scheduled this week. Use Auto-Generate on Daily Tasks.');
  } else {
    if (pct < 60) {
      areasToImprove.push(`Completion rate was ${pct}%. Trim optional tasks and protect a fixed daily 2h study block.`);
    }
    const missedLabs = missed.filter((m) => m.category === 'lab').length;
    if (missedLabs > 0) {
      areasToImprove.push(`${missedLabs} practical lab task(s) missed — prioritize hands-on execution earlier in the week.`);
    }
    if (missed.length > 0 && areasToImprove.length === 0) {
      areasToImprove.push(`Reschedule the ${missed.length} remaining task(s) into next week without overloading Monday.`);
    }
  }

  const report = {
    weekStart,
    weekEnd,
    totalTasks: tasks.length,
    completedCount: completed.length,
    missedCount: missed.length,
    progressPct: pct,
    completedTitles: completed.map((c) => c.title),
    missedTitles: missed.map((m) => m.title),
    areasToImprove,
    generatedAt: new Date().toISOString(),
  };

  db.prepare('UPDATE weekly_plans SET report_json = ? WHERE user_id = ? AND week_start = ?').run(
    JSON.stringify(report),
    userId,
    weekStart
  );
  return report;
}

export function generateMonthlyPlan(userId: number, monthKey: string) {
  const settings = db.prepare('SELECT current_phase_id FROM settings WHERE user_id = ?').get(userId) as {
    current_phase_id: number;
  };
  const phase = db.prepare('SELECT * FROM roadmap_phases WHERE id = ?').get(settings.current_phase_id) as {
    id: number;
    order_index: number;
    title: string;
  };
  const nextPhase = db.prepare('SELECT * FROM roadmap_phases WHERE order_index = ?').get(phase.order_index + 1) as
    | { order_index: number; title: string }
    | undefined;

  // Check previous month's completion to adapt load
  const [y, m] = monthKey.split('-').map(Number);
  const prevD = new Date(y, m - 2, 1);
  const prevKey = `${prevD.getFullYear()}-${String(prevD.getMonth() + 1).padStart(2, '0')}`;
  const prevStats = db
    .prepare(
      `SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
       FROM tasks WHERE user_id = ? AND scheduled_date LIKE ?`
    )
    .get(userId, `${prevKey}%`) as { total: number; done: number | null };
  const prevPct = prevStats.total > 0 ? Math.round(((prevStats.done || 0) / prevStats.total) * 100) : null;

  const uncompleted = db
    .prepare(
      `SELECT t.title, t.task_type
       FROM roadmap_topics t
       LEFT JOIN user_topic_progress utp ON utp.topic_id = t.id AND utp.user_id = ?
       WHERE t.phase_id >= ? AND COALESCE(utp.completed, 0) = 0
       ORDER BY t.phase_id ASC, t.order_index ASC LIMIT 10`
    )
    .all(userId, settings.current_phase_id) as Array<{ title: string; task_type: string }>;

  const objectives = [
    `Complete Phase ${phase.order_index} (${phase.title})${nextPhase ? ` and transition into Phase ${nextPhase.order_index}` : ''}.`,
    prevPct !== null && prevPct < 60
      ? `Adjusted pace: focus on consistency (previous month was ${prevPct}%) by keeping daily load <= 150 mins.`
      : 'Maintain steady 2–3h daily study cadence with weekly reviews.',
  ];
  const topics = uncompleted.slice(0, 6).map((t) => t.title);
  const milestones = [
    'Ship at least 1 documented lab or GitHub repo update this month',
    'Complete 4 weekly assessments without skipping revision',
  ];
  const skills = [
    `Demonstrate practical command-line / scripting proficiency in ${phase.title}`,
    'Articulate technical concepts clearly in English',
  ];
  const careerMilestone = 'Update GitHub README / resume bullet points with this month’s completed labs.';
  const mextMilestone = 'Complete at least 1 MEXT checklist item (domain evaluation, lab list, or proposal draft).';
  const japaneseMilestone = 'Log 20+ daily 25-minute Japanese sessions and review weak grammar/vocab.';

  db.prepare(
    `INSERT INTO monthly_plans (user_id, month_key, objectives_json, topics_json, milestones_json, skills_json, career_milestone, mext_milestone, japanese_milestone)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, month_key) DO UPDATE SET
       objectives_json = excluded.objectives_json,
       topics_json = excluded.topics_json,
       milestones_json = excluded.milestones_json,
       skills_json = excluded.skills_json,
       career_milestone = excluded.career_milestone,
       mext_milestone = excluded.mext_milestone,
       japanese_milestone = excluded.japanese_milestone`
  ).run(
    userId,
    monthKey,
    JSON.stringify(objectives),
    JSON.stringify(topics),
    JSON.stringify(milestones),
    JSON.stringify(skills),
    careerMilestone,
    mextMilestone,
    japaneseMilestone
  );

  return db.prepare('SELECT * FROM monthly_plans WHERE user_id = ? AND month_key = ?').get(userId, monthKey);
}

export function generateMonthlyReport(userId: number, monthKey: string) {
  const tasks = db
    .prepare('SELECT id, title, completed, estimated_minutes FROM tasks WHERE user_id = ? AND scheduled_date LIKE ?')
    .all(userId, `${monthKey}%`) as Array<{ id: number; title: string; completed: number; estimated_minutes: number }>;

  const completed = tasks.filter((t) => t.completed === 1);
  const pct = tasks.length > 0 ? Math.round((completed.length / tasks.length) * 100) : 0;
  const hoursCompleted = Math.round((completed.reduce((s, t) => s + t.estimated_minutes, 0) / 60) * 10) / 10;

  let adjustment = 'Pace is on track — keep the current 2–3h daily allocation for next month.';
  if (tasks.length === 0) {
    adjustment = 'No tasks logged this month. Start next month by generating daily plans and setting reminders.';
  } else if (pct < 55) {
    adjustment = `Completion was ${pct}%. Next month’s plan will prioritize core learning + lab tasks and trim optional extras.`;
  } else if (pct >= 85) {
    adjustment = `Strong ${pct}% completion (${hoursCompleted}h). You can safely take on a portfolio project milestone next month.`;
  }

  const report = {
    monthKey,
    totalTasks: tasks.length,
    completedCount: completed.length,
    missedCount: tasks.length - completed.length,
    progressPct: pct,
    hoursCompleted,
    adjustment,
    generatedAt: new Date().toISOString(),
  };

  db.prepare('UPDATE monthly_plans SET report_json = ? WHERE user_id = ? AND month_key = ?').run(
    JSON.stringify(report),
    userId,
    monthKey
  );
  return report;
}
