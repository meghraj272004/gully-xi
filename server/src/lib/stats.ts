export type PerformanceInput = {
  matchId: string;
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  wickets: number;
  overs: number | string | { toNumber(): number };
  runsConceded: number;
  catches: number;
  out: boolean;
};

export type PlayerMeta = {
  id: string;
  name: string;
  nickname: string | null;
  role: 'batter' | 'bowler' | 'all_rounder';
  photoUrl: string | null;
  active: boolean;
};

export type ComputedPlayerStats = {
  matches: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highestScore: number;
  highestScoreNotOut: boolean;
  timesOut: number;
  average: number | null;
  strikeRate: number;
  wickets: number;
  oversBowled: number;
  ballsBowled: number;
  runsConceded: number;
  bowlingAverage: number | null;
  economy: number;
  catches: number;
  heroPoints: number;
  halfCenturies: number;
  centuries: number;
};

export type LeaderboardEntry = PlayerMeta & ComputedPlayerStats;

export type SeasonSummaryStats = {
  matchesPlayed: number;
  wins: number;
  losses: number;
  totalRuns: number;
  totalWickets: number;
  totalCatches: number;
  highestScore: number;
  highestScorePlayer: string | null;
};

export type MatchLineInput = PerformanceInput & {
  match: {
    id: string;
    date: Date;
    opponent: string;
    venue: string;
    result: string;
    seasonId: string;
  };
};

export type PlayerMatchPoint = {
  matchId: string;
  date: string;
  opponent: string;
  venue: string;
  result: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  wickets: number;
  overs: number;
  runsConceded: number;
  economy: number;
  catches: number;
  out: boolean;
  heroPoints: number;
};

export function toNumber(value: number | string | { toNumber(): number }): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  return value.toNumber();
}

