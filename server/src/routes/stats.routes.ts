import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import {
  buildPlayerLeaderboard,
  buildPlayerMatchSeries,
  computeSeasonSummary,
  pickSeasonHero,
  rankByRuns,
  rankByWickets,
} from '../lib/stats.js';
import { dbRoleToApiRole } from '../schemas/index.js';

export const statsRouter = Router();

function parseSeasonId(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 && value !== 'all' ? value : undefined;
}

statsRouter.get('/overview', async (req, res, next) => {
  try {
    const seasonId = parseSeasonId(req.query.seasonId);

    const [players, matches, performances] = await Promise.all([
      prisma.player.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' } }),
      prisma.match.findMany({
        where: seasonId ? { seasonId } : undefined,
        select: { id: true, result: true },
      }),
      prisma.performance.findMany({
        where: seasonId ? { match: { seasonId } } : undefined,
      }),
    ]);

    const playerNames = new Map(players.map((p) => [p.id, p.name]));
    const summary = computeSeasonSummary(matches, performances, playerNames);
    const board = buildPlayerLeaderboard(players, performances).map((e) => ({
      ...e,
      role: dbRoleToApiRole(e.role),
    }));
    const rawBoard = buildPlayerLeaderboard(players, performances);
    const heroRaw = pickSeasonHero(rawBoard);

    res.json({
      summary,
      players: board,
      leaderboards: {
        batting: rankByRuns(rawBoard, 5).map((e) => ({ ...e, role: dbRoleToApiRole(e.role) })),
        bowling: rankByWickets(rawBoard, 5).map((e) => ({ ...e, role: dbRoleToApiRole(e.role) })),
      },
      hero: heroRaw ? { ...heroRaw, role: dbRoleToApiRole(heroRaw.role) } : null,
    });
  } catch (err) {
    next(err);
  }
});

statsRouter.get('/summary', async (req, res, next) => {
  try {
    const seasonId = parseSeasonId(req.query.seasonId);
    const [players, matches, performances] = await Promise.all([
      prisma.player.findMany({ select: { id: true, name: true } }),
      prisma.match.findMany({
        where: seasonId ? { seasonId } : undefined,
        select: { id: true, result: true },
      }),
      prisma.performance.findMany({
        where: seasonId ? { match: { seasonId } } : undefined,
      }),
    ]);
    const playerNames = new Map(players.map((p) => [p.id, p.name]));
    res.json({ summary: computeSeasonSummary(matches, performances, playerNames) });
  } catch (err) {
    next(err);
  }
});

statsRouter.get('/leaderboards', async (req, res, next) => {
  try {
    const seasonId = parseSeasonId(req.query.seasonId);
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50);

    const [players, performances] = await Promise.all([
      prisma.player.findMany({ where: { active: true } }),
      prisma.performance.findMany({
        where: seasonId ? { match: { seasonId } } : undefined,
      }),
    ]);

    const board = buildPlayerLeaderboard(players, performances);
    res.json({
      batting: rankByRuns(board, limit).map((e) => ({ ...e, role: dbRoleToApiRole(e.role) })),
      bowling: rankByWickets(board, limit).map((e) => ({ ...e, role: dbRoleToApiRole(e.role) })),
    });
  } catch (err) {
    next(err);
  }
});

statsRouter.get('/hero', async (req, res, next) => {
  try {
    const seasonId = parseSeasonId(req.query.seasonId);
    const [players, performances] = await Promise.all([
      prisma.player.findMany({ where: { active: true } }),
      prisma.performance.findMany({
        where: seasonId ? { match: { seasonId } } : undefined,
      }),
    ]);
    const hero = pickSeasonHero(buildPlayerLeaderboard(players, performances));
    res.json({ hero: hero ? { ...hero, role: dbRoleToApiRole(hero.role) } : null });
  } catch (err) {
    next(err);
  }
});

statsRouter.get('/players/:id', async (req, res, next) => {
  try {
    const seasonId = parseSeasonId(req.query.seasonId);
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

    const [entry] = buildPlayerLeaderboard([player], lines);
    res.json({
      player: { ...entry, role: dbRoleToApiRole(player.role) },
      matchHistory: buildPlayerMatchSeries(lines),
    });
  } catch (err) {
    next(err);
  }
});
