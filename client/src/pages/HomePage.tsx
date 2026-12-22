import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Crown,
  Gamepad2,
  Heart,
  LogIn,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { api, type MatchSummary, type OverviewResponse, type PlayerStats, type Season } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { Header } from '../components/Header';
import { Ball } from '../components/Ball';
import { Avatar } from '../components/Avatar';
import { ScorecardModal } from '../components/ScorecardModal';
import { CricketGameModal } from '../components/CricketGameModal';

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="display">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Leaderboard({ players, bowling = false }: { players: PlayerStats[]; bowling?: boolean }) {
  const top = (bowling ? players[0]?.wickets : players[0]?.runs) || 1;
  return (
    <div className={`leaderboard card ${bowling ? 'bowling' : 'batting'}`}>
      <div className="leader-title">
        <span className={`mini-icon ${bowling ? 'tone-2' : 'tone-0'}`}>
          {bowling ? <Target size={19} /> : <Zap size={19} />}
        </span>
        <h3>{bowling ? 'Bowling' : 'Batting'} leaderboard</h3>
        <span className="tiny-badge">TOP 5</span>
      </div>
      <div className="board-row board-head">
        <span>#</span>
        <span>PLAYER</span>
        <span>{bowling ? 'WKTS' : 'RUNS'}</span>
        <span>AVG</span>
        <span>{bowling ? 'ECON' : 'S/R'}</span>
      </div>
      {players.map((p, i) => {
        const value = bowling ? p.wickets : p.runs;
        const avg = bowling ? p.bowlingAverage : p.average;
        const rate = bowling ? p.economy : p.strikeRate;
        return (
          <Link to={`/players/${p.id}`} className={`board-row ${i === 0 ? 'first' : ''}`} key={p.id}>
            <span className="rank">{i === 0 ? <Crown size={15} /> : String(i + 1).padStart(2, '0')}</span>
            <div className="board-player">
              <strong>{p.name}</strong>
              <div className="progress">
                <span style={{ width: `${Math.max((value / top) * 100, value > 0 ? 6 : 0)}%` }} />
              </div>
            </div>
            <strong className="board-number">{value}</strong>
            <span>{avg === null ? '—' : avg.toFixed(1)}</span>
            <span>{rate.toFixed(1)}</span>
          </Link>
        );
      })}
      {!players.length && <p className="empty">No performances recorded yet.</p>}
      <p className="board-note">
        {bowling ? 'Every wicket tells a story.' : 'Let the bat do the talking.'} <span>↗</span>
      </p>
    </div>
  );
}

