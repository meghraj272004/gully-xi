import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { allowedOrigins } from './lib/env.js';
import { attachUser } from './middleware/auth.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { authRouter } from './routes/auth.routes.js';
import { seasonsRouter } from './routes/seasons.routes.js';
import { playersRouter } from './routes/players.routes.js';
import { matchesRouter } from './routes/matches.routes.js';
import { statsRouter } from './routes/stats.routes.js';
import { gameRouter } from './routes/game.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      // Allow frontend on another origin to render uploaded player photos
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(attachUser);

  // Serve uploaded player photos safely
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'gully-xi-api' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/seasons', seasonsRouter);
  app.use('/api/players', playersRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/game', gameRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Centralized error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({
        error: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 3 MB or smaller.' : err.message,
      });
      return;
    }

    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        res.status(409).json({ error: 'A record with that unique value already exists.' });
        return;
      }
      if (err.code === 'P2025') {
        res.status(404).json({ error: 'Record not found.' });
        return;
      }
      if (err.code === 'P2003') {
        res.status(400).json({ error: 'Referenced record does not exist.' });
        return;
      }
    }

    const message = err instanceof Error ? err.message : 'Something went wrong.';
    if (message.includes('Only JPEG, PNG, and WebP') || message.includes('not allowed by CORS')) {
      res.status(400).json({ error: message });
      return;
    }

    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
