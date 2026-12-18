import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHASSIS, DECALS, DEFAULT_TANK, INITIAL_UNLOCKS } from '../src/catalog/index.ts';
import {
  SAVE_STATUS_LABEL,
  createLaboratorioController,
  type TimerHandle,
} from '../src/laboratorio/controller.ts';
import { decalStaysOnTank, describeTank, renderTankSvg } from '../src/laboratorio/preview.ts';
import { inspectAlias } from '../src/persistence/alias.ts';
import { createLocalSaveRepository, type LocalSaveRepository } from '../src/persistence/local-save-repository.ts';
import { createMemoryAdapter } from '../src/persistence/memory-adapter.ts';
import type { LocalSaveV2, TankAppearance } from '../src/types/save.ts';

const PROFILE_ID = '00000000-0000-4000-8000-000000000001';

function createClock() {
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
      const due = items.filter((item) => !item.cancelled && item.at <= now).sort((a, b) => a.at - b.at);
      for (const item of due) item.cancelled = true;
      for (const item of due) item.fn();
    },
  };
}

function setup(initial: string | null = null) {
  const memory = createMemoryAdapter(initial);
  const repository = createLocalSaveRepository(memory.adapter);
  const clock = createClock();
  let createdIds = 0;
  const lab = createLaboratorioController({
    repository,
    schedule: clock.schedule,
    createId: () => {
      createdIds += 1;
      return PROFILE_ID;
    },
  });
  return { memory, repository, clock, lab, createdIds: () => createdIds };
}

async function boot(initial: string | null = null) {
  const ctx = setup(initial);
  await ctx.lab.load();
  return ctx;
}

function tank(overrides: Partial<TankAppearance> = {}): TankAppearance {
  return {
    chassisId: overrides.chassisId ?? DEFAULT_TANK.chassisId,
    decalId: overrides.decalId === undefined ? DEFAULT_TANK.decalId : overrides.decalId,
    colors: { ...DEFAULT_TANK.colors, ...overrides.colors },
  };
}

async function savedName(repository: LocalSaveRepository) {
  const result = await repository.load();
  assert.equal(result.kind, 'ready');
  if (result.kind !== 'ready') throw new Error('sin guardado');
  return result.save;
}

test('el alias se recorta y rechaza longitud, saltos y controles', () => {
  assert.deepEqual(inspectAlias('  Ada  '), { ok: true, alias: 'Ada' });
  assert.deepEqual(inspectAlias('👍👍👍'), { ok: true, alias: '👍👍👍' });
  assert.equal(inspectAlias('a'.repeat(16)).ok, true);
  assert.deepEqual(inspectAlias('aa'), { ok: false, issue: 'corto' });
  assert.deepEqual(inspectAlias('a'.repeat(17)), { ok: false, issue: 'largo' });
  assert.deepEqual(inspectAlias('Uno\nDos'), { ok: false, issue: 'prohibido' });
  assert.deepEqual(inspectAlias('Ada\u0001'), { ok: false, issue: 'prohibido' });
});

test('los estados de guardado usan los textos del laboratorio', () => {
  assert.equal(SAVE_STATUS_LABEL.dirty, 'Cambios sin guardar');
  assert.equal(SAVE_STATUS_LABEL.saving, 'Guardando');
  assert.equal(SAVE_STATUS_LABEL.saved, 'Guardado');
  assert.equal(SAVE_STATUS_LABEL.error, 'No se pudo guardar');
});