export function roundTo(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Converts cricket overs notation (e.g. 3.2 = 3 overs + 2 balls) to total legal balls.
 */
export function oversToBalls(overs: number | string | { toNumber(): number }): number {
  const raw = toNumber(overs);
  if (!Number.isFinite(raw) || raw < 0) return 0;
  const wholeOvers = Math.floor(raw + 1e-9);
  const ballsPart = Math.round((raw - wholeOvers) * 10);
  if (ballsPart > 5) {
    throw new Error(`Invalid cricket overs value "${raw}". Balls digit must be between 0 and 5.`);
  }
  return wholeOvers * 6 + ballsPart;
}

/**
 * Converts total legal balls back to cricket overs notation (e.g. 20 balls -> 3.2).
 */
export function ballsToOvers(balls: number): number {
  if (balls <= 0) return 0;
  const wholeOvers = Math.floor(balls / 6);
  const remainingBalls = balls % 6;
  return Number(`${wholeOvers}.${remainingBalls}`);
}

export function isValidCricketOvers(overs: number): boolean {
  if (!Number.isFinite(overs) || overs < 0 || overs > 50) return false;
  const scaled = Math.round(overs * 10);
  // Reject more than 1 decimal place (e.g. 2.25)
  if (Math.abs(overs * 10 - scaled) > 1e-6) return false;
  const ballsPart = scaled % 10;
  return ballsPart >= 0 && ballsPart <= 5;
}

/**
 * Season's Hero formula: runs + 20 * wickets + 10 * catches
 */
export function calculateHeroPoints(runs: number, wickets: number, catches: number): number {
  return runs + 20 * wickets + 10 * catches;
}

export function computePlayerStats(performances: PerformanceInput[]): ComputedPlayerStats {
  let runs = 0;
  let balls = 0;
  let fours = 0;
  let sixes = 0;
  let timesOut = 0;
  let wickets = 0;
  let ballsBowled = 0;
  let runsConceded = 0;
  let catches = 0;
  let highestScore = 0;
  let highestScoreNotOut = false;
  let halfCenturies = 0;
  let centuries = 0;

  for (const p of performances) {
    runs += p.runs;
    balls += p.balls;
    fours += p.fours;
    sixes += p.sixes;
    if (p.out) timesOut += 1;
    wickets += p.wickets;
    ballsBowled += oversToBalls(p.overs);
    runsConceded += p.runsConceded;
    catches += p.catches;

    if (p.runs > highestScore || (p.runs === highestScore && !p.out && highestScoreNotOut === false && p.runs > 0)) {
      highestScore = p.runs;
      highestScoreNotOut = !p.out;
    }
    if (p.runs >= 100) {
      centuries += 1;
    } else if (p.runs >= 50) {
      halfCenturies += 1;
    }
  }

  const average = timesOut > 0 ? roundTo(runs / timesOut, 1) : null;
  const strikeRate = balls > 0 ? roundTo((runs / balls) * 100, 1) : 0;
  const bowlingAverage = wickets > 0 ? roundTo(runsConceded / wickets, 1) : null;
  const economy = ballsBowled > 0 ? roundTo(runsConceded / (ballsBowled / 6), 1) : 0;
  const heroPoints = calculateHeroPoints(runs, wickets, catches);

  return {
    matches: performances.length,
    runs,
    balls,
    fours,
    sixes,
    highestScore,
    highestScoreNotOut,
    timesOut,
    average,
    strikeRate,
    wickets,
    oversBowled: ballsToOvers(ballsBowled),
    ballsBowled,
    runsConceded,
    bowlingAverage,
    economy,
    catches,
    heroPoints,
    halfCenturies,
    centuries,
  };
}

export function buildPlayerLeaderboard(
  players: PlayerMeta[],
  performances: PerformanceInput[],
): LeaderboardEntry[] {
  const byPlayer = new Map<string, PerformanceInput[]>();
  for (const perf of performances) {
    const list = byPlayer.get(perf.playerId) ?? [];
    list.push(perf);
    byPlayer.set(perf.playerId, list);
  }

  return players.map((player) => ({
    ...player,
    ...computePlayerStats(byPlayer.get(player.id) ?? []),
  }));
}

export function rankByRuns(entries: LeaderboardEntry[], limit?: number): LeaderboardEntry[] {
  const sorted = [...entries].sort(
    (a, b) =>
      b.runs - a.runs ||
      b.strikeRate - a.strikeRate ||
      a.name.localeCompare(b.name),
  );
  return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
}

export function rankByWickets(entries: LeaderboardEntry[], limit?: number): LeaderboardEntry[] {
  const sorted = [...entries].sort(
    (a, b) =>
      b.wickets - a.wickets ||
      (a.economy || Number.POSITIVE_INFINITY) - (b.economy || Number.POSITIVE_INFINITY) ||
      a.name.localeCompare(b.name),
  );
  return typeof limit === 'number' ? sorted.slice(0, limit) : sorted;
}

export function pickSeasonHero(entries: LeaderboardEntry[]): LeaderboardEntry | null {
  if (!entries.length) return null;
  const sorted = [...entries].sort(
    (a, b) =>
      b.heroPoints - a.heroPoints ||
      b.runs - a.runs ||
      b.wickets - a.wickets ||
      a.name.localeCompare(b.name),
  );
  return sorted[0] ?? null;
}

export function computeSeasonSummary(
  matches: Array<{ id: string; result: string }>,
  performances: PerformanceInput[],
  playerNames: Map<string, string>,
): SeasonSummaryStats {
  let totalRuns = 0;
  let totalWickets = 0;
  let totalCatches = 0;
  let highestScore = 0;
  let highestScorePlayer: string | null = null;

  for (const p of performances) {
    totalRuns += p.runs;
    totalWickets += p.wickets;
    totalCatches += p.catches;
    if (p.runs > highestScore) {
      highestScore = p.runs;
      highestScorePlayer = playerNames.get(p.playerId) ?? null;
    }
  }

  let wins = 0;
  let losses = 0;
  for (const m of matches) {
    if (m.result === 'Won') wins += 1;
    else if (m.result === 'Lost') losses += 1;
  }

  return {
    matchesPlayed: matches.length,
    wins,
    losses,
    totalRuns,
    totalWickets,
    totalCatches,
    highestScore,
    highestScorePlayer,
  };
}

export function computeMatchScorecard<T extends PerformanceInput & { player: PlayerMeta }>(
  performances: T[],
) {
  let totalRuns = 0;
  let totalWicketsLost = 0;
  let maxBallsFaced = 0;

  for (const p of performances) {
    totalRuns += p.runs;
    if (p.out) totalWicketsLost += 1;
    maxBallsFaced += p.balls;
  }

  const ourScore = performances.length > 0 ? `${totalRuns}/${totalWicketsLost}` : '—';

  // Pick player of the match using the same hero points formula
  const ranked = [...performances]
    .map((p) => ({
      ...p,
      overs: toNumber(p.overs),
      heroPoints: calculateHeroPoints(p.runs, p.wickets, p.catches),
      strikeRate: p.balls > 0 ? roundTo((p.runs / p.balls) * 100, 1) : 0,
      economy:
        oversToBalls(p.overs) > 0
          ? roundTo(p.runsConceded / (oversToBalls(p.overs) / 6), 1)
          : 0,
    }))
    .sort((a, b) => b.heroPoints - a.heroPoints || b.runs - a.runs);

  const playerOfMatch = ranked[0] && ranked[0].heroPoints > 0 ? ranked[0] : null;

  return {
    ourScore,
    totalRuns,
    totalWicketsLost,
    totalBallsFaced: maxBallsFaced,
    playerOfMatch: playerOfMatch
      ? {
          playerId: playerOfMatch.playerId,
          name: playerOfMatch.player.name,
          runs: playerOfMatch.runs,
          balls: playerOfMatch.balls,
          wickets: playerOfMatch.wickets,
          runsConceded: playerOfMatch.runsConceded,
          catches: playerOfMatch.catches,
          heroPoints: playerOfMatch.heroPoints,
        }
      : null,
    performances: ranked,
  };
}

export function buildPlayerMatchSeries(lines: MatchLineInput[]): PlayerMatchPoint[] {
  return [...lines]
    .sort((a, b) => a.match.date.getTime() - b.match.date.getTime())
    .map((line) => {
      const ballsBowled = oversToBalls(line.overs);
      return {
        matchId: line.matchId,
        date: line.match.date.toISOString().slice(0, 10),
        opponent: line.match.opponent,
        venue: line.match.venue,
        result: line.match.result,
        runs: line.runs,
        balls: line.balls,
        fours: line.fours,
        sixes: line.sixes,
        strikeRate: line.balls > 0 ? roundTo((line.runs / line.balls) * 100, 1) : 0,
        wickets: line.wickets,
        overs: toNumber(line.overs),
        runsConceded: line.runsConceded,
        economy: ballsBowled > 0 ? roundTo(line.runsConceded / (ballsBowled / 6), 1) : 0,
        catches: line.catches,
        out: line.out,
        heroPoints: calculateHeroPoints(line.runs, line.wickets, line.catches),
      };
    });
}