export function HomePage() {
  const { isAdmin } = useAuth();
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [seasonId, setSeasonId] = useState('all');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [gameOpen, setGameOpen] = useState(false);
  const [gameTab, setGameTab] = useState<'play' | 'leaderboard'>('play');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getSeasons()
      .then((res) => {
        setSeasons(res.seasons);
        // Default to the latest season if available
        if (res.seasons.length > 0) {
          setSeasonId(res.seasons[0].id);
        }
      })
      .catch(() => {
        // Error surfaced by overview load
      });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([api.getOverview(seasonId), api.getMatches(seasonId)])
      .then(([ov, m]) => {
        if (!active) return;
        setOverview(ov);
        setMatches(m.matches);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to reach the scoreboard API.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [seasonId]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.06 },
    );
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loading, overview]);

  const activeSeasonName =
    seasonId === 'all' ? 'All seasons' : seasons.find((s) => s.id === seasonId)?.name || 'Season';
  const hero = overview?.hero ?? null;
  const players = overview?.players ?? [];
  const summary = overview?.summary;
  const visibleMatches = showAllMatches ? matches : matches.slice(0, 3);

  return (
    <div className="site-shell">
      <Header seasons={seasons} seasonId={seasonId} onSeasonChange={setSeasonId} />

      <main id="top">
        <div className="page-kicker" id="overview">
          <span>
            <span className="live-dot" /> THE OFFICIAL UNOFFICIAL SCOREBOARD
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button play-chip-btn edit-button"
              onClick={() => {
                setGameTab('play');
                setGameOpen(true);
              }}
            >
              <Gamepad2 size={14} /> Play Game
            </button>
            {isAdmin ? (
              <Link to="/admin" className="button primary edit-button">
                <Shield size={14} /> Admin &amp; Scores
              </Link>
            ) : (
              <Link to="/login" className="button edit-button">
                <LogIn size={14} /> Captain Sign In
              </Link>
            )}
          </div>
        </div>

        {error && (
          <div className="error-banner" role="alert" style={{ marginBottom: 16 }}>
            {error} — Make sure the backend API and PostgreSQL database are running.
          </div>
        )}

        <section className="hero">
          <div className="hero-copy">
            <span className="sticker status">
              <span className="live-dot" /> {activeSeasonName} in full swing
            </span>
            <h1 className="display">
              <span>Our streets.</span>
              <br />
              <span>Our game.</span>
            </h1>
            <p>
              Big shots. Bigger friendships. Every run, wicket, and unforgettable gully moment —
              calculated live from every match scorecard.
            </p>
            <a className="button primary hero-button" href="#squad">
              Meet the squad <ArrowUpRight size={19} />
            </a>
            <div className="hero-bottom">
              <div className="avatar-stack">
                {players.slice(0, 4).map((p, i) => (
                  <Avatar name={p.name} photoUrl={p.photoUrl} index={i} key={p.id} />
                ))}
              </div>
              <span>
                <strong>{players.length} players. One big family.</strong>
                <small>Made of friendship. Fueled by cricket.</small>
              </span>
            </div>
          </div>

          <div className="hero-visual">
            <img
              src="/gully-cricket.jpg"
              alt="Cheerful illustration of friends playing gully street cricket with a bat, ball, and wickets"
            />
            <span className="game-sticker">
              NOT JUST A GAME.
              <br />
              <strong>A WHOLE VIBE.</strong>
              <Sparkles size={18} />
            </span>
            {hero && (
              <a href="#hero-player" className="hero-player-mini">
                <span className="mini-icon tone-3">
                  <Trophy size={22} />
                </span>
                <div>
                  <small>SEASON'S HERO · {hero.heroPoints} PTS</small>
                  <strong>{hero.name}</strong>
                </div>
                <ArrowUpRight size={20} />
              </a>
            )}
            <span className="hero-spark">✳</span>
          </div>
        </section>

        <div className="demo-notice">
          <span className="tiny-badge">LIVE STATS</span>
          <span>
            Totals, averages, strike rates &amp; economy are computed live from match performances.
          </span>
          <span className="demo-arrow">↗</span>
        </div>

        <section className="summary-grid reveal is-visible" aria-label="Season summary">
          {[
            {
              label: 'Matches played',
              value: summary?.matchesPlayed ?? 0,
              icon: Users,
              tone: 0,
              note: `${summary?.wins ?? 0} ${(summary?.wins ?? 0) === 1 ? 'win' : 'wins'} · ${summary?.losses ?? 0} ${(summary?.losses ?? 0) === 1 ? 'loss' : 'losses'}`,
            },
            {
              label: 'Total runs',
              value: summary?.totalRuns ?? 0,
              icon: Zap,
              tone: 1,
              note: 'Every single one counts.',
            },
            {
              label: 'Wickets taken',
              value: summary?.totalWickets ?? 0,
              icon: Target,
              tone: 2,
              note: `${summary?.totalCatches ?? 0} catches held.`,
            },
            {
              label: 'Highest score',
              value: summary?.highestScore ?? 0,
              icon: Trophy,
              tone: 3,
              note: summary?.highestScorePlayer ? `by ${summary.highestScorePlayer}` : 'A knock to remember.',
            },
          ].map((s) => (
            <div className={`summary-card tone-${s.tone}`} key={s.label}>
              <div>
                <span>{s.label}</span>
                <s.icon size={21} />
              </div>
              <strong className="display">
                {s.value.toLocaleString('en-IN')}
                <span>{s.label === 'Highest score' && s.value > 0 ? '*' : ''}</span>
              </strong>
              <small>{s.note}</small>
            </div>
          ))}
        </section>

        <section id="squad" className="section reveal">
          <SectionTitle eyebrow="THE PEOPLE BEHIND THE SCORES" title="Small streets. Big talent.">
            <span className="section-pill">
              <Users size={15} /> {players.length} squad members
            </span>
          </SectionTitle>
          <div className="roster-grid">
            {players.map((p, i) => (
              <Link
                to={`/players/${p.id}`}
                className={`player-card card ${p.id === hero?.id ? 'top-player' : ''}`}
                key={p.id}
              >
                <div className="player-top">
                  <Avatar name={p.name} photoUrl={p.photoUrl} index={i} />
                  {p.id === hero?.id ? (
                    <span className="top-badge">
                      <Crown size={12} /> SEASON HERO
                    </span>
                  ) : (
                    <span className="player-number">#{String(i + 1).padStart(2, '0')}</span>
                  )}
                </div>
                <h3>{p.name}</h3>
                <p className="nickname">{p.nickname ? `“${p.nickname}”` : 'Tap for profile & chart'}</p>
                <span className={`role-tag tone-${i % 6}`}>{p.role}</span>
                <div className="player-stats">
                  <div>
                    <strong>{p.matches}</strong>
                    <small>Matches</small>
                  </div>
                  <div>
                    <strong>{p.runs}</strong>
                    <small>Runs</small>
                  </div>
                  <div>
                    <strong>{p.wickets}</strong>
                    <small>Wickets</small>
                  </div>
                  <div>
                    <strong>{p.strikeRate.toFixed(1)}</strong>
                    <small>Strike rate</small>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {!loading && !players.length && (
            <div className="empty card">
              <Users size={30} />
              <h3>Every great team starts with one player.</h3>
              <p>Sign in as captain to add your squad and start tracking stats.</p>
            </div>
          )}
        </section>

        <section id="leaderboards" className="section reveal">
          <SectionTitle eyebrow="A LITTLE FRIENDLY COMPETITION" title="Let the numbers talk.">
            <span className="handwritten">Bragging rights included ↙</span>
          </SectionTitle>
          <div className="leaderboard-grid">
            <Leaderboard players={overview?.leaderboards.batting ?? []} />
            <Leaderboard players={overview?.leaderboards.bowling ?? []} bowling />
          </div>
        </section>

        <section id="matches" className="section reveal">
          <SectionTitle eyebrow="STRAIGHT FROM THE GULLY" title="The latest showdowns.">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              {matches.length > 3 && (
                <button className="text-button" onClick={() => setShowAllMatches((v) => !v)}>
                  {showAllMatches ? 'Show recent' : `View all ${matches.length}`}
                  <ArrowUpRight size={16} />
                </button>
              )}
              <span className="section-pill">
                {summary?.wins ?? 0} {(summary?.wins ?? 0) === 1 ? 'win' : 'wins'} in recorded matches
              </span>
            </div>
          </SectionTitle>
          <div className="match-list">
            {visibleMatches.map((m) => (
              <button
                className="match-card card"
                key={m.id}
                onClick={() => setActiveMatchId(m.id)}
                aria-label={`View scorecard against ${m.opponent}`}
              >
                <div className="match-date">
                  <span>
                    {new Date(`${m.date}T12:00:00`).toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}
                  </span>
                  <strong>{Number(m.date.slice(-2))}</strong>
                </div>
                <div className="match-team">
                  <small>
                    {m.seasonName} · {m.venue}
                    {m.oversLimit ? ` · ${m.oversLimit} overs` : ''}
                  </small>
                  <h3>
                    GULLY XI <span>vs</span> {m.opponent}
                  </h3>
                  <p>{m.detail || (m.playerOfMatch ? `Hero: ${m.playerOfMatch.name}` : 'Tap for scorecard')}</p>
                </div>
                <div className="match-score">
                  <strong>
                    {m.ourScore}
                    <span> — {m.opponentScore || '—'}</span>
                  </strong>
                  <small>GULLY XI · {m.opponent}</small>
                </div>
                <span
                  className={`result-tag ${
                    m.result === 'Won' ? 'win' : m.result === 'Lost' ? 'loss' : 'neutral'
                  }`}
                >
                  {m.result === 'Won' ? 'W' : m.result === 'Lost' ? 'L' : '–'}
                  <span>{m.result}</span>
                </span>
                <ChevronRight size={18} />
              </button>
            ))}
            {!loading && !matches.length && (
              <div className="empty card">
                <CalendarDays size={30} />
                <h3>The pitch is waiting.</h3>
                <p>No matches recorded for this season yet.</p>
              </div>
            )}
          </div>
        </section>

        <section id="hero-player" className="season-spotlight reveal">
          <div className="spotlight-main">
            <span className="sticker">
              <Trophy size={15} /> SEASON'S HERO
            </span>
            <h2 className="display">The gully has a new legend.</h2>
            {hero ? (
              <>
                <h3>
                  <Link to={`/players/${hero.id}`}>
                    {hero.name} <span>↗</span>
                  </Link>
                </h3>
                <p>
                  Formula: <strong>runs + 20 × wickets + 10 × catches</strong> ={' '}
                  <strong>
                    {hero.runs} + 20×{hero.wickets} + 10×{hero.catches} = {hero.heroPoints} points
                  </strong>
                  .
                </p>
                <div className="achievement-tags">
                  <span>
                    <Sparkles size={12} /> {hero.heroPoints} Hero Points
                  </span>
                  {hero.halfCenturies > 0 && (
                    <span>
                      <Zap size={12} /> {hero.halfCenturies} fifties
                    </span>
                  )}
                  <span>
                    <Target size={12} /> {hero.wickets} wickets
                  </span>
                  <span>
                    <Users size={12} /> {hero.catches} catches
                  </span>
                </div>
              </>
            ) : (
              <p>Record match performances to crown this season's hero.</p>
            )}
          </div>
          <div className="spotlight-side">
            {hero && (
              <>
                <Link to={`/players/${hero.id}`} className="hero-medallion">
                  <span className="orbit-label">GULLY LEGEND · {activeSeasonName.toUpperCase()}</span>
                  <Avatar name={hero.name} photoUrl={hero.photoUrl} large />
                  <Crown className="medallion-crown" size={44} />
                  <span className="medallion-star">✦</span>
                </Link>
                <div className="spotlight-stats">
                  <div>
                    <strong>{hero.runs}</strong>
                    <span>RUNS</span>
                  </div>
                  <div>
                    <strong>{hero.wickets}</strong>
                    <span>WICKETS</span>
                  </div>
                  <div>
                    <strong>{hero.heroPoints}</strong>
                    <span>HERO PTS</span>
                  </div>
                </div>
              </>
            )}
          </div>
          <span className="spotlight-decoration" aria-hidden="true">✳</span>
        </section>

        <div className="closing-note">
          <Ball small />
          <span>
            Different lanes. <strong>Same love for the game.</strong>
          </span>
          <Heart size={19} />
        </div>
      </main>

      <footer>
        <div>
          <span className="footer-brand">GULLY XI</span>
          <p>Built for the love of gully cricket • by Megharaj</p>
        </div>
        <span>
          {activeSeasonName} <span className="footer-dot">•</span> Live from PostgreSQL.
        </span>
      </footer>

      {activeMatchId && (
        <ScorecardModal matchId={activeMatchId} onClose={() => setActiveMatchId(null)} />
      )}

      {/* Floating Play & Leaderboard CTA */}
      <button
        type="button"
        className="floating-play-btn"
        onClick={() => {
          setGameTab('play');
          setGameOpen(true);
        }}
        aria-label="Play mini cricket game and join leaderboard"
      >
        <Gamepad2 size={18} />
        <span>Play &amp; Rank</span>
      </button>

      {gameOpen && (
        <CricketGameModal
          initialTab={gameTab}
          onClose={() => setGameOpen(false)}
        />
      )}
    </div>
  );
}
