# GULLY XI — Season Scoreboard (by Megharaj)

Full-stack gully cricket stats app keeping the pastel neo-brutalist design, animations, and mobile layout from your original scorebook.

## Stack
- **Frontend**: React 19 + Vite + Tailwind CSS v4 + Recharts
- **Backend**: Node.js + Express + Zod validation + Multer image uploads
- **Database**: PostgreSQL + Prisma ORM (no totals stored — all stats calculated live from `performances`)
- **Auth**: Email & password, `bcrypt` hashing, JWT in `httpOnly` cookies, rate-limited login, admin-only writes

## Folder Structure
```text
gully-xi/
├── .env.example          # Environment variable template
├── docker-compose.yml    # Optional one-command local PostgreSQL
├── server/               # Express API + Prisma + Vitest tests
│   ├── prisma/           # schema.prisma, migrations/, seed.ts
│   ├── uploads/          # Uploaded player photos
│   └── src/
│       ├── lib/          # env, prisma, auth, stats calculator
│       ├── middleware/   # auth guard, rate limiter, upload, Zod validator
│       ├── routes/       # auth, seasons, players, matches, stats
│       └── __tests__/    # stats.test.ts & permissions.test.ts
└── client/               # React + Vite + Tailwind frontend
    ├── public/           # Hero illustration & favicon
    └── src/
        ├── components/   # Header, Avatar, Ball, ScorecardModal
        ├── lib/          # Typed API client & auth context
        └── pages/        # HomePage, PlayerProfilePage, LoginPage, AdminPage
```

## Quick Local Setup

### 1. Start PostgreSQL
- **Option A (Docker):**
  ```bash
  docker compose up -d
  ```
- **Option B (Free Cloud — Neon):**
  Create a free project at [neon.tech](https://neon.tech) and copy the Postgres connection string.

### 2. Configure environment variables
Copy `.env.example` into `server/.env`:
```bash
cp .env.example server/.env
```
Update `DATABASE_URL` and replace `JWT_SECRET` with a long random string:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Install, migrate, seed, and start the backend
```bash
cd server
npm install
npm run db:generate
npm run db:migrate     # Applies migrations to PostgreSQL
npm run db:seed        # Creates admin login, 2 seasons, 6 players & 7 matches
npm run dev            # http://localhost:4000
```

### 4. Install and start the frontend
In a second terminal:
```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

### 5. Sign in as Captain (Admin)
- Viewers can browse all stats at `http://localhost:5173` **without logging in**.
- Click **Captain Sign In** (or go to `/login`) and use the `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env` (default in `.env.example`: `captain@gullyxi.local` / `ChangeMe123!`).

## Running Tests & Builds
```bash
# Backend unit tests (cricket stat math + admin permissions)
cd server
npm test
npm run build

# Frontend type-check & production build
cd ../client
npm run build
```

## API Endpoints
- **Auth**: `POST /api/auth/login` (rate-limited), `POST /api/auth/logout`, `GET /api/auth/me`
- **Stats (public)**: `GET /api/stats/overview`, `/summary`, `/leaderboards`, `/hero`, `/players/:id` (all accept `?seasonId=...`)
- **Players**: `GET /api/players`, `GET /api/players/:id`, admin-only `POST`, `PATCH`, `DELETE`, `POST /api/players/:id/photo`
- **Seasons**: `GET /api/seasons`, admin-only `POST`, `PATCH`, `DELETE`
- **Matches**: `GET /api/matches`, `GET /api/matches/:id`, admin-only `POST`, `PATCH`, `DELETE`, `PUT /api/matches/:id/performances`
- **Mini-Game (separate leaderboard)**: `GET /api/game/leaderboard`, `POST /api/game/scores` (rate-limited, Zod-validated; stored in `game_scores`, separate from real match stats)

## Free Hosting Deployment

### 1. Database — Neon or Supabase (Free)
1. Create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. Copy the pooled/direct connection string as `DATABASE_URL` (include `?sslmode=require`).

### 2. Backend API — Render (Free Web Service)
1. Push this repo to GitHub.
2. Create a new **Web Service** on [Render](https://render.com) with:
   - **Root Directory**: `server`
   - **Build Command**: `npm install --include=dev && npm run db:generate && npm run build && npm run db:deploy`
   - **Start Command**: `npm start`
3. Add environment variables in Render:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your Neon/Supabase URL>`
   - `JWT_SECRET=<random 48+ char secret>`
   - `CLIENT_URL=https://your-app.vercel.app`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (run `npm run db:seed` once from Render Shell or locally against prod `DATABASE_URL` to create the captain account)

> **Note on uploaded photos on free hosts:** Render's free tier uses ephemeral disk storage, so local `/uploads/` files reset on redeploy. For permanent player photos in production, wire `upload.ts` to Cloudinary's free tier or Supabase Storage and store the returned HTTPS URL in `players.photo_url`.

### 3. Frontend — Vercel or Netlify (Free)
1. Import the repo on [Vercel](https://vercel.com) or [Netlify](https://netlify.com) with:
   - **Root Directory**: `client`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
2. Add environment variable:
   - `VITE_API_URL=https://your-api.onrender.com`
3. Add an SPA fallback rewrite so `/players/:id`, `/login`, and `/admin` work on refresh:
   - **Vercel** (`client/vercel.json`): `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`
   - **Netlify** (`client/public/_redirects`): `/* /index.html 200`

## Stat Formulas (Computed Live, Never Stored)
- **Batting Average**: `totalRuns / timesOut` (shows `—` if never out)
- **Strike Rate**: `(totalRuns / totalBalls) × 100`
- **Economy Rate**: `totalRunsConceded / (totalLegalBalls / 6)` (overs `2.3` = 2 overs + 3 balls = 15 legal balls)
- **Season's Hero Points**: `runs + 20 × wickets + 10 × catches`
