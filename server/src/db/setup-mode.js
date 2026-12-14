export function normalizeConfiguredSeedMode(value) {
  const mode = String(value ?? '').trim().toLowerCase();
  if (!mode) return null;
  if (mode === 'blank' || mode === 'demo') return mode;
  throw new Error('SERVICMS_SEED_MODE debe ser "blank" o "demo"');
}

export function parseSeedChoice(value) {
  const choice = String(value ?? '').trim();
  if (!choice || choice === '1') return 'blank';
  if (choice === '2') return 'demo';
  throw new Error('Elige 1 para una instalación en blanco o 2 para datos de ejemplo');
}
