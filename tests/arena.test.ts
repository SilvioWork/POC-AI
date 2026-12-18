import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUIDE_STEPS, loadPilots, newArena } from '../src/arena/session.ts';
import type { ArenaSession } from '../src/arena/session.ts';
import { DEFAULT_TANK, INITIAL_UNLOCKS } from '../src/catalog/index.ts';
import { resolveShot } from '../src/combat/index.ts';
import type { WeaponId } from '../src/combat/index.ts';
import type { LocalLoadResult, LocalSaveRepository } from '../src/persistence/local-save-repository.ts';
import type { LocalSaveV2 } from '../src/types/save.ts';

function storedProfile(): LocalSaveV2 {
  return {
    schemaVersion: 2,
    profile: {
      id: 'perfil', displayName: 'Exploradora',
      selectedTank: { chassisId: 'striker', colors: { ...DEFAULT_TANK.colors, hull: '#24DCAF' }, decalId: 'star' },
    },
    unlocks: INITIAL_UNLOCKS,
    campaign: { completedNodeIds: [] },
  };
}

function spyRepository(read: () => LocalLoadResult): LocalSaveRepository & { writes: number } {
  return {
    writes: 0,
    async load() { return read(); },
    async save() { this.writes++; },
    async clear() { this.writes++; },
  };
}

async function arena(resolve = resolveShot) {
  const { pilots } = await loadPilots(spyRepository(() => ({ kind: 'empty' })));
  return newArena(pilots, () => 0.499, resolve);
}

function shoot(session: ArenaSession, angle = 5, power = 20, weapon?: WeaponId) {
  session.setAim('angle', angle);
  session.setAim('power', power);
  if (weapon) session.selectWeapon(weapon);
  assert.equal(session.fire(), true);
  const resolution = session.shot!.resolution;
  session.showImpact();
  session.finishShot();
  return resolution;
}

test('sin guardado J1 usa Jugador 1 y DEFAULT_TANK; J2 usa el invitado coral sin escritura', async () => {
  const repository = spyRepository(() => ({ kind: 'empty' }));
  const { pilots: [local, guest], readFailed } = await loadPilots(repository);
  assert.equal(readFailed, false);
  assert.deepEqual(local, { name: 'Jugador 1', tank: DEFAULT_TANK });
  assert.deepEqual(guest, {
    name: 'Invitado',
    tank: {
      chassisId: 'scout', colors: { hull: '#E36A4A', turret: '#F08A70', barrel: '#FFD8CC', treads: '#28313D' },
      decalId: null,
    },
  });
  assert.equal(repository.writes, 0);
});

test('el último perfil aporta alias y apariencia; la instantánea del duelo no cambia al editarlo', async () => {
  const save = storedProfile();
  const repository = spyRepository(() => ({ kind: 'ready', save, storedSchemaVersion: 2 }));
  const { pilots } = await loadPilots(repository);
  const session = newArena(pilots);
  assert.equal(pilots[0].name, save.profile.displayName);
  assert.deepEqual(pilots[0].tank, save.profile.selectedTank);
  assert.equal(session.pilots[0].tank === pilots[0].tank, false);
  save.profile.displayName = 'Otro nombre';
  save.profile.selectedTank.colors.hull = '#123456';
  assert.equal(session.pilots[0].name, 'Exploradora');
  assert.equal(session.pilots[0].tank.colors.hull, '#24DCAF');
  assert.equal((await loadPilots(repository)).pilots[0].tank.colors.hull, '#123456');
  assert.equal(repository.writes, 0);
});

test('un perfil ilegible o una lectura que lanza usan el recomendado y nunca escriben', async () => {
  const invalid = spyRepository(() => ({ kind: 'unavailable', reason: 'invalid' }));
  const failed = spyRepository(() => { throw new Error('IO'); });
  for (const repository of [invalid, failed]) {
    const { pilots, readFailed } = await loadPilots(repository);
    assert.equal(readFailed, true);
    assert.deepEqual(pilots[0], { name: 'Jugador 1', tank: DEFAULT_TANK });
    assert.equal(repository.writes, 0);
  }
});

test('el sorteo usa dos muestras y las plazas no dependen de quién empieza; ambos extremos de viento', async () => {
  const { pilots } = await loadPilots(spyRepository(() => ({ kind: 'empty' })));
  for (const [first, wind, expected] of [[0, 0, -10], [0.5, 0.99999, 10]]) {
    let calls = 0;
    const session = newArena(pilots, () => [first, wind][calls++]);
    assert.equal(calls, 2);
    assert.equal(session.firstSlot, first === 0 ? 0 : 1);
    assert.equal(session.wind, expected);
    assert.deepEqual(session.state.replay.config.playerIds, ['j1', 'j2']);
    while (session.phase === 'aiming') shoot(session);
    const rematch = session.rematch()!;
    assert.equal(rematch.wind, expected);
    assert.equal(rematch.firstSlot, 1 - session.firstSlot);
    assert.equal(calls, 2);
  }
});

