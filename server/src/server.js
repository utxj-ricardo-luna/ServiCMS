import fs from 'node:fs';
import { createApp } from './app.js';
import { config } from './config/env.js';
import { closePool, pool } from './db/pool.js';

fs.mkdirSync(config.media.root, { recursive: true });

const app = createApp();

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('[db] Conexión a PostgreSQL establecida');
  } catch (error) {
    console.error('[db] No se pudo conectar a PostgreSQL:', error.message);
    process.exit(1);
  }

  const server = app.listen(config.port, config.host, () => {
    console.log(`[api] CMS disponible en http://${config.host}:${config.port}`);
    console.log(`[api] Entorno: ${config.nodeEnv}`);
    console.log(`[media] Sirviendo ${config.media.root} en ${config.media.urlPrefix}`);
  });

  server.on('error', (error) => {
    console.error('[api] Error del servidor:', error.message);
    process.exit(1);
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[api] Señal ${signal}. Cerrando...`);
    server.close(async () => {
      await closePool().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
