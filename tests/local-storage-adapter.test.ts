import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { DEFAULT_TANK, INITIAL_UNLOCKS } from '../src/catalog/index.ts';
import { createLocalSaveRepository } from '../src/persistence/local-save-repository.ts';
import { createLocalStorageAdapter, SAVE_STORAGE_KEY } from '../src/persistence/local-storage-adapter.ts';
import type { LocalSaveV2 } from '../src/types/save.ts';

test('el adaptador Web Storage usa una sola clave y no toca otros datos', async () => {
  const entries = new Map([['otra-clave', 'intacto']]);
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
  };
  const repository = createLocalSaveRepository(createLocalStorageAdapter(() => storage as unknown as Storage));
  const save: LocalSaveV2 = {
    schemaVersion: 2,
    profile: { id: randomUUID(), displayName: 'Explorador', selectedTank: DEFAULT_TANK },
    unlocks: INITIAL_UNLOCKS,
    campaign: { completedNodeIds: [] },
  };
  await repository.save(save);
  assert.deepEqual([...entries.keys()], ['otra-clave', SAVE_STORAGE_KEY]);
  assert.deepEqual(JSON.parse(entries.get(SAVE_STORAGE_KEY)!), save);
  assert.deepEqual(await repository.load(), { kind: 'ready', save, storedSchemaVersion: 2 });
  await repository.clear();
  assert.deepEqual([...entries], [['otra-clave', 'intacto']]);
});

test('un getter de Storage bloqueado no falla al construir el adaptador', async () => {
  const repository = createLocalSaveRepository(createLocalStorageAdapter(() => {
    throw new DOMException('Almacenamiento bloqueado', 'SecurityError');
  }));
  assert.deepEqual(await repository.load(), { kind: 'unavailable', reason: 'io' });
  await assert.rejects(repository.clear(), { name: 'SecurityError' });
});
