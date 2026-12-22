import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { useAuth } from '../lib/auth-context';
import { Header } from '../components/Header';

export function LoginPage() {
  const { isAdmin, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="site-shell" style={{ paddingBottom: 60 }}>
      <Header />
      <div style={{ maxWidth: 440, margin: '48px auto 0' }}>
        <Link to="/" className="text-button" style={{ marginBottom: 16 }}>
          <ArrowLeft size={16} /> Back to scoreboard
        </Link>

        <div className="card" style={{ padding: 30, background: 'var(--card)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <span className="mini-icon tone-3">
              <Lock size={19} />
            </span>
            <h1 className="display" style={{ fontSize: 30 }}>Captain sign in.</h1>
          </div>
          <p style={{ fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 20, lineHeight: 1.6 }}>
            Viewers can see all stats without logging in. Only the captain (admin) signs in to add
            matches, enter scores, manage players, and upload photos.
          </p>

          {error && (
            <p className="error-banner" role="alert" style={{ marginBottom: 14 }}>
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
            <label className="form-field">
              <span>Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="captain@gullyxi.local"
              />
            </label>

            <label className="form-field">
              <span>Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </label>

            <button className="button primary" type="submit" disabled={submitting} style={{ height: 44, marginTop: 4 }}>
              {submitting ? 'Signing in...' : 'Sign in to Admin'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
