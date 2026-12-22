import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { uploadPlayerPhoto, UPLOADS_DIR } from '../middleware/upload.js';
import {
  apiRoleToDbRole,
  createPlayerSchema,
  dbRoleToApiRole,
  updatePlayerSchema,
} from '../schemas/index.js';
import { buildPlayerLeaderboard, buildPlayerMatchSeries } from '../lib/stats.js';

export const playersRouter = Router();

function formatPlayer(p: {
  id: string;
  name: string;
  nickname: string | null;
  role: 'batter' | 'bowler' | 'all_rounder';
  photoUrl: string | null;
  active: boolean;
}) {
  return {
    id: p.id,
    name: p.name,
    nickname: p.nickname,
    role: dbRoleToApiRole(p.role),
    photoUrl: p.photoUrl,
    active: p.active,
  };
}

playersRouter.get('/', async (req, res, next) => {
  try {
    const seasonId = typeof req.query.seasonId === 'string' && req.query.seasonId !== 'all'
      ? req.query.seasonId
      : undefined;
    const includeInactive = req.query.includeInactive === 'true';

    const players = await prisma.player.findMany({
      where: includeInactive ? undefined : { active: true },
      orderBy: { createdAt: 'asc' },
    });

    const performances = await prisma.performance.findMany({
      where: seasonId ? { match: { seasonId } } : undefined,
    });

    const stats = buildPlayerLeaderboard(players, performances);
    res.json({
      players: stats.map((entry) => ({
        ...entry,
        role: dbRoleToApiRole(entry.role),
      })),
    });
  } catch (err) {
    next(err);
  }
});

playersRouter.get('/:id', async (req, res, next) => {
  try {
    const seasonId = typeof req.query.seasonId === 'string' && req.query.seasonId !== 'all'
      ? req.query.seasonId
      : undefined;

    const player = await prisma.player.findUnique({ where: { id: req.params.id } });
    if (!player) {
      res.status(404).json({ error: 'Player not found.' });
      return;
    }

    const lines = await prisma.performance.findMany({
      where: {
        playerId: player.id,
        ...(seasonId ? { match: { seasonId } } : {}),
      },
      include: { match: true },
    });

    const [stats] = buildPlayerLeaderboard([player], lines);
    const matchHistory = buildPlayerMatchSeries(lines);

    res.json({
      player: {
        ...stats,
        role: dbRoleToApiRole(player.role),
      },
      matchHistory,
    });
  } catch (err) {
    next(err);
  }
});

playersRouter.post('/', requireAdmin, validateBody(createPlayerSchema), async (req, res, next) => {
  try {
    const created = await prisma.player.create({
      data: {
        name: req.body.name,
        nickname: req.body.nickname || null,
        role: apiRoleToDbRole(req.body.role),
        active: req.body.active ?? true,
      },
    });
    res.status(201).json({ player: formatPlayer(created) });
  } catch (err) {
    next(err);
  }
});

playersRouter.patch('/:id', requireAdmin, validateBody(updatePlayerSchema), async (req, res, next) => {
  try {
    const data: {
      name?: string;
      nickname?: string | null;
      role?: 'batter' | 'bowler' | 'all_rounder';
      active?: boolean;
    } = {};

    if (req.body.name !== undefined) data.name = req.body.name;
    if (req.body.nickname !== undefined) data.nickname = req.body.nickname || null;
    if (req.body.role !== undefined) data.role = apiRoleToDbRole(req.body.role);
    if (req.body.active !== undefined) data.active = req.body.active;

    const updated = await prisma.player.update({
      where: { id: req.params.id },
      data,
    });
    res.json({ player: formatPlayer(updated) });
  } catch (err) {
    next(err);
  }
});

playersRouter.post('/:id/photo', requireAdmin, uploadPlayerPhoto.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please select an image file to upload.' });
      return;
    }

    const existing = await prisma.player.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      await fs.unlink(req.file.path).catch(() => undefined);
      res.status(404).json({ error: 'Player not found.' });
      return;
    }

    const photoUrl = `/uploads/${req.file.filename}`;
    const updated = await prisma.player.update({
      where: { id: existing.id },
      data: { photoUrl },
    });

    // Clean up previous uploaded photo safely inside UPLOADS_DIR
    if (existing.photoUrl && existing.photoUrl.startsWith('/uploads/')) {
      const oldFile = path.basename(existing.photoUrl);
      await fs.unlink(path.join(UPLOADS_DIR, oldFile)).catch(() => undefined);
    }

    res.json({ player: formatPlayer(updated) });
  } catch (err) {
    next(err);
  }
});

playersRouter.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const deleted = await prisma.player.delete({ where: { id: req.params.id } });
    if (deleted.photoUrl && deleted.photoUrl.startsWith('/uploads/')) {
      const oldFile = path.basename(deleted.photoUrl);
      await fs.unlink(path.join(UPLOADS_DIR, oldFile)).catch(() => undefined);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
