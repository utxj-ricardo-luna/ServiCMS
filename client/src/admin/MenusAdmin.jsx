import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import {
  DEFAULT_MENU_LOGO,
  DEFAULT_MENU_STYLES,
  menuStyleVars,
  withMenuDefaults,
} from '../lib/menuSettings.js';
import { useAuth } from '../auth/AuthContext.jsx';
import MediaPicker from '../components/MediaPicker.jsx';
import { Badge, EmptyState, Field, Loading, Modal, Notice, PageHeader, Switch } from './ui.jsx';

const LOCATIONS = [
  { value: 'header', label: 'Cabecera (horizontal)' },
  { value: 'sidebar', label: 'Lateral (vertical)' },
  { value: 'footer', label: 'Pie de página' },
];

const LOCATION_LABELS = { header: 'Cabecera', sidebar: 'Lateral', footer: 'Pie' };

const MAX_MENU_DEPTH = 8;

const ICON_SUGGESTIONS = [
  '🏠',
  '📄',
  '📞',
  '✉️',
  '🛒',
  '🖼️',
  '📰',
  '⭐',
  '📍',
  '👥',
  '🔒',
  '🔗',
  '📊',
  '🎯',
  '☰',
  '→',
];

const COLOR_FIELDS = [
  ['barBackground', 'Color de la barra', '#ffffff'],
  ['containerBackground', 'Fondo del contenedor del menú', 'transparent'],
  ['itemBackground', 'Fondo de las opciones', 'transparent'],
  ['textColor', 'Color del texto', '#4b5563'],
  ['hoverBackground', 'Fondo al pasar el ratón (hover)', '#f9fafb'],
  ['hoverTextColor', 'Texto al pasar el ratón (hover)', '#4338ca'],
  ['submenuBackground', 'Fondo del submenú', '#ffffff'],
  ['submenuTextColor', 'Texto del submenú', '#4b5563'],
  ['submenuHoverBackground', 'Fondo hover del submenú', '#f9fafb'],
  ['submenuHoverTextColor', 'Texto hover del submenú', '#4338ca'],
];

function blankItem(pages, type = 'page') {
  const firstPage = pages[0];
  return {
    id: crypto.randomUUID(),
    label: type === 'page' ? firstPage?.title ?? 'Página' : 'Enlace externo',
    type,
    pageId: type === 'page' ? firstPage?.id ?? null : null,
    url: type === 'url' ? 'https://' : null,
    target: '_self',
    icon: '',
    children: [],
  };
}

function prepareMenu(menu) {
  return {
    ...structuredClone(menu),
    settings: withMenuDefaults(menu.settings),
  };
}

