import { db } from '../db.js';

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface TopicRow {
  id: number;
  phase_id: number;
  order_index: number;
  title: string;
  description: string;
  task_type: string;
  estimated_minutes: number;
  completed: number | null;
}

export function generateDailyPlanForUser(userId: number, dateStr: string) {
  const settings = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId) as {
    current_phase_id: number;
    daily_study_minutes: number;
  };
  const budget = Math.max(60, Math.min(360, settings.daily_study_minutes || 150));

  const existingToday = db
    .prepare('SELECT id, estimated_minutes, category FROM tasks WHERE user_id = ? AND scheduled_date = ?')
    .all(userId, dateStr) as Array<{ id: number; estimated_minutes: number; category: string }>;

  const usedMinutes = existingToday.reduce((s, t) => s + t.estimated_minutes, 0);
  if (usedMinutes >= budget) {
    return {
      created: 0,
      message: `Daily study budget (${budget}m) is already filled for ${dateStr}.`,
    };
  }

  // Fetch uncompleted topics starting from current_phase_id in strict roadmap order
  const uncompletedTopics = db
    .prepare(
      `SELECT t.*, COALESCE(utp.completed, 0) as completed
       FROM roadmap_topics t
       JOIN roadmap_phases p ON p.id = t.phase_id
       LEFT JOIN user_topic_progress utp ON utp.topic_id = t.id AND utp.user_id = ?
       WHERE p.order_index >= (SELECT order_index FROM roadmap_phases WHERE id = ?)
         AND COALESCE(utp.completed, 0) = 0
       ORDER BY p.order_index ASC, t.order_index ASC`
    )
    .all(userId, settings.current_phase_id) as unknown as TopicRow[];

  // Fallback if all later phases are complete: check earlier phases
  const pool =
    uncompletedTopics.length > 0
      ? uncompletedTopics
      : (db
          .prepare(
            `SELECT t.*, COALESCE(utp.completed, 0) as completed
             FROM roadmap_topics t
             JOIN roadmap_phases p ON p.id = t.phase_id
             LEFT JOIN user_topic_progress utp ON utp.topic_id = t.id AND utp.user_id = ?
             WHERE COALESCE(utp.completed, 0) = 0
             ORDER BY p.order_index ASC, t.order_index ASC`
          )
          .all(userId) as unknown as TopicRow[]);

  // Avoid duplicating topics already scheduled (pending) on this date or future
  const pendingTopicIds = new Set(
    (
      db
        .prepare('SELECT roadmap_topic_id FROM tasks WHERE user_id = ? AND completed = 0 AND roadmap_topic_id IS NOT NULL')
        .all(userId) as Array<{ roadmap_topic_id: number }>
    ).map((r) => r.roadmap_topic_id)
  );

  const candidates = pool.filter((t) => !pendingTopicIds.has(t.id));

  const mainTopic = candidates.find((t) => t.task_type === 'learning') || candidates[0];
  const labTopic = candidates.find((t) => (t.task_type === 'lab' || t.task_type === 'project') && t.id !== mainTopic?.id);
  const revTopic = candidates.find((t) => t.task_type === 'revision' && t.id !== mainTopic?.id && t.id !== labTopic?.id);

  // Check if there's an upcoming deadline within 5 days to prioritize
  const upcomingDeadline = db
    .prepare(
      `SELECT title, due_date FROM mext_checklist
       WHERE user_id = ? AND completed = 0 AND due_date IS NOT NULL AND due_date >= ? AND due_date <= ?
       ORDER BY due_date ASC LIMIT 1`
    )
    .get(userId, dateStr, addDays(dateStr, 5)) as { title: string; due_date: string } | undefined;

  const toInsert: Array<{
    title: string;
    instructions: string;
    expected_outcome: string;
    category: string;
    priority: 'high' | 'medium' | 'low';
    estimated_minutes: number;
    roadmap_topic_id: number | null;
  }> = [];

  let remaining = budget - usedMinutes;
  const existingCategories = new Set(existingToday.map((t) => t.category));

  if (mainTopic && !existingCategories.has('main') && remaining >= 30) {
    const mins = Math.min(mainTopic.estimated_minutes, 60, remaining);
    toInsert.push({
      title: mainTopic.title,
      instructions: mainTopic.description,
      expected_outcome: `Understand and summarize key concepts of "${mainTopic.title}".`,
      category: 'main',
      priority: 'high',
      estimated_minutes: mins,
      roadmap_topic_id: mainTopic.id,
    });
    remaining -= mins;
  }

  if (labTopic && !existingCategories.has('lab') && remaining >= 30) {
    const mins = Math.min(labTopic.estimated_minutes, 75, remaining);
    toInsert.push({
      title: labTopic.title,
      instructions: `${labTopic.description} Document commands, outputs, or code in your repo/notes.`,
      expected_outcome: `Working hands-on artifact or lab notes for "${labTopic.title}".`,
      category: 'lab',
      priority: 'high',
      estimated_minutes: mins,
      roadmap_topic_id: labTopic.id,
    });
    remaining -= mins;
  }

  if (!existingCategories.has('revision') && remaining >= 20) {
    if (revTopic) {
      const mins = Math.min(revTopic.estimated_minutes, 35, remaining);
      toInsert.push({
        title: revTopic.title,
        instructions: revTopic.description,
        expected_outcome: 'Identify weak spots and consolidate notes.',
        category: 'revision',
        priority: 'medium',
        estimated_minutes: mins,
        roadmap_topic_id: revTopic.id,
      });
      remaining -= mins;
    } else {
      const mins = Math.min(25, remaining);
      toInsert.push({
        title: 'Active Recall & Notes Review',
        instructions: 'Review yesterday’s notes and write 3 key takeaways without looking at references.',
        expected_outcome: '3 verified active-recall bullet points.',
        category: 'revision',
        priority: 'medium',
        estimated_minutes: mins,
        roadmap_topic_id: null,
      });
      remaining -= mins;
    }
  }

  if (!existingCategories.has('extra') && remaining >= 20) {
    if (upcomingDeadline) {
      toInsert.push({
        title: `MEXT Prep: ${upcomingDeadline.title}`,
        instructions: `Work on upcoming MEXT milestone due ${upcomingDeadline.due_date}.`,
        expected_outcome: 'Measurable progress toward the upcoming MEXT milestone.',
        category: 'extra',
        priority: 'medium',
        estimated_minutes: Math.min(30, remaining),
        roadmap_topic_id: null,
      });
    } else {
      toInsert.push({
        title: 'Optional Extra: Technical Reading / English Summary',
        instructions: 'Read one security/DevOps postmortem or practice a 3-minute spoken project summary.',
        expected_outcome: 'One concise summary note or recorded speaking drill.',
        category: 'extra',
        priority: 'low',
        estimated_minutes: Math.min(25, remaining),
        roadmap_topic_id: null,
      });
    }
  }

  const insertStmt = db.prepare(
    `INSERT INTO tasks (user_id, title, instructions, expected_outcome, category, priority, estimated_minutes, scheduled_date, roadmap_topic_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const histStmt = db.prepare(
    'INSERT INTO task_history (user_id, task_id, task_title, action, details) VALUES (?, ?, ?, ?, ?)'
  );

  for (const item of toInsert) {
    const res = insertStmt.run(
      userId,
      item.title,
      item.instructions,
      item.expected_outcome,
      item.category,
      item.priority,
      item.estimated_minutes,
      dateStr,
      item.roadmap_topic_id
    );
    histStmt.run(userId, Number(res.lastInsertRowid), item.title, 'created', `Auto-generated for ${dateStr}`);
  }

  return {
    created: toInsert.length,
    message:
      toInsert.length > 0
        ? `Generated ${toInsert.length} balanced task(s) for ${dateStr} within your ${budget}m budget.`
        : `No additional tasks needed for ${dateStr}.`,
  };
}

export function rescheduleMissedTasksForUser(userId: number, todayStr: string) {
  const settings = db.prepare('SELECT daily_study_minutes FROM settings WHERE user_id = ?').get(userId) as {
    daily_study_minutes: number;
  };
  const budget = Math.max(90, settings.daily_study_minutes || 150);

  const missed = db
    .prepare(
      `SELECT id, title, estimated_minutes, scheduled_date
       FROM tasks
       WHERE user_id = ? AND completed = 0 AND scheduled_date < ?
       ORDER BY CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, scheduled_date ASC`
    )
    .all(userId, todayStr) as Array<{ id: number; title: string; estimated_minutes: number; scheduled_date: string }>;

  if (missed.length === 0) {
    return { rescheduled: 0, message: 'No missed tasks to reschedule.' };
  }

  const updateStmt = db.prepare('UPDATE tasks SET scheduled_date = ?, postponed_count = postponed_count + 1 WHERE id = ? AND user_id = ?');
  const histStmt = db.prepare(
    'INSERT INTO task_history (user_id, task_id, task_title, action, details) VALUES (?, ?, ?, ?, ?)'
  );

  // Spread missed tasks across today + next 7 days without exceeding daily budget
  let dayOffset = 0;
  let moved = 0;

  for (const task of missed) {
    while (dayOffset < 14) {
      const candidateDate = addDays(todayStr, dayOffset);
      const dayLoad = (
        db
          .prepare('SELECT COALESCE(SUM(estimated_minutes), 0) as total FROM tasks WHERE user_id = ? AND scheduled_date = ? AND completed = 0')
          .get(userId, candidateDate) as { total: number }
      ).total;
      const dayCount = (
        db
          .prepare('SELECT COUNT(*) as c FROM tasks WHERE user_id = ? AND scheduled_date = ? AND completed = 0')
          .get(userId, candidateDate) as { c: number }
      ).c;

      if (dayLoad + task.estimated_minutes <= budget && dayCount < 4) {
        updateStmt.run(candidateDate, task.id, userId);
        histStmt.run(userId, task.id, task.title, 'rescheduled', `Moved from ${task.scheduled_date} to ${candidateDate}`);
        moved += 1;
        break;
      }
      dayOffset += 1;
    }
  }

  return {
    rescheduled: moved,
    message: `Intelligently rescheduled ${moved} missed task(s) across upcoming days within your ${budget}m daily cap.`,
  };
}
