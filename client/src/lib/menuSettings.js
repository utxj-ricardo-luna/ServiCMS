/**
 * Valores por defecto y utilidades de presentación para los menús dinámicos.
 * El servidor guarda esta estructura en `menus.settings` (JSONB).
 */

export const MENU_ALIGNMENTS = ['left', 'center', 'right'];
export const MENU_TEXT_TRANSFORMS = ['none', 'uppercase', 'lowercase', 'capitalize'];

export const DEFAULT_MENU_LOGO = {
  url: '',
  mediaId: null,
  alt: '',
  href: '/',
  align: 'left',
  height: 38,
};

export const DEFAULT_MENU_STYLES = {
  barBackground: '',
  containerBackground: '',
  itemBackground: '',
  textColor: '',
  hoverBackground: '',
  hoverTextColor: '',
  submenuBackground: '',
  submenuTextColor: '',
  submenuHoverBackground: '',
  submenuHoverTextColor: '',
  barBackgroundImageUrl: '',
  barBackgroundMediaId: null,
  barRadius: 0,
  containerRadius: 10,
  itemRadius: 8,
  submenuRadius: 10,
};

export const DEFAULT_MENU_SETTINGS = {
  align: 'left',
  textTransform: 'none',
  sidebarPosition: 'left',
  floating: true,
  logo: DEFAULT_MENU_LOGO,
  styles: DEFAULT_MENU_STYLES,
  topbar: {
    enabled: false,
    location: '',
    locationUrl: '',
    phone: '',
    email: '',
    whatsapp: '',
    facebook: '',
    instagram: '',
    x: '',
  },
};

export function withMenuDefaults(settings) {
  const source = settings && typeof settings === 'object' ? settings : {};
  return {
    ...DEFAULT_MENU_SETTINGS,
    ...source,
    align: MENU_ALIGNMENTS.includes(source.align) ? source.align : 'left',
    textTransform: MENU_TEXT_TRANSFORMS.includes(source.textTransform) ? source.textTransform : 'none',
    sidebarPosition: source.sidebarPosition === 'right' ? 'right' : 'left',
    floating: source.floating !== false,
    logo: { ...DEFAULT_MENU_LOGO, ...(source.logo ?? {}) },
    styles: { ...DEFAULT_MENU_STYLES, ...(source.styles ?? {}) },
    topbar: { ...DEFAULT_MENU_SETTINGS.topbar, ...(source.topbar ?? {}) },
  };
}

/** Convierte los ajustes en variables CSS para el contenedor del menú. */
export function menuStyleVars(settings) {
  const normalized = withMenuDefaults(settings);
  const styles = normalized.styles;
  const vars = {
    '--menu-justify':
      normalized.align === 'center' ? 'center' : normalized.align === 'right' ? 'flex-end' : 'flex-start',
    '--menu-align':
      normalized.align === 'center' ? 'center' : normalized.align === 'right' ? 'flex-end' : 'flex-start',
    '--menu-text-align':
      normalized.align === 'center' ? 'center' : normalized.align === 'right' ? 'right' : 'left',
    '--menu-text-transform': normalized.textTransform,
  };

  const map = {
    barBackground: '--menu-bar-bg',
    containerBackground: '--menu-container-bg',
    itemBackground: '--menu-item-bg',
    textColor: '--menu-text',
    hoverBackground: '--menu-hover-bg',
    hoverTextColor: '--menu-hover-text',
    submenuBackground: '--menu-submenu-bg',
    submenuTextColor: '--menu-submenu-text',
    submenuHoverBackground: '--menu-submenu-hover-bg',
    submenuHoverTextColor: '--menu-submenu-hover-text',
  };

  Object.entries(map).forEach(([key, variable]) => {
    const value = String(styles[key] ?? '').trim();
    if (value) vars[variable] = value;
  });
  const imageUrl = String(styles.barBackgroundImageUrl ?? '').trim();
  if (imageUrl) vars['--menu-bar-image'] = `url("${imageUrl}")`;

  const radiusMap = {
    barRadius: '--menu-bar-radius',
    containerRadius: '--menu-container-radius',
    itemRadius: '--menu-item-radius',
    submenuRadius: '--menu-submenu-radius',
  };

  Object.entries(radiusMap).forEach(([key, variable]) => {
    const value = Number(styles[key]);
    if (Number.isFinite(value)) vars[variable] = `${Math.min(60, Math.max(0, Math.round(value)))}px`;
  });

  return vars;
}

/** Un nombre de icono de Google Material Symbols, p. ej. `home` o `shopping_cart`. */
export function isMaterialIcon(value) {
  return /^[a-z][a-z0-9_]*$/.test(String(value ?? '').trim());
}
