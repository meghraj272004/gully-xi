export type User = {
  id: string;
  email: string;
  role: 'admin' | 'viewer';
};

export type PlayerRole = 'batter' | 'bowler' | 'all-rounder';

export type Season = {
  id: string;
  name: string;
  startDate: string;
  endDate: string | null;
  matchCount: number;
};

export type PlayerStats = {
  id: string;
  name: string;
  nickname: string | null;
  role: PlayerRole;
  photoUrl: string | null;
  active: boolean;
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

export type SeasonSummary = {
  matchesPlayed: number;
  wins: number;
  losses: number;
  totalRuns: number;
  totalWickets: number;
  totalCatches: number;
  highestScore: number;
  highestScorePlayer: string | null;
};

export type OverviewResponse = {
  summary: SeasonSummary;
  players: PlayerStats[];
  leaderboards: {
    batting: PlayerStats[];
    bowling: PlayerStats[];
  };
  hero: PlayerStats | null;
};

export type MatchSummary = {
  id: string;
  seasonId: string;
  seasonName: string;
  date: string;
  venue: string;
  opponent: string;
  result: 'Won' | 'Lost' | 'Tied' | 'No result';
  opponentScore: string | null;
  oversLimit: number | null;
  detail: string | null;
  ourScore: string;
  totalRuns: number;
  totalWicketsLost: number;
  playerOfMatch: {
    playerId: string;
    name: string;
    runs: number;
    balls: number;
    wickets: number;
    runsConceded: number;
    catches: number;
    heroPoints: number;
  } | null;
  performancesCount: number;
};

export type MatchPerformanceRow = {
  id: string;
  playerId: string;
  playerName: string;
  playerRole: PlayerRole;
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

export type MatchDetail = Omit<MatchSummary, 'totalRuns' | 'totalWicketsLost' | 'performancesCount'> & {
  performances: MatchPerformanceRow[];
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

export type PerformanceInput = {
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
};

export type GameScore = {
  id: string;
  playerName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  createdAt: string;
};

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function resolveAssetUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include', // Sends httpOnly JWT cookie automatically
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  me: () => request<{ user: User | null }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Seasons
  getSeasons: () => request<{ seasons: Season[] }>('/api/seasons'),
  createSeason: (body: { name: string; startDate: string; endDate?: string | null }) =>
    request<{ season: Season }>('/api/seasons', { method: 'POST', body: JSON.stringify(body) }),
  deleteSeason: (id: string) => request<{ ok: boolean }>(`/api/seasons/${id}`, { method: 'DELETE' }),

  // Stats
  getOverview: (seasonId: string) =>
    request<OverviewResponse>(`/api/stats/overview?seasonId=${encodeURIComponent(seasonId)}`),

  // Players
  getPlayers: (includeInactive = false, seasonId = 'all') =>
    request<{ players: PlayerStats[] }>(
      `/api/players?includeInactive=${includeInactive}&seasonId=${encodeURIComponent(seasonId)}`,
    ),
  getPlayerProfile: (id: string, seasonId = 'all') =>
    request<{ player: PlayerStats; matchHistory: PlayerMatchPoint[] }>(
      `/api/stats/players/${id}?seasonId=${encodeURIComponent(seasonId)}`,
    ),
  createPlayer: (body: { name: string; nickname?: string | null; role: PlayerRole; active?: boolean }) =>
    request<{ player: PlayerStats }>('/api/players', { method: 'POST', body: JSON.stringify(body) }),
  updatePlayer: (
    id: string,
    body: Partial<{ name: string; nickname: string | null; role: PlayerRole; active: boolean }>,
  ) => request<{ player: PlayerStats }>(`/api/players/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deletePlayer: (id: string) => request<{ ok: boolean }>(`/api/players/${id}`, { method: 'DELETE' }),
  uploadPlayerPhoto: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('photo', file);
    return request<{ player: PlayerStats }>(`/api/players/${id}/photo`, { method: 'POST', body: fd });
  },

  // Matches
  getMatches: (seasonId = 'all') =>
    request<{ matches: MatchSummary[] }>(`/api/matches?seasonId=${encodeURIComponent(seasonId)}`),
  getMatch: (id: string) => request<{ match: MatchDetail }>(`/api/matches/${id}`),
  createMatch: (body: {
    seasonId: string;
    date: string;
    venue: string;
    opponent: string;
    result: MatchSummary['result'];
    opponentScore?: string | null;
    oversLimit?: number | null;
    detail?: string | null;
    performances?: PerformanceInput[];
  }) => request<{ match: { id: string } }>('/api/matches', { method: 'POST', body: JSON.stringify(body) }),
  savePerformances: (matchId: string, performances: PerformanceInput[]) =>
    request<{ ok: boolean; saved: number }>(`/api/matches/${matchId}/performances`, {
      method: 'PUT',
      body: JSON.stringify({ performances }),
    }),
  deleteMatch: (id: string) => request<{ ok: boolean }>(`/api/matches/${id}`, { method: 'DELETE' }),

  // Mini-game (separate leaderboard)
  getGameLeaderboard: (limit = 10) =>
    request<{ leaderboard: GameScore[] }>(`/api/game/leaderboard?limit=${limit}`),
  submitGameScore: (body: {
    playerName: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
  }) => request<{ score: GameScore }>('/api/game/scores', { method: 'POST', body: JSON.stringify(body) }),
};
