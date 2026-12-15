import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { DEFAULT_TANK, INITIAL_UNLOCKS } from '../src/catalog/index.ts';
import { createLocalSaveRepository } from '../src/persistence/local-save-repository.ts';
import { createMemoryAdapter } from '../src/persistence/memory-adapter.ts';

function snapshot() {
  return {
    schemaVersion: 1,
    profile: { id: randomUUID(), displayName: 'Explorador', selectedTank: structuredClone(DEFAULT_TANK) },
    unlocks: structuredClone(INITIAL_UNLOCKS),
  };
}

test('guardar y recargar conserva perfil, UUID y propiedad sin compartir referencias', async () => {
  const { adapter } = createMemoryAdapter();
  const save = snapshot();
  const expected = structuredClone(save);
  await createLocalSaveRepository(adapter).save(save);
  save.profile.selectedTank.colors.hull = '#ABCDEF';
  save.unlocks.ownedDecalIds.pop();

  const reloaded = createLocalSaveRepository(adapter);
  const result = await reloaded.load();
  assert.deepEqual(result, { kind: 'ready', save: expected });
  result.save.profile.displayName = 'Otro nombre';
  assert.deepEqual(await reloaded.load(), { kind: 'ready', save: expected });
});

test('la ausencia de documento devuelve empty y no escribe un perfil', async () => {
  const { adapter } = createMemoryAdapter();
  assert.deepEqual(await createLocalSaveRepository(adapter).load(), { kind: 'empty' });
  assert.equal(adapter.read(), null);
});

const invalidReference = snapshot();
invalidReference.profile.selectedTank.chassisId = 'inexistente';

for (const [label, document, reason] of [
  ['cadena vacía', '', 'invalid'],
  ['JSON corrupto', '{"profile":', 'invalid'],
  ['versión futura', '{"schemaVersion":2}', 'unsupported-version'],
  ['versión mal formada', '{"schemaVersion":"1"}', 'invalid'],
  ['apariencia con referencia desconocida', JSON.stringify(invalidReference), 'invalid'],
]) {
  test(`carga de ${label}: avisa y preserva el documento original`, async () => {
    const { adapter } = createMemoryAdapter(document);
    assert.deepEqual(await createLocalSaveRepository(adapter).load(), { kind: 'unavailable', reason });
    assert.equal(adapter.read(), document);
  });
}

test('un fallo de lectura es distinto de empty y se puede reintentar', async () => {
  const save = snapshot();
  const document = JSON.stringify(save);
  const { adapter, setFailure } = createMemoryAdapter(document);
  const repository = createLocalSaveRepository(adapter);
  setFailure('read');
  assert.deepEqual(await repository.load(), { kind: 'unavailable', reason: 'io' });
  setFailure('read', false);
  assert.equal(adapter.read(), document);
  assert.deepEqual(await repository.load(), { kind: 'ready', save });
});

test('acepta un color personalizado, lo normaliza y permite no llevar marca', async () => {
  const { adapter } = createMemoryAdapter();
  const repository = createLocalSaveRepository(adapter);
  const save = snapshot();
  save.profile.selectedTank.colors.hull = '#a1b2c3';
  save.profile.selectedTank.decalId = null;
  save.unlocks.ownedDecalIds = [];
  await repository.save(save);

  const expected = structuredClone(save);
  expected.profile.selectedTank.colors.hull = '#A1B2C3';
  assert.deepEqual(JSON.parse(adapter.read()), expected);
  assert.deepEqual(await repository.load(), { kind: 'ready', save: expected });
});

test('normaliza un hex en minúsculas al leer sin modificar el original', async () => {
  const save = snapshot();
  save.profile.selectedTank.colors.hull = '#a1b2c3';
  const document = JSON.stringify(save);
  const { adapter } = createMemoryAdapter(document);
  const result = await createLocalSaveRepository(adapter).load();
  assert.equal(result.kind, 'ready');
  assert.equal(result.save.profile.selectedTank.colors.hull, '#A1B2C3');
  assert.equal(adapter.read(), document);
});

for (const [label, mutate] of [
  ['UUID mal formado', (s) => { s.profile.id = 'jugador'; }],
  ['alias con salto de línea', (s) => { s.profile.displayName = 'Uno\nDos'; }],
  ['capa de color ausente', (s) => { delete s.profile.selectedTank.colors.turret; }],
  ['hex sin almohadilla', (s) => { s.profile.selectedTank.colors.hull = '123456'; }],
  ['chasis equipado no poseído', (s) => { s.unlocks.ownedChassisIds = ['bulwark']; }],
  ['marca equipada no poseída', (s) => { s.unlocks.ownedDecalIds = ['star']; }],
  ['referencia desconocida de propiedad', (s) => { s.unlocks.ownedDecalIds.push('otra'); }],
  ['sin marca como objeto de propiedad', (s) => { s.unlocks.ownedDecalIds.push(null); }],
  ['propiedad duplicada', (s) => { s.unlocks.ownedDecalIds.push('bolt'); }],
]) {
  test(`la escritura rechaza ${label} y conserva lo último confirmado`, async () => {
    const { adapter } = createMemoryAdapter();
    const repository = createLocalSaveRepository(adapter);
    const confirmed = snapshot();
    await repository.save(confirmed);
    const original = adapter.read();
    const invalid = structuredClone(confirmed);
    mutate(invalid);
    await assert.rejects(repository.save(invalid), /no es un documento válido/);
    assert.equal(adapter.read(), original);
    assert.deepEqual(await repository.load(), { kind: 'ready', save: confirmed });
  });
}

test('una escritura fallida conserva el último documento confirmado y admite reintento', async () => {
  const { adapter, setFailure } = createMemoryAdapter();
  const repository = createLocalSaveRepository(adapter);
  const confirmed = snapshot();
  await repository.save(confirmed);
  const original = adapter.read();
  const next = structuredClone(confirmed);
  next.profile.displayName = 'Nuevo alias';

  setFailure('replace');
  await assert.rejects(repository.save(next), /Fallo de almacenamiento/);
  assert.equal(adapter.read(), original);
  assert.deepEqual(await repository.load(), { kind: 'ready', save: confirmed });
  setFailure('replace', false);
  await repository.save(next);
  assert.deepEqual(await repository.load(), { kind: 'ready', save: next });
});

test('si falla el borrado se conserva el documento; solo clear lo elimina', async () => {
  const { adapter, setFailure } = createMemoryAdapter('JSON no válido');
  const repository = createLocalSaveRepository(adapter);
  setFailure('remove');
  await assert.rejects(repository.clear(), /Fallo de almacenamiento/);
  assert.equal(adapter.read(), 'JSON no válido');
  setFailure('remove', false);
  await repository.clear();
  assert.deepEqual(await repository.load(), { kind: 'empty' });
});