test('las siluetas son distintas y cada marca cae dentro del casco o de la torreta dibujados', () => {
  const signatures = CHASSIS.map((chassis) => describeTank(tank({ chassisId: chassis.id, decalId: null })).layers.map((layer) => layer.d).join('|'));
  assert.equal(new Set(signatures).size, 3);
  for (const chassis of CHASSIS) {
    const plain = describeTank(tank({ chassisId: chassis.id, decalId: null }));
    for (const part of ['hull', 'turret'] as const) {
      const layer = plain.layers.find((item) => item.part === part);
      assert.equal(layer !== undefined, true, `${chassis.id}/${part}`);
      if (!layer) throw new Error(`${chassis.id}/${part}`);
      assert.equal(/[ACQHVSTacqhvst]/.test(layer.d), false, `${chassis.id}/${part}`);
    }
    const bare = renderTankSvg(tank({ chassisId: chassis.id, decalId: null }));
    assert.equal(bare.includes('data-detail="wheel"'), true, chassis.id);
    assert.equal(bare.includes('data-detail="muzzle"'), true, chassis.id);
    if (chassis.id === 'bulwark') assert.equal(bare.includes('data-detail="plate"'), true);
    for (const decal of DECALS) {
      assert.equal(decalStaysOnTank(chassis.id, decal.id), true, `${chassis.id}/${decal.id}`);
      const model = describeTank(tank({ chassisId: chassis.id, decalId: decal.id }));
      const anchor = chassis.decalAnchors[decal.id]!;
      assert.equal(model.decal?.x, anchor.x);
      assert.equal(model.decal?.y, anchor.y);
      assert.equal(model.decal?.scale, anchor.scale);
      assert.equal(model.decal?.rotationDeg, anchor.rotationDeg);
      const svg = renderTankSvg(tank({ chassisId: chassis.id, decalId: decal.id }));
      assert.equal(svg.includes(`data-decal="${decal.id}"`), true);
      assert.equal(svg.includes(`translate(${anchor.x} ${anchor.y}) rotate(${anchor.rotationDeg}) scale(${anchor.scale})`), true);
      assert.equal(svg.includes(`id="${chassis.layers.hull}"`), true);
    }
  }
});

test('sin marca quita la capa decorativa y cada pieza conserva su color', () => {
  const plain = renderTankSvg(tank({ decalId: null }));
  assert.equal(plain.includes('data-layer="decal"'), false);
  const colored = renderTankSvg(tank({
    decalId: null,
    colors: { hull: '#111111', turret: '#222222', barrel: '#333333', treads: '#444444' },
  }));
  assert.equal(colored.includes('data-part="hull" fill="#111111"'), true);
  assert.equal(colored.includes('data-part="turret" fill="#222222"'), true);
  assert.equal(colored.includes('data-part="barrel" fill="#333333"'), true);
  assert.equal(colored.includes('data-part="treads" fill="#444444"'), true);
});

test('la primera visita muestra el diseño recomendado y no escribe hasta un alias válido', async () => {
  const { memory, clock, lab } = await boot();
  const state = lab.getState();
  assert.equal(state.phase, 'editor');
  assert.equal(state.alias, '');
  assert.equal(state.aliasError, null);
  assert.deepEqual(state.appearance, DEFAULT_TANK);
  assert.deepEqual(state.unlocks, INITIAL_UNLOCKS);
  assert.equal(memory.adapter.read(), null);

  assert.equal(lab.setChassis('bulwark'), true);
  clock.tick(1000);
  await lab.whenIdle();
  assert.equal(memory.adapter.read(), null);
  assert.equal(lab.getState().appearance.colors.hull, DEFAULT_TANK.colors.hull);
  assert.equal(await lab.attemptLeave(), 'invalid');

  lab.setAlias('ab');
  assert.equal(lab.getState().aliasError, 'El alias debe tener entre 3 y 16 caracteres.');
  clock.tick(1000);
  await lab.whenIdle();
  assert.equal(memory.adapter.read(), null);

  lab.setAlias('  Rex  ');
  clock.tick(299);
  await lab.whenIdle();
  assert.equal(memory.adapter.read(), null);
  clock.tick(1);
  await lab.whenIdle();
  const save = JSON.parse(memory.adapter.read()!) as LocalSaveV2;
  assert.equal(save.profile.displayName, 'Rex');
  assert.equal(save.profile.selectedTank.chassisId, 'bulwark');
  assert.deepEqual(save.unlocks, INITIAL_UNLOCKS);
  assert.equal(lab.getState().status, 'saved');
  assert.equal(lab.getState().profileId, PROFILE_ID);
});

