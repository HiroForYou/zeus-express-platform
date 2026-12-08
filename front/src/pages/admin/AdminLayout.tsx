import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { adminApi, adminLogout, adminSession, AdminMe, ApiError, SESSION_EXPIRED } from '../../api/client';
import './AdminLayout.css';

const LINKS = [
  { to: '/admin/resumen', label: 'Resumen' },
  { to: '/admin/envios', label: 'Envíos' },
  { to: '/admin/tarifas', label: 'Tarifas' },
];

/** Shell for every admin page: session guard, navigation and logout. */
export default function AdminLayout() {
  const navigate = useNavigate();
  const [me, setMe] = useState<AdminMe | null>(null);

  useEffect(() => {
    if (!adminSession.get()) {
      navigate('/admin', { replace: true });
      return;
    }
    adminApi<{ data: AdminMe }>('/api/admin/auth/me')
      .then((r) => setMe(r.data))
      .catch((err) => {
        // Only an invalid or expired session sends the user back to login.
        if (err instanceof ApiError && err.status === 401) {
          adminSession.clear();
          navigate('/admin', { replace: true });
        }
      });
  }, [navigate]);

  // Raised by adminApi when the token cannot be refreshed any more.
  useEffect(() => {
    const onExpired = () => navigate('/admin', { replace: true });
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, [navigate]);

  const logout = async () => {
    await adminLogout();
    navigate('/admin', { replace: true });
  };

  return (
    <div className="admin-shell">
      <a href="#admin-main" className="skip-link">Saltar al contenido</a>
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <Link to="/admin/resumen" className="brand" aria-label="Zeus Express, panel admin">
            <img className="brand-icon" src="/favicon.svg" alt="" width="40" height="40" />
            <span className="brand-name">ZEUS <span>ADMIN</span></span>
          </Link>
          <nav className="admin-nav" aria-label="Administración">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className="admin-nav-link">{l.label}</NavLink>
            ))}
          </nav>
          <div className="admin-user">
            {me && <span className="admin-user-email" title={me.email}>{me.email}</span>}
            <Link to="/" className="admin-site-link">Ver sitio</Link>
            <button type="button" className="btn btn-outline admin-logout" onClick={logout}>
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>
      <div id="admin-main" className="admin-main page-enter">
        <Outlet />
      </div>
    </div>
  );
}
