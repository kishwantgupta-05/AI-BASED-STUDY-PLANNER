import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from './server/app.ts';
import { disconnectDatabase } from './server/config/database.ts';
import { getPort, isProduction } from './server/config/env.ts';
import { logger } from './server/middleware/requestLogger.ts';
import { startReminderScheduler, stopReminderScheduler } from './server/utils/scheduler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = createApp();

  if (!isProduction()) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = getPort();
  const server = app.listen(port, '0.0.0.0', () => {
    logger.info({ port }, `StudyFlow server listening on http://0.0.0.0:${port}`);
    startReminderScheduler();
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down StudyFlow server...');
    stopReminderScheduler();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => {
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error({ err }, 'Failed to start StudyFlow server');
  process.exit(1);
});