test('reprograma el autoguardado y normaliza el color personalizado', async () => {
  const { repository, clock, lab } = await boot();
  lab.setAlias('Aaa');
  clock.tick(200);
  lab.setAlias('Aaab');
  clock.tick(200);
  await lab.whenIdle();
  assert.equal((await repository.load()).kind, 'empty');
  clock.tick(100);
  await lab.whenIdle();
  assert.equal((await savedName(repository)).profile.displayName, 'Aaab');

  lab.setActivePart('turret');
  lab.setPaletteColor('#E8A838');
  const colors = lab.getState().appearance.colors;
  assert.equal(colors.turret, '#E8A838');
  assert.equal(colors.hull, DEFAULT_TANK.colors.hull);
  assert.equal(colors.barrel, DEFAULT_TANK.colors.barrel);
  assert.equal(colors.treads, DEFAULT_TANK.colors.treads);
  lab.setActivePart('hull');
  lab.setCustomColor('#ab12cd');
  assert.equal(lab.getState().appearance.colors.hull, '#AB12CD');
  assert.equal(lab.getState().appearance.colors.turret, '#E8A838');
  clock.tick(300);
  await lab.whenIdle();
  const save = await savedName(repository);
  assert.equal(save.profile.selectedTank.colors.hull, '#AB12CD');
  assert.equal(save.profile.selectedTank.colors.turret, '#E8A838');
});

test('un alias o un color inválido no se guarda y la previsualización conserva el último color válido', async () => {
  const { repository, clock, lab } = await boot();
  lab.setAlias('Ada');
  lab.setPaletteColor('#B55239');
  clock.tick(300);
  await lab.whenIdle();

  lab.setCustomColor('rojo');
  assert.equal(lab.getState().colorError !== null, true);
  assert.equal(lab.getState().appearance.colors.hull, '#B55239');
  lab.setChassis('striker');
  clock.tick(1000);
  await lab.whenIdle();
  assert.equal((await savedName(repository)).profile.selectedTank.chassisId, 'scout');
  assert.equal(lab.getState().appearance.chassisId, 'striker');

  lab.setActivePart('hull');
  lab.setAlias('x');
  clock.tick(1000);
  await lab.whenIdle();
  assert.equal((await savedName(repository)).profile.displayName, 'Ada');
  assert.equal(lab.getState().alias, 'x');
});

test('guarda y recarga alias, chasis, cuatro colores y la ausencia de marca', async () => {
  const { memory, clock, lab, createdIds } = await boot();
  lab.setAlias('Vigía');
  assert.equal(lab.setChassis('striker'), true);
  lab.setActivePart('barrel');
  lab.setPaletteColor('#F2F4F7');
  lab.setActivePart('treads');
  lab.setCustomColor('#1b1f24');
  assert.equal(lab.setDecal(null), true);
  clock.tick(300);
  await lab.whenIdle();
  const first = lab.getState().profileId;

  const reloaded = createLaboratorioController({
    repository: createLocalSaveRepository(memory.adapter),
    schedule: createClock().schedule,
    createId: () => '00000000-0000-4000-8000-000000000099',
  });
  await reloaded.load();
  const state = reloaded.getState();
  assert.equal(state.alias, 'Vigía');
  assert.equal(state.appearance.chassisId, 'striker');
  assert.equal(state.appearance.decalId, null);
  assert.equal(state.appearance.colors.hull, DEFAULT_TANK.colors.hull);
  assert.equal(state.appearance.colors.turret, DEFAULT_TANK.colors.turret);
  assert.equal(state.appearance.colors.barrel, '#F2F4F7');
  assert.equal(state.appearance.colors.treads, '#1B1F24');
  assert.equal(state.profileId, first);
  assert.equal(createdIds(), 1);
  assert.equal(renderTankSvg(state.appearance).includes('data-layer="decal"'), false);
});

