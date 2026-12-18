import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CATALOG,
  DEFAULT_TANK,
  INITIAL_UNLOCKS,
  validateCatalog,
  type CatalogBundle,
  type CatalogValidationIssue,
} from '../src/catalog/index.ts';

test('el catálogo inicial conserva versión, IDs estables, paleta y aspecto por defecto', () => {
  assert.equal(CATALOG.version, '1.0.0');
  assert.deepEqual(CATALOG.chassis.map(({ id }) => id), ['scout', 'bulwark', 'striker']);
  assert.deepEqual(CATALOG.decals.map(({ id }) => id), ['bolt', 'shark', 'star', 'chevrons', 'skull', 'dune-veteran']);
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

const rejected: ReadonlyArray<[string, (catalog: CatalogBundle) => void, CatalogValidationIssue]> = [
  ['chasis duplicado', (catalog) => { catalog.chassis.push(catalog.chassis[0]!); }, { code: 'duplicate-id', kind: 'chassis', id: 'scout' }],
  ['marca duplicada', (catalog) => { catalog.decals.push(catalog.decals[0]!); }, { code: 'duplicate-id', kind: 'decal', id: 'bolt' }],
  ['hex incorrecto', (catalog) => { catalog.palette[0]!.hex = '#12XY34'; }, { code: 'invalid-hex', hex: '#12XY34', context: 'palette:Azul señal' }],
  ['capa ausente', (catalog) => {
    const layers: { hull?: string } = catalog.chassis[0]!.layers;
    delete layers.hull;
  }, { code: 'missing-layer', chassisId: 'scout', part: 'hull' }],
  ['anclaje requerido ausente', (catalog) => {
    const anchors: { bolt?: unknown } = catalog.chassis[0]!.decalAnchors;
    delete anchors.bolt;
  }, { code: 'missing-anchor', chassisId: 'scout', decalId: 'bolt' }],
  ['anclaje con escala no válida', (catalog) => { catalog.chassis[0]!.decalAnchors.bolt!.scale = 0; }, { code: 'invalid-anchor', chassisId: 'scout', decalId: 'bolt' }],
];

for (const [label, mutate, issue] of rejected) {
  test(`el catálogo rechaza: ${label}`, () => {
    const fixture = structuredClone(CATALOG);
    mutate(fixture);
    assert.deepEqual(validateCatalog(fixture), { ok: false, issues: [issue] });
  });
}
