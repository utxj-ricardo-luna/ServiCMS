import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { isInternalHref, safeHref } from '../lib/format.js';
import { useDocumentTitle } from '../lib/hooks.js';
import { menuStyleVars, withMenuDefaults } from '../lib/menuSettings.js';
import MenuIcon from '../components/MenuIcon.jsx';
import { PageShell, default as RenderEngine } from '../render/RenderEngine.jsx';
import { useSite } from './SiteContext.jsx';

function InlineMenuLink({ item }) {
  const content = (
    <>
      {item.icon ? <MenuIcon name={item.icon} /> : null}
      <span className="nav-link__label">{item.label}</span>
    </>
  );

  if (isInternalHref(item.href)) {
    return (
      <Link to={item.href} end={item.href === '/'}>
        {content}
      </Link>
    );
  }
  return (
    <a
      href={safeHref(item.href)}
      target={item.target === '_blank' ? '_blank' : undefined}
      rel={item.target === '_blank' ? 'noopener noreferrer' : undefined}
    >
      {content}
    </a>
  );
}

function InlineMenuList({ items = [], vertical = false, depth = 0, expanded = false }) {
  const [expandedItems, setExpandedItems] = useState({});
  return (
    <ul
      className={`landing-inline-menu ${vertical ? 'is-vertical' : ''} ${
        depth > 0 ? 'is-submenu' : ''
      } ${depth > 0 && expanded ? 'is-open' : ''}`}
    >
      {items.map((item) => {
        const hasChildren = item.children?.length > 0;
        const isExpanded = Boolean(expandedItems[item.id]);
        return (
          <li
            key={item.id}
            className={`${hasChildren ? 'has-children' : ''} ${isExpanded ? 'is-expanded' : ''}`}
          >
            <InlineMenuLink item={item} />
            {hasChildren && (
              <>
                <button
                  type="button"
                  className="landing-inline-menu__toggle"
                  aria-label={`${isExpanded ? 'Cerrar' : 'Abrir'} submenú de ${item.label}`}
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedItems((current) => ({ ...current, [item.id]: !current[item.id] }))
                  }
                >
                  <span className="material-symbols-outlined" aria-hidden="true">expand_more</span>
                </button>
                <InlineMenuList
                  items={item.children}
                  vertical={vertical}
                  depth={depth + 1}
                  expanded={isExpanded}
                />
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function InlineMenu({ menu, vertical }) {
  if (!menu?.items?.length) return null;
  const settings = withMenuDefaults(menu.settings);
  const isFloating = !vertical && menu.location !== 'footer' && settings.floating;
  const nav = (
    <nav
      className={`landing-inline-menu-nav nav-align--${settings.align} ${
        isFloating ? 'landing-inline-menu-nav--floating' : ''
      }`}
      style={menuStyleVars(menu.settings)}
      aria-label={menu.name}
    >
      <InlineMenuList items={menu.items} vertical={vertical} />
    </nav>
  );
  if (!isFloating) return nav;
  return createPortal(
    nav,
    document.querySelector('.landing-floating-menu-root') ??
      document.querySelector('.public-app') ??
      document.body
  );
}

function SectionItem({ item }) {
  if (item.kind === 'page') {
    if (!item.page) return null;
    return (
      <div className="landing-embedded-page">
        <RenderEngine blocks={item.page.blocks ?? []} />
      </div>
    );
  }
  if (item.kind === 'form') {
    if (!item.form) return null;
    return <PublicFormLazy formId={item.form.id} />;
  }
  if (item.kind === 'menu') {
    return <InlineMenu menu={item.menu} vertical={item.menuLocation === 'sidebar'} />;
  }
  return <RenderEngine blocks={item.blocks ?? []} />;
}

import PublicForm from '../render/PublicForm.jsx';
function PublicFormLazy({ formId }) {
  return <PublicForm formId={formId} />;
}

export default function LandingPage() {
  const { site } = useSite();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useDocumentTitle(site.name || 'Inicio');

  useEffect(() => {
    let alive = true;
    api
      .get('/public/landing')
      .then((response) => {
        if (alive) setData(response.data);
      })
      .catch((err) => {
        if (alive) setError(err.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <div className="public-message">
        <h1>No se pudo cargar la página</h1>
        <p>{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="public-message">
        <div className="spinner" />
        <p>Cargando…</p>
      </div>
    );
  }

  return (
    <PageShell settings={{ ...(data.settings ?? {}), widthPercent: data.settings?.widthPercent ?? 100 }} className="landing">
      {(data.sections ?? [])
        .filter((section) => section.enabled !== false)
        .map((section) => (
          <section
            key={section.id}
            className={`landing-section landing-section--${section.layout || 'vertical'} ${
              section.width === 'container' ? 'is-container' : 'is-full'
            }`}
          >
            {section.items.map((item) => (
              <div
                key={item.id}
                className={`landing-section__item landing-section__item--${item.kind}`}
              >
                <SectionItem item={item} />
              </div>
            ))}
          </section>
        ))}
    </PageShell>
  );
}
