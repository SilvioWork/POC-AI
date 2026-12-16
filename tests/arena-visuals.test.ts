import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { ARENA_SCENARIO, loadPilots, newArena } from '../src/arena/session.ts';
import {
  damageEffects, dustMote, effectiveBarrelAngle, flameTongue, impactRecoil, muzzlePoint,
  MUZZLE, sandTexture, smokePuff, spritePoint, tankLabelOffset, TANK_EFFECT_ANCHORS, TANK_LABEL, TANK_SPRITE_SCALE,
} from '../src/arena/visuals.ts';
import { CHASSIS, DEFAULT_TANK } from '../src/catalog/index.ts';
import { replayMatch } from '../src/combat/index.ts';
import type { ReplayRecord, ShotResolution } from '../src/combat/index.ts';
import { simulateShot } from '../src/combat/flight.ts';
import { describeTank, renderArenaTankLayers, renderTankSvg } from '../src/laboratorio/preview.ts';

const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const config = {
  mapId: 'amber-dunes', rulesVersion: '1.0.0', contentVersion: '1.0.0',
  playerIds: ['izquierda', 'derecha'], firstPlayerId: 'izquierda', wind: 0,
} as const;

test('el cañón toma el ángulo del arma y el mismo tope que el núcleo', () => {
  for (const weapon of ['standard', 'basic'] as const) {
    assert.equal(effectiveBarrelAngle(ARENA_SCENARIO, 45, weapon), 45);
    assert.equal(effectiveBarrelAngle(ARENA_SCENARIO, 85, weapon), 85);
  }
  for (const [aim, expected] of [[45, 57], [73, 85], [85, 85]]) {
    assert.equal(effectiveBarrelAngle(ARENA_SCENARIO, aim, 'mortar'), expected);
  }
  for (const shooter of [0, 1] as const) {
    for (const weaponId of ['standard', 'mortar'] as const) {
      for (const angle of [45, 73, 85]) {
        const [origin, next] = simulateShot(ARENA_SCENARIO, shooter, 0, {
          turnNumber: 1, playerId: config.playerIds[shooter], weaponId, angle, power: 60,
        }).trajectory;
        // El primer paso a viento cero ya incorpora gravedad; se deshace su desplazamiento.
        const deltaY = next.y - origin.y - 320 * (1 / 120) ** 2;
        const inferred = Math.atan2(-deltaY, Math.abs(next.x - origin.x)) * 180 / Math.PI;
        assert.equal(Math.abs(inferred - effectiveBarrelAngle(ARENA_SCENARIO, angle, weaponId)) < 1e-9, true);
        assert.deepEqual(origin, ARENA_SCENARIO.tanks[shooter].origin);
      }
    }
  }
});

test('la escala y el giro actúan solo sobre coordenadas del dibujo', () => {
  assert.equal(TANK_SPRITE_SCALE, 0.70);
  assert.deepEqual(spritePoint([11, 8], [1, 18]), { x: 7, y: -7 });
  const pivot = { x: 2, y: -6 };
  const tip = { x: 22, y: -6 };
  assert.deepEqual(muzzlePoint(pivot, tip, 0), tip);
  const aimed = muzzlePoint(pivot, tip, 45);
  assert.equal(Math.abs(aimed.x - 2 - Math.sqrt(200)) < 1e-9, true);
  assert.equal(Math.abs(aimed.y + 6 + Math.sqrt(200)) < 1e-9, true);
  assert.deepEqual(ARENA_SCENARIO.tanks, [
    { centerX: 225, baseY: 400, origin: { x: 241, y: 386 }, hitbox: { left: 211, top: 384, right: 239, bottom: 400 } },
    { centerX: 775, baseY: 400, origin: { x: 759, y: 386 }, hitbox: { left: 761, top: 384, right: 789, bottom: 400 } },
  ]);
});

test('la etiqueta deja espacio a la boca elevada en los tres chasis', () => {
  for (const [chassisId, anchors] of Object.entries(TANK_EFFECT_ANCHORS)) {
    const { groundAnchor } = describeTank({ ...DEFAULT_TANK, chassisId, decalId: null });
    const pivot = spritePoint(anchors.pivot, groundAnchor);
    const tip = spritePoint(anchors.muzzle, groundAnchor);
    const exhaust = spritePoint(anchors.exhaust, groundAnchor);
    const bottom = -tankLabelOffset(pivot, tip, exhaust) + TANK_LABEL.halfHeight;
    for (const angle of [5, 45, 60, 72, 85]) {
      assert.equal(bottom < muzzlePoint(pivot, tip, angle).y - MUZZLE.maxRadius, true);
    }
  }
});

test('cada cañón conserva la acción aceptada durante un disparo y al cerrar el duelo', async () => {
  const { pilots } = await loadPilots({ async load() { return { kind: 'empty' }; } });
  const session = newArena(pilots, () => 0.49);
  assert.deepEqual(session.aimFor(1), { angle: 45, weapon: 'standard' });
  session.setAim('angle', 73);
  session.selectWeapon('mortar');
  assert.deepEqual(session.aimFor(0), { angle: 73, weapon: 'mortar' });
  assert.equal(session.fire(), true);
  assert.deepEqual(session.aimFor(0), { angle: 73, weapon: 'mortar' });
  session.showImpact();
  assert.deepEqual(session.aimFor(0), { angle: 73, weapon: 'mortar' });
  session.finishShot();
  assert.deepEqual(session.aimFor(0), { angle: 73, weapon: 'mortar' });
  while (session.phase === 'aiming') {
    const slot = session.activeSlot!;
    session.setAim('angle', 5 + slot);
    session.setAim('power', 20);
    assert.equal(session.fire(), true);
    session.showImpact();
    session.finishShot();
  }
  assert.equal(session.phase, 'result');
  assert.deepEqual(session.aimFor(0), { angle: 5, weapon: 'basic' });
  assert.deepEqual(session.aimFor(1), { angle: 6, weapon: 'basic' });
});

