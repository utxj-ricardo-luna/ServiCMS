import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfiguredSeedMode, parseSeedChoice } from './setup-mode.js';

test('chooses a blank installation by default', () => {
  assert.equal(parseSeedChoice(''), 'blank');
  assert.equal(parseSeedChoice('1'), 'blank');
  assert.equal(normalizeConfiguredSeedMode(''), null);
});

test('accepts demo data from the prompt or environment', () => {
  assert.equal(parseSeedChoice('2'), 'demo');
  assert.equal(normalizeConfiguredSeedMode(' DEMO '), 'demo');
});

test('rejects unknown setup modes and choices', () => {
  assert.throws(() => parseSeedChoice('3'), /Elige 1/);
  assert.throws(() => normalizeConfiguredSeedMode('samples'), /SERVICMS_SEED_MODE/);
});
