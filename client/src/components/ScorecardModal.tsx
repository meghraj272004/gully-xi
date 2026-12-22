import { useEffect, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { api, type MatchDetail } from '../lib/api';

type Props = {
  matchId: string;
  onClose: () => void;
};

export function ScorecardModal({ matchId, onClose }: Props) {
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getMatch(matchId)
      .then((res) => {
        if (active) setMatch(res.match);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load scorecard');
      });
    return () => {
      active = false;
    };
  }, [matchId]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 className="display" style={{ fontSize: 28 }}>Match scorecard.</h2>
            {match && (
              <p style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 4 }}>
                {match.seasonName} · {match.date} · {match.venue}
                {match.oversLimit ? ` · ${match.oversLimit} overs` : ''}
              </p>
            )}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close scorecard">
            <X size={18} />
          </button>
        </div>

        {error && <p className="error-banner" style={{ marginTop: 14 }}>{error}</p>}
        {!match && !error && (
          <p style={{ padding: '28px 0', textAlign: 'center', color: 'var(--muted-foreground)' }}>
            Loading scorecard...
          </p>
        )}

        {match && (
          <>
            <div style={{ marginTop: 14 }}>
              <span
                className={`result-tag ${
                  match.result === 'Won' ? 'win' : match.result === 'Lost' ? 'loss' : 'neutral'
                }`}
              >
                {match.result}
              </span>
            </div>

            <div className="score-preview">
              <div>
                <span>GULLY XI</span>
                <strong>{match.ourScore}</strong>
              </div>
              <span style={{ color: 'var(--muted-foreground)', fontWeight: 700, fontSize: 12 }}>VS</span>
              <div>
                <span>{match.opponent}</span>
                <strong>{match.opponentScore || '—'}</strong>
              </div>
            </div>

            {match.detail && <p style={{ fontWeight: 600, fontSize: 13 }}>{match.detail}</p>}

            {match.playerOfMatch && (
              <div className="pom">
                <Trophy size={20} />
                <span>
                  <small>PLAYER OF THE MATCH ({match.playerOfMatch.heroPoints} PTS)</small>
                  <strong>
                    {match.playerOfMatch.name} · {match.playerOfMatch.runs} ({match.playerOfMatch.balls})
                    {match.playerOfMatch.wickets > 0
                      ? ` · ${match.playerOfMatch.wickets}/${match.playerOfMatch.runsConceded}`
                      : ''}
                    {match.playerOfMatch.catches > 0 ? ` · ${match.playerOfMatch.catches} ct` : ''}
                  </strong>
                </span>
              </div>
            )}

            {match.performances.length > 0 && (
              <div style={{ overflowX: 'auto', marginTop: 14 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--muted-foreground)', fontSize: 10 }}>
                      <th style={{ textAlign: 'left', padding: '8px 6px' }}>PLAYER</th>
                      <th style={{ textAlign: 'right', padding: '8px 6px' }}>R(B)</th>
                      <th style={{ textAlign: 'right', padding: '8px 6px' }}>4/6</th>
                      <th style={{ textAlign: 'right', padding: '8px 6px' }}>W/R</th>
                      <th style={{ textAlign: 'right', padding: '8px 6px' }}>OV</th>
                      <th style={{ textAlign: 'right', padding: '8px 6px' }}>CT</th>
                      <th style={{ textAlign: 'right', padding: '8px 6px' }}>PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {match.performances.map((p) => (
                      <tr key={p.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '9px 6px', fontWeight: 600 }}>
                          {p.playerName}
                          {!p.out && <span style={{ color: 'var(--green)' }}>*</span>}
                        </td>
                        <td style={{ textAlign: 'right', padding: '9px 6px' }}>
                          {p.runs} ({p.balls})
                        </td>
                        <td style={{ textAlign: 'right', padding: '9px 6px', color: 'var(--muted-foreground)' }}>
                          {p.fours}/{p.sixes}
                        </td>
                        <td style={{ textAlign: 'right', padding: '9px 6px' }}>
                          {p.wickets}/{p.runsConceded}
                        </td>
                        <td style={{ textAlign: 'right', padding: '9px 6px', color: 'var(--muted-foreground)' }}>
                          {p.overs}
                        </td>
                        <td style={{ textAlign: 'right', padding: '9px 6px' }}>{p.catches}</td>
                        <td style={{ textAlign: 'right', padding: '9px 6px', fontWeight: 700, color: 'var(--green)' }}>
                          {p.heroPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
