import { z } from 'zod';
import { isValidCricketOvers } from '../lib/stats.js';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Invalid calendar date');

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(200),
  password: z.string().min(1, 'Password is required').max(200),
});

export const playerRoleSchema = z.enum(['batter', 'bowler', 'all-rounder']);

export const createPlayerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  nickname: z.string().trim().max(60).optional().nullable(),
  role: playerRoleSchema,
  active: z.boolean().optional().default(true),
});

export const updatePlayerSchema = createPlayerSchema.partial();

export const createSeasonSchema = z
  .object({
    name: z.string().trim().min(1, 'Season name is required').max(60),
    startDate: isoDate,
    endDate: isoDate.optional().nullable(),
  })
  .refine(
    (data) => !data.endDate || data.endDate >= data.startDate,
    { message: 'End date cannot be before start date', path: ['endDate'] },
  );

export const updateSeasonSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    startDate: isoDate.optional(),
    endDate: isoDate.optional().nullable(),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.endDate >= data.startDate,
    { message: 'End date cannot be before start date', path: ['endDate'] },
  );

export const matchResultSchema = z.enum(['Won', 'Lost', 'Tied', 'No result']);

export const performanceEntrySchema = z.object({
  playerId: z.string().trim().min(1, 'Player ID is required'),
  runs: z.coerce.number().int().min(0).max(500).default(0),
  balls: z.coerce.number().int().min(0).max(500).default(0),
  fours: z.coerce.number().int().min(0).max(150).default(0),
  sixes: z.coerce.number().int().min(0).max(100).default(0),
  wickets: z.coerce.number().int().min(0).max(10).default(0),
  overs: z.coerce
    .number()
    .min(0)
    .max(50)
    .default(0)
    .refine(isValidCricketOvers, 'Overs must use cricket format (e.g. 2.3 = 2 overs, 3 balls)'),
  runsConceded: z.coerce.number().int().min(0).max(300).default(0),
  catches: z.coerce.number().int().min(0).max(15).default(0),
  out: z.boolean().default(false),
});

export const createMatchSchema = z.object({
  seasonId: z.string().trim().min(1, 'Season is required'),
  date: isoDate,
  venue: z.string().trim().min(1, 'Venue is required').max(120),
  opponent: z.string().trim().min(1, 'Opponent is required').max(80),
  result: matchResultSchema,
  opponentScore: z.string().trim().max(30).optional().nullable(),
  oversLimit: z.coerce.number().int().min(1).max(50).optional().nullable(),
  detail: z.string().trim().max(120).optional().nullable(),
  performances: z.array(performanceEntrySchema).max(30).optional(),
});

export const updateMatchSchema = z.object({
  seasonId: z.string().trim().min(1).optional(),
  date: isoDate.optional(),
  venue: z.string().trim().min(1).max(120).optional(),
  opponent: z.string().trim().min(1).max(80).optional(),
  result: matchResultSchema.optional(),
  opponentScore: z.string().trim().max(30).optional().nullable(),
  oversLimit: z.coerce.number().int().min(1).max(50).optional().nullable(),
  detail: z.string().trim().max(120).optional().nullable(),
});

export const upsertPerformancesSchema = z.object({
  performances: z.array(performanceEntrySchema).max(30),
});

export const createGameScoreSchema = z
  .object({
    playerName: z.string().trim().min(1, 'Enter your name').max(30, 'Name must be 30 characters or less'),
    runs: z.coerce.number().int().min(0).max(72),
    balls: z.coerce.number().int().min(1).max(12),
    fours: z.coerce.number().int().min(0).max(12).default(0),
    sixes: z.coerce.number().int().min(0).max(12).default(0),
  })
  .refine((d) => d.fours + d.sixes <= d.balls, {
    message: 'Boundaries cannot exceed balls faced',
    path: ['fours'],
  })
  .refine((d) => d.runs >= d.fours * 4 + d.sixes * 6, {
    message: 'Runs must be at least the boundary total',
    path: ['runs'],
  })
  .refine((d) => d.runs <= d.balls * 6, {
    message: 'Runs exceed maximum possible for balls faced',
    path: ['runs'],
  });

export function apiRoleToDbRole(role: 'batter' | 'bowler' | 'all-rounder') {
  return role === 'all-rounder' ? 'all_rounder' : role;
}

export function dbRoleToApiRole(role: 'batter' | 'bowler' | 'all_rounder'): 'batter' | 'bowler' | 'all-rounder' {
  return role === 'all_rounder' ? 'all-rounder' : role;
}
