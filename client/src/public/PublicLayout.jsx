import { Link, NavLink, Outlet } from 'react-router-dom';
import { SiteProvider, useSite } from './SiteContext.jsx';
import { isInternalHref, safeHref } from '../lib/format.js';
import { menuStyleVars, withMenuDefaults } from '../lib/menuSettings.js';

function MenuLink({ item, className = '' }) {
  const content = (
    <>
      {item.icon ? (
        <span className="nav-link__icon" aria-hidden="true">
          {item.icon}
        </span>
      ) : null}
      <span className="nav-link__label">{item.label}</span>
    </>
  );

  if (isInternalHref(item.href)) {
    return (
      <NavLink
        to={item.href}
        end={item.href === '/'}
        className={({ isActive }) => `${className}${isActive ? ' is-active' : ''}`}
      >
        {content}
      </NavLink>
    );
  }
  return (
    <a
      href={safeHref(item.href)}
      className={className}
      target={item.target === '_blank' ? '_blank' : undefined}
      rel={item.target === '_blank' ? 'noopener noreferrer' : undefined}
    >
      {content}
    </a>
  );
}

function MenuItems({ items = [], vertical = false, depth = 0 }) {
  const listClass =
    depth === 0 ? `nav-list ${vertical ? 'nav-list--vertical' : ''}` : 'nav-submenu';

  return (
    <ul className={listClass}>
      {items.map((item) => (
        <li key={item.id} className={item.children?.length ? 'nav-list__item has-children' : 'nav-list__item'}>
          <MenuLink item={item} />
          {item.children?.length > 0 && (
            <MenuItems items={item.children} vertical={vertical} depth={depth + 1} />
          )}
        </li>
      ))}
    </ul>
  );
}

function BrandLink({ site, settings }) {
  const logo = settings.logo;
  const imageUrl = logo.url || site.logo_url;
  const href = logo.href || '/';
  const content = imageUrl ? (
    <img
      src={imageUrl}
      alt={logo.alt || site.name || 'Inicio'}
      className="public-brand__logo"
      style={logo.url ? { maxHeight: `${logo.height}px` } : undefined}
    />
  ) : (
    <span className="public-brand__name">{site.name || 'Mi CMS'}</span>
  );

  if (isInternalHref(href)) {
    return (
      <Link to={href} className="public-brand">
        {content}
      </Link>
    );
  }
  return (
    <a href={safeHref(href)} className="public-brand">
      {content}
    </a>
  );
}

function PublicShell() {
  const { site, menus, loading } = useSite();
  const sidebar = menus.sidebar;
  const hasSidebar = Boolean(sidebar?.items?.length);

  const headerSettings = withMenuDefaults(menus.header?.settings);
  const sidebarSettings = withMenuDefaults(menus.sidebar?.settings);
  const footerSettings = withMenuDefaults(menus.footer?.settings);

  return (
    <div className="public-app">
      <header className="public-header" style={menuStyleVars(menus.header?.settings)}>
        <div className={`public-header__inner public-header__inner--logo-${headerSettings.logo.align}`}>
          <BrandLink site={site} settings={headerSettings} />

          {loading ? (
            <span className="public-header__loading">Cargando…</span>
          ) : (
            <nav
              className={`public-nav nav-align--${headerSettings.align}`}
              aria-label="Navegación principal"
            >
              <MenuItems items={menus.header?.items ?? []} />
            </nav>
          )}

          <div className="public-header__actions">
            <NavLink to="/admin" className="public-admin-link">
              Admin
            </NavLink>
          </div>
        </div>
      </header>

      <div className={`public-body ${hasSidebar ? 'public-body--sidebar' : ''}`}>
        {hasSidebar && (
          <aside className="public-sidebar" style={menuStyleVars(sidebar.settings)}>
            <div className="public-sidebar__container">
              <p className="public-sidebar__title">{sidebar.name}</p>
              <nav className={`public-nav nav-align--${sidebarSettings.align}`} aria-label={sidebar.name}>
                <MenuItems items={sidebar.items} vertical />
              </nav>
            </div>
          </aside>
        )}
        <main className="public-main">
          <Outlet />
        </main>
      </div>

      <footer className="public-footer" style={menuStyleVars(menus.footer?.settings)}>
        <div className="public-footer__inner">
          {menus.footer?.items?.length > 0 && (
            <nav className={`public-nav nav-align--${footerSettings.align}`} aria-label="Navegación del pie">
              <MenuItems items={menus.footer.items} />
            </nav>
          )}
          <p>{site.footer_text || `© ${new Date().getFullYear()} ${site.name || 'Mi CMS'}`}</p>
        </div>
      </footer>
    </div>
  );
}

export default function PublicLayout() {
  return (
    <SiteProvider>
      <PublicShell />
    </SiteProvider>
  );
}
