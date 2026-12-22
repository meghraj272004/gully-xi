import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Target, Trophy, Users, Zap } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, type PlayerMatchPoint, type PlayerStats, type Season } from '../lib/api';
import { Header } from '../components/Header';
import { Avatar } from '../components/Avatar';

export function PlayerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [seasonId, setSeasonId] = useState('all');
  const [player, setPlayer] = useState<PlayerStats | null>(null);
  const [history, setHistory] = useState<PlayerMatchPoint[]>([]);
  const [metric, setMetric] = useState<'runs' | 'wickets' | 'heroPoints'>('runs');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getSeasons().then((res) => setSeasons(res.seasons)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getPlayerProfile(id, seasonId)
      .then((res) => {
        if (!active) return;
        setPlayer(res.player);
        setHistory(res.matchHistory);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load player profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, seasonId]);

  const chartData = history.map((m) => ({
    label: `${m.date.slice(5)} vs ${m.opponent.split(' ')[0]}`,
    fullOpponent: m.opponent,
    runs: m.runs,
    wickets: m.wickets,
    heroPoints: m.heroPoints,
  }));

  return (
    <div className="site-shell" style={{ paddingBottom: 60 }}>
      <Header seasons={seasons} seasonId={seasonId} onSeasonChange={setSeasonId} />

      <div style={{ paddingTop: 24 }}>
        <Link to="/" className="text-button">
          <ArrowLeft size={16} /> Back to scoreboard
        </Link>
      </div>

      {error && (
        <div className="error-banner" style={{ marginTop: 16 }}>
          {error}
        </div>
      )}

      {loading && !player && (
        <p style={{ padding: 40, textAlign: 'center', color: 'var(--muted-foreground)' }}>
          Loading player profile...
        </p>
      )}

      {player && (
        <>
          <section
            className="card"
            style={{
              marginTop: 16,
              padding: 28,
              background: 'var(--mint)',
              borderColor: 'oklch(.84 .045 155)',
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              flexWrap: 'wrap',
            }}
          >
            <Avatar name={player.name} photoUrl={player.photoUrl} large />
            <div style={{ flex: 1, minWidth: 220 }}>
              <span className="role-tag tone-3" style={{ marginTop: 0 }}>
                {player.role}
              </span>
              <h1 className="display" style={{ fontSize: 40, marginTop: 8 }}>
                {player.name}
              </h1>
              {player.nickname && (
                <p style={{ color: 'var(--muted-foreground)', marginTop: 4 }}>“{player.nickname}”</p>
              )}
              <p style={{ fontSize: 12, marginTop: 10 }}>
                Hero points: <strong>{player.heroPoints}</strong> ({player.runs} runs + 20×
                {player.wickets} wkts + 10×{player.catches} catches)
              </p>
            </div>
          </section>

          <section className="summary-grid" style={{ marginTop: 20 }}>
            {[
              { label: 'Total runs', value: player.runs, sub: `Best: ${player.highestScore}${player.highestScoreNotOut ? '*' : ''}`, icon: Zap, tone: 0 },
              { label: 'Average / S/R', value: player.average === null ? '—' : player.average.toFixed(1), sub: `Strike rate: ${player.strikeRate.toFixed(1)}`, icon: Trophy, tone: 1 },
              { label: 'Wickets', value: player.wickets, sub: `Econ: ${player.economy.toFixed(1)} (${player.oversBowled} ov)`, icon: Target, tone: 2 },
              { label: 'Matches / Ct', value: player.matches, sub: `${player.catches} catches · ${player.fours}×4, ${player.sixes}×6`, icon: Users, tone: 3 },
            ].map((item) => (
              <div className={`summary-card tone-${item.tone}`} key={item.label}>
                <div>
                  <span>{item.label}</span>
                  <item.icon size={19} />
                </div>
                <strong className="display">{item.value}</strong>
                <small>{item.sub}</small>
              </div>
            ))}
          </section>

          <section className="card" style={{ marginTop: 28, padding: 24 }}>
            <div className="section-heading" style={{ marginBottom: 16 }}>
              <div>
                <p className="eyebrow">MATCH-BY-MATCH FORM</p>
                <h2 className="display" style={{ fontSize: 26 }}>Performance chart.</h2>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {([
                  ['runs', 'Runs'],
                  ['wickets', 'Wickets'],
                  ['heroPoints', 'Hero Pts'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    className={`button ${metric === key ? 'primary' : ''}`}
                    style={{ padding: '7px 12px', fontSize: 11 }}
                    onClick={() => setMetric(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {chartData.length > 0 ? (
              <div style={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="oklch(.9 .013 80)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 10,
                        border: '1px solid oklch(.235 .021 251)',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey={metric}
                      fill={
                        metric === 'wickets'
                          ? 'oklch(.72 .12 43)'
                          : metric === 'heroPoints'
                            ? 'oklch(.65 .11 295)'
                            : 'oklch(.62 .12 156)'
                      }
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="empty">No match performances yet for this season.</p>
            )}
          </section>

          <section className="card" style={{ marginTop: 22, padding: 22, overflowX: 'auto' }}>
            <h3 className="display" style={{ fontSize: 21, marginBottom: 14 }}>Match log</h3>
            {history.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, minWidth: 540 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted-foreground)', fontSize: 10 }}>
                    <th style={{ textAlign: 'left', padding: '8px 6px' }}>DATE</th>
                    <th style={{ textAlign: 'left', padding: '8px 6px' }}>OPPONENT</th>
                    <th style={{ textAlign: 'right', padding: '8px 6px' }}>R (B)</th>
                    <th style={{ textAlign: 'right', padding: '8px 6px' }}>S/R</th>
                    <th style={{ textAlign: 'right', padding: '8px 6px' }}>W/R (OV)</th>
                    <th style={{ textAlign: 'right', padding: '8px 6px' }}>CT</th>
                    <th style={{ textAlign: 'right', padding: '8px 6px' }}>HERO PTS</th>
                  </tr>
                </thead>
                <tbody>
                  {[...history].reverse().map((m) => (
                    <tr key={m.matchId} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 6px' }}>{m.date}</td>
                      <td style={{ padding: '10px 6px', fontWeight: 600 }}>vs {m.opponent}</td>
                      <td style={{ textAlign: 'right', padding: '10px 6px' }}>
                        {m.runs} ({m.balls}){!m.out && <span style={{ color: 'var(--green)' }}>*</span>}
                      </td>
                      <td style={{ textAlign: 'right', padding: '10px 6px' }}>{m.strikeRate.toFixed(1)}</td>
                      <td style={{ textAlign: 'right', padding: '10px 6px' }}>
                        {m.wickets}/{m.runsConceded} ({m.overs})
                      </td>
                      <td style={{ textAlign: 'right', padding: '10px 6px' }}>{m.catches}</td>
                      <td style={{ textAlign: 'right', padding: '10px 6px', fontWeight: 700, color: 'var(--green)' }}>
                        {m.heroPoints}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="empty">No matches played in this selection.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
