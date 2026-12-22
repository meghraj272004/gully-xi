import { describe, expect, it } from 'vitest';
import {
  ballsToOvers,
  buildPlayerLeaderboard,
  calculateHeroPoints,
  computeMatchScorecard,
  computePlayerStats,
  computeSeasonSummary,
  isValidCricketOvers,
  oversToBalls,
  pickSeasonHero,
  rankByRuns,
  rankByWickets,
  type PerformanceInput,
  type PlayerMeta,
} from '../lib/stats.js';

describe('cricket overs conversion', () => {
  it('converts cricket overs notation to legal balls accurately', () => {
    expect(oversToBalls(0)).toBe(0);
    expect(oversToBalls(3)).toBe(18);
    expect(oversToBalls(3.2)).toBe(20);
    expect(oversToBalls('2.5')).toBe(17);
  });

  it('rejects invalid balls digit above 5', () => {
    expect(() => oversToBalls(2.6)).toThrow();
    expect(isValidCricketOvers(2.6)).toBe(false);
    expect(isValidCricketOvers(2.25)).toBe(false);
    expect(isValidCricketOvers(2.5)).toBe(true);
  });

  it('converts legal balls back to cricket overs notation', () => {
    expect(ballsToOvers(0)).toBe(0);
    expect(ballsToOvers(18)).toBe(3);
    expect(ballsToOvers(20)).toBe(3.2);
    expect(ballsToOvers(17)).toBe(2.5);
  });
});

describe('computePlayerStats', () => {
  it('computes totals, batting average, strike rate, economy, and hero points dynamically', () => {
    const performances: PerformanceInput[] = [
      {
        matchId: 'm1',
        playerId: 'p1',
        runs: 50,
        balls: 25,
        fours: 5,
        sixes: 2,
        wickets: 2,
        overs: 2.3, // 15 balls = 2.5 decimal overs
        runsConceded: 15,
        catches: 1,
        out: true,
      },
      {
        matchId: 'm2',
        playerId: 'p1',
        runs: 30,
        balls: 25,
        fours: 3,
        sixes: 1,
        wickets: 1,
        overs: 1.3, // 9 balls -> total 24 balls = 4.0 overs
        runsConceded: 9,
        catches: 2,
        out: false,
      },
    ];

    const stats = computePlayerStats(performances);
    expect(stats.matches).toBe(2);
    expect(stats.runs).toBe(80);
    expect(stats.balls).toBe(50);
    expect(stats.fours).toBe(8);
    expect(stats.sixes).toBe(3);
    expect(stats.timesOut).toBe(1);
    expect(stats.average).toBe(80); // 80 / 1 dismissal
    expect(stats.strikeRate).toBe(160); // (80 / 50) * 100
    expect(stats.wickets).toBe(3);
    expect(stats.ballsBowled).toBe(24);
    expect(stats.oversBowled).toBe(4);
    expect(stats.runsConceded).toBe(24);
    expect(stats.economy).toBe(6); // 24 runs / 4.0 overs
    expect(stats.bowlingAverage).toBe(8); // 24 / 3
    expect(stats.catches).toBe(3);
    expect(stats.halfCenturies).toBe(1);
    // 80 + 20*3 + 10*3 = 80 + 60 + 30 = 170
    expect(stats.heroPoints).toBe(170);
  });

  it('handles zero dismissals and zero balls without dividing by zero', () => {
    const stats = computePlayerStats([
      {
        matchId: 'm1',
        playerId: 'p1',
        runs: 15,
        balls: 0,
        fours: 0,
        sixes: 0,
        wickets: 0,
        overs: 0,
        runsConceded: 0,
        catches: 1,
        out: false,
      },
    ]);

    expect(stats.average).toBeNull();
    expect(stats.bowlingAverage).toBeNull();
    expect(stats.strikeRate).toBe(0);
    expect(stats.economy).toBe(0);
    expect(stats.heroPoints).toBe(25);
  });
});

describe('leaderboards, hero formula, and scorecard', () => {
  const players: PlayerMeta[] = [
    { id: 'arjun', name: 'Arjun', nickname: null, role: 'batter', photoUrl: null, active: true },
    { id: 'kabir', name: 'Kabir', nickname: null, role: 'bowler', photoUrl: null, active: true },
  ];

  const perfs: PerformanceInput[] = [
    {
      matchId: 'm1',
      playerId: 'arjun',
      runs: 60,
      balls: 30,
      fours: 6,
      sixes: 3,
      wickets: 0,
      overs: 0,
      runsConceded: 0,
      catches: 0,
      out: true,
    },
    {
      matchId: 'm1',
      playerId: 'kabir',
      runs: 10,
      balls: 10,
      fours: 1,
      sixes: 0,
      wickets: 3,
      overs: 3,
      runsConceded: 15,
      catches: 1,
      out: false,
    },
  ];

  it('computes Season Hero using runs + 20*wickets + 10*catches', () => {
    expect(calculateHeroPoints(60, 0, 0)).toBe(60);
    expect(calculateHeroPoints(10, 3, 1)).toBe(80); // Kabir beats Arjun via wickets + catch

    const board = buildPlayerLeaderboard(players, perfs);
    expect(rankByRuns(board)[0].id).toBe('arjun');
    expect(rankByWickets(board)[0].id).toBe('kabir');
    expect(pickSeasonHero(board)?.id).toBe('kabir');
  });

  it('computes season summary and match score from performances', () => {
    const names = new Map(players.map((p) => [p.id, p.name]));
    const summary = computeSeasonSummary([{ id: 'm1', result: 'Won' }], perfs, names);
    expect(summary.matchesPlayed).toBe(1);
    expect(summary.wins).toBe(1);
    expect(summary.totalRuns).toBe(70);
    expect(summary.totalWickets).toBe(3);
    expect(summary.highestScore).toBe(60);
    expect(summary.highestScorePlayer).toBe('Arjun');

    const scorecard = computeMatchScorecard(
      perfs.map((p) => ({ ...p, player: players.find((pl) => pl.id === p.playerId)! })),
    );
    expect(scorecard.ourScore).toBe('70/1');
    expect(scorecard.playerOfMatch?.playerId).toBe('kabir');
  });
});