test('cada lado recupera sus ajustes y los controles respetan el rango entero', async () => {
  const session = await arena();
  assert.deepEqual(session.aim, { angle: 45, power: 60 });
  shoot(session, 20, 99);
  assert.deepEqual(session.aim, { angle: 45, power: 60 });
  shoot(session, 30, 35, 'mortar');
  assert.deepEqual(session.aim, { angle: 20, power: 99 });
  shoot(session, 120, 0);
  assert.deepEqual(session.aim, { angle: 30, power: 35 });
  assert.deepEqual(session.state.replay.actions.map(({ angle, power }) => [angle, power]), [[20, 99], [30, 35], [85, 20]]);
});

test('el básico se ofrece por jugador solo tras agotar las dos armas finitas', async () => {
  const session = await arena();
  assert.deepEqual(session.availableWeapons, ['standard', 'mortar']);
  session.selectWeapon('basic');
  assert.equal(session.weapon, 'standard');
  for (let i = 0; i < 4; i++) {
    shoot(session, 5, 20, 'standard');
    shoot(session, 5, 20, i === 0 ? 'mortar' : 'standard');
  }
  assert.deepEqual(session.availableWeapons, ['mortar']);
  shoot(session);
  assert.deepEqual(session.availableWeapons, ['standard']);
  shoot(session);
  assert.deepEqual(session.availableWeapons, ['basic']);
  assert.equal(shoot(session).consumption.amount, 0);
  assert.deepEqual(session.availableWeapons, ['basic']);
});

test('doble activación y pausa en vuelo o impacto no repiten, consumen ni cambian la fase', async () => {
  let calls = 0;
  const session = await arena((...args) => { calls++; return resolveShot(...args); });
  session.setAim('angle', 20);
  session.setAim('power', 99);
  assert.equal(session.fire(), true);
  const resolvedState = session.state;
  assert.equal(session.fire(), false);
  session.pause();
  session.showImpact();
  session.finishShot();
  session.setAim('angle', 5);
  assert.equal(session.phase, 'flight');
  assert.equal(session.aim.angle, 20);
  assert.equal(session.state, resolvedState);
  session.resume();
  session.showImpact();
  session.pause();
  assert.equal(session.fire(), false);
  session.finishShot();
  assert.equal(session.phase, 'impact');
  session.resume();
  session.finishShot();
  session.finishShot();
  assert.equal(session.activeSlot, 1);
  assert.equal(session.turns, 1);
  assert.equal(session.state, resolvedState);
  assert.equal(session.state.players[0].inventory.standard, 3);
  assert.equal(session.state.players[1].health, 82);
  assert.equal(calls, 1);
});

test('la recuperación sin animación conserva el resultado y avanza solo una vez', async () => {
  const session = await arena();
  session.fire();
  const state = session.state;
  session.finishShot();
  session.finishShot();
  assert.equal(session.state, state);
  assert.equal(session.phase, 'aiming');
  assert.equal(session.turns, 1);
  assert.equal(session.activeSlot, 1);
});

test('la guía termina en el contacto corto y en vuelos largos muestra solo el origen y 72 pasos', async () => {
  const short = await arena();
  short.setAim('angle', 5);
  short.setAim('power', 20);
  const shortGuide = short.guide();
  assert.equal(shortGuide.length < GUIDE_STEPS + 1, true);
  short.fire();
  assert.deepEqual(shortGuide, short.shot?.resolution.trajectory);

  const long = await arena();
  long.setAim('angle', 45);
  long.setAim('power', 100);
  const standard = long.guide();
  long.selectWeapon('mortar');
  const mortar = long.guide();
  long.fire();
  assert.equal(mortar.length, 73);
  assert.equal(standard.length, 73);
  assert.equal(mortar[72].y < standard[72].y, true);
  assert.deepEqual(mortar, long.shot?.resolution.trajectory.slice(0, 73));
});

for (const ending of ['ko', 'ventaja', 'empate'] as const) {
  test(`cierre por ${ending} y revancha con la configuración conservada y el estado reiniciado`, async () => {
    const session = await arena();
    assert.equal(session.rematch(), null);
    while (session.phase === 'aiming') {
      const { turns, activeSlot } = session;
      if (ending === 'ko' && activeSlot === 0) {
        shoot(session, turns === 0 ? 8 : 20, 99, turns === 0 ? 'mortar' : 'standard');
      } else if (ending === 'ventaja' && turns === 0) {
        shoot(session, 20, 99);
      } else {
        shoot(session);
      }
    }
    assert.equal(session.turns, ending === 'ko' ? 9 : 12);
    assert.equal(session.fire(), false);
    assert.deepEqual(session.state.result, ending === 'empate'
      ? { kind: 'draw', winnerId: null, reason: 'turn-limit' }
      : { kind: 'win', winnerId: 'j1', reason: ending === 'ko' ? 'knockout' : 'turn-limit' });
    const rematch = session.rematch()!;
    assert.equal(rematch.pilots, session.pilots);
    assert.equal(rematch.state.scenario, session.state.scenario);
    assert.equal(rematch.wind, session.wind);
    assert.equal(rematch.state.activePlayerId, 'j2');
    assert.equal(rematch.turns, 0);
    assert.deepEqual(rematch.aim, { angle: 45, power: 60 });
    assert.deepEqual(rematch.state.players.map(({ health, inventory }) => [health, inventory]), [
      [100, { standard: 4, mortar: 1 }], [100, { standard: 4, mortar: 1 }],
    ]);
  });
}
