export const DEFAULT_SITE_THEME = {
  mode: 'light',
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

const PALETTE_KEYS = Object.keys(DEFAULT_SITE_THEME.light);

export function withThemeDefaults(theme) {
  const source = theme && typeof theme === 'object' ? theme : {};
  const normalizePalette = (palette, defaults) =>
    Object.fromEntries(
      PALETTE_KEYS.map((key) => {
        const value = palette?.[key];
        return [key, /^#[\da-f]{6}$/i.test(value || '') ? value : defaults[key]];
      })
    );

  return {
    mode: source.mode === 'dark' ? 'dark' : 'light',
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
  };
}
