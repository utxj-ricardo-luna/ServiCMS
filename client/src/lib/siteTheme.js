export const DEFAULT_SITE_THEME = {
  mode: 'light',
  fontFamily: 'system',
  customFonts: [],
  light: {
    brand: '#4f46e5',
    brandDark: '#4338ca',
    brandSoft: '#eef2ff',
    background: '#f5f6fa',
    surface: '#ffffff',
    surfaceAlt: '#f9fafb',
    text: '#111827',
    textSoft: '#4b5563',
    muted: '#6b7280',
    border: '#e5e7eb',
    borderStrong: '#d1d5db',
  },
  dark: {
    brand: '#a5b4fc',
    brandDark: '#c7d2fe',
    brandSoft: '#312e81',
    background: '#111827',
    surface: '#1f2937',
    surfaceAlt: '#273449',
    text: '#f9fafb',
    textSoft: '#d1d5db',
    muted: '#9ca3af',
    border: '#374151',
    borderStrong: '#4b5563',
  },
};

export const SITE_FONT_FAMILIES = {
  system: 'Inter, "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif',
  arial: 'Arial, Helvetica, sans-serif',
  verdana: 'Verdana, Geneva, sans-serif',
  georgia: 'Georgia, "Times New Roman", serif',
  times: '"Times New Roman", Times, serif',
  trebuchet: '"Trebuchet MS", Helvetica, sans-serif',
};

const FONT_ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const FONT_FORMATS = new Set(['woff2', 'woff', 'truetype', 'opentype']);

export function normalizeCustomFonts(fonts) {
  if (!Array.isArray(fonts)) return [];
  const seen = new Set();
  return fonts.slice(0, 30).flatMap((font) => {
    const id = String(font?.id ?? '').toLowerCase();
    const url = String(font?.url ?? '');
    const format = String(font?.format ?? '');
    const name = String(font?.name ?? '').trim().slice(0, 80);
    if (
      !FONT_ID.test(id) ||
      seen.has(id) ||
      !name ||
      !/^\/(?!\/)[\w./-]+$/.test(url) ||
      url.split('/').includes('..') ||
      !FONT_FORMATS.has(format)
    ) {
      return [];
    }
    seen.add(id);
    return [{ id, name, url, format }];
  });
}

export function fontFamilyCss(value, customFonts = []) {
  const family = String(value ?? 'site');
  if (family === 'site') return undefined;
  if (Object.hasOwn(SITE_FONT_FAMILIES, family)) return SITE_FONT_FAMILIES[family];
  const customId = family.match(/^custom:([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i)?.[1];
  if (!customId) return undefined;
  if (customFonts.length > 0 && !customFonts.some((font) => font.id === customId)) return undefined;
  return `project-font-${customId.replaceAll('-', '')}, system-ui, sans-serif`;
}

export function fontFaceCss(fonts) {
  return normalizeCustomFonts(fonts)
    .map(
      (font) =>
        `@font-face{font-family:"project-font-${font.id.replaceAll('-', '')}";src:url("${font.url}") format("${font.format}");font-style:normal;font-weight:100 900;font-display:swap;}`
    )
    .join('\n');
}

const PALETTE_KEYS = Object.keys(DEFAULT_SITE_THEME.light);

export function withThemeDefaults(theme) {
  const source = theme && typeof theme === 'object' ? theme : {};
  const customFonts = normalizeCustomFonts(source.customFonts);
  const requestedFamily = String(source.fontFamily ?? DEFAULT_SITE_THEME.fontFamily);
  const customFamilyId = requestedFamily.match(/^custom:([\da-f-]{36})$/i)?.[1];
  const fontFamily = Object.hasOwn(SITE_FONT_FAMILIES, requestedFamily)
    ? requestedFamily
    : customFamilyId && customFonts.some((font) => font.id === customFamilyId.toLowerCase())
      ? `custom:${customFamilyId.toLowerCase()}`
      : DEFAULT_SITE_THEME.fontFamily;
  const normalizePalette = (palette, defaults) =>
    Object.fromEntries(
      PALETTE_KEYS.map((key) => {
        const value = palette?.[key];
        return [key, /^#[\da-f]{6}$/i.test(value || '') ? value : defaults[key]];
      })
    );

  return {
    mode: source.mode === 'dark' ? 'dark' : 'light',
    fontFamily,
    customFonts,
    light: normalizePalette(source.light, DEFAULT_SITE_THEME.light),
    dark: normalizePalette(source.dark, DEFAULT_SITE_THEME.dark),
  };
}

export function themeStyleVars(theme) {
  const normalized = withThemeDefaults(theme);
  const palette = normalized[normalized.mode];
  return {
    '--bg': palette.background,
    '--surface': palette.surface,
    '--surface-2': palette.surfaceAlt,
    '--ink': palette.text,
    '--ink-soft': palette.textSoft,
    '--muted': palette.muted,
    '--line': palette.border,
    '--line-strong': palette.borderStrong,
    '--brand': palette.brand,
    '--brand-dark': palette.brandDark,
    '--brand-soft': palette.brandSoft,
    '--font': fontFamilyCss(normalized.fontFamily, normalized.customFonts) || SITE_FONT_FAMILIES.system,
  };
}
