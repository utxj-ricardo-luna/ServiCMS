import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

const NAV = [
  {
    section: 'Contenido',
    items: [
      { to: '/admin', end: true, label: 'Panel', icon: '▦' },
      { to: '/admin/landing', label: 'Landing', icon: '⌂' },
      { to: '/admin/pages', label: 'Páginas', icon: '▤' },
      { to: '/admin/categories', label: 'Categorías', icon: '◫' },
      { to: '/admin/media', label: 'Medios', icon: '🖼' },
    ],
  },
  {
    section: 'Formularios',
    items: [{ to: '/admin/forms', label: 'Formularios', icon: '✉' }],
  },
  {
    section: 'Estructura',
    items: [{ to: '/admin/menus', label: 'Menús', icon: '☰' }],
  },
  {
    section: 'Cuenta',
    items: [{ to: '/admin/profile', label: 'Mi perfil', icon: '◉' }],
  },
  {
    section: 'Sistema',
    adminOnly: true,
    items: [
      { to: '/admin/appearance', label: 'Apariencia', icon: '◐' },
      { to: '/admin/site-tools', label: 'Respaldos y plantillas', icon: '⇄' },
      { to: '/admin/users', label: 'Usuarios y permisos', icon: '👥' },
    ],
  },
];

function findTitle(pathname) {
  const entries = NAV.flatMap((group) => group.items);
  const match = entries
    .filter((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)))
    .sort((a, b) => b.to.length - a.to.length)[0];
  if (pathname.includes('/edit')) {
    if (pathname.includes('/pages/')) return 'Page Builder';
    if (pathname.includes('/forms/')) return 'Form Builder';
  }
  return match?.label ?? 'Administración';
}

export default function AdminLayout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const flush =
    /\/admin\/(pages|forms)\/[^/]+\/edit/.test(location.pathname) ||
    location.pathname === '/admin/landing';
  const initials = (user?.name || 'A')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className={`admin-shell ${menuOpen ? 'is-menu-open' : ''}`}>
      <aside className="admin-sidebar">
        <Link to="/admin" className="admin-brand" onClick={() => setMenuOpen(false)}>
          <img className="admin-brand__mark" src="/servicms-mark.svg" alt="" />
          <span>
            <strong>ServiCMS</strong>
            <small>Open-source CMS</small>
          </span>
        </Link>

        <nav className="admin-nav">
          {NAV.filter((group) => !group.adminOnly || isAdmin).map((group) => (
            <div className="admin-nav__group" key={group.section}>
              <p>{group.section}</p>
              {group.items
                .filter(
                  (item) =>
                    item.to !== '/admin/landing' ||
                    isAdmin ||
                    user?.access?.can_edit_landing
                )
                .map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `admin-nav__link ${isActive ? 'is-active' : ''}`}
                  onClick={() => setMenuOpen(false)}
                >
                  <span className="admin-nav__icon">{item.icon}</span>
                  {item.label}
                </NavLink>
                ))}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar__footer">
          <Link to="/" target="_blank" className="admin-sidebar__site">
            ↗ Ver sitio público
          </Link>
        </div>
      </aside>

      {menuOpen && <button type="button" className="admin-overlay" onClick={() => setMenuOpen(false)} aria-label="Cerrar menú" />}

      <div className="admin-main">
        <header className="admin-topbar">
          <button type="button" className="admin-menu-btn" onClick={() => setMenuOpen((open) => !open)} aria-label="Abrir menú">
            ☰
          </button>
          <h2>{findTitle(location.pathname)}</h2>

          <div className="admin-topbar__right">
            <div className="admin-user">
              {user?.avatar_url ? (
                <img className="admin-user__avatar" src={user.avatar_url} alt="" />
              ) : (
                <span className="admin-user__avatar">{initials}</span>
              )}
              <span className="admin-user__meta">
                <strong>{user?.name}</strong>
                <small>{user?.role === 'admin' ? 'Administrador' : 'Editor'}</small>
              </span>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleLogout}>
              Salir
            </button>
          </div>
        </header>

        <div className={`admin-content ${flush ? 'admin-content--flush' : ''}`}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
