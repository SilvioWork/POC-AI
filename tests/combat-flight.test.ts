import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateDamage, firstContact, simulateShot, traceFlight } from '../src/combat/flight.ts';
import { createMatch, resolveShot } from '../src/combat/index.ts';
import type { FireAction, Hitbox, MatchConfig, Point } from '../src/combat/index.ts';
import { defineScenario } from '../src/combat/scenario.ts';

const config = {
  rulesVersion: '1.0.0', contentVersion: '1.0.0', mapId: 'amber-dunes',
  playerIds: ['izquierda', 'derecha'], firstPlayerId: 'izquierda', wind: 0,
} as const satisfies MatchConfig;
const aim: FireAction = { turnNumber: 1, playerId: 'izquierda', weaponId: 'standard', angle: 45, power: 100 };
const flat = [{ x: 0, y: 400 }, { x: 1000, y: 400 }];
const rival: Hitbox = { left: 761, right: 789, top: 384, bottom: 400 };

function near(actual: number, expected: number, tolerance = 1e-10): void {
  assert.equal(Math.abs(actual - expected) <= tolerance, true, `${actual} no está cerca de ${expected}`);
}

test('el barrido atrapa una cresta entre muestras, también al rozar el vértice', () => {
  const crest = [{ x: 0, y: 400 }, { x: 499, y: 400 }, { x: 500, y: 390 },
    { x: 501, y: 400 }, { x: 1000, y: 400 }];
  const from = { x: 498, y: 395 };
  const to = { x: 502, y: 395 };
  assert.deepEqual(firstContact(from, to, crest, rival), { cause: 'terrain', t: 0.375 });
  assert.deepEqual(firstContact(to, from, crest, rival), { cause: 'terrain', t: 0.375 });
  assert.deepEqual(firstContact({ ...from, y: 390 }, { ...to, y: 390 }, crest, rival),
    { cause: 'terrain', t: 0.5 });
});

test('el barrido detecta una esquina de la hitbox aunque ninguno de los extremos del paso esté dentro', () => {
  const from = { x: 760, y: 387 };
  const to = { x: 764, y: 383 };
  assert.deepEqual(firstContact(from, to, flat, rival), { cause: 'rival-hitbox', t: 0.25 });
  assert.deepEqual(firstContact(to, from, flat, rival), { cause: 'rival-hitbox', t: 0.25 });
});

test('gana el contacto más cercano; si coinciden, prevalecen hitbox, terreno y lateral en ese orden', () => {
  const from = { x: 990, y: 390 };
  const to = { x: 1010, y: 410 };
  assert.deepEqual(firstContact(from, to, flat, { left: 998, right: 1000, top: 400, bottom: 416 }),
    { cause: 'rival-hitbox', t: 0.5 });
  assert.deepEqual(firstContact(from, to, flat, rival), { cause: 'terrain', t: 0.5 });
  const slope = [{ x: 0, y: 399 }, { x: 1000, y: 400 }];
  assert.deepEqual(firstContact(from, to, slope, rival), { cause: 'terrain', t: 0.5 });
  assert.deepEqual(firstContact(from, to, [{ x: 0, y: 405 }, { x: 1000, y: 405 }], rival),
    { cause: 'lateral-exit', t: 0.5 });
  assert.deepEqual(firstContact({ x: 755, y: 390 }, { x: 765, y: 400 },
    [{ x: 0, y: 395 }, { x: 1000, y: 395 }], rival), { cause: 'terrain', t: 0.5 });
});

test('daño de explosión: distancia euclídea al rectángulo, borde, fuera y redondeo exacto', () => {
  const explode = (position: Point, damage = 18, radius = 30) =>
    calculateDamage({ cause: 'terrain', position }, rival, damage, radius);
  assert.equal(explode({ x: 743, y: 360 }), 0); // catetos 18 y 24: distancia 30
  assert.equal(explode({ x: 730, y: 400 }), 0); // distancia 31
  assert.equal(explode({ x: 732, y: 400 }), 1); // distancia 29
  assert.equal(explode({ x: 752, y: 372 }), 9); // catetos 9 y 12: distancia 15
  assert.equal(explode({ x: 775, y: 403.75 }, 8, 20), 7); // Math.round(6,5)
});

