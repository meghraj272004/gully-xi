import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient, PlayerRole } from '@prisma/client';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;

async function main() {
  console.log('Seeding GULLY XI database...');

  const adminEmail = (process.env.ADMIN_EMAIL || 'captain@gullyxi.local').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  const passwordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { passwordHash, role: 'admin' },
    create: {
      email: adminEmail,
      passwordHash,
      role: 'admin',
    },
  });
  console.log(`Admin user ready: ${adminEmail}`);

  // Two seasons so the season filter dropdown works right away
  const season2025 = await prisma.season.upsert({
    where: { name: 'Season 2025' },
    update: {},
    create: {
      id: 'season-2025',
      name: 'Season 2025',
      startDate: new Date('2025-03-01'),
      endDate: new Date('2025-11-30'),
    },
  });

  const season2026 = await prisma.season.upsert({
    where: { name: 'Season 2026' },
    update: {},
    create: {
      id: 'season-2026',
      name: 'Season 2026',
      startDate: new Date('2026-03-01'),
      endDate: null,
    },
  });

  // Squad of 6 players matching the original design (mapped cleanly to batter/bowler/all-rounder)
  const playerSeeds: Array<{
    id: string;
    name: string;
    nickname: string;
    role: PlayerRole;
    active: boolean;
  }> = [
    { id: 'arjun', name: 'Arjun Sharma', nickname: 'The Hitman', role: 'batter', active: true },
    { id: 'rohan', name: 'Rohan Patel', nickname: 'Mr. All-round', role: 'all_rounder', active: true },
    { id: 'kabir', name: 'Kabir Khan', nickname: 'The Yorker King', role: 'bowler', active: true },
    { id: 'dev', name: 'Dev Mehta', nickname: 'Safe Hands', role: 'batter', active: true },
    { id: 'vikram', name: 'Vikram Singh', nickname: 'Captain Cool', role: 'all_rounder', active: true },
    { id: 'aditya', name: 'Aditya Rao', nickname: 'Spin Wizard', role: 'bowler', active: true },
  ];

  for (const p of playerSeeds) {
    await prisma.player.upsert({
      where: { id: p.id },
      update: { name: p.name, nickname: p.nickname, role: p.role, active: p.active },
      create: p,
    });
  }

  // Seed matches (3 recent matches in Season 2026 + 2 earlier matches + 2 in Season 2025)
  const matchSeeds = [
    {
      id: 'match-2026-01',
      seasonId: season2026.id,
      date: new Date('2026-05-10'),
      venue: 'Megharaj Lane Ground',
      opponent: 'Terrace Titans',
      result: 'Won',
      opponentScore: '118/8',
      oversLimit: 15,
      detail: 'Won by 24 runs',
      performances: [
        { playerId: 'arjun', runs: 48, balls: 29, fours: 5, sixes: 2, wickets: 0, overs: 1.0, runsConceded: 9, catches: 1, out: true },
        { playerId: 'rohan', runs: 31, balls: 21, fours: 3, sixes: 1, wickets: 2, overs: 3.0, runsConceded: 20, catches: 0, out: true },
        { playerId: 'kabir', runs: 9, balls: 8, fours: 1, sixes: 0, wickets: 3, overs: 3.0, runsConceded: 16, catches: 1, out: false },
        { playerId: 'dev', runs: 28, balls: 20, fours: 3, sixes: 0, wickets: 0, overs: 0, runsConceded: 0, catches: 2, out: true },
        { playerId: 'vikram', runs: 19, balls: 14, fours: 2, sixes: 0, wickets: 2, overs: 3.0, runsConceded: 21, catches: 0, out: true },
        { playerId: 'aditya', runs: 7, balls: 6, fours: 1, sixes: 0, wickets: 1, overs: 2.0, runsConceded: 14, catches: 0, out: false },
      ],
    },
    {
      id: 'match-2026-02',
      seasonId: season2026.id,
      date: new Date('2026-05-24'),
      venue: 'Corner Park Pitch',
      opponent: 'Metro Mavericks',
      result: 'Won',
      opponentScore: '134/7',
      oversLimit: 15,
      detail: 'Won by 4 wickets',
      performances: [
        { playerId: 'arjun', runs: 62, balls: 35, fours: 6, sixes: 3, wickets: 1, overs: 1.0, runsConceded: 8, catches: 0, out: true },
        { playerId: 'rohan', runs: 24, balls: 18, fours: 2, sixes: 1, wickets: 2, overs: 3.0, runsConceded: 22, catches: 1, out: true },
        { playerId: 'kabir', runs: 8, balls: 7, fours: 1, sixes: 0, wickets: 2, overs: 3.0, runsConceded: 19, catches: 0, out: false },
        { playerId: 'dev', runs: 18, balls: 14, fours: 2, sixes: 0, wickets: 0, overs: 0, runsConceded: 0, catches: 1, out: true },
        { playerId: 'vikram', runs: 17, balls: 13, fours: 1, sixes: 1, wickets: 1, overs: 3.0, runsConceded: 24, catches: 1, out: true },
        { playerId: 'aditya', runs: 6, balls: 5, fours: 0, sixes: 0, wickets: 1, overs: 2.0, runsConceded: 11, catches: 0, out: false },
      ],
    },
    {
      id: 'match-2026-03',
      seasonId: season2026.id,
      date: new Date('2026-05-31'),
      venue: 'Chai Point Street',
      opponent: 'Chai Break XI',
      result: 'Lost',
      opponentScore: '136/6',
      oversLimit: 15,
      detail: 'Lost by 4 wickets',
      performances: [
        { playerId: 'arjun', runs: 31, balls: 24, fours: 3, sixes: 1, wickets: 0, overs: 0, runsConceded: 0, catches: 0, out: true },
        { playerId: 'rohan', runs: 29, balls: 22, fours: 2, sixes: 1, wickets: 1, overs: 3.0, runsConceded: 24, catches: 1, out: true },
        { playerId: 'kabir', runs: 14, balls: 11, fours: 2, sixes: 0, wickets: 4, overs: 3.0, runsConceded: 21, catches: 0, out: true },
        { playerId: 'dev', runs: 22, balls: 17, fours: 2, sixes: 0, wickets: 0, overs: 0, runsConceded: 0, catches: 2, out: true },
        { playerId: 'vikram', runs: 24, balls: 19, fours: 2, sixes: 1, wickets: 0, overs: 2.5, runsConceded: 23, catches: 0, out: true },
        { playerId: 'aditya', runs: 12, balls: 9, fours: 1, sixes: 0, wickets: 1, overs: 3.0, runsConceded: 17, catches: 1, out: false },
      ],
    },
    {
      id: 'match-2026-04',
      seasonId: season2026.id,
      date: new Date('2026-06-07'),
      venue: 'Megharaj Lane Ground',
      opponent: 'Colony Kings',
      result: 'Won',
      opponentScore: '151/7',
      oversLimit: 15,
      detail: 'Won by 6 wickets',
      performances: [
        { playerId: 'arjun', runs: 41, balls: 24, fours: 4, sixes: 2, wickets: 0, overs: 1.0, runsConceded: 10, catches: 1, out: true },
        { playerId: 'rohan', runs: 54, balls: 32, fours: 5, sixes: 2, wickets: 2, overs: 3.0, runsConceded: 18, catches: 1, out: false },
        { playerId: 'kabir', runs: 6, balls: 5, fours: 0, sixes: 0, wickets: 2, overs: 3.0, runsConceded: 15, catches: 0, out: true },
        { playerId: 'dev', runs: 31, balls: 21, fours: 3, sixes: 1, wickets: 0, overs: 0, runsConceded: 0, catches: 1, out: false },
        { playerId: 'vikram', runs: 15, balls: 12, fours: 1, sixes: 0, wickets: 1, overs: 2.0, runsConceded: 14, catches: 0, out: true },
        { playerId: 'aditya', runs: 7, balls: 6, fours: 1, sixes: 0, wickets: 2, overs: 3.0, runsConceded: 19, catches: 1, out: true },
      ],
    },
    {
      id: 'match-2026-05',
      seasonId: season2026.id,
      date: new Date('2026-06-14'),
      venue: 'Megharaj Lane Ground',
      opponent: 'Street Strikers',
      result: 'Won',
      opponentScore: '142/8',
      oversLimit: 15,
      detail: 'Won by 26 runs',
      performances: [
        { playerId: 'arjun', runs: 72, balls: 38, fours: 7, sixes: 4, wickets: 1, overs: 1.0, runsConceded: 7, catches: 1, out: true },
        { playerId: 'rohan', runs: 36, balls: 23, fours: 4, sixes: 1, wickets: 2, overs: 3.0, runsConceded: 17, catches: 1, out: true },
        { playerId: 'kabir', runs: 11, balls: 9, fours: 1, sixes: 0, wickets: 3, overs: 3.0, runsConceded: 18, catches: 0, out: false },
        { playerId: 'dev', runs: 25, balls: 18, fours: 2, sixes: 1, wickets: 0, overs: 0, runsConceded: 0, catches: 2, out: true },
        { playerId: 'vikram', runs: 18, balls: 12, fours: 2, sixes: 0, wickets: 1, overs: 3.0, runsConceded: 21, catches: 0, out: true },
        { playerId: 'aditya', runs: 6, balls: 5, fours: 1, sixes: 0, wickets: 1, overs: 2.3, runsConceded: 15, catches: 1, out: true },
      ],
    },
    // Season 2025 matches
    {
      id: 'match-2025-01',
      seasonId: season2025.id,
      date: new Date('2025-08-17'),
      venue: 'Banyan Tree Road',
      opponent: 'Rainy Day XI',
      result: 'Won',
      opponentScore: '104/7',
      oversLimit: 12,
      detail: 'Won by 18 runs',
      performances: [
        { playerId: 'arjun', runs: 34, balls: 22, fours: 4, sixes: 1, wickets: 0, overs: 0, runsConceded: 0, catches: 1, out: true },
        { playerId: 'rohan', runs: 42, balls: 24, fours: 4, sixes: 2, wickets: 3, overs: 3.0, runsConceded: 16, catches: 0, out: false },
        { playerId: 'kabir', runs: 5, balls: 4, fours: 1, sixes: 0, wickets: 2, overs: 2.0, runsConceded: 13, catches: 0, out: true },
        { playerId: 'dev', runs: 19, balls: 15, fours: 2, sixes: 0, wickets: 0, overs: 0, runsConceded: 0, catches: 2, out: true },
        { playerId: 'vikram', runs: 22, balls: 16, fours: 2, sixes: 1, wickets: 2, overs: 3.0, runsConceded: 19, catches: 1, out: true },
      ],
    },
    {
      id: 'match-2025-02',
      seasonId: season2025.id,
      date: new Date('2025-10-05'),
      venue: 'Megharaj Lane Ground',
      opponent: 'Park Bench Boys',
      result: 'Lost',
      opponentScore: '149/5',
      oversLimit: 15,
      detail: 'Lost by 12 runs',
      performances: [
        { playerId: 'arjun', runs: 51, balls: 33, fours: 6, sixes: 1, wickets: 0, overs: 0, runsConceded: 0, catches: 0, out: true },
        { playerId: 'rohan', runs: 28, balls: 20, fours: 3, sixes: 0, wickets: 1, overs: 3.0, runsConceded: 24, catches: 1, out: true },
        { playerId: 'kabir', runs: 10, balls: 8, fours: 1, sixes: 0, wickets: 2, overs: 3.0, runsConceded: 20, catches: 0, out: false },
        { playerId: 'dev', runs: 26, balls: 21, fours: 2, sixes: 0, wickets: 0, overs: 0, runsConceded: 0, catches: 1, out: true },
        { playerId: 'aditya', runs: 22, balls: 16, fours: 2, sixes: 1, wickets: 2, overs: 3.0, runsConceded: 19, catches: 1, out: true },
      ],
    },
  ];

  for (const m of matchSeeds) {
    const { performances, ...matchData } = m;
    await prisma.match.upsert({
      where: { id: matchData.id },
      update: matchData,
      create: matchData,
    });

    for (const perf of performances) {
      await prisma.performance.upsert({
        where: {
          matchId_playerId: { matchId: matchData.id, playerId: perf.playerId },
        },
        update: perf,
        create: {
          matchId: matchData.id,
          ...perf,
        },
      });
    }
  }

  console.log('Seed complete: 1 admin, 2 seasons, 6 players, 7 matches with full performances.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