test('cambiar de chasis conserva los colores y un guardado lento no confirma un borrador viejo', async () => {
  const memory = createMemoryAdapter();
  const inner = createLocalSaveRepository(memory.adapter);
  const writes: string[] = [];
  let active = 0;
  let maxActive = 0;
  const releasers: Array<() => void> = [];
  const repository: LocalSaveRepository = {
    load: () => inner.load(),
    clear: () => inner.clear(),
    async save(snapshot) {
      writes.push(snapshot.profile.displayName);
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        await new Promise<void>((resolve) => { releasers.push(resolve); });
        await inner.save(snapshot);
      } finally {
        active -= 1;
      }
    },
  };
  const clock = createClock();
  const lab = createLaboratorioController({
    repository,
    schedule: clock.schedule,
    createId: () => PROFILE_ID,
  });
  await lab.load();
  const colors = { ...DEFAULT_TANK.colors };
  lab.setAlias('Uno');
  lab.setPaletteColor('#4A7C59');
  clock.tick(300);
  assert.equal(releasers.length, 1);
  lab.setAlias('Dos');
  lab.setAlias('Tres');
  assert.equal(lab.setChassis('bulwark'), true);
  assert.equal(lab.getState().appearance.colors.hull, '#4A7C59');
  assert.deepEqual(
    { turret: lab.getState().appearance.colors.turret, barrel: lab.getState().appearance.colors.barrel, treads: lab.getState().appearance.colors.treads },
    { turret: colors.turret, barrel: colors.barrel, treads: colors.treads },
  );
  clock.tick(300);
  assert.equal(releasers.length, 1);
  assert.equal(maxActive, 1);
  releasers.shift()?.();
  for (let step = 0; step < 8; step += 1) await Promise.resolve();
  assert.equal(releasers.length, 1);
  assert.equal(lab.getState().status === 'saved', false);
  releasers.shift()?.();
  await lab.whenIdle();
  assert.equal(maxActive, 1);
  assert.deepEqual(writes, ['Uno', 'Tres']);
  const save = await inner.load();
  assert.equal(save.kind, 'ready');
  if (save.kind !== 'ready') return;
  assert.equal(save.save.profile.displayName, 'Tres');
  assert.equal(save.save.profile.selectedTank.chassisId, 'bulwark');
  assert.equal(save.save.profile.selectedTank.colors.hull, '#4A7C59');
  assert.equal(lab.getState().status, 'saved');
});

test('una escritura fallida no marca guardado y el reintento escribe la versión más reciente', async () => {
  const { memory, repository, clock, lab } = await boot();
  lab.setAlias('Uno');
  clock.tick(300);
  await lab.whenIdle();
  memory.setFailure('replace');
  lab.setAlias('Dos');
  clock.tick(300);
  await lab.whenIdle();
  assert.equal(lab.getState().status, 'error');
  assert.equal(lab.getState().alias, 'Dos');
  assert.equal((await savedName(repository)).profile.displayName, 'Uno');

  lab.setAlias('Tres');
  clock.tick(300);
  await lab.whenIdle();
  assert.equal(lab.getState().status, 'error');
  assert.equal((await savedName(repository)).profile.displayName, 'Uno');
  memory.setFailure('replace', false);
  await lab.retry();
  assert.equal(lab.getState().status, 'saved');
  assert.equal((await savedName(repository)).profile.displayName, 'Tres');
});

test('salir con un borrador inválido no escribe la revisión pendiente', async () => {
  const { repository, clock, lab } = await boot();
  lab.setAlias('Ada');
  clock.tick(300);
  await lab.whenIdle();
  lab.setChassis('bulwark');
  lab.setAlias('x');
  assert.equal(await lab.attemptLeave(), 'invalid');
  clock.tick(1000);
  await lab.whenIdle();
  const save = await savedName(repository);
  assert.equal(save.profile.displayName, 'Ada');
  assert.equal(save.profile.selectedTank.chassisId, 'scout');

  lab.setAlias('Ada');
  assert.equal(await lab.attemptLeave(), 'leave');
  assert.equal((await savedName(repository)).profile.selectedTank.chassisId, 'bulwark');
});

test('restablecer vuelve al diseño recomendado sin borrar alias ni propiedad', async () => {
  const { repository, clock, lab } = await boot();
  lab.setAlias('Nilo');
  lab.setChassis('striker');
  lab.setDecal('skull');
  lab.setPaletteColor('#6B5B95');
  clock.tick(300);
  await lab.whenIdle();
  const owned = structuredClone(lab.getState().unlocks);
  const before = lab.getState().appearance;

  lab.confirmReset();
  assert.deepEqual(lab.getState().appearance, DEFAULT_TANK);
  assert.equal(lab.getState().alias, 'Nilo');
  assert.deepEqual(lab.getState().unlocks, owned);
  assert.equal(before.chassisId, 'striker');
  clock.tick(300);
  await lab.whenIdle();
  const save = await savedName(repository);
  assert.deepEqual(save.profile.selectedTank, DEFAULT_TANK);
  assert.equal(save.profile.displayName, 'Nilo');
  assert.deepEqual(save.unlocks, owned);
  assert.equal(DEFAULT_TANK.colors.hull, '#2D7FF9');
});

