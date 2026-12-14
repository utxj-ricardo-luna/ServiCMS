import DOMPurify from 'dompurify';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { SiteProvider, useSite } from './SiteContext.jsx';
import { isInternalHref, safeHref } from '../lib/format.js';
import { menuStyleVars, withMenuDefaults } from '../lib/menuSettings.js';
import { fontFaceCss, themeStyleVars, withThemeDefaults } from '../lib/siteTheme.js';
import MenuIcon from '../components/MenuIcon.jsx';
import RenderEngine from '../render/RenderEngine.jsx';

function MenuLink({ item, className = '', onNavigate }) {
  const content = (
    <>
      {item.icon ? <MenuIcon name={item.icon} /> : null}
      <span className="nav-link__label">{item.label}</span>
    </>
  );

  if (isInternalHref(item.href)) {
    return (
      <NavLink
        to={item.href}
        end={item.href === '/'}
        className={({ isActive }) => `${className}${isActive ? ' is-active' : ''}`}
        onClick={onNavigate}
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
      onClick={onNavigate}
    >
      {content}
    </a>
  );
}

function MenuItems({ items = [], vertical = false, depth = 0, expanded = false, onNavigate }) {
  const [expandedItems, setExpandedItems] = useState({});
  const listClass =
    depth === 0
      ? `nav-list ${vertical ? 'nav-list--vertical' : ''}`
      : `nav-submenu ${expanded ? 'is-open' : ''}`;

  return (
    <ul className={listClass}>
      {items.map((item) => {
        const hasChildren = item.children?.length > 0;
        const isExpanded = Boolean(expandedItems[item.id]);
        return (
          <li
            key={item.id}
            className={`nav-list__item ${hasChildren ? 'has-children' : ''} ${
              isExpanded ? 'is-expanded' : ''
            }`}
          >
            <MenuLink item={item} onNavigate={onNavigate} />
            {hasChildren && (
              <>
                <button
                  type="button"
                  className="nav-submenu-toggle"
                  aria-label={`${isExpanded ? 'Cerrar' : 'Abrir'} submenú de ${item.label}`}
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedItems((current) => ({ ...current, [item.id]: !current[item.id] }))
                  }
                >
                  <span className="material-symbols-outlined" aria-hidden="true">expand_more</span>
                </button>
                <MenuItems
                  items={item.children}
                  vertical={vertical}
                  depth={depth + 1}
                  expanded={isExpanded}
                  onNavigate={onNavigate}
                />
              </>
            )}
          </li>
        );
      })}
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
    <span className="public-brand__name">{site.name || 'ServiCMS'}</span>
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

function Topbar({ settings }) {
  const topbar = settings?.topbar ?? {};
  if (topbar.enabled !== true) return null;

  const whatsappNumber = String(topbar.whatsapp ?? '').replace(/\D/g, '');
  const socials = [
    ['facebook', 'Facebook', 'f'],
    ['instagram', 'Instagram', '◎'],
    ['x', 'X', '𝕏'],
  ].filter(([key]) => topbar[key]);

  return (
    <div className="public-topbar">
      <div className="public-topbar__inner">
        <div className="public-topbar__contacts">
          {topbar.location && (
            topbar.locationUrl ? (
              <a href={safeHref(topbar.locationUrl)} target="_blank" rel="noopener noreferrer">
                <span aria-hidden="true">⌖</span> {topbar.location}
              </a>
            ) : (
              <span><span aria-hidden="true">⌖</span> {topbar.location}</span>
            )
          )}
          {topbar.phone && (
            <a href={safeHref(`tel:${topbar.phone}`)}>
              <span aria-hidden="true">☎</span> {topbar.phone}
            </a>
          )}
          {topbar.email && (
            <a href={safeHref(`mailto:${topbar.email}`)}>
              <span aria-hidden="true">✉</span> {topbar.email}
            </a>
          )}
          {whatsappNumber && (
            <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer">
              <span aria-hidden="true">◉</span> WhatsApp
            </a>
          )}
        </div>
        {socials.length > 0 && (
          <nav className="public-topbar__socials" aria-label="Redes sociales">
            {socials.map(([key, label, icon]) => (
              <a
                key={key}
                href={safeHref(topbar[key])}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
              >
                {icon}
              </a>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}

function PublicShell() {
  const { site, menus, loading } = useSite();
  const location = useLocation();
  const [headerOpen, setHeaderOpen] = useState(false);
  const sidebar = menus.sidebar;
  const hasSidebar = Boolean(sidebar?.items?.length);

  const headerSettings = withMenuDefaults(menus.header?.settings);
  const isFloatingLandingHeader =
    location.pathname === '/' && Boolean(menus.header) && headerSettings.floating;
  const sidebarSettings = withMenuDefaults(menus.sidebar?.settings);
  const footerSettings = withMenuDefaults(menus.footer?.settings);
  const theme = withThemeDefaults(site.theme);
  const footerDesign = site.footer_design ?? null;
  const footerBlocks = Array.isArray(footerDesign?.blocks) ? footerDesign.blocks : [];
  const footerLayout = ['split', 'stacked', 'centered'].includes(footerDesign?.layout)
    ? footerDesign.layout
    : 'split';
  const footerStyle = {
    ...menuStyleVars(menus.footer?.settings),
    backgroundColor: footerDesign?.backgroundColor || undefined,
    color: footerDesign?.textColor || undefined,
    '--footer-padding-y': `${Math.min(80, Math.max(8, Number(footerDesign?.paddingY) || 24))}px`,
  };
  const sidebarPosition = sidebarSettings.sidebarPosition === 'right' ? 'public-body--sidebar-right' : '';

  return (
    <div className="public-app" data-theme={theme.mode} style={themeStyleVars(theme)}>
      <style>{fontFaceCss(theme.customFonts)}</style>
      <div className="landing-floating-menu-root" />
      <header
        className={`public-header ${isFloatingLandingHeader ? 'public-header--floating' : ''}`}
        style={menuStyleVars(menus.header?.settings)}
      >
        <Topbar settings={headerSettings} />
        <div className={`public-header__inner public-header__inner--logo-${headerSettings.logo.align}`}>
          <BrandLink site={site} settings={headerSettings} />

          <button
            type="button"
            className="public-header__toggle"
            aria-label={headerOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={headerOpen}
            aria-controls="public-header-nav"
            onClick={() => setHeaderOpen((open) => !open)}
          >
            <span aria-hidden="true">{headerOpen ? '×' : '☰'}</span>
          </button>

          {loading ? (
            <span className="public-header__loading">Cargando…</span>
          ) : (
            <nav
              id="public-header-nav"
              className={`public-nav public-nav--header nav-align--${headerSettings.align} ${
                headerOpen ? 'is-open' : ''
              }`}
              aria-label="Navegación principal"
            >
              <MenuItems items={menus.header?.items ?? []} onNavigate={() => setHeaderOpen(false)} />
            </nav>
          )}

        </div>
      </header>

      <div className={`public-body ${hasSidebar ? `public-body--sidebar ${sidebarPosition}` : ''}`}>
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

      <footer className={`public-footer public-footer--${footerLayout}`} style={footerStyle}>
        <div className={`public-footer__inner public-footer__inner--${footerLayout} ${
          footerBlocks.length > 0 ? 'public-footer__inner--has-blocks' : ''
        }`}>
          {footerDesign?.showMenu !== false && menus.footer?.items?.length > 0 && (
            <nav className={`public-nav nav-align--${footerSettings.align}`} aria-label="Navegación del pie">
              <MenuItems items={menus.footer.items} />
            </nav>
          )}
          {footerDesign ? (
            <div
              className="public-footer__content"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(footerDesign.html || '') }}
            />
          ) : (
            <p className="public-footer__content">
              {site.footer_text || `© ${new Date().getFullYear()} ${site.name || 'ServiCMS'}`}
            </p>
          )}
          {footerBlocks.length > 0 && (
            <div className="public-footer__blocks">
              <RenderEngine blocks={footerBlocks} />
            </div>
          )}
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
