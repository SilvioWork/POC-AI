import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';
import { createMatch, getScenario, replayMatch, resolveShot } from '../src/combat/index.ts';
import type {
  FireAction, MatchConfig, MatchState, RejectionReason, ShotResolution, WeaponId,
} from '../src/combat/index.ts';
import { defineScenario } from '../src/combat/scenario.ts';

const config = {
  rulesVersion: '1.0.0', contentVersion: '1.0.0', mapId: 'amber-dunes',
  playerIds: ['izquierda', 'derecha'], firstPlayerId: 'izquierda', wind: 0,
} as const satisfies MatchConfig;

function actionFor(state: MatchState, overrides: Partial<FireAction> = {}): FireAction {
  return {
    turnNumber: state.turnNumber, playerId: state.activePlayerId ?? config.firstPlayerId,
    weaponId: 'standard', angle: 5, power: 20, ...overrides,
  };
}

function fire(state: MatchState, overrides?: Partial<FireAction>) {
  const result = resolveShot(state, actionFor(state, overrides));
  if (!result.accepted) throw new Error(`Tiro inesperadamente rechazado: ${result.reason}`);
  return result;
}

function expectRejection(state: MatchState, reason: RejectionReason, overrides?: Partial<FireAction>): void {
  const snapshot = structuredClone(state);
  const result = resolveShot(state, actionFor(state, overrides));
  if (result.accepted) throw new Error(`Tiro inesperadamente aceptado: ${reason}`);
  assert.equal(result.reason, reason);
  assert.equal(result.state, state);
  assert.deepEqual(state, snapshot);
}

const inventoryOrder: readonly WeaponId[] = ['standard', 'standard', 'standard', 'standard', 'mortar', 'basic'];

test('crea el duelo de Dunas de Ámbar con las plazas fijas y el primer turno indicado', () => {
  const state = createMatch({ ...config, firstPlayerId: 'derecha', wind: -10 });
  assert.equal(state.scenario, getScenario(config));
  assert.deepEqual(state.scenario.terrain.map(({ x, y }) => [x, y]), [
    [0, 390], [160, 400], [290, 400], [415, 444], [500, 462], [585, 444], [710, 400], [840, 400], [1000, 390],
  ]);
  assert.deepEqual(state.scenario.tanks, [
    { centerX: 225, baseY: 400, origin: { x: 241, y: 386 }, hitbox: { left: 211, top: 384, right: 239, bottom: 400 } },
    { centerX: 775, baseY: 400, origin: { x: 759, y: 386 }, hitbox: { left: 761, top: 384, right: 789, bottom: 400 } },
  ]);
  assert.deepEqual(state.scenario.weapons, {
    standard: { ammo: 4, damage: 18, radius: 30, addedAngle: 0 },
    mortar: { ammo: 1, damage: 40, radius: 55, addedAngle: 12 },
    basic: { ammo: null, damage: 8, radius: 20, addedAngle: 0 },
  });
  assert.deepEqual(state.players, config.playerIds.map((playerId) => ({
    playerId, health: 100, inventory: { standard: 4, mortar: 1 },
  })));
  assert.equal(state.turnNumber, 1);
  assert.equal(state.activePlayerId, 'derecha');
  assert.equal(state.result, null);
  assert.deepEqual(state.replay.actions, []);
  const { resolution, state: next } = fire(state);
  assert.deepEqual(resolution.trajectory[0], state.scenario.tanks[1].origin);
  assert.equal(resolution.trajectory[1].x < resolution.trajectory[0].x, true);
  assert.equal(next.activePlayerId, 'izquierda');
});

test('rechaza mapas y versiones no registrados, jugadores inválidos y viento fuera del contrato', () => {
  for (const wind of [-10, 0, 10]) assert.equal(createMatch({ ...config, wind }).replay.config.wind, wind);
  for (const wind of [-11, 11, 0.5, NaN, Infinity]) {
    assert.throws(() => createMatch({ ...config, wind }), /viento/);
  }
  assert.throws(() => createMatch({ ...config, mapId: 'desconocido' }), /Mapa no registrado/);
  assert.throws(() => createMatch({ ...config, rulesVersion: '1.0.1' }), /Versión/);
  assert.throws(() => createMatch({ ...config, contentVersion: '1.0.1' }), /Versión/);
  assert.throws(() => createMatch({ ...config, playerIds: ['izquierda', 'izquierda'] }), /distintos/);
  assert.throws(() => createMatch({ ...config, playerIds: ['izquierda', ' '] }), /no vacíos/);
  assert.throws(() => createMatch({ ...config, firstPlayerId: 'ausente' }), /primer jugador/);
});

