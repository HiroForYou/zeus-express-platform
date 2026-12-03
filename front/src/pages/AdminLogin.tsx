import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { adminSession, api, ApiError, errorMessage, LoginResponse } from '../api/client';
import './AdminLogin.css';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in: go straight to the panel (it clears an expired token by itself).
  useEffect(() => {
    if (adminSession.get()) navigate('/admin/resumen', { replace: true });
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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
        <span className="brand-mark" aria-hidden="true">ZE</span>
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
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="admin-password">Contraseña</label>
        <input
          id="admin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          enterKeyHint="done"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="admin-login-error" role="alert">{error}</p>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
        </button>
        <Link to="/" className="admin-login-back">← Volver al sitio</Link>
      </form>
    </main>
  );
}
