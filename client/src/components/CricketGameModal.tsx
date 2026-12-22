import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Crown, Gamepad2, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
import { api, type GameScore } from '../lib/api';

const MAX_BALLS = 12; // 2 overs
const MAX_WICKETS = 3;
const NAME_STORAGE_KEY = 'gully-xi-game-player-name';

type Outcome = {
  label: string;
  runs: number;
  isWicket: boolean;
  isFour?: boolean;
  isSix?: boolean;
  tone: 'six' | 'four' | 'run' | 'dot' | 'out';
  caption: string;
};

type Phase = 'ready' | 'aiming' | 'result' | 'gameover';

function evaluateHit(pos: number): Outcome {
  // pos is 0..100; dead center is 50
  const dist = Math.abs(pos - 50);
  if (dist <= 6) {
    return { label: '6', runs: 6, isWicket: false, isSix: true, tone: 'six', caption: 'MASSIVE SIX! Out of the gully!' };
  }
  if (dist <= 16) {
    return { label: '4', runs: 4, isWicket: false, isFour: true, tone: 'four', caption: 'CRACKING FOUR! Raced to the wall!' };
  }
  if (dist <= 26) {
    return { label: '2', runs: 2, isWicket: false, tone: 'run', caption: 'Quick two! Good running!' };
  }
  if (dist <= 35) {
    return { label: '1', runs: 1, isWicket: false, tone: 'run', caption: 'Single! Keeps the board ticking.' };
  }
  if (dist <= 42) {
    return { label: '•', runs: 0, isWicket: false, tone: 'dot', caption: 'Dot ball! Nice bowling.' };
  }
  return { label: 'W', runs: 0, isWicket: true, tone: 'out', caption: 'BOWLED! Stumps flying!' };
}

type Props = {
  onClose: () => void;
  initialTab?: 'play' | 'leaderboard';
};