test('valida perfil, plataformas, orígenes y armas al registrar un mapa', () => {
  const scenario = getScenario(config);
  const [left, right] = scenario.tanks;
  assert.throws(() => defineScenario({ ...scenario, terrain: scenario.terrain.slice(1) }), /abarca/);
  assert.throws(() => defineScenario({ ...scenario, terrain: [
    scenario.terrain[0], scenario.terrain[2], scenario.terrain[1], ...scenario.terrain.slice(3),
  ] }), /perfil desordenado/);
  assert.throws(() => defineScenario({ ...scenario, tanks: [{ ...left, centerX: 164 }, right] }), /plataforma/);
  assert.throws(() => defineScenario({ ...scenario, tanks: [
    { ...left, origin: { x: 237, y: 386 } }, right,
  ] }), /entre las hitboxes/);
  assert.throws(() => defineScenario({ ...scenario, tanks: [
    { ...left, origin: { x: 241, y: 400 } }, right,
  ] }), /terreno/);
  assert.throws(() => defineScenario({ ...scenario, weapons: {
    ...scenario.weapons, mortar: { ...scenario.weapons.mortar, radius: 0 },
  } }), /arma mortar/);
});

test('acepta los extremos enteros de ángulo y potencia y rechaza valores inválidos sin mutar', () => {
  const state = createMatch(config);
  for (const angle of [5, 85]) {
    for (const power of [20, 100]) assert.equal(fire(state, { angle, power }).state.turnNumber, 2);
  }
  for (const angle of [4, 86, 5.5, NaN, Infinity]) expectRejection(state, 'invalid-angle', { angle });
  for (const power of [19, 101, 20.5, NaN, Infinity]) expectRejection(state, 'invalid-power', { power });
});

test('el impacto directo hace el daño máximo solo al rival, y el estado anterior permanece intacto', () => {
  const initial = createMatch(config);
  const shot = fire(initial, { angle: 20, power: 99 });
  const { resolution, state } = shot;
  assert.equal(resolution.end.cause, 'rival-hitbox');
  assert.equal(resolution.end.position.x, 761);
  assert.equal(resolution.trajectory.at(-1), resolution.end.position);
  assert.deepEqual(resolution.damage, { playerId: 'derecha', amount: 18 });
  assert.deepEqual(resolution.consumption, { weaponId: 'standard', amount: 1 });
  assert.deepEqual(state.players.map((player) => player.health), [100, 82]);
  assert.deepEqual(state.players.map((player) => player.inventory), [
    { standard: 3, mortar: 1 }, { standard: 4, mortar: 1 },
  ]);
  assert.deepEqual(initial, createMatch(config));
});

test('un impacto en terreno aplica daño radial al rectángulo, y un fallo también cobra munición', () => {
  const initial = createMatch(config);
  const { resolution, state } = fire(initial, { angle: 18, power: 100 });
  assert.equal(resolution.end.cause, 'terrain');
  assert.equal(resolution.end.position.y, 400);
  const distance = initial.scenario.tanks[1].hitbox.left - resolution.end.position.x;
  assert.equal(resolution.damage.amount, Math.round(18 * (1 - distance / 30)));
  assert.equal(resolution.damage.amount, 3);
  assert.deepEqual(state.players.map((player) => player.health), [100, 97]);

  const missed = fire(initial);
  assert.equal(missed.resolution.end.cause, 'terrain');
  assert.equal(missed.resolution.damage.amount, 0);
  assert.deepEqual(missed.resolution.consumption, { weaponId: 'standard', amount: 1 });
  assert.equal(missed.state.players[0].inventory.standard, 3);
});

