import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { roundTo } from '../lib/stats.js';
import { validateBody } from '../middleware/validate.js';
import { gameScoreRateLimiter } from '../middleware/rateLimit.js';
import { createGameScoreSchema } from '../schemas/index.js';

export const gameRouter = Router();

function formatGameScore(row: {
  id: string;
  playerName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  createdAt: Date;
}) {
  return {
    id: row.id,
    playerName: row.playerName,
    runs: row.runs,
    balls: row.balls,
    fours: row.fours,
    sixes: row.sixes,
    strikeRate: row.balls > 0 ? roundTo((row.runs / row.balls) * 100, 1) : 0,
    createdAt: row.createdAt.toISOString(),
  };
}

gameRouter.get('/leaderboard', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const rows = await prisma.gameScore.findMany({
      orderBy: [{ runs: 'desc' }, { balls: 'asc' }, { createdAt: 'asc' }],
      take: limit,
    });
    res.json({ leaderboard: rows.map(formatGameScore) });
  } catch (err) {
    next(err);
  }
});

gameRouter.post('/scores', gameScoreRateLimiter, validateBody(createGameScoreSchema), async (req, res, next) => {
  try {
    const created = await prisma.gameScore.create({
      data: {
        playerName: req.body.playerName,
        runs: req.body.runs,
        balls: req.body.balls,
        fours: req.body.fours,
        sixes: req.body.sixes,
      },
    });
    res.status(201).json({ score: formatGameScore(created) });
  } catch (err) {
    next(err);
  }
});
