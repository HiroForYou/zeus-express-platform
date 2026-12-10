import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { adminSession, api, ApiError, errorMessage, LoginResponse } from '../api/client';
import './AdminLogin.css';

/** Eye (password hidden: click to show) or crossed-out eye (password visible: click to hide). */
function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Rejected credentials: both fields are marked (the API does not say which one is wrong).
  const [rejected, setRejected] = useState(false);

  // Already signed in: go straight to the panel (it clears an expired token by itself).
  useEffect(() => {
    if (adminSession.get()) navigate('/admin/resumen', { replace: true });
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRejected(false);
    setLoading(true);
    try {
      const res = await api<LoginResponse>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      adminSession.set(res.data.accessToken);
      navigate('/admin/resumen', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 400)) {
        setRejected(true);
        setError('El email o la contraseña no son correctos.');
      } else {
        setError(errorMessage(err, 'No se pudo iniciar sesión. Inténtalo de nuevo.'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <form onSubmit={handleSubmit} className="admin-login-form" aria-labelledby="admin-login-title" method="post">
        <img className="brand-icon" src="/favicon.svg" alt="" width="48" height="48" />
        <h1 id="admin-login-title">Admin Zeus Express</h1>
        <p className="admin-login-sub">Ingresa con tu cuenta de administrador.</p>
        <label htmlFor="admin-email">Email</label>
        <input
          id="admin-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          enterKeyHint="next"
          required
          value={email}
          className={rejected ? 'api-invalid' : undefined}
          aria-invalid={rejected || undefined}
          onChange={(e) => {
            setEmail(e.target.value);
            setRejected(false);
          }}
        />
        <label htmlFor="admin-password">Contraseña</label>
        <div className="password-field">
          <input
            id="admin-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            enterKeyHint="done"
            required
            value={password}
            className={rejected ? 'api-invalid' : undefined}
            aria-invalid={rejected || undefined}
            onChange={(e) => {
              setPassword(e.target.value);
              setRejected(false);
            }}
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={showPassword}
            aria-controls="admin-password"
          >
            <EyeIcon off={showPassword} />
          </button>
        </div>
        <p className="admin-login-error" role="alert">{error}</p>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
        <Link to="/" className="admin-login-back">← Volver al sitio</Link>
      </form>
    </main>
  );
}