test('rechaza un duplicado, un jugador inactivo y un arma no registrada sin alterar el registro', () => {
  const initial = createMatch(config);
  const defaultAction = actionFor(initial);
  const { state } = fire(initial);
  expectRejection(state, 'turn-mismatch', defaultAction);
  expectRejection(state, 'inactive-player', { playerId: 'izquierda' });
  expectRejection(state, 'weapon-disabled', { weaponId: 'desconocida' as WeaponId });
});

test('el básico se habilita por jugador solo tras agotar las dos armas y no gasta munición', () => {
  let state = createMatch(config);
  expectRejection(state, 'weapon-disabled', { weaponId: 'basic' });
  for (const weaponId of ['standard', 'mortar', 'standard', 'standard'] as const) {
    state = fire(state).state;
    state = fire(state, { weaponId }).state;
  }
  assert.deepEqual(state.players[0].inventory, { standard: 0, mortar: 1 });
  assert.deepEqual(state.players[1].inventory, { standard: 1, mortar: 0 });
  expectRejection(state, 'weapon-disabled', { weaponId: 'basic' });
  expectRejection(state, 'out-of-ammo');
  const mortar = fire(state, { weaponId: 'mortar' });
  assert.equal(mortar.resolution.damage.amount, 0);
  assert.deepEqual(mortar.resolution.consumption, { weaponId: 'mortar', amount: 1 });
  state = mortar.state;
  expectRejection(state, 'weapon-disabled', { weaponId: 'basic' });
  expectRejection(state, 'out-of-ammo', { weaponId: 'mortar' });
  state = fire(state).state;
  const before = state.players[0].inventory;
  const basic = fire(state, { weaponId: 'basic' });
  assert.deepEqual(basic.resolution.consumption, { weaponId: 'basic', amount: 0 });
  assert.deepEqual(basic.state.players[0].inventory, before);
  assert.equal(basic.state.turnNumber, state.turnNumber + 1);
  assert.equal(basic.state.activePlayerId, 'derecha');
});

test('KO inmediato antes del turno 12: vida limitada a 0 y sin otro jugador activo', () => {
  let state = createMatch(config);
  for (const weaponId of ['mortar', 'standard', 'standard', 'standard'] as const) {
    const aim = weaponId === 'mortar' ? { angle: 8, power: 99 } : { angle: 20, power: 99 };
    state = fire(state, { weaponId, ...aim }).state;
    assert.equal(state.result, null);
    state = fire(state).state;
  }
  assert.deepEqual(state.players.map((player) => player.health), [100, 6]);
  const finalShot = fire(state, { angle: 20, power: 99 });
  assert.equal(finalShot.resolution.damage.amount, 18);
  assert.deepEqual(finalShot.state.players.map((player) => player.health), [100, 0]);
  assert.deepEqual(finalShot.resolution.result, { kind: 'win', winnerId: 'izquierda', reason: 'knockout' });
  assert.deepEqual(finalShot.state.result, finalShot.resolution.result);
  assert.equal(finalShot.state.turnNumber, 10);
  assert.equal(finalShot.state.activePlayerId, null);
  expectRejection(finalShot.state, 'match-closed');
});

function playToLimit(firstShotHits: boolean) {
  let state = createMatch(config);
  const resolutions: ShotResolution[] = [];
  for (const weaponId of inventoryOrder) {
    for (const playerId of config.playerIds) {
      assert.equal(state.result, null);
      assert.equal(state.activePlayerId, playerId);
      const hits = firstShotHits && state.turnNumber === 1;
      const aim = hits ? { angle: 20, power: 99 } : {};
      const shot = fire(state, { weaponId, ...aim });
      assert.equal(shot.state.turnNumber, state.turnNumber + 1);
      assert.equal(shot.resolution.damage.amount, hits ? 18 : 0);
      resolutions.push(shot.resolution);
      state = shot.state;
    }
  }
  return { state, resolutions };
}

