import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  createMatchSchema,
  dbRoleToApiRole,
  updateMatchSchema,
  upsertPerformancesSchema,
} from '../schemas/index.js';
import { computeMatchScorecard } from '../lib/stats.js';

export const matchesRouter = Router();

matchesRouter.get('/', async (req, res, next) => {
  try {
    const seasonId = typeof req.query.seasonId === 'string' && req.query.seasonId !== 'all'
      ? req.query.seasonId
      : undefined;

    const matches = await prisma.match.findMany({
      where: seasonId ? { seasonId } : undefined,
      orderBy: { date: 'desc' },
      include: {
        season: { select: { id: true, name: true } },
        performances: {
          include: { player: true },
        },
      },
    });

    const formatted = matches.map((m) => {
      const scorecard = computeMatchScorecard(m.performances);
      return {
        id: m.id,
        seasonId: m.seasonId,
        seasonName: m.season.name,
        date: m.date.toISOString().slice(0, 10),
        venue: m.venue,
        opponent: m.opponent,
        result: m.result,
        opponentScore: m.opponentScore,
        oversLimit: m.oversLimit,
        detail: m.detail,
        ourScore: scorecard.ourScore,
        totalRuns: scorecard.totalRuns,
        totalWicketsLost: scorecard.totalWicketsLost,
        playerOfMatch: scorecard.playerOfMatch,
        performancesCount: m.performances.length,
      };
    });

    res.json({ matches: formatted });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id', async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      include: {
        season: { select: { id: true, name: true } },
        performances: {
          include: { player: true },
        },
      },
    });

    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const scorecard = computeMatchScorecard(match.performances);
    res.json({
      match: {
        id: match.id,
        seasonId: match.seasonId,
        seasonName: match.season.name,
        date: match.date.toISOString().slice(0, 10),
        venue: match.venue,
        opponent: match.opponent,
        result: match.result,
        opponentScore: match.opponentScore,
        oversLimit: match.oversLimit,
        detail: match.detail,
        ourScore: scorecard.ourScore,
        playerOfMatch: scorecard.playerOfMatch,
        performances: scorecard.performances.map((p) => ({
          id: p.id,
          playerId: p.playerId,
          playerName: p.player.name,
          playerRole: dbRoleToApiRole(p.player.role),
          runs: p.runs,
          balls: p.balls,
          fours: p.fours,
          sixes: p.sixes,
          strikeRate: p.strikeRate,
          wickets: p.wickets,
          overs: p.overs,
          runsConceded: p.runsConceded,
          economy: p.economy,
          catches: p.catches,
          out: p.out,
          heroPoints: p.heroPoints,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/', requireAdmin, validateBody(createMatchSchema), async (req, res, next) => {
  try {
    const { seasonId, date, venue, opponent, result, opponentScore, oversLimit, detail, performances } = req.body;

    const created = await prisma.$transaction(async (tx) => {
      const match = await tx.match.create({
        data: {
          seasonId,
          date: new Date(`${date}T00:00:00Z`),
          venue,
          opponent,
          result,
          opponentScore: opponentScore || null,
          oversLimit: oversLimit ?? null,
          detail: detail || null,
        },
      });

      if (Array.isArray(performances) && performances.length > 0) {
        await tx.performance.createMany({
          data: performances.map((p) => ({
            matchId: match.id,
            playerId: p.playerId,
            runs: p.runs,
            balls: p.balls,
            fours: p.fours,
            sixes: p.sixes,
            wickets: p.wickets,
            overs: p.overs,
            runsConceded: p.runsConceded,
            catches: p.catches,
            out: p.out,
          })),
        });
      }

      return match;
    });

    res.status(201).json({
      match: {
        ...created,
        date: created.date.toISOString().slice(0, 10),
      },
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.patch('/:id', requireAdmin, validateBody(updateMatchSchema), async (req, res, next) => {
  try {
    const data: Record<string, unknown> = {};
    if (req.body.seasonId !== undefined) data.seasonId = req.body.seasonId;
    if (req.body.date !== undefined) data.date = new Date(`${req.body.date}T00:00:00Z`);
    if (req.body.venue !== undefined) data.venue = req.body.venue;
    if (req.body.opponent !== undefined) data.opponent = req.body.opponent;
    if (req.body.result !== undefined) data.result = req.body.result;
    if (req.body.opponentScore !== undefined) data.opponentScore = req.body.opponentScore || null;
    if (req.body.oversLimit !== undefined) data.oversLimit = req.body.oversLimit ?? null;
    if (req.body.detail !== undefined) data.detail = req.body.detail || null;

    const updated = await prisma.match.update({
      where: { id: req.params.id },
      data,
    });

    res.json({
      match: {
        ...updated,
        date: updated.date.toISOString().slice(0, 10),
      },
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.put(
  '/:id/performances',
  requireAdmin,
  validateBody(upsertPerformancesSchema),
  async (req, res, next) => {
    try {
      const matchId = req.params.id;
      const existing = await prisma.match.findUnique({ where: { id: matchId } });
      if (!existing) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }

      const rows = req.body.performances as Array<{
        playerId: string;
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        wickets: number;
        overs: number;
        runsConceded: number;
        catches: number;
        out: boolean;
      }>;

      await prisma.$transaction(async (tx) => {
        for (const p of rows) {
          await tx.performance.upsert({
            where: { matchId_playerId: { matchId, playerId: p.playerId } },
            update: {
              runs: p.runs,
              balls: p.balls,
              fours: p.fours,
              sixes: p.sixes,
              wickets: p.wickets,
              overs: p.overs,
              runsConceded: p.runsConceded,
              catches: p.catches,
              out: p.out,
            },
            create: {
              matchId,
              playerId: p.playerId,
              runs: p.runs,
              balls: p.balls,
              fours: p.fours,
              sixes: p.sixes,
              wickets: p.wickets,
              overs: p.overs,
              runsConceded: p.runsConceded,
              catches: p.catches,
              out: p.out,
            },
          });
        }
      });

      res.json({ ok: true, saved: rows.length });
    } catch (err) {
      next(err);
    }
  },
);

matchesRouter.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    await prisma.match.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
