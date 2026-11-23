/**
 * Normaliza ajustes de presentación compartidos por páginas y landing.
 * No elimina claves desconocidas: solo acota las que el RenderEngine usa.
 */

const MIN_WIDTH_PERCENT = 30;
const MAX_WIDTH_PERCENT = 100;

export function clampWidthPercent(value, fallback = 100) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(MAX_WIDTH_PERCENT, Math.max(MIN_WIDTH_PERCENT, Math.round(parsed)));
}

export function normalizeSettings(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return settings;

  const next = { ...settings };

  if (next.widthPercent !== undefined) {
    next.widthPercent = clampWidthPercent(next.widthPercent);
  }

  return next;
}

export { MIN_WIDTH_PERCENT, MAX_WIDTH_PERCENT };