test('doce fallos cierran en empate; el disparo 13 se rechaza', () => {
  const { state, resolutions } = playToLimit(false);
  assert.deepEqual(state.players.map((player) => player.health), [100, 100]);
  assert.deepEqual(state.result, { kind: 'draw', winnerId: null, reason: 'turn-limit' });
  assert.deepEqual(resolutions.at(-1)?.result, state.result);
  assert.equal(state.turnNumber, 13);
  assert.equal(state.replay.actions.length, 12);
  assert.equal(state.activePlayerId, null);
  expectRejection(state, 'match-closed', { turnNumber: 13 });
});

test('el límite se decide por vida aunque el último disparo lo haga el perdedor', () => {
  const { state, resolutions } = playToLimit(true);
  assert.deepEqual(state.players.map((player) => player.health), [100, 82]);
  assert.deepEqual(state.result, { kind: 'win', winnerId: 'izquierda', reason: 'turn-limit' });
  assert.deepEqual(resolutions.at(-1)?.result, state.result);
});

test('la reproducción restituye estado, trayectorias, consumo y resultado; no omite acciones inválidas', () => {
  const original = playToLimit(true);
  const record = structuredClone(original.state.replay);
  const first = replayMatch(record);
  const second = replayMatch(record);
  assert.deepEqual(first, original);
  assert.deepEqual(second, first);
  const duplicate = [...record.actions.slice(0, 1), record.actions[0]];
  assert.throws(() => replayMatch({ ...record, actions: duplicate }), /2 rechazada: turn-mismatch/);
});

test('el registro copia configuración y acciones, y no lee ni conserva la apariencia', () => {
  const playerIds: [string, string] = ['izquierda', 'derecha'];
  const mutable = {
    ...config, playerIds, wind: 0,
    get appearance(): never { throw new Error('La apariencia no es parte del núcleo'); },
  };
  const initial = createMatch(mutable);
  mutable.wind = 10;
  playerIds[0] = 'otro';
  const action = { ...actionFor(initial, { angle: 20, power: 99 }) };
  const shot = resolveShot(initial, action);
  if (!shot.accepted) throw new Error(shot.reason);
  action.power = 50;
  assert.deepEqual(shot.state.replay.config, config);
  assert.deepEqual(shot.state.replay.actions, [actionFor(initial, { angle: 20, power: 99 })]);
  assert.deepEqual(initial.replay.actions, []);
});

for (const wind of [-10, 0, 10]) {
  for (const playerId of config.playerIds) {
    test(`hay impactos directos con ambas armas para ${playerId}, viento ${wind}`, () => {
      const initial = createMatch({ ...config, firstPlayerId: playerId, wind });
      const headwind = (playerId === 'izquierda' && wind === -10) || (playerId === 'derecha' && wind === 10);
      for (const [weaponId, angle, damage] of [['standard', 20, 18], ['mortar', 8, 40]] as const) {
        const { resolution } = fire(initial, { weaponId, angle, power: headwind ? 100 : 99 });
        assert.equal(resolution.end.cause, 'rival-hitbox');
        assert.equal(resolution.damage.amount, damage);
      }
    });
  }
}

test('el núcleo solo depende de sus módulos y no accede a DOM, red, reloj, temporizadores, azar o almacenamiento', () => {
  const directory = new URL('../src/combat/', import.meta.url);
  const files = new Set(readdirSync(directory).filter((name) => name.endsWith('.ts')));
  const forbidden = new Set([
    'window', 'document', 'canvas', 'HTMLCanvasElement', 'OffscreenCanvas', 'fetch', 'WebSocket', 'XMLHttpRequest',
    'EventSource', 'sendBeacon', 'Date', 'performance', 'setTimeout', 'setInterval', 'requestAnimationFrame',
    'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'random', 'crypto', 'require',
  ]);
  for (const file of files) {
    const source = ts.createSourceFile(file, readFileSync(new URL(file, directory), 'utf8'), ts.ScriptTarget.Latest);
    const visit = (node: ts.Node): void => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
        const specifier = node.moduleSpecifier;
        assert.equal(ts.isStringLiteral(specifier) && specifier.text.startsWith('./')
          && files.has(specifier.text.slice(2)), true, file);
      }
      assert.equal(node.kind === ts.SyntaxKind.ImportKeyword, false, file);
      if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) {
        assert.equal(forbidden.has(node.text), false, `${file}: ${node.text}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
});
