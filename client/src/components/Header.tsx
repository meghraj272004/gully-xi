import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, LogIn, LogOut, Menu, Shield, X } from 'lucide-react';
import { Ball } from './Ball';
import { useAuth } from '../lib/auth-context';
import type { Season } from '../lib/api';

type HeaderProps = {
  seasons?: Season[];
  seasonId?: string;
  onSeasonChange?: (id: string) => void;
};

export function Header({ seasons = [], seasonId = 'all', onSeasonChange }: HeaderProps) {
  const [menu, setMenu] = useState(false);
  const { isAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';

  async function handleLogout() {
    setMenu(false);
    await logout();
    navigate('/');
  }

  return (
    <header className="header">
      <Link to="/" className="brand" aria-label="GULLY XI home">
        <Ball />
        <div>
          <span className="wordmark">
            GULLY XI<span className="brand-dot">✳</span>
          </span>
          <span className="creator">
            by <strong>Megharaj</strong>
          </span>
        </div>
      </Link>

      <nav className="desktop-nav" aria-label="Main navigation">
        {isHome ? (
          <>
            <a className="selected" href="#overview">Overview</a>
            <a href="#squad">The squad</a>
            <a href="#leaderboards">Leaderboards</a>
            <a href="#matches">Matches</a>
          </>
        ) : (
          <>
            <Link to="/">Scoreboard</Link>
            <Link to="/#squad">The squad</Link>
            <Link to="/#leaderboards">Leaderboards</Link>
            <Link to="/#matches">Matches</Link>
          </>
        )}
        {isAdmin && (
          <Link to="/admin" className={location.pathname === '/admin' ? 'selected' : ''}>
            Admin
          </Link>
        )}
      </nav>

      <div className="header-actions">
        {onSeasonChange && (
          <div className="season-select-wrap">
            <CalendarDays size={14} />
            <select
              className="season-select"
              aria-label="Select season"
              value={seasonId}
              onChange={(e) => onSeasonChange(e.target.value)}
            >
              <option value="all">All seasons</option>
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          className="icon-button"
          aria-label="Open menu"
          aria-expanded={menu}
          onClick={() => setMenu((v) => !v)}
        >
          {menu ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      {menu && (
        <nav className="compact-menu" aria-label="Menu">
          {isHome ? (
            <>
              <a href="#overview" onClick={() => setMenu(false)}>
                Overview <ArrowUpRight size={15} />
              </a>
              <a href="#squad" onClick={() => setMenu(false)}>
                The squad <ArrowUpRight size={15} />
              </a>
              <a href="#leaderboards" onClick={() => setMenu(false)}>
                Leaderboards <ArrowUpRight size={15} />
              </a>
              <a href="#matches" onClick={() => setMenu(false)}>
                Matches <ArrowUpRight size={15} />
              </a>
            </>
          ) : (
            <Link to="/" onClick={() => setMenu(false)}>
              Back to scoreboard <ArrowUpRight size={15} />
            </Link>
          )}
          <div style={{ borderTop: '1px solid var(--border)', margin: '6px 0' }} />
          {isAdmin ? (
            <>
              <Link to="/admin" onClick={() => setMenu(false)}>
                Captain Admin <Shield size={15} />
              </Link>
              <button onClick={handleLogout}>
                Sign out <LogOut size={15} />
              </button>
            </>
          ) : (
            <Link to="/login" onClick={() => setMenu(false)}>
              Captain Sign In <LogIn size={15} />
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
