import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createSeasonSchema, updateSeasonSchema } from '../schemas/index.js';

export const seasonsRouter = Router();

function formatSeason(s: { id: string; name: string; startDate: Date; endDate: Date | null; _count?: { matches: number } }) {
  return {
    id: s.id,
    name: s.name,
    startDate: s.startDate.toISOString().slice(0, 10),
    endDate: s.endDate ? s.endDate.toISOString().slice(0, 10) : null,
    matchCount: s._count?.matches ?? 0,
  };
}

seasonsRouter.get('/', async (_req, res, next) => {
  try {
    const seasons = await prisma.season.findMany({
      orderBy: { startDate: 'desc' },
      include: { _count: { select: { matches: true } } },
    });
    res.json({ seasons: seasons.map(formatSeason) });
  } catch (err) {
    next(err);
  }
});

seasonsRouter.post('/', requireAdmin, validateBody(createSeasonSchema), async (req, res, next) => {
  try {
    const created = await prisma.season.create({
      data: {
        name: req.body.name,
        startDate: new Date(`${req.body.startDate}T00:00:00Z`),
        endDate: req.body.endDate ? new Date(`${req.body.endDate}T00:00:00Z`) : null,
      },
      include: { _count: { select: { matches: true } } },
    });
    res.status(201).json({ season: formatSeason(created) });
  } catch (err) {
    next(err);
  }
});

seasonsRouter.patch('/:id', requireAdmin, validateBody(updateSeasonSchema), async (req, res, next) => {
  try {
    const data: { name?: string; startDate?: Date; endDate?: Date | null } = {};
    if (req.body.name !== undefined) data.name = req.body.name;
    if (req.body.startDate !== undefined) data.startDate = new Date(`${req.body.startDate}T00:00:00Z`);
    if (req.body.endDate !== undefined) {
      data.endDate = req.body.endDate ? new Date(`${req.body.endDate}T00:00:00Z`) : null;
    }

    const updated = await prisma.season.update({
      where: { id: req.params.id },
      data,
      include: { _count: { select: { matches: true } } },
    });
    res.json({ season: formatSeason(updated) });
  } catch (err) {
    next(err);
  }
});

seasonsRouter.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await prisma.season.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
