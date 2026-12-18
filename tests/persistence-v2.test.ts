import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOG, CHASSIS, DEFAULT_TANK, INITIAL_UNLOCKS, validateCatalog } from '../src/catalog/index.ts';
import { createLaboratorioController, type TimerHandle } from '../src/laboratorio/controller.ts';
import { DUNE_VETERAN_LOCKED_FILL, decalStaysOnTank, renderDuneVeteranEmblem, renderTankSvg } from '../src/laboratorio/preview.ts';
import { loadPilots } from '../src/arena/session.ts';
import { createLocalSaveRepository } from '../src/persistence/local-save-repository.ts';
import { createMemoryAdapter } from '../src/persistence/memory-adapter.ts';
import type { LocalSaveV1, LocalSaveV2 } from '../src/types/save.ts';

const PROFILE_ID = '00000000-0000-4000-8000-0000000000aa';

function v1(): LocalSaveV1 {
  return {
    schemaVersion: 1,
    profile: {
      id: PROFILE_ID,
      displayName: 'Nilo',
      selectedTank: structuredClone(DEFAULT_TANK),
    },
    unlocks: structuredClone(INITIAL_UNLOCKS),
  };
}

function clock() {
  type Item = { at: number; fn: () => void; cancelled: boolean };
  let now = 0;
  const items: Item[] = [];
  return {
    schedule(fn: () => void, ms: number): TimerHandle {
      const item: Item = { at: now + ms, fn, cancelled: false };
      items.push(item);
      return { cancel() { item.cancelled = true; } };
    },
    tick(ms: number) {
      now += ms;
      const due = items.filter((item) => !item.cancelled && item.at <= now);
      for (const item of due) item.cancelled = true;
      for (const item of due) item.fn();
    },
  };
}

test('un v1 válido se lee como v2 sin escribir ni conceder la marca', async () => {
  const document = JSON.stringify(v1());
  const { adapter } = createMemoryAdapter(document);
  const repository = createLocalSaveRepository(adapter);
  const result = await repository.load();
  assert.equal(result.kind, 'ready');
  if (result.kind !== 'ready') return;
  assert.equal(result.storedSchemaVersion, 1);
  assert.equal(result.save.schemaVersion, 2);
  assert.equal(result.save.profile.displayName, 'Nilo');
  assert.deepEqual(result.save.unlocks, INITIAL_UNLOCKS);
  assert.equal(result.save.unlocks.ownedDecalIds.includes('dune-veteran'), false);
  assert.deepEqual(result.save.campaign.completedNodeIds, []);
  assert.equal(adapter.read(), document);

  const lab = createLaboratorioController({ repository, schedule: clock().schedule });
  await lab.load();
  assert.equal(lab.getState().phase, 'editor');
  assert.equal(lab.getState().alias, 'Nilo');
  assert.equal(adapter.read(), document);

  const pilots = await loadPilots(repository);
  assert.equal(pilots.readFailed, false);
  assert.equal(pilots.pilots[0].name, 'Nilo');
  assert.equal(adapter.read(), document);
});

test('una versión mayor que 2 es unsupported-version y un v2 inválido no se sobrescribe', async () => {
  const future = '{"schemaVersion":3,"profile":{}}';
  const futureStore = createMemoryAdapter(future);
  assert.deepEqual(await createLocalSaveRepository(futureStore.adapter).load(), {
    kind: 'unavailable', reason: 'unsupported-version',
  });
  assert.equal(futureStore.adapter.read(), future);

  const invalid = [
    '{"schemaVersion":2}',
    JSON.stringify({ ...v1(), schemaVersion: 2, campaign: { completedNodeIds: ['otro'] } }),
    JSON.stringify({ ...v1(), schemaVersion: 2, campaign: { completedNodeIds: ['dunes-arc', 'dunes-arc'] } }),
  ];
  for (const document of invalid) {
    const { adapter } = createMemoryAdapter(document);
    assert.deepEqual(await createLocalSaveRepository(adapter).load(), { kind: 'unavailable', reason: 'invalid' });
    assert.equal(adapter.read(), document);
  }
});

test('el Laboratorio no degrada un v2 ni borra la campaña al guardar', async () => {
  const timer = clock();
  const save: LocalSaveV2 = {
    schemaVersion: 2,
    profile: {
      id: PROFILE_ID,
      displayName: 'Nilo',
      selectedTank: { ...structuredClone(DEFAULT_TANK), decalId: 'dune-veteran' },
    },
    unlocks: {
      ownedChassisIds: [...INITIAL_UNLOCKS.ownedChassisIds],
      ownedDecalIds: [...INITIAL_UNLOCKS.ownedDecalIds, 'dune-veteran'],
    },
    campaign: { completedNodeIds: ['dunes-arc'] },
  };
  const memory = createMemoryAdapter();
  const repository = createLocalSaveRepository(memory.adapter);
  await repository.save(save);
  const lab = createLaboratorioController({ repository, schedule: timer.schedule });
  await lab.load();
  lab.setAlias('Nilo2');
  timer.tick(300);
  await lab.whenIdle();
  const stored = JSON.parse(memory.adapter.read()!) as LocalSaveV2;
  assert.equal(stored.schemaVersion, 2);
  assert.equal(stored.profile.displayName, 'Nilo2');
  assert.equal(stored.profile.selectedTank.decalId, 'dune-veteran');
  assert.deepEqual(stored.campaign.completedNodeIds, ['dunes-arc']);
  assert.equal(stored.unlocks.ownedDecalIds.filter((id) => id === 'dune-veteran').length, 1);
});

test('si el Laboratorio guarda un v1 lo escribe como v2 vacío y sin la marca', async () => {
  const timer = clock();
  const document = JSON.stringify(v1());
  const memory = createMemoryAdapter(document);
  const repository = createLocalSaveRepository(memory.adapter);
  const lab = createLaboratorioController({ repository, schedule: timer.schedule });
  await lab.load();
  assert.equal(memory.adapter.read(), document);
  lab.setChassis('bulwark');
  timer.tick(300);
  await lab.whenIdle();
  const stored = JSON.parse(memory.adapter.read()!) as LocalSaveV2;
  assert.equal(stored.schemaVersion, 2);
  assert.equal(stored.profile.displayName, 'Nilo');
  assert.equal(stored.profile.selectedTank.chassisId, 'bulwark');
  assert.deepEqual(stored.campaign.completedNodeIds, []);
  assert.equal(stored.unlocks.ownedDecalIds.includes('dune-veteran'), false);
});

test('un perfil nuevo no posee dune-veteran y la marca cabe en los tres cascos', () => {
  assert.equal(INITIAL_UNLOCKS.ownedDecalIds.includes('dune-veteran'), false);
  assert.equal(validateCatalog(CATALOG).ok, true);
  for (const chassis of CHASSIS) {
    assert.equal(decalStaysOnTank(chassis.id, 'dune-veteran'), true, chassis.id);
    const svg = renderTankSvg({ ...DEFAULT_TANK, chassisId: chassis.id, decalId: 'dune-veteran' });
    assert.equal(svg.includes('id="dune-veteran-clip"'), true);
    assert.equal(svg.includes('#F4F1E6'), true);
    assert.equal(svg.includes('#141A22'), true);
  }
  assert.equal(renderDuneVeteranEmblem(DUNE_VETERAN_LOCKED_FILL, 'dune-veteran-clip-test').includes('#9AABC4'), true);
});
