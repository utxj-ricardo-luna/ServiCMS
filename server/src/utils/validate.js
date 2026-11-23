import { ApiError } from './http.js';

/** Valida `data` con un esquema Zod y lanza 422 con detalles legibles. */
export function parseSchema(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ApiError(422, 'Datos inválidos', result.error.flatten());
  }
  return result.data;
}

/** Entero positivo acotado, útil para paginación. */
export function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}
