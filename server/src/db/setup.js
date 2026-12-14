import { spawnSync } from 'node:child_process';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config/env.js';
import { normalizeConfiguredSeedMode, parseSeedChoice } from './setup-mode.js';

const DB_DIR = path.dirname(fileURLToPath(import.meta.url));

async function selectSeedMode() {
  const configuredMode = normalizeConfiguredSeedMode(config.seed.mode);
  if (configuredMode) return configuredMode;
  if (!stdin.isTTY || !stdout.isTTY) return 'blank';

  stdout.write('\nSelecciona el contenido inicial:\n');
  stdout.write('  1. Sitio en blanco con una bienvenida editable (predeterminado)\n');
  stdout.write('  2. Cargar páginas, formulario, menús y landing de ejemplo\n');

  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    return parseSeedChoice(await terminal.question('Elige 1 o 2 [1]: '));
  } finally {
    terminal.close();
  }
}

function runDatabaseScript(scriptName, seedMode) {
  const scriptPath = path.join(DB_DIR, scriptName);
  const result = spawnSync(process.execPath, [scriptPath], {
    env: { ...process.env, SERVICMS_SEED_MODE: seedMode },
    stdio: 'inherit',
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${scriptName} terminó con código ${result.status ?? 'desconocido'}`);
  }
}

try {
  const seedMode = await selectSeedMode();
  console.log(`[setup] Modo seleccionado: ${seedMode === 'demo' ? 'datos de ejemplo' : 'sitio en blanco'}`);
  runDatabaseScript('apply-schema.js', seedMode);
  runDatabaseScript('seed.js', seedMode);
} catch (error) {
  console.error('[setup] Error:', error.message);
  process.exitCode = 1;
}