function ItemEditor({ item, index, depth, pages, onChange, onRemove, onMove, isFirst, isLast, canDelete }) {
  const children = item.children ?? [];
  const patch = (values) => onChange({ ...item, ...values });

  const changeType = (type) => {
    if (type === 'page') {
      const page = pages.find((candidate) => candidate.id === item.pageId) ?? pages[0];
      patch({ type, pageId: page?.id ?? null, url: null, label: page?.title ?? item.label });
    } else {
      patch({ type, url: item.url && item.url !== '#' ? item.url : 'https://', pageId: null });
    }
  };

  const changePage = (pageId) => {
    const page = pages.find((candidate) => candidate.id === pageId);
    patch({ pageId, label: page?.title ?? item.label });
  };

  const updateChild = (childIndex, next) =>
    patch({ children: children.map((child, position) => (position === childIndex ? next : child)) });

  const removeChild = (childIndex) =>
    patch({ children: children.filter((_, position) => position !== childIndex) });

  const moveChild = (childIndex, direction) => {
    const target = childIndex + direction;
    if (target < 0 || target >= children.length) return;
    const next = [...children];
    [next[childIndex], next[target]] = [next[target], next[childIndex]];
    patch({ children: next });
  };

  return (
    <div className={`menu-item ${depth > 0 ? 'menu-item--child' : ''}`}>
      <div className="menu-item__head">
        <span className="menu-item__handle" aria-hidden="true">⠿</span>
        <input
          className="input input--sm"
          value={item.label}
          placeholder="Etiqueta del enlace"
          onChange={(event) => patch({ label: event.target.value })}
        />
        <input
          className="input input--sm menu-item__icon"
          list="menu-icon-suggestions"
          value={item.icon ?? ''}
          placeholder="Icono"
          title="Icono o emoji que aparece antes de la etiqueta"
          onChange={(event) => patch({ icon: event.target.value })}
        />
        <select
          className="input input--sm menu-item__type"
          value={item.type}
          onChange={(event) => changeType(event.target.value)}
        >
          <option value="page">Página del CMS</option>
          <option value="url">URL externa</option>
        </select>
        <div className="menu-item__actions">
          <button type="button" className="icon-btn" onClick={() => onMove(index, -1)} disabled={isFirst} title="Subir">
            ↑
          </button>
          <button type="button" className="icon-btn" onClick={() => onMove(index, 1)} disabled={isLast} title="Bajar">
            ↓
          </button>
          {canDelete && (
            <button type="button" className="icon-btn icon-btn--danger" onClick={() => onRemove(index)} title="Eliminar">
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="menu-item__body">
        {item.type === 'page' ? (
          <select className="input input--sm" value={item.pageId ?? ''} onChange={(event) => changePage(event.target.value)}>
            <option value="">— Selecciona una página —</option>
            {pages.map((page) => (
              <option key={page.id} value={page.id}>
                {page.title} (/{page.slug}){page.status === 'draft' ? ' · borrador' : ''}
              </option>
            ))}
          </select>
        ) : (
          <input
            className="input input--sm"
            value={item.url ?? ''}
            placeholder="https://ejemplo.com"
            onChange={(event) => patch({ url: event.target.value })}
          />
        )}

        <select
          className="input input--sm menu-item__target"
          value={item.target ?? '_self'}
          onChange={(event) => patch({ target: event.target.value })}
        >
          <option value="_self">Misma pestaña</option>
          <option value="_blank">Nueva pestaña</option>
        </select>
      </div>

      {depth < MAX_MENU_DEPTH && (
        <div className="menu-item__footer">
          <div className="menu-item__footer-head">
            <span>
              {children.length === 0
                ? 'Sin subenlaces'
                : `${children.length} subenlace${children.length === 1 ? '' : 's'}`}
            </span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => patch({ children: [...children, blankItem(pages, 'page')] })}
            >
              + Añadir subenlace
            </button>
          </div>

          {children.length > 0 && (
            <div className="menu-item__children">
              {children.map((child, childIndex) => (
                <ItemEditor
                  key={child.id}
                  item={child}
                  index={childIndex}
                  depth={depth + 1}
                  pages={pages}
                  isFirst={childIndex === 0}
                  isLast={childIndex === children.length - 1}
                  canDelete={canDelete}
                  onChange={(next) => updateChild(childIndex, next)}
                  onRemove={removeChild}
                  onMove={moveChild}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function colorInputValue(value) {
  const color = String(value ?? '').trim();
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) {
    return `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
  }
  return '#ffffff';
}

function ColorControl({ label, value, placeholder, onChange }) {
  return (
    <Field label={label}>
      <div className="color-row">
        <input
          type="color"
          value={colorInputValue(value)}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          className="input"
          value={value ?? ''}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => onChange('')}
          title="Usar el color del tema"
        >
          Auto
        </button>
      </div>
    </Field>
  );
}

const PREVIEW_FALLBACK_ITEMS = [
  { id: 'preview-1', label: 'Inicio', icon: '🏠' },
  { id: 'preview-2', label: 'Servicios', icon: '⭐' },
  { id: 'preview-3', label: 'Contacto', icon: '✉️' },
];

function MenuDesignSettings({ settings, items = [], location, onChange }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [backgroundPickerOpen, setBackgroundPickerOpen] = useState(false);
  const logo = { ...DEFAULT_MENU_LOGO, ...(settings.logo ?? {}) };
  const styles = { ...DEFAULT_MENU_STYLES, ...(settings.styles ?? {}) };
  const topbar = settings.topbar ?? {};
  const previewItems = (items.length > 0 ? items : PREVIEW_FALLBACK_ITEMS).slice(0, 5);

  const patch = (patchValue) => onChange({ ...settings, ...patchValue });
  const patchLogo = (patchValue) => patch({ logo: { ...logo, ...patchValue } });
  const patchStyle = (patchValue) => patch({ styles: { ...styles, ...patchValue } });
  const patchTopbar = (patchValue) => patch({ topbar: { ...topbar, ...patchValue } });

  return (
    <details className="menu-design" open>
      <summary>Diseño, logotipo y colores</summary>
      <div className="menu-design__body">
        <div className="menu-preview" style={menuStyleVars(settings)}>
          <div className={`menu-preview__bar menu-preview__bar--logo-${logo.align ?? 'left'}`}>
            <span className="menu-preview__brand">
              {logo.url ? (
                <img
                  src={logo.url}
                  alt=""
                  style={{ maxHeight: `${Math.min(logo.height ?? 38, 46)}px` }}
                />
              ) : (
                <span className="menu-preview__brand-text">Tu sitio</span>
              )}
            </span>
            <span className={`menu-preview__links nav-align--${settings.align ?? 'left'}`}>
              {previewItems.map((item, index) => (
                <span key={item.id ?? index} className="menu-preview__item">
                  {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
                  <span>{item.label || 'Enlace'}</span>
                </span>
              ))}
            </span>
            <span className="menu-preview__action">Admin</span>
          </div>
          <p className="menu-preview__caption">Vista previa de la barra con los colores y la alineación elegidos.</p>
        </div>

        <h4 className="inspector__section-title">Disposición</h4>
        <div className="grid-2">
          <Field
            label="Alineación de los enlaces"
            help="Izquierda, centro o derecha dentro del contenedor del menú."
          >
            <select className="input" value={settings.align ?? 'left'} onChange={(event) => patch({ align: event.target.value })}>
              <option value="left">Izquierda</option>
              <option value="center">Centro</option>
              <option value="right">Derecha</option>
            </select>
          </Field>
          <Field
            label="Alineación del logotipo"
            help="Posición del logotipo dentro de la barra del menú."
          >
            <select className="input" value={logo.align ?? 'left'} onChange={(event) => patchLogo({ align: event.target.value })}>
              <option value="left">Izquierda</option>
              <option value="center">Centro</option>
              <option value="right">Derecha</option>
            </select>
          </Field>
          <Field label="Formato del texto de las opciones">
            <select
              className="input"
              value={settings.textTransform ?? 'none'}
              onChange={(event) => patch({ textTransform: event.target.value })}
            >
              <option value="none">Como se escribió</option>
              <option value="uppercase">MAYÚSCULAS</option>
              <option value="lowercase">minúsculas</option>
              <option value="capitalize">Inicial en mayúscula</option>
            </select>
          </Field>
          {location === 'sidebar' && (
            <Field label="Ubicación de la barra lateral">
              <select
                className="input"
                value={settings.sidebarPosition ?? 'left'}
                onChange={(event) => patch({ sidebarPosition: event.target.value })}
              >
                <option value="left">Izquierda</option>
                <option value="right">Derecha</option>
              </select>
            </Field>
          )}
        </div>
        {location === 'header' && (
          <Switch
            checked={settings.floating !== false}
            onChange={(floating) => patch({ floating })}
            label="Menú flotante sobre la landing"
          />
        )}

        <h4 className="inspector__section-title">Logotipo de la barra</h4>
        <Field label="Imagen del logotipo" help="Si no eliges una imagen, se usará el logotipo o el nombre del sitio.">
          <div className="media-field">
            {logo.url ? (
              <div className="media-field__preview">
                <img src={logo.url} alt="" />
                <button type="button" className="btn btn--outline btn--sm" onClick={() => setPickerOpen(true)}>
                  Cambiar
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => patchLogo({ url: '', mediaId: null })}
                >
                  Quitar
                </button>
              </div>
            ) : (
              <button type="button" className="media-field__empty" onClick={() => setPickerOpen(true)}>
                🖼️ Seleccionar logotipo
              </button>
            )}
          </div>
        </Field>

        <div className="grid-2">
          <Field label="Texto alternativo">
            <input
              className="input"
              value={logo.alt ?? ''}
              placeholder="Nombre de la empresa"
              onChange={(event) => patchLogo({ alt: event.target.value })}
            />
          </Field>
          <Field label="Enlace del logotipo">
            <input
              className="input"
              value={logo.href ?? ''}
              placeholder="/"
              onChange={(event) => patchLogo({ href: event.target.value })}
            />
          </Field>
        </div>

        <Field label={`Altura del logotipo: ${logo.height ?? 38}px`}>
          <input
            type="range"
            min="16"
            max="120"
            step="1"
            value={logo.height ?? 38}
            onChange={(event) => patchLogo({ height: Number(event.target.value) })}
          />
        </Field>

        <h4 className="inspector__section-title">Colores</h4>
        {location === 'header' && (
          <Switch
            checked={styles.barBackground === 'transparent'}
            onChange={(transparent) => patchStyle({ barBackground: transparent ? 'transparent' : '' })}
            label="Barra de menú transparente"
          />
        )}
        <div className="grid-2">
          {COLOR_FIELDS.map(([key, label, placeholder]) => (
            <ColorControl
              key={key}
              label={label}
              value={styles[key]}
              placeholder={placeholder}
              onChange={(value) => patchStyle({ [key]: value })}
            />
          ))}
        </div>
        <p className="field__help">
          Los colores afectan a la barra, al contenedor y a las opciones del menú. Pulsa <strong>Auto</strong> para
          volver al estilo del tema.
        </p>

        <h4 className="inspector__section-title">Imagen de fondo de la barra</h4>
        <div className="media-field">
          {styles.barBackgroundImageUrl ? (
            <div className="media-field__preview">
              <img src={styles.barBackgroundImageUrl} alt="Fondo de la barra" />
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setBackgroundPickerOpen(true)}
              >
                Cambiar
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => patchStyle({ barBackgroundImageUrl: '', barBackgroundMediaId: null })}
              >
                Quitar
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="media-field__empty"
              onClick={() => setBackgroundPickerOpen(true)}
            >
              🖼️ Seleccionar imagen de fondo
            </button>
          )}
        </div>
      </div>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(media) =>
          patchLogo({
            url: media.public_url,
            mediaId: media.id,
            alt: media.alt_text || logo.alt || '',
          })
        }
      />
      <MediaPicker
        open={backgroundPickerOpen}
        onClose={() => setBackgroundPickerOpen(false)}
        onSelect={(media) =>
          patchStyle({
            barBackgroundImageUrl: media.public_url,
            barBackgroundMediaId: media.id,
          })
        }
      />

      {location === 'header' && (
        <div className="menu-design__body menu-topbar-settings">
          <h4 className="inspector__section-title">Barra superior de contacto</h4>
          <Switch
            checked={topbar.enabled === true}
            onChange={(enabled) => patchTopbar({ enabled })}
            label="Mostrar barra superior"
          />
          {topbar.enabled === true && (
            <>
              <Field label="Ubicación o mensaje">
                <input
                  className="input"
                  maxLength={180}
                  placeholder="Dirección, horario o mensaje breve"
                  value={topbar.location ?? ''}
                  onChange={(event) => patchTopbar({ location: event.target.value })}
                />
              </Field>
              <Field label="Enlace de ubicación (opcional)">
                <input
                  className="input"
                  type="url"
                  placeholder="https://maps.google.com/…"
                  value={topbar.locationUrl ?? ''}
                  onChange={(event) => patchTopbar({ locationUrl: event.target.value })}
                />
              </Field>
              <div className="grid-2">
                <Field label="Teléfono">
                  <input
                    className="input"
                    type="tel"
                    value={topbar.phone ?? ''}
                    onChange={(event) => patchTopbar({ phone: event.target.value })}
                  />
                </Field>
                <Field label="Correo">
                  <input
                    className="input"
                    type="email"
                    value={topbar.email ?? ''}
                    onChange={(event) => patchTopbar({ email: event.target.value })}
                  />
                </Field>
                <Field label="WhatsApp (número internacional)">
                  <input
                    className="input"
                    type="tel"
                    placeholder="+521234567890"
                    value={topbar.whatsapp ?? ''}
                    onChange={(event) => patchTopbar({ whatsapp: event.target.value })}
                  />
                </Field>
              </div>
              <h5>Redes sociales</h5>
              <div className="grid-2">
                {[
                  ['facebook', 'Facebook'],
                  ['instagram', 'Instagram'],
                  ['x', 'X'],
                ].map(([key, label]) => (
                  <Field label={label} key={key}>
                    <input
                      className="input"
                      type="url"
                      placeholder="https://…"
                      value={topbar[key] ?? ''}
                      onChange={(event) => patchTopbar({ [key]: event.target.value })}
                    />
                  </Field>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </details>
  );
}

export default function MenusAdmin() {
  const { isAdmin } = useAuth();
  const [menus, setMenus] = useState([]);
  const [pages, setPages] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dirty, setDirty] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newMenu, setNewMenu] = useState({ name: '', location: 'header', is_active: true });

  const publishedPages = useMemo(
    () => pages.filter((page) => page.status === 'published').concat(pages.filter((page) => page.status !== 'published')),
    [pages]
  );

  const selectMenu = (menu) => {
    setSelectedId(menu.id);
    setDraft(prepareMenu(menu));
    setDirty(false);
  };

  const load = (preferredId = selectedId) => {
    setLoading(true);
    return Promise.all([api.get('/menus'), api.get('/pages?limit=100')])
      .then(([menusResponse, pagesResponse]) => {
        setMenus(menusResponse.data);
        setPages(pagesResponse.data);
        const target =
          menusResponse.data.find((menu) => menu.id === preferredId) ?? menusResponse.data[0] ?? null;
        if (target) selectMenu(target);
        else {
          setSelectedId(null);
          setDraft(null);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const change = (patch) => {
    setDraft((previous) => ({ ...previous, ...patch }));
    setDirty(true);
  };

  const setItems = (items) => change({ items });

  const addItem = (type) => setItems([...(draft.items ?? []), blankItem(publishedPages, type)]);

  const updateItem = (index, next) => {
    const items = [...(draft.items ?? [])];
    items[index] = next;
    setItems(items);
  };

  const removeItem = (index) => setItems((draft.items ?? []).filter((_, itemIndex) => itemIndex !== index));

  const moveItem = (index, direction) => {
    const target = index + direction;
    const items = [...(draft.items ?? [])];
    if (target < 0 || target >= items.length) return;
    [items[index], items[target]] = [items[target], items[index]];
    setItems(items);
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await api.put(`/menus/${draft.id}`, {
        name: draft.name,
        location: draft.location,
        is_active: draft.is_active !== false,
        items: draft.items ?? [],
        settings: draft.settings ?? {},
      });
      const saved = { ...response.data, item_count: (response.data.items ?? []).length };
      setMenus((previous) => previous.map((menu) => (menu.id === saved.id ? saved : menu)));
      setDraft(prepareMenu(saved));
      setDirty(false);
      setNotice('Menú guardado correctamente.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const create = async () => {
    setCreating(true);
    setError('');
    try {
      const response = await api.post('/menus', {
        name: newMenu.name,
        location: newMenu.location,
        is_active: newMenu.is_active,
        items: [],
        settings: {},
      });
      setCreateOpen(false);
      setNewMenu({ name: '', location: 'header', is_active: true });
      await load(response.data.id);
      setNotice('Menú creado. Añade enlaces y personaliza su diseño.');
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const remove = async () => {
    if (!draft) return;
    if (!window.confirm(`¿Eliminar el menú "${draft.name}"?`)) return;
    try {
      await api.del(`/menus/${draft.id}`);
      setNotice('Menú eliminado.');
      setDirty(false);
      await load(null);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <Loading label="Cargando menús…" />;

  return (
    <>
      <PageHeader
        title="Menús dinámicos"
        description="Cabecera, lateral y pie. Personaliza alineación, subenlaces, iconos, logotipo y colores."
      >
        <button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}>
          + Nuevo menú
        </button>
      </PageHeader>

      <Notice tone="success" onClose={() => setNotice('')}>{notice}</Notice>
      {error && <Notice tone="error" onClose={() => setError('')}>{error}</Notice>}

      <datalist id="menu-icon-suggestions">
        {ICON_SUGGESTIONS.map((icon) => (
          <option key={icon} value={icon} />
        ))}
      </datalist>

      {menus.length === 0 ? (
        <EmptyState
          icon="☰"
          title="No hay menús"
          description="Crea un menú de cabecera para que aparezca la navegación en el sitio público."
          action={
            <button type="button" className="btn btn--primary" onClick={() => setCreateOpen(true)}>
              Crear primer menú
            </button>
          }
        />
      ) : (
        <div className="menus-layout">
          <aside className="menus-list card">
            <div className="card__head">
              <h2>Menús</h2>
              <Badge tone="neutral">{menus.length}</Badge>
            </div>
            <div className="menus-list__items">
              {menus.map((menu) => (
                <button
                  key={menu.id}
                  type="button"
                  className={`menus-list__item ${menu.id === selectedId ? 'is-active' : ''}`}
                  onClick={() => {
                    if (dirty && !window.confirm('Hay cambios sin guardar. ¿Descartarlos?')) return;
                    selectMenu(menu);
                  }}
                >
                  <span>
                    <strong>{menu.name}</strong>
                    <small>
                      {LOCATION_LABELS[menu.location]} · {menu.item_count ?? menu.items?.length ?? 0} enlaces
                    </small>
                  </span>
                  <Badge tone={menu.is_active ? 'success' : 'warning'}>{menu.is_active ? 'Activo' : 'Oculto'}</Badge>
                </button>
              ))}
            </div>
            <p className="cards-note">
              Solo se muestra un menú activo por ubicación; si hay varios, se usa el primero por nombre.
            </p>
          </aside>

          {draft && (
            <section className="card menu-editor">
              <div className="menu-editor__head">
                <div className="grid-2">
                  <Field label="Nombre del menú">
                    <input className="input" value={draft.name} onChange={(event) => change({ name: event.target.value })} />
                  </Field>
                  <Field label="Ubicación">
                    <select
                      className="input"
                      value={draft.location}
                      onChange={(event) => change({ location: event.target.value })}
                    >
                      {LOCATIONS.map((location) => (
                        <option key={location.value} value={location.value}>
                          {location.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="menu-editor__meta">
                  <Switch
                    checked={draft.is_active !== false}
                    onChange={(value) => change({ is_active: value })}
                    label="Menú activo"
                  />
                  <small>Actualizado: {formatDate(draft.updated_at, true)}</small>
                </div>
              </div>

              <MenuDesignSettings
                settings={draft.settings ?? withMenuDefaults()}
                items={draft.items ?? []}
                location={draft.location}
                onChange={(next) => change({ settings: next })}
              />

              <div className="menu-editor__items-head">
                <h3>Enlaces</h3>
                <div className="row-actions">
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => addItem('page')}>
                    + Página
                  </button>
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => addItem('url')}>
                    + URL externa
                  </button>
                </div>
              </div>

              {(draft.items ?? []).length === 0 ? (
                <div className="menu-editor__empty">
                  <p>Este menú todavía no tiene enlaces.</p>
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => addItem('page')}>
                    Añadir el primero
                  </button>
                </div>
              ) : (
                <div className="menu-items">
                  {draft.items.map((item, index) => (
                    <ItemEditor
                      key={item.id}
                      item={item}
                      index={index}
                      depth={0}
                      pages={publishedPages}
                      isFirst={index === 0}
                      isLast={index === draft.items.length - 1}
                      canDelete={isAdmin}
                      onChange={(next) => updateItem(index, next)}
                      onRemove={removeItem}
                      onMove={moveItem}
                    />
                  ))}
                </div>
              )}

              <div className="menu-editor__footer">
                <div>
                  {dirty && <span className="unsaved">● Sin guardar</span>}
                </div>
                <div className="row-actions">
                  {isAdmin && (
                    <button type="button" className="btn btn--danger btn--sm" onClick={remove}>
                      Eliminar menú
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={save}
                    disabled={saving || !dirty}
                  >
                    {saving ? 'Guardando…' : 'Guardar menú'}
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      <Modal
        open={createOpen}
        title="Nuevo menú"
        subtitle="Podrás añadir enlaces y personalizar el diseño en el siguiente paso."
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={create}
              disabled={creating || !newMenu.name.trim()}
            >
              {creating ? 'Creando…' : 'Crear menú'}
            </button>
          </>
        }
      >
        <Field label="Nombre">
          <input
            className="input"
            value={newMenu.name}
            onChange={(event) => setNewMenu({ ...newMenu, name: event.target.value })}
            autoFocus
            placeholder="Menú principal"
          />
        </Field>
        <Field label="Ubicación">
          <select
            className="input"
            value={newMenu.location}
            onChange={(event) => setNewMenu({ ...newMenu, location: event.target.value })}
          >
            {LOCATIONS.map((location) => (
              <option key={location.value} value={location.value}>
                {location.label}
              </option>
            ))}
          </select>
        </Field>
        <Switch
          checked={newMenu.is_active}
          onChange={(value) => setNewMenu({ ...newMenu, is_active: value })}
          label="Mostrar en el sitio público"
        />
      </Modal>
    </>
  );
}
