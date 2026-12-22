import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// Set env vars before importing app
beforeAll(() => {
  process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/gully_xi_test';
  process.env.JWT_SECRET = 'super-secret-test-key-at-least-32-chars-long';
  process.env.NODE_ENV = 'test';
  process.env.CLIENT_URL = 'http://localhost:5173';
});

// Mock Prisma so permission tests run fast without needing a live database
vi.mock('../lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    player: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
    season: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    match: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    performance: { findMany: vi.fn().mockResolvedValue([]) },
    gameScore: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn() },
  },
}));

describe('admin permissions and public viewer access', () => {
  it('allows viewers to read stats, players, seasons, and matches without logging in', async () => {
    const { createApp } = await import('../app.js');
    const app = createApp();

    const [health, overview, players, seasons, matches] = await Promise.all([
      request(app).get('/api/health'),
      request(app).get('/api/stats/overview'),
      request(app).get('/api/players'),
      request(app).get('/api/seasons'),
      request(app).get('/api/matches'),
    ]);

    expect(health.status).toBe(200);
    expect(overview.status).toBe(200);
    expect(players.status).toBe(200);
    expect(seasons.status).toBe(200);
    expect(matches.status).toBe(200);
  });

  it('blocks unauthenticated requests on every write endpoint with 401', async () => {
    const { createApp } = await import('../app.js');
    const app = createApp();

    const checks = await Promise.all([
      request(app).post('/api/players').send({ name: 'Test', role: 'batter' }),
      request(app).patch('/api/players/p1').send({ name: 'Updated' }),
      request(app).delete('/api/players/p1'),
      request(app).post('/api/players/p1/photo'),
      request(app).post('/api/seasons').send({ name: 'Season 2027', startDate: '2027-01-01' }),
      request(app).post('/api/matches').send({
        seasonId: 's1',
        date: '2026-06-20',
        venue: 'Street',
        opponent: 'Rivals',
        result: 'Won',
      }),
      request(app).put('/api/matches/m1/performances').send({ performances: [] }),
      request(app).delete('/api/matches/m1'),
    ]);

    for (const res of checks) {
      expect(res.status).toBe(401);
    }
  });

  it('blocks logged-in viewer role on admin write endpoints with 403', async () => {
    const { createApp } = await import('../app.js');
    const { AUTH_COOKIE_NAME, signAuthToken } = await import('../lib/auth.js');
    const app = createApp();

    const viewerToken = signAuthToken({
      sub: 'viewer-1',
      email: 'viewer@gullyxi.local',
      role: 'viewer',
    });

    const res = await request(app)
      .post('/api/players')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${viewerToken}`)
      .send({ name: 'Sneaky', role: 'batter' });

    expect(res.status).toBe(403);
  });

  it('allows logged-in admin role past the permission guard and validates input with Zod', async () => {
    const { createApp } = await import('../app.js');
    const { AUTH_COOKIE_NAME, signAuthToken } = await import('../lib/auth.js');
    const app = createApp();

    const adminToken = signAuthToken({
      sub: 'admin-1',
      email: 'captain@gullyxi.local',
      role: 'admin',
    });

    // Invalid overs (2.6) should be rejected by Zod with 400
    const badOvers = await request(app)
      .post('/api/matches')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${adminToken}`)
      .send({
        seasonId: 's1',
        date: '2026-06-20',
        venue: 'Megharaj Lane',
        opponent: 'Rivals',
        result: 'Won',
        performances: [{ playerId: 'p1', runs: 10, balls: 5, overs: 2.6 }],
      });

    expect(badOvers.status).toBe(400);
    expect(badOvers.body.error).toMatch(/cricket format/i);

    // Valid payload passes guard and Zod
    const { prisma } = await import('../lib/prisma.js');
    vi.mocked(prisma.player.create).mockResolvedValueOnce({
      id: 'new-p1',
      name: 'Raja',
      nickname: 'Finisher',
      role: 'all_rounder',
      photoUrl: null,
      active: true,
      createdAt: new Date(),
    });

    const created = await request(app)
      .post('/api/players')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${adminToken}`)
      .send({ name: 'Raja', nickname: 'Finisher', role: 'all-rounder' });

    expect(created.status).toBe(201);
    expect(created.body.player.role).toBe('all-rounder');
  });

  it('allows anyone to play the mini-game leaderboard and rejects impossible scores', async () => {
    const { createApp } = await import('../app.js');
    const app = createApp();

    const board = await request(app).get('/api/game/leaderboard');
    expect(board.status).toBe(200);

    // Impossible score: 50 runs off 1 ball
    const impossible = await request(app)
      .post('/api/game/scores')
      .send({ playerName: 'Cheater', runs: 50, balls: 1, fours: 0, sixes: 0 });
    expect(impossible.status).toBe(400);

    const { prisma } = await import('../lib/prisma.js');
    vi.mocked(prisma.gameScore.create).mockResolvedValueOnce({
      id: 'gs-1',
      playerName: 'Megharaj',
      runs: 34,
      balls: 12,
      fours: 4,
      sixes: 2,
      createdAt: new Date(),
    });

    const ok = await request(app)
      .post('/api/game/scores')
      .send({ playerName: 'Megharaj', runs: 34, balls: 12, fours: 4, sixes: 2 });
    expect(ok.status).toBe(201);
    expect(ok.body.score.playerName).toBe('Megharaj');
  });
});