export function CricketGameModal({ onClose, initialTab = 'play' }: Props) {
  const [tab, setTab] = useState<'play' | 'leaderboard'>(initialTab);
  const [phase, setPhase] = useState<Phase>('ready');
  const [marker, setMarker] = useState(50);
  const [runs, setRuns] = useState(0);
  const [balls, setBalls] = useState(0);
  const [wickets, setWickets] = useState(0);
  const [fours, setFours] = useState(0);
  const [sixes, setSixes] = useState(0);
  const [history, setHistory] = useState<Outcome[]>([]);
  const [lastOutcome, setLastOutcome] = useState<Outcome | null>(null);
  const [swinging, setSwinging] = useState(false);

  // Leaderboard state
  const [leaderboard, setLeaderboard] = useState<GameScore[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem(NAME_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [saving, setSaving] = useState(false);
  const [savedScoreId, setSavedScoreId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Animation refs
  const rafRef = useRef<number | null>(null);
  const posRef = useRef(10);
  const dirRef = useRef(1);
  const lastTimeRef = useRef(0);
  const speedRef = useRef(78); // % per second, scales up gently

  async function loadLeaderboard() {
    setLoadingBoard(true);
    try {
      const res = await api.getGameLeaderboard(10);
      setLeaderboard(res.leaderboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load game leaderboard.');
    } finally {
      setLoadingBoard(false);
    }
  }

  useEffect(() => {
    void loadLeaderboard();
  }, []);

  // Run smooth timing needle while aiming
  useEffect(() => {
    if (phase !== 'aiming') {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = now;

      // Speed increases modestly with balls faced and runs scored
      const nextPos = posRef.current + dirRef.current * speedRef.current * dt;
      if (nextPos >= 100) {
        posRef.current = 100;
        dirRef.current = -1;
      } else if (nextPos <= 0) {
        posRef.current = 0;
        dirRef.current = 1;
      } else {
        posRef.current = nextPos;
      }
      setMarker(posRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [phase]);

  function startNewGame() {
    setRuns(0);
    setBalls(0);
    setWickets(0);
    setFours(0);
    setSixes(0);
    setHistory([]);
    setLastOutcome(null);
    setSavedScoreId(null);
    setError('');
    posRef.current = 8;
    dirRef.current = 1;
    speedRef.current = 76;
    setMarker(8);
    setPhase('aiming');
  }

  function bowlNextBall(nextBallsCount: number) {
    posRef.current = Math.random() > 0.5 ? 6 : 94;
    dirRef.current = posRef.current < 50 ? 1 : -1;
    speedRef.current = Math.min(76 + nextBallsCount * 6.5, 148);
    setMarker(posRef.current);
    setPhase('aiming');
  }

  function handleSwing() {
    if (phase === 'ready') {
      startNewGame();
      return;
    }
    if (phase !== 'aiming') return;

    const outcome = evaluateHit(posRef.current);
    setSwinging(true);
    setTimeout(() => setSwinging(false), 260);

    const nextBalls = balls + 1;
    const nextRuns = runs + outcome.runs;
    const nextWickets = wickets + (outcome.isWicket ? 1 : 0);
    const nextFours = fours + (outcome.isFour ? 1 : 0);
    const nextSixes = sixes + (outcome.isSix ? 1 : 0);

    setBalls(nextBalls);
    setRuns(nextRuns);
    setWickets(nextWickets);
    setFours(nextFours);
    setSixes(nextSixes);
    setHistory((prev) => [...prev, outcome]);
    setLastOutcome(outcome);

    if (nextBalls >= MAX_BALLS || nextWickets >= MAX_WICKETS) {
      setPhase('gameover');
    } else {
      setPhase('result');
      setTimeout(() => {
        bowlNextBall(nextBalls);
      }, 680);
    }
  }

  // Space / Enter shortcut while playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (tab !== 'play') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleSwing();
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  async function handleSubmitScore(e: FormEvent) {
    e.preventDefault();
    const trimmed = playerName.trim();
    if (!trimmed) {
      setError('Enter your name to join the game leaderboard.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await api.submitGameScore({
        playerName: trimmed,
        runs,
        balls: Math.max(balls, 1),
        fours,
        sixes,
      });
      try {
        localStorage.setItem(NAME_STORAGE_KEY, trimmed);
      } catch {
        // ignore storage errors
      }
      setSavedScoreId(res.score.id);
      await loadLeaderboard();
      setTab('leaderboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save score.');
    } finally {
      setSaving(false);
    }
  }

  const strikeRate = balls > 0 ? ((runs / balls) * 100).toFixed(1) : '0.0';
  const ballsLeft = Math.max(MAX_BALLS - balls, 0);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Gully Mini Cricket Game" onClick={onClose}>
      <div className="modal-card game-modal" onClick={(e) => e.stopPropagation()}>
        <div className="game-modal-head">
          <div>
            <span className="sticker" style={{ fontSize: 9, padding: '4px 9px' }}>
              <Gamepad2 size={13} /> MINI GAME · SEPARATE BOARD
            </span>
            <h2 className="display" style={{ fontSize: 28, marginTop: 10 }}>
              Gully Hit Challenge.
            </h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close game">
            <X size={18} />
          </button>
        </div>

        <div className="game-tabs">
          <button
            type="button"
            className={tab === 'play' ? 'active' : ''}
            onClick={() => setTab('play')}
          >
            <Gamepad2 size={15} /> Play Game
          </button>
          <button
            type="button"
            className={tab === 'leaderboard' ? 'active' : ''}
            onClick={() => {
              setTab('leaderboard');
              void loadLeaderboard();
            }}
          >
            <Trophy size={15} /> Game Leaderboard
          </button>
        </div>

        {error && (
          <p className="error-banner" role="alert" style={{ marginTop: 12 }}>
            {error}
          </p>
        )}

        {tab === 'play' ? (
          <div className="game-body">
            {/* Score HUD */}
            <div className="game-hud">
              <div className="tone-0">
                <small>SCORE</small>
                <strong className="display">
                  {runs}/{wickets}
                </strong>
              </div>
              <div className="tone-1">
                <small>BALLS LEFT</small>
                <strong className="display">{ballsLeft}</strong>
              </div>
              <div className="tone-3">
                <small>S/R</small>
                <strong className="display">{strikeRate}</strong>
              </div>
            </div>

            {/* Pitch & Bat visual */}
            <div className={`game-pitch ${lastOutcome ? `flash-${lastOutcome.tone}` : ''}`}>
              <div className="game-stumps" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <div className={`game-bat ${swinging ? 'swing' : ''}`} aria-hidden="true" />
              <div className="game-outcome">
                {phase === 'ready' && (
                  <>
                    <Sparkles size={22} />
                    <strong>Tap HIT (or Space) in the sweet spot!</strong>
                    <small>2 overs (12 balls) · 3 wickets · Top scores join the game board</small>
                  </>
                )}
                {(phase === 'aiming' || phase === 'result') && lastOutcome && (
                  <>
                    <span className={`outcome-pill ${lastOutcome.tone}`}>{lastOutcome.label}</span>
                    <strong>{lastOutcome.caption}</strong>
                  </>
                )}
                {phase === 'aiming' && !lastOutcome && (
                  <>
                    <span className="outcome-pill run">GO!</span>
                    <strong>Watch the bar and tap HIT on the gold center!</strong>
                  </>
                )}
                {phase === 'gameover' && (
                  <>
                    <span className="outcome-pill six">{runs}/{wickets}</span>
                    <strong>
                      Innings over! {runs} runs in {balls} {balls === 1 ? 'ball' : 'balls'}
                    </strong>
                    <small>
                      {fours} fours · {sixes} sixes · S/R {strikeRate}
                    </small>
                  </>
                )}
              </div>
            </div>

            {/* Live Timing Bar */}
            {phase !== 'gameover' && (
              <div className="timing-wrap">
                <div className="timing-track" aria-hidden="true">
                  <span className="zone zone-out" />
                  <span className="zone zone-dot" />
                  <span className="zone zone-one" />
                  <span className="zone zone-two" />
                  <span className="zone zone-four" />
                  <span className="zone zone-six">6</span>
                  <span className="zone zone-four" />
                  <span className="zone zone-two" />
                  <span className="zone zone-one" />
                  <span className="zone zone-dot" />
                  <span className="zone zone-out" />
                  <span className="timing-needle" style={{ left: `${marker}%` }} />
                </div>
                <div className="timing-legend">
                  <span>OUT</span>
                  <span>•</span>
                  <span>1</span>
                  <span>2</span>
                  <span>4</span>
                  <strong>6</strong>
                  <span>4</span>
                  <span>2</span>
                  <span>1</span>
                  <span>•</span>
                  <span>OUT</span>
                </div>
              </div>
            )}

            {/* Ball-by-ball pills */}
            <div className="ball-strip" aria-label="Ball by ball history">
              {Array.from({ length: MAX_BALLS }).map((_, idx) => {
                const b = history[idx];
                return (
                  <span key={idx} className={`ball-chip ${b ? b.tone : 'pending'}`}>
                    {b ? b.label : ''}
                  </span>
                );
              })}
            </div>

            {/* Action area */}
            {phase === 'ready' && (
              <button type="button" className="button primary hit-button" onClick={startNewGame}>
                <Gamepad2 size={18} /> Start Playing
              </button>
            )}

            {(phase === 'aiming' || phase === 'result') && (
              <button
                type="button"
                className="button primary hit-button"
                onClick={handleSwing}
                disabled={phase === 'result'}
              >
                {phase === 'aiming' ? 'HIT! (Space)' : 'Next ball...'}
              </button>
            )}

            {phase === 'gameover' && (
              <form onSubmit={handleSubmitScore} className="game-save-box">
                {savedScoreId ? (
                  <p className="success-banner" style={{ marginBottom: 10 }}>
                    Score saved to the game leaderboard!
                  </p>
                ) : (
                  <div className="game-save-row">
                    <input
                      type="text"
                      maxLength={30}
                      required
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Your name for the leaderboard"
                      aria-label="Your name"
                    />
                    <button type="submit" className="button primary" disabled={saving}>
                      {saving ? 'Saving...' : 'Join Leaderboard'}
                    </button>
                  </div>
                )}
                <button type="button" className="button" onClick={startNewGame} style={{ width: '100%' }}>
                  <RotateCcw size={15} /> Play Again
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="game-board-wrap">
            <p style={{ fontSize: 11, color: 'var(--muted-foreground)', marginBottom: 12 }}>
              Mini-game high scores only — completely separate from real GULLY XI match stats.
            </p>

            {loadingBoard && !leaderboard.length ? (
              <p className="empty">Loading game leaderboard...</p>
            ) : leaderboard.length === 0 ? (
              <div className="empty card">
                <Trophy size={26} />
                <h3>No scores yet!</h3>
                <p>Be the first on the mini-game leaderboard.</p>
                <button type="button" className="button primary" onClick={() => setTab('play')}>
                  Play Now
                </button>
              </div>
            ) : (
              <div className="card" style={{ padding: '12px 14px 4px' }}>
                <div className="board-row board-head" style={{ gridTemplateColumns: '24px minmax(0,1fr) 44px 42px 46px' }}>
                  <span>#</span>
                  <span>PLAYER</span>
                  <span>RUNS</span>
                  <span>4/6</span>
                  <span>S/R</span>
                </div>
                {leaderboard.map((row, i) => (
                  <div
                    key={row.id}
                    className={`board-row ${i === 0 ? 'first' : ''} ${row.id === savedScoreId ? 'highlight-row' : ''}`}
                    style={{ gridTemplateColumns: '24px minmax(0,1fr) 44px 42px 46px' }}
                  >
                    <span className="rank">
                      {i === 0 ? <Crown size={15} /> : String(i + 1).padStart(2, '0')}
                    </span>
                    <div className="board-player">
                      <strong>{row.playerName}</strong>
                      <small style={{ fontSize: 9, color: 'var(--muted-foreground)' }}>
                        {row.balls} balls
                      </small>
                    </div>
                    <strong className="board-number">{row.runs}</strong>
                    <span style={{ color: 'var(--muted-foreground)' }}>
                      {row.fours}/{row.sixes}
                    </span>
                    <span>{row.strikeRate.toFixed(0)}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="button primary"
              style={{ width: '100%', marginTop: 14, height: 44 }}
              onClick={() => {
                setTab('play');
                if (phase === 'gameover') startNewGame();
              }}
            >
              <Gamepad2 size={16} /> Play &amp; Beat the High Score
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