test('una explosión dentro del radio del tanque propio nunca le hace daño', () => {
  const state = createMatch(config);
  const shot = resolveShot(state, { ...aim, angle: 85, power: 20 });
  if (!shot.accepted) throw new Error(shot.reason);
  const { end, damage } = shot.resolution;
  assert.equal(end.cause, 'terrain');
  assert.equal(calculateDamage(end, state.scenario.tanks[0].hitbox, 18, 30) > 0, true);
  assert.equal(damage.amount, 0);
  assert.deepEqual(shot.state.players.map((player) => player.health), [100, 100]);
});

test('el tiro que sale por cada lateral se trunca en el borde y no hace daño', () => {
  for (const [slot, playerId] of config.playerIds.entries()) {
    const state = createMatch({ ...config, firstPlayerId: playerId });
    const shot = resolveShot(state, { ...aim, playerId });
    if (!shot.accepted) throw new Error(shot.reason);
    const { end, damage, trajectory } = shot.resolution;
    assert.equal(end.cause, 'lateral-exit');
    assert.equal(end.position.x, slot === 0 ? 1000 : 0);
    assert.equal(trajectory.at(-1), end.position);
    assert.equal(damage.amount, 0);
    assert.equal(shot.resolution.consumption.amount, 1);
    assert.deepEqual(shot.state.players.map((player) => player.health), [100, 100]);
  }
});

test('un vuelo sin contacto termina tras 720 pasos, con la última muestra y sin daño', () => {
  // Velocidad sintética para alcanzar la defensa de 720 pasos sin ampliar la puntería legal del duelo.
  const origin = { x: 400, y: 386 };
  const flight = traceFlight(origin, { x: 0, y: -1000 }, 0, flat, rival);
  assert.equal(flight.end.cause, 'flight-limit');
  assert.equal(flight.trajectory.length, 721);
  assert.equal(flight.trajectory[0], origin);
  assert.equal(flight.trajectory.at(-1), flight.end.position);
  const expectedY = origin.y - 1000 * (720 / 120) + (320 / 120 ** 2) * (720 * 721 / 2);
  assert.equal(flight.end.position.x, 400);
  near(flight.end.position.y, expectedY);
  assert.equal(calculateDamage(flight.end, rival, 18, 30), 0);
});

test('cruzar y=0 no detiene la trayectoria: el proyectil sale de la vista, regresa y toca terreno', () => {
  const scenario = createMatch(config).scenario;
  const [left, right] = scenario.tanks;
  const raisedOrigin = defineScenario({ ...scenario, tanks: [{ ...left, origin: { x: 241, y: 380 } }, right] });
  const { trajectory, end } = simulateShot(raisedOrigin, 0, 0, { ...aim, angle: 85 });
  const above = trajectory.findIndex(({ y }) => y < 0);
  assert.equal(above > 0 && above < trajectory.length - 1, true);
  assert.equal(trajectory.slice(above + 1).some(({ y }) => y > 0), true);
  assert.equal(end.cause, 'terrain');
  assert.equal(trajectory.at(-1), end.position);
});

test('el primer paso aplica gravedad y viento a la velocidad antes de mover el proyectil', () => {
  const { scenario } = createMatch(config);
  for (const slot of [0, 1] as const) {
    const origin = scenario.tanks[slot].origin;
    for (const wind of [-10, 0, 10]) {
      const { trajectory } = simulateShot(scenario, slot, wind, aim);
      assert.deepEqual(trajectory[0], origin);
      const speed = 500 * Math.SQRT1_2;
      near(trajectory[1].x, origin.x + ((slot === 0 ? speed : -speed) + wind * 0.8 / 120) / 120);
      near(trajectory[1].y, origin.y + (-speed + 320 / 120) / 120);
    }
  }
});

test('a igual puntería, el mortero eleva 12° su arco y aplica el tope de 85°', () => {
  const { scenario } = createMatch(config);
  const standard = simulateShot(scenario, 0, 0, aim);
  const mortar = simulateShot(scenario, 0, 0, { ...aim, weaponId: 'mortar' });
  const sameArc = simulateShot(scenario, 0, 0, { ...aim, angle: 57 });
  assert.equal(mortar.trajectory[1].y < standard.trajectory[1].y, true);
  assert.deepEqual(mortar, sameArc);
  assert.deepEqual(simulateShot(scenario, 0, 0, { ...aim, angle: 80, weaponId: 'mortar' }),
    simulateShot(scenario, 0, 0, { ...aim, angle: 85 }));
});