test('el humo y el fuego respetan los umbrales inclusivos, incluido el KO', () => {
  assert.deepEqual([61, 60, 31, 30, 0].map(damageEffects), [
    { smoke: false, fire: false }, { smoke: true, fire: false }, { smoke: true, fire: false },
    { smoke: true, fire: true }, { smoke: true, fire: true },
  ]);
});

test('humo y llamas tienen pose fija en reducido; las motas envuelven y la textura es reproducible', () => {
  assert.deepEqual(smokePuff(0, 100, true), smokePuff(0, 1000, true));
  assert.deepEqual(flameTongue(0, 100, true), flameTongue(0, 1000, true));
  assert.equal(smokePuff(0, 100, false).y > smokePuff(0, 1000, false).y, true);
  assert.equal(flameTongue(0, 100, false).height === flameTongue(0, 300, false).height, false);
  assert.equal(dustMote(0, 1000).x, 994);
  const marks = sandTexture(ARENA_SCENARIO.terrain);
  assert.equal(marks.length, 60);
  assert.deepEqual(sandTexture(ARENA_SCENARIO.terrain), marks);
});

test('el retroceso solo desplaza al tanque alcanzado con daño y vuelve a cero', () => {
  const hit = (amount: number): ShotResolution => ({
    trajectory: [], end: { cause: 'rival-hitbox', position: { x: 761, y: 390 } },
    damage: { amount, playerId: 'derecha' }, consumption: { amount: 1, weaponId: 'standard' }, result: null,
  });
  assert.equal(impactRecoil(hit(18), 0, 1, 0, false), 0);
  assert.equal(impactRecoil(hit(18), 0, 1, 0.5, false), 3);
  assert.equal(impactRecoil(hit(18), 1, 0, 0.5, false), -3);
  assert.equal(impactRecoil(hit(18), 0, 1, 1, false), 0);
  assert.equal(impactRecoil(hit(18), 0, 0, 0.5, false), 0);
  assert.equal(impactRecoil(hit(18), 0, 1, 0.5, true), 0);
  assert.equal(impactRecoil(hit(0), 0, 1, 0.5, false), 0);
  const terrain = { ...hit(18), end: { ...hit(18).end, cause: 'terrain' } } as const;
  assert.equal(impactRecoil(terrain, 0, 1, 0.5, false), 0);
});

test('la reproducción conserva todas las muestras, el daño y el resultado de 44e929a', () => {
  const order = ['standard', 'mortar', 'standard', 'standard', 'standard', 'basic'] as const;
  const actions: ReplayRecord['actions'] = order.flatMap((weaponId, round) =>
    config.playerIds.map((playerId, slot) => {
      const hits = round === 0 && slot === 0;
      return { turnNumber: round * 2 + slot + 1, playerId, weaponId, angle: hits ? 20 : 45, power: hits ? 99 : 60 };
    }));
  const { state, resolutions } = replayMatch({ config, actions });
  assert.equal(digest(JSON.stringify(resolutions.map(({ trajectory }) => trajectory))),
    'a48ce57843b7bfd96df947bd5692495b00c47542475c216926a38c31802c06a5');
  assert.deepEqual(resolutions.map(({ damage }) => damage.amount), [18, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(state.players.map(({ health }) => health), [100, 82]);
  assert.deepEqual(state.result, { kind: 'win', reason: 'turn-limit', winnerId: 'izquierda' });
});

test('la Arena separa el cañón completo sin cambiar ningún SVG de Laboratorio y preparación', () => {
  const originalHashes = [
    'b8279d9349d271cf7cd0eca32f5ab7ae0f788f2c7937bd846f50445b68c69550',
    '9b15bbb98cdffd6cd6508fb9d24072f9a7d6d73261c4af78211cc1e4f72421b6',
    '8905990deba5b6bb6c29d29edcf19a1904d34df5a61009c58948a03cf1f4538b',
  ];
  for (const [i, chassis] of CHASSIS.entries()) {
    const tank = { ...DEFAULT_TANK, chassisId: chassis.id, decalId: Object.keys(chassis.decalAnchors)[0] };
    const model = describeTank(tank);
    const { body, barrel } = renderArenaTankLayers(model);
    assert.equal(digest(renderTankSvg(tank)), originalHashes[i]);
    assert.equal(body.includes('data-part="barrel"'), false);
    assert.equal(body.includes('data-layer="decal"'), true);
    assert.equal(body.includes(model.shadow), true);
    for (const token of ['data-part="barrel"', 'data-outline="barrel"', 'data-detail="muzzle"', `viewBox="${model.viewBox}"`]) {
      assert.equal(barrel.includes(token), true);
    }
    assert.equal(barrel.includes('data-part="turret"'), false);
    assert.equal(barrel.includes('data-layer="decal"'), false);
    assert.equal(body.includes(`viewBox="${model.viewBox}"`), true);
  }
});