test('si restablecer no puede escribirse, el borrador sigue y el reintento lo guarda', async () => {
  const { memory, repository, clock, lab } = await boot();
  lab.setAlias('Nilo');
  lab.setPaletteColor('#C4A35A');
  clock.tick(300);
  await lab.whenIdle();
  memory.setFailure('replace');
  lab.confirmReset();
  clock.tick(300);
  await lab.whenIdle();
  assert.equal(lab.getState().status, 'error');
  assert.deepEqual(lab.getState().appearance, DEFAULT_TANK);
  assert.equal((await savedName(repository)).profile.selectedTank.colors.hull, '#C4A35A');
  memory.setFailure('replace', false);
  await lab.retry();
  const save = await savedName(repository);
  assert.deepEqual(save.profile.selectedTank, DEFAULT_TANK);
  assert.equal(save.profile.displayName, 'Nilo');
});

test('un guardado ilegible entra en recuperación y no se pisa con un perfil nuevo', async () => {
  const corrupt = '{';
  const invalid = await boot(corrupt);
  assert.equal(invalid.lab.getState().phase, 'recovery');
  assert.equal(invalid.lab.getState().recoveryReason, 'invalid');
  invalid.lab.setAlias('Ada');
  invalid.lab.setChassis('bulwark');
  invalid.lab.confirmReset();
  invalid.clock.tick(1000);
  await invalid.lab.whenIdle();
  assert.equal(invalid.memory.adapter.read(), corrupt);

  const future = await boot('{"schemaVersion":3}');
  assert.equal(future.lab.getState().recoveryReason, 'unsupported-version');
  assert.equal(future.memory.adapter.read(), '{"schemaVersion":3}');

  const io = await boot();
  io.memory.setFailure('read');
  await io.lab.load();
  assert.equal(io.lab.getState().recoveryReason, 'io');
  io.lab.setAlias('Ada');
  io.clock.tick(500);
  await io.lab.whenIdle();
  io.memory.setFailure('read', false);
  assert.equal(io.memory.adapter.read(), null);
});

test('un fixture con objetos no poseídos los deja bloqueados', async () => {
  const { repository, lab } = await boot();
  const fixture: LocalSaveV2 = {
    schemaVersion: 2,
    profile: {
      id: '00000000-0000-4000-8000-0000000000aa',
      displayName: 'Ada',
      selectedTank: structuredClone(DEFAULT_TANK),
    },
    unlocks: {
      ownedChassisIds: ['scout', 'bulwark'],
      ownedDecalIds: ['bolt', 'star'],
    },
    campaign: { completedNodeIds: [] },
  };
  await repository.save(fixture);
  await lab.load();
  const before = lab.getState().appearance;
  assert.equal(lab.setChassis('striker'), false);
  assert.equal(lab.setDecal('skull'), false);
  assert.equal(lab.setDecal('chevrons'), false);
  assert.deepEqual(lab.getState().appearance, before);
  assert.equal(lab.setChassis('bulwark'), true);
  assert.equal(lab.getState().appearance.colors.hull, before.colors.hull);
  assert.equal(lab.setDecal('star'), true);
  assert.equal(lab.setDecal(null), true);
  assert.equal(lab.getState().appearance.decalId, null);
  assert.equal(lab.getState().appearance.chassisId, 'bulwark');
});

test('el estado entregado no comparte referencias con el catálogo ni con el controlador', async () => {
  const { lab } = await boot();
  const state = lab.getState();
  state.appearance.colors.hull = '#000000';
  state.unlocks.ownedDecalIds.pop();
  assert.equal(lab.getState().appearance.colors.hull, DEFAULT_TANK.colors.hull);
  assert.equal(INITIAL_UNLOCKS.ownedDecalIds.length, 5);
  assert.equal(lab.getState().unlocks.ownedDecalIds.length, 5);
});
