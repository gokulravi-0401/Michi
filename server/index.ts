import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { authRouter } from './routes/auth.js';
import { tasksRouter } from './routes/tasks.js';
import { settingsRouter } from './routes/settings.js';
import { analyticsRouter } from './routes/analytics.js';
import { roadmapRouter } from './routes/roadmap.js';
import { plansRouter } from './routes/plans.js';
import { mextRouter } from './routes/mext.js';
import { japaneseRouter } from './routes/japanese.js';

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/roadmap', roadmapRouter);
app.use('/api/plans', plansRouter);
app.use('/api/mext', mextRouter);
app.use('/api/japanese', japaneseRouter);

// Serve built frontend in production
const distDir = process.env.MICHI_DIST_DIR
  ? path.resolve(process.env.MICHI_DIST_DIR)
  : path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

export function startServer(port = PORT): Promise<number> {
  return new Promise((resolve) => {
    const server = app.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      console.log(`Michi server running on http://127.0.0.1:${actualPort}`);
      resolve(actualPort);
    });
  });
}

if (!process.env.MICHI_ELECTRON) {
  startServer(PORT);
}
