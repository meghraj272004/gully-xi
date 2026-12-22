import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  Plus,
  Save,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  api,
  type MatchSummary,
  type PerformanceInput,
  type PlayerRole,
  type PlayerStats,
  type Season,
} from '../lib/api';
import { Header } from '../components/Header';
import { Avatar } from '../components/Avatar';

type Tab = 'match' | 'players' | 'seasons' | 'history';

function emptyScoreRow(playerId: string): PerformanceInput {
  return {
    playerId,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    wickets: 0,
    overs: 0,
    runsConceded: 0,
    catches: 0,
    out: false,
  };
}

export function AdminPage() {
  const [tab, setTab] = useState<Tab>('match');
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [players, setPlayers] = useState<PlayerStats[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Add match + bulk score entry state
  const [matchSeasonId, setMatchSeasonId] = useState('');
  const [matchDate, setMatchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [venue, setVenue] = useState('Megharaj Lane Ground');
  const [opponent, setOpponent] = useState('');
  const [result, setResult] = useState<MatchSummary['result']>('Won');
  const [opponentScore, setOpponentScore] = useState('');
  const [oversLimit, setOversLimit] = useState('15');
  const [detail, setDetail] = useState('');
  const [included, setIncluded] = useState<Record<string, boolean>>({});
  const [scores, setScores] = useState<Record<string, PerformanceInput>>({});

  // Add player form state
  const [playerName, setPlayerName] = useState('');
  const [playerNick, setPlayerNick] = useState('');
  const [playerRole, setPlayerRole] = useState<PlayerRole>('batter');

  // Add season form state
  const [seasonName, setSeasonName] = useState('');
  const [seasonStart, setSeasonStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [seasonEnd, setSeasonEnd] = useState('');

  async function loadAll() {
    const [s, p, m] = await Promise.all([api.getSeasons(), api.getPlayers(true), api.getMatches('all')]);
    setSeasons(s.seasons);
    setPlayers(p.players);
    setMatches(m.matches);
    if (!matchSeasonId && s.seasons.length > 0) setMatchSeasonId(s.seasons[0].id);

    setIncluded((prev) => {
      const next = { ...prev };
      for (const pl of p.players) {
        if (next[pl.id] === undefined) next[pl.id] = pl.active;
      }
      return next;
    });
    setScores((prev) => {
      const next = { ...prev };
      for (const pl of p.players) {
        if (!next[pl.id]) next[pl.id] = emptyScoreRow(pl.id);
      }
      return next;
    });
  }

  useEffect(() => {
    loadAll().catch((err) => setError(err instanceof Error ? err.message : 'Failed to load data.'));
  }, []);

  function flashSuccess(msg: string) {
    setError('');
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  }

  function updateScore(playerId: string, patch: Partial<PerformanceInput>) {
    setScores((prev) => ({
      ...prev,
      [playerId]: { ...(prev[playerId] ?? emptyScoreRow(playerId)), ...patch },
    }));
  }

  async function handleSaveMatch(e: FormEvent) {
    e.preventDefault();
    if (!matchSeasonId) {
      setError('Create a season first before adding a match.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const performances = players
        .filter((p) => included[p.id])
        .map((p) => scores[p.id] ?? emptyScoreRow(p.id));

      await api.createMatch({
        seasonId: matchSeasonId,
        date: matchDate,
        venue,
        opponent,
        result,
        opponentScore: opponentScore || null,
        oversLimit: oversLimit ? Number(oversLimit) : null,
        detail: detail || null,
        performances,
      });

      setOpponent('');
      setOpponentScore('');
      setDetail('');
      const reset: Record<string, PerformanceInput> = {};
      for (const p of players) reset[p.id] = emptyScoreRow(p.id);
      setScores(reset);
      await loadAll();
      flashSuccess('Match and all player scores saved! Stats updated live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save match.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreatePlayer(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.createPlayer({ name: playerName, nickname: playerNick || null, role: playerRole, active: true });
      setPlayerName('');
      setPlayerNick('');
      await loadAll();
      flashSuccess('Player added to squad.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add player.');
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(playerId: string, file: File | null) {
    if (!file) return;
    setSaving(true);
    setError('');
    try {
      await api.uploadPlayerPhoto(playerId, file);
      await loadAll();
      flashSuccess('Player photo uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(player: PlayerStats) {
    try {
      await api.updatePlayer(player.id, { active: !player.active });
      await loadAll();
      flashSuccess(`${player.name} marked ${player.active ? 'inactive' : 'active'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update player.');
    }
  }

  async function handleDeletePlayer(player: PlayerStats) {
    if (!window.confirm(`Delete ${player.name} and all their match scores?`)) return;
    try {
      await api.deletePlayer(player.id);
      await loadAll();
      flashSuccess(`${player.name} deleted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete player.');
    }
  }

  async function handleCreateSeason(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.createSeason({ name: seasonName, startDate: seasonStart, endDate: seasonEnd || null });
      setSeasonName('');
      setSeasonEnd('');
      await loadAll();
      flashSuccess('New season created.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create season.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMatch(match: MatchSummary) {
    if (!window.confirm(`Delete match vs ${match.opponent} (${match.date})?`)) return;
    try {
      await api.deleteMatch(match.id);
      await loadAll();
      flashSuccess('Match deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete match.');
    }
  }

  return (
    <div className="site-shell" style={{ paddingBottom: 80 }}>
      <Header />

      <div style={{ paddingTop: 22, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Link to="/" className="text-button">
          <ArrowLeft size={16} /> Back to scoreboard
        </Link>
        <span className="sticker status">Captain Admin</span>
      </div>

      <h1 className="display" style={{ fontSize: 34, marginTop: 12 }}>Manage your gully XI.</h1>
      <p style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 6 }}>
        Built for quick scoring right on your phone after the final ball.
      </p>

      {/* Mobile-friendly tab strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 6,
          background: 'var(--muted)',
          padding: 5,
          borderRadius: 12,
          marginTop: 20,
        }}
      >
        {([
          ['match', 'New Match'],
          ['players', 'Players'],
          ['seasons', 'Seasons'],
          ['history', 'Matches'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            className={`button ${tab === key ? 'primary' : ''}`}
            style={{ border: 0, padding: '10px 6px', fontSize: 12, boxShadow: 'none' }}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="error-banner" role="alert" style={{ marginTop: 14 }}>{error}</p>}
      {notice && <p className="success-banner" role="status" style={{ marginTop: 14 }}><Check size={16} />{notice}</p>}

      {/* TAB 1: Phone-friendly Match + Bulk Score Entry */}
      {tab === 'match' && (
        <form onSubmit={handleSaveMatch} style={{ marginTop: 20, display: 'grid', gap: 16 }}>
          <div className="card" style={{ padding: 20 }}>
            <h2 className="display" style={{ fontSize: 22, marginBottom: 14 }}>1. Match details</h2>
            <div className="form-grid">
              <label className="form-field">
                <span>Season</span>
                <select value={matchSeasonId} onChange={(e) => setMatchSeasonId(e.target.value)} required>
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>Date</span>
                <input type="date" value={matchDate} onChange={(e) => setMatchDate(e.target.value)} required />
              </label>
              <label className="form-field">
                <span>Opponent</span>
                <input
                  required
                  value={opponent}
                  onChange={(e) => setOpponent(e.target.value)}
                  placeholder="e.g. Street Strikers"
                />
              </label>
              <label className="form-field">
                <span>Venue</span>
                <input
                  required
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="e.g. Megharaj Lane Ground"
                />
              </label>
              <label className="form-field">
                <span>Result</span>
                <select value={result} onChange={(e) => setResult(e.target.value as MatchSummary['result'])}>
                  <option value="Won">Won</option>
                  <option value="Lost">Lost</option>
                  <option value="Tied">Tied</option>
                  <option value="No result">No result</option>
                </select>
              </label>
              <label className="form-field">
                <span>Opponent score (optional)</span>
                <input
                  value={opponentScore}
                  onChange={(e) => setOpponentScore(e.target.value)}
                  placeholder="e.g. 142/8"
                />
              </label>
              <label className="form-field">
                <span>Overs limit</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={oversLimit}
                  onChange={(e) => setOversLimit(e.target.value)}
                />
              </label>
              <label className="form-field">
                <span>Summary note (optional)</span>
                <input
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder="e.g. Won by 26 runs"
                />
              </label>
            </div>
          </div>

          <div>
            <h2 className="display" style={{ fontSize: 22, marginBottom: 4 }}>2. Player scores</h2>
            <p style={{ fontSize: 11, color: 'var(--muted-foreground)', marginBottom: 12 }}>
              Overs use cricket notation (e.g. <code>2.3</code> = 2 overs, 3 balls).
            </p>
            <div style={{ display: 'grid', gap: 12 }}>
              {players.map((p, idx) => {
                const active = Boolean(included[p.id]);
                const row = scores[p.id] ?? emptyScoreRow(p.id);
                return (
                  <div
                    key={p.id}
                    className="card"
                    style={{ padding: 16, opacity: active ? 1 : 0.55 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar name={p.name} photoUrl={p.photoUrl} index={idx} />
                        <div>
                          <strong style={{ fontSize: 15 }}>{p.name}</strong>
                          <div style={{ fontSize: 10, color: 'var(--muted-foreground)', textTransform: 'capitalize' }}>
                            {p.role}
                          </div>
                        </div>
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={(e) => setIncluded((prev) => ({ ...prev, [p.id]: e.target.checked }))}
                          style={{ width: 18, height: 18 }}
                        />
                        Played
                      </label>
                    </div>

                    {active && (
                      <div style={{ marginTop: 14, display: 'grid', gap: 10 }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--muted-foreground)' }}>QUICK:</span>
                          {[1, 4, 6].map((inc) => (
                            <button
                              type="button"
                              key={inc}
                              className="button"
                              style={{ padding: '6px 12px', fontSize: 12 }}
                              onClick={() =>
                                updateScore(p.id, {
                                  runs: row.runs + inc,
                                  balls: row.balls + 1,
                                  fours: inc === 4 ? row.fours + 1 : row.fours,
                                  sixes: inc === 6 ? row.sixes + 1 : row.sixes,
                                })
                              }
                            >
                              +{inc}
                            </button>
                          ))}
                          <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
                            <input
                              type="checkbox"
                              checked={row.out}
                              onChange={(e) => updateScore(p.id, { out: e.target.checked })}
                              style={{ width: 18, height: 18 }}
                            />
                            Out?
                          </label>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                          {([
                            ['runs', 'Runs'],
                            ['balls', 'Balls'],
                            ['fours', '4s'],
                            ['sixes', '6s'],
                            ['wickets', 'Wkts'],
                            ['runsConceded', 'Runs Conc'],
                            ['catches', 'Catches'],
                          ] as const).map(([field, label]) => (
                            <label key={field} className="form-field">
                              <span style={{ fontSize: 10 }}>{label}</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                value={row[field]}
                                onChange={(e) => updateScore(p.id, { [field]: Number(e.target.value) || 0 })}
                                style={{ height: 42, fontSize: 15, padding: '6px 8px' }}
                              />
                            </label>
                          ))}
                          <label className="form-field">
                            <span style={{ fontSize: 10 }}>Overs</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.1"
                              min={0}
                              max={50}
                              value={row.overs}
                              onChange={(e) => updateScore(p.id, { overs: Number(e.target.value) || 0 })}
                              style={{ height: 42, fontSize: 15, padding: '6px 8px' }}
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <button className="button primary" type="submit" disabled={saving} style={{ height: 48, fontSize: 14 }}>
            <Save size={18} /> {saving ? 'Saving match...' : 'Save match & all scores'}
          </button>
        </form>
      )}

      {/* TAB 2: Players + Photo Upload */}
      {tab === 'players' && (
        <div style={{ marginTop: 20, display: 'grid', gap: 18 }}>
          <form onSubmit={handleCreatePlayer} className="card" style={{ padding: 20 }}>
            <h2 className="display" style={{ fontSize: 22, marginBottom: 14 }}>Add player</h2>
            <div className="form-grid">
              <label className="form-field">
                <span>Full name</span>
                <input required value={playerName} onChange={(e) => setPlayerName(e.target.value)} placeholder="e.g. Sameer Verma" />
              </label>
              <label className="form-field">
                <span>Nickname (optional)</span>
                <input value={playerNick} onChange={(e) => setPlayerNick(e.target.value)} placeholder="e.g. The Wall" />
              </label>
              <label className="form-field">
                <span>Role</span>
                <select value={playerRole} onChange={(e) => setPlayerRole(e.target.value as PlayerRole)}>
                  <option value="batter">Batter</option>
                  <option value="bowler">Bowler</option>
                  <option value="all-rounder">All-rounder</option>
                </select>
              </label>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button className="button primary" type="submit" disabled={saving} style={{ width: '100%', height: 42 }}>
                  <UserPlus size={16} /> Add to squad
                </button>
              </div>
            </div>
          </form>

          <div style={{ display: 'grid', gap: 10 }}>
            {players.map((p, i) => (
              <div key={p.id} className="card" style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <Avatar name={p.name} photoUrl={p.photoUrl} index={i} />
                <div style={{ flex: 1, minWidth: 160 }}>
                  <strong>{p.name}</strong>
                  <div style={{ fontSize: 11, color: 'var(--muted-foreground)', textTransform: 'capitalize' }}>
                    {p.role} · {p.active ? 'Active' : 'Inactive'} · {p.runs} runs · {p.wickets} wkts
                  </div>
                </div>
                <label className="button" style={{ padding: '8px 12px', fontSize: 11, cursor: 'pointer' }}>
                  <Camera size={14} /> Photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      void handlePhotoUpload(p.id, file);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="button"
                  style={{ padding: '8px 12px', fontSize: 11 }}
                  onClick={() => handleToggleActive(p)}
                >
                  {p.active ? 'Set inactive' : 'Activate'}
                </button>
                <button
                  type="button"
                  className="icon-button danger"
                  aria-label={`Delete ${p.name}`}
                  onClick={() => handleDeletePlayer(p)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Seasons */}
      {tab === 'seasons' && (
        <div style={{ marginTop: 20, display: 'grid', gap: 18 }}>
          <form onSubmit={handleCreateSeason} className="card" style={{ padding: 20 }}>
            <h2 className="display" style={{ fontSize: 22, marginBottom: 14 }}>Create season</h2>
            <div className="form-grid">
              <label className="form-field full">
                <span>Season name</span>
                <input required value={seasonName} onChange={(e) => setSeasonName(e.target.value)} placeholder="e.g. Monsoon Cup 2026" />
              </label>
              <label className="form-field">
                <span>Start date</span>
                <input type="date" required value={seasonStart} onChange={(e) => setSeasonStart(e.target.value)} />
              </label>
              <label className="form-field">
                <span>End date (optional)</span>
                <input type="date" value={seasonEnd} onChange={(e) => setSeasonEnd(e.target.value)} />
              </label>
              <button className="button primary full" type="submit" disabled={saving} style={{ height: 42 }}>
                <Plus size={16} /> Create season
              </button>
            </div>
          </form>

          <div style={{ display: 'grid', gap: 10 }}>
            {seasons.map((s) => (
              <div key={s.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{s.name}</strong>
                  <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                    {s.startDate} to {s.endDate || 'Ongoing'} · {s.matchCount} matches
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-button danger"
                  aria-label={`Delete ${s.name}`}
                  onClick={async () => {
                    if (!window.confirm(`Delete ${s.name} and its matches?`)) return;
                    await api.deleteSeason(s.id);
                    await loadAll();
                    flashSuccess('Season deleted.');
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Manage Existing Matches */}
      {tab === 'history' && (
        <div style={{ marginTop: 20, display: 'grid', gap: 10 }}>
          {matches.map((m) => (
            <div key={m.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <strong>GULLY XI vs {m.opponent}</strong>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                  {m.seasonName} · {m.date} · {m.venue} · {m.ourScore} vs {m.opponentScore || '—'} ({m.result})
                </div>
              </div>
              <button
                type="button"
                className="icon-button danger"
                aria-label={`Delete match vs ${m.opponent}`}
                onClick={() => handleDeleteMatch(m)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          {!matches.length && <p className="empty card">No matches recorded yet.</p>}
        </div>
      )}
    </div>
  );
}
