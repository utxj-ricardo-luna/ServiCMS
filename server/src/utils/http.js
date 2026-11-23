/** Error HTTP controlado que el errorHandler traduce a JSON. */
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    if (details !== undefined) this.details = details;
  }
}

/** Envuelve handlers async para que sus rechazos lleguen a Express. */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/** Convierte un string de duración JWT ("7d", "12h", "30m") a milisegundos. */
export function durationToMs(value, fallbackMs = 7 * 24 * 60 * 60 * 1000) {
  const match = /^(\d+)\s*(s|m|h|d|w)$/i.exec(String(value).trim());
  if (!match) return fallbackMs;
  const amount = Number.parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const factors = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };
  return amount * factors[unit];
}
