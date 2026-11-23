import { query } from '../db/pool.js';

const SLUG_TABLES = new Set(['pages', 'categories', 'forms']);

/** Convierte texto en slug ASCII seguro: "Mi Página Ñandú" → "mi-pagina-nandu". */
export function slugify(input = '') {
  return String(input)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
}

/**
 * Devuelve un slug único para la tabla indicada, añadiendo -2, -3, ...
 * @param {import('pg').PoolClient|import('pg').Pool} client
 */
export async function uniqueSlug(client, table, rawValue, excludeId = null) {
  if (!SLUG_TABLES.has(table)) throw new Error(`Tabla no permitida para slug: ${table}`);

  const base = slugify(rawValue) || 'pagina';
  let candidate = base;
  let counter = 1;

  // El bucle es corto en la práctica; el índice UNIQUE es la garantía final.
  for (;;) {
    const { rows } = await client.query(
      `SELECT 1 FROM ${table} WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2::uuid) LIMIT 1`,
      [candidate, excludeId]
    );
    if (rows.length === 0) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

/** Comprueba si un slug ya está tomado por otra fila. */
export async function slugExists(table, slug, excludeId = null) {
  if (!SLUG_TABLES.has(table)) throw new Error(`Tabla no permitida: ${table}`);
  const { rows } = await query(
    `SELECT 1 FROM ${table} WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2::uuid) LIMIT 1`,
    [slug, excludeId]
  );
  return rows.length > 0;
}
