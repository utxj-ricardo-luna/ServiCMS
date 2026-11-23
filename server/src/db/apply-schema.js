import fs from 'node:fs/promises';
import path from 'node:path';
import { config, ROOT_DIR } from '../config/env.js';
import { closePool, pool } from './pool.js';

const schemaPath = path.join(ROOT_DIR, 'database', 'schema.sql');
const safeUrl = config.db.url.replace(/:[^:@/]+@/, ':***@');

try {
  const sql = await fs.readFile(schemaPath, 'utf8');
  console.log(`[db] Aplicando esquema en ${safeUrl}`);
  await pool.query(sql);
  console.log('[db] Esquema aplicado correctamente');
} catch (error) {
  console.error('[db] Error aplicando el esquema:', error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
