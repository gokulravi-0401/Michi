import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

export const japaneseRouter = Router();
japaneseRouter.use(requireAuth);

japaneseRouter.get('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const progress = db.prepare('SELECT * FROM japanese_progress WHERE user_id = ?').get(userId);
  const skills = db.prepare('SELECT * FROM japanese_skills WHERE user_id = ? ORDER BY level DESC, id ASC').all(userId);
  const tests = db.prepare('SELECT * FROM japanese_tests WHERE user_id = ? ORDER BY test_date DESC, id DESC').all(userId);
  res.json({ progress, skills, tests });
});

japaneseRouter.put('/progress', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const b = req.body ?? {};
  const existing = db.prepare('SELECT * FROM japanese_progress WHERE user_id = ?').get(userId) as Record<
    string,
    string | number
  >;

  db.prepare(
    `UPDATE japanese_progress SET
      target_level = ?, hiragana_mastered = ?, katakana_mastered = ?,
      vocab_learned = ?, kanji_learned = ?, grammar_topics_completed = ?, study_minutes_total = ?
     WHERE user_id = ?`
  ).run(
    b.target_level !== undefined ? String(b.target_level) : existing.target_level,
    b.hiragana_mastered !== undefined ? (b.hiragana_mastered ? 1 : 0) : existing.hiragana_mastered,
    b.katakana_mastered !== undefined ? (b.katakana_mastered ? 1 : 0) : existing.katakana_mastered,
    b.vocab_learned !== undefined ? Number(b.vocab_learned) : existing.vocab_learned,
    b.kanji_learned !== undefined ? Number(b.kanji_learned) : existing.kanji_learned,
    b.grammar_topics_completed !== undefined ? Number(b.grammar_topics_completed) : existing.grammar_topics_completed,
    b.study_minutes_total !== undefined ? Number(b.study_minutes_total) : existing.study_minutes_total,
    userId
  );

  res.json({ progress: db.prepare('SELECT * FROM japanese_progress WHERE user_id = ?').get(userId) });
});

japaneseRouter.patch('/skills/:id', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM japanese_skills WHERE id = ? AND user_id = ?').get(id, userId) as
    | Record<string, string | number>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Skill item not found' });
    return;
  }
  const b = req.body ?? {};
  db.prepare('UPDATE japanese_skills SET completed = ?, notes = ? WHERE id = ? AND user_id = ?').run(
    b.completed !== undefined ? (b.completed ? 1 : 0) : existing.completed,
    b.notes !== undefined ? String(b.notes) : existing.notes,
    id,
    userId
  );
  res.json({ skill: db.prepare('SELECT * FROM japanese_skills WHERE id = ?').get(id) });
});

japaneseRouter.post('/tests', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const { level = 'N5', test_name, score = 0, max_score = 180, test_date, notes = '' } = req.body ?? {};
  if (!test_name || !test_date) {
    res.status(400).json({ error: 'Test name and date are required' });
    return;
  }
  const result = db
    .prepare(
      'INSERT INTO japanese_tests (user_id, level, test_name, score, max_score, test_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .run(userId, level, String(test_name), Number(score), Number(max_score) || 180, String(test_date), String(notes));
  res.status(201).json({
    test: db.prepare('SELECT * FROM japanese_tests WHERE id = ?').get(Number(result.lastInsertRowid)),
  });
});

japaneseRouter.post('/generate-daily-task', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const progress = db.prepare('SELECT * FROM japanese_progress WHERE user_id = ?').get(userId) as {
    target_level: string;
    hiragana_mastered: number;
    katakana_mastered: number;
  };
  const settings = db.prepare('SELECT japanese_daily_minutes FROM settings WHERE user_id = ?').get(userId) as {
    japanese_daily_minutes: number;
  };
  const minutes = Math.max(15, Math.min(45, settings.japanese_daily_minutes || 25));

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const existing = db
    .prepare("SELECT id FROM tasks WHERE user_id = ? AND scheduled_date = ? AND category = 'japanese'")
    .get(userId, today);
  if (existing) {
    res.json({ created: false, message: 'A Japanese daily task is already scheduled for today.' });
    return;
  }

  let title = `Japanese (${progress.target_level}): Vocab, Grammar & Listening (${minutes}m)`;
  let instructions = '10m SRS vocab review, 10m grammar pattern drills, 5m shadowing/listening.';
  if (!progress.hiragana_mastered) {
    title = `Japanese (N5): Hiragana Reading & Writing (${minutes}m)`;
    instructions = 'Practice writing and recognizing 10–15 Hiragana characters + simple word reading.';
  } else if (!progress.katakana_mastered) {
    title = `Japanese (N5): Katakana & Loanwords (${minutes}m)`;
    instructions = 'Practice 10–15 Katakana characters and read 10 common tech loanwords.';
  }

  const result = db
    .prepare(
      `INSERT INTO tasks (user_id, title, instructions, expected_outcome, category, priority, estimated_minutes, scheduled_date)
       VALUES (?, ?, ?, ?, 'japanese', 'medium', ?, ?)`
    )
    .run(
      userId,
      title,
      instructions,
      `Complete ${minutes}-minute focused Japanese practice without skipping.`,
      minutes,
      today
    );

  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(Number(result.lastInsertRowid));
  db.prepare('INSERT INTO task_history (user_id, task_id, task_title, action, details) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    Number(result.lastInsertRowid),
    title,
    'created',
    'Daily Japanese 20–30m task'
  );

  res.status(201).json({ created: true, message: `Added "${title}" to today's tasks.`, task });
});
