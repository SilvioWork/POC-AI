import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOG, DEFAULT_TANK, INITIAL_UNLOCKS, validateCatalog } from '../src/catalog/index.ts';

test('el catálogo inicial conserva versión, IDs estables, paleta y aspecto por defecto', () => {
  assert.equal(CATALOG.version, '1.0.0');
  assert.deepEqual(CATALOG.chassis.map(({ id }) => id), ['scout', 'bulwark', 'striker']);
  assert.deepEqual(CATALOG.decals.map(({ id }) => id), ['bolt', 'shark', 'star', 'chevrons', 'skull']);
  assert.deepEqual(INITIAL_UNLOCKS, {
    ownedChassisIds: ['scout', 'bulwark', 'striker'],
    ownedDecalIds: ['bolt', 'shark', 'star', 'chevrons', 'skull'],
  });
  assert.deepEqual(DEFAULT_TANK, {
    chassisId: 'scout',
    colors: { hull: '#2D7FF9', turret: '#4EA3FF', barrel: '#D9E8FF', treads: '#28313D' },
    decalId: 'bolt',
  });
  assert.equal(CATALOG.palette.length, 12);
  assert.deepEqual(validateCatalog(CATALOG), { ok: true, issues: [] });
});

for (const [label, mutate, issue] of [
  ['chasis duplicado', (c) => c.chassis.push(c.chassis[0]), { code: 'duplicate-id', kind: 'chassis', id: 'scout' }],
  ['marca duplicada', (c) => c.decals.push(c.decals[0]), { code: 'duplicate-id', kind: 'decal', id: 'bolt' }],
  ['hex incorrecto', (c) => { c.palette[0].hex = '#12XY34'; }, { code: 'invalid-hex', hex: '#12XY34', context: 'palette:Azul señal' }],
  ['capa ausente', (c) => { delete c.chassis[0].layers.hull; }, { code: 'missing-layer', chassisId: 'scout', part: 'hull' }],
  ['anclaje requerido ausente', (c) => { delete c.chassis[0].decalAnchors.bolt; }, { code: 'missing-anchor', chassisId: 'scout', decalId: 'bolt' }],
  ['anclaje con escala no válida', (c) => { c.chassis[0].decalAnchors.bolt.scale = 0; }, { code: 'invalid-anchor', chassisId: 'scout', decalId: 'bolt' }],
]) {
  test(`el catálogo rechaza: ${label}`, () => {
    const fixture = structuredClone(CATALOG);
    mutate(fixture);
    assert.deepEqual(validateCatalog(fixture), { ok: false, issues: [issue] });
  });
}
