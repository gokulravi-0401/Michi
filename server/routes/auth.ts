import { Router } from 'express';
import { db, initializeUserDefaults } from '../db.js';
import { hashPassword, verifyPassword, setSessionCookie, clearSessionCookie, requireAuth, type AuthedRequest } from '../auth.js';

export const authRouter = Router();

authRouter.get('/status', (req: AuthedRequest, res) => {
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  // Check if cookie is valid without failing
  const cookieHeader = req.headers.cookie;
  let user: { id: number; username: string } | null = null;
  if (cookieHeader && cookieHeader.includes('rc_session=')) {
    // Reuse requireAuth logic inline via a tiny helper or just let /me handle it
  }
  res.json({ hasUsers: userCount > 0, user });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

authRouter.post('/register', (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }
  const cleanUser = username.trim();
  if (cleanUser.length < 3 || password.length < 6) {
    res.status(400).json({ error: 'Username must be at least 3 chars and password at least 6 chars' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanUser);
  if (existing) {
    res.status(409).json({ error: 'Username already exists' });
    return;
  }

  const passwordHash = hashPassword(password);
  const result = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(cleanUser, passwordHash);
  const userId = Number(result.lastInsertRowid);
  initializeUserDefaults(userId);
  setSessionCookie(res, userId, cleanUser);
  res.status(201).json({ user: { id: userId, username: cleanUser } });
});

authRouter.post('/login', (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Username and password are required' });
    return;
  }
  const row = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?').get(username.trim()) as
    | { id: number; username: string; password_hash: string }
    | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Invalid username or password' });
    return;
  }
  initializeUserDefaults(row.id);
  setSessionCookie(res, row.id, row.username);
  res.json({ user: { id: row.id, username: row.username } });
});

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});
