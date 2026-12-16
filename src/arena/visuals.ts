import { MAX_ANGLE } from '../combat/flight.ts';
import { FIELD } from '../combat/index.ts';
import type { Point, Scenario, ShotResolution, TankSlot, WeaponId } from '../combat/index.ts';

type ModelPoint = readonly [number, number];

export const TANK_SPRITE_SCALE = 0.70;
export const SMOKE_HEALTH_THRESHOLD = 60;
export const FIRE_HEALTH_THRESHOLD = 30;
export const SHADOW = { widthFactor: 1.1, radiusY: 3, center: 'rgb(0 0 0 / 0.38)', edge: '#0000' };

export const TANK_EFFECT_ANCHORS = {
  scout: { pivot: [46, 22.25], muzzle: [77, 22.25], exhaust: [27, 24] },
  bulwark: { pivot: [68, 22], muzzle: [90, 22], exhaust: [34, 20] },
  striker: { pivot: [58, 26.4], muzzle: [118, 26.4], exhaust: [26, 26] },
} as const satisfies Record<string, { pivot: ModelPoint; muzzle: ModelPoint; exhaust: ModelPoint }>;

export const MUZZLE = { durationMs: 100, inner: '#FFF1BE', halo: '#FFC988', minRadius: 4, maxRadius: 9 };
export const TANK_LABEL = { originalOffset: 47, halfWidth: 18, halfHeight: 10, effectGap: 2 };
export const PROJECTILE = {
  core: '#FFF1BE', radius: 3.5, samples: 80, trailRgb: '255 220 156', nearAlpha: 0.75, nearWidth: 3, farWidth: 1,
};
export const IMPACT = {
  durationMs: 420, stillDurationMs: 300, stillProgress: 0.35,
  ringStart: 5, ringEnd: 36, ringWidth: 2.5, directRing: '#FFF1BE', terrainRing: '#FFC988',
  terrainFlash: '#FFF0BD', terrainFlashStart: 9, terrainFlashEnd: 25, flashOpacity: 0.85, flashFade: 1.7,
  tankFlash: '#FFF6D6', tankRim: '#FFC46B', tankRimWidth: 1.5, tankFlashStart: 5, tankFlashEnd: 16,
  shakeAmplitude: 2, shakeFrequency: 120, shakeDecay: 5,
};
export const IMPACT_DUST = {
  colors: ['#E1A966', '#D9A066'], opacity: 0.55, spread: 22, minRadius: 3, maxRadius: 9,
  directions: [[-1, -0.3], [-0.73, -0.62], [-0.34, -0.93], [0.27, -0.88], [0.67, -0.58], [1, -0.24]],
};
export const RECOIL_DISTANCE = 3;
export const SMOKE = {
  count: 3, color: '#AEB6C2', opacity: 0.45, minRadius: 4, maxRadius: 9,
  rise: 18, drift: 12, sway: 2, durationMs: 2400, stillPhase: 0.18,
};
export const FLAME = {
  count: 3, outer: '#FF9A3C', inner: '#FFD36A', minHeight: 6, maxHeight: 10,
  spacing: 3, width: 3, sway: 2, durationMs: 600, stillPhase: 0.37,
};
export const DISTANT_DUNES = {
  color: '#8C6273', opacity: 0.55,
  path: 'M0 323 Q82 301 156 304 Q216 306 288 324 Q370 335 434 321 Q527 300 605 307 Q669 308 720 322 Q810 328 865 309 Q920 302 1000 317 V500 H0 Z',
};
export const SAND_TEXTURE = {
  count: 60, seed: 0x03b, colors: ['#FFD5981A', '#6B443322'],
  minRx: 2, maxRx: 9, minRy: 0.65, maxRy: 2.3, margin: 4, tilt: 0.28,
};
export const MOTES = {
  count: 10, color: '#FFE6C28C', minRadius: 1, maxRadius: 1.8, speed: 6,
  minY: 170, maxY: 385, sway: 3, cycleMs: 5200,
};

const TAU = 2 * Math.PI;
export const mix = (from: number, to: number, factor: number) => from + (to - from) * factor;
export const barrelRotation = (degrees: number) => -degrees * (Math.PI / 180);

export function effectiveBarrelAngle(scenario: Scenario, angle: number, weapon: WeaponId): number {
  return Math.min(MAX_ANGLE, angle + scenario.weapons[weapon].addedAngle);
}

export function spritePoint(point: ModelPoint, ground: ModelPoint): Point {
  return { x: (point[0] - ground[0]) * TANK_SPRITE_SCALE, y: (point[1] - ground[1]) * TANK_SPRITE_SCALE };
}

export function muzzlePoint(pivot: Point, tip: Point, degrees: number): Point {
  const radians = barrelRotation(degrees);
  const dx = tip.x - pivot.x;
  const dy = tip.y - pivot.y;
  return {
    x: pivot.x + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: pivot.y + dx * Math.sin(radians) + dy * Math.cos(radians),
  };
}

export function tankLabelOffset(pivot: Point, tip: Point, exhaust: Point): number {
  const barrelReach = Math.hypot(tip.x - pivot.x, tip.y - pivot.y) - pivot.y + MUZZLE.maxRadius;
  const smokeReach = -exhaust.y + SMOKE.rise + SMOKE.maxRadius;
  return Math.max(TANK_LABEL.originalOffset,
    Math.ceil(Math.max(barrelReach, smokeReach) + TANK_LABEL.halfHeight + TANK_LABEL.effectGap));
}

export function damageEffects(health: number) {
  return { smoke: health <= SMOKE_HEALTH_THRESHOLD, fire: health <= FIRE_HEALTH_THRESHOLD };
}

export function impactRecoil(shot: ShotResolution, shooter: TankSlot, slot: TankSlot, progress: number, still: boolean): number {
  if (still || slot === shooter || shot.end.cause !== 'rival-hitbox' || shot.damage.amount <= 0
    || progress <= 0 || progress >= 1) return 0;
  return (slot === 0 ? -1 : 1) * RECOIL_DISTANCE * Math.sin(Math.PI * progress) ** 2;
}

export function smokePuff(index: number, time: number, still: boolean) {
  const phase = ((still ? SMOKE.stillPhase : time / SMOKE.durationMs) + index / SMOKE.count) % 1;
  return {
    x: -phase * SMOKE.drift + Math.sin(phase * TAU) * SMOKE.sway,
    y: -phase * SMOKE.rise,
    radius: mix(SMOKE.minRadius, SMOKE.maxRadius, phase),
    opacity: SMOKE.opacity * (1 - phase),
  };
}

export function flameTongue(index: number, time: number, still: boolean) {
  const phase = ((still ? FLAME.stillPhase : time / FLAME.durationMs) + index / FLAME.count) % 1 * TAU;
  return {
    x: (index - (FLAME.count - 1) / 2) * FLAME.spacing,
    height: mix(FLAME.minHeight, FLAME.maxHeight, (Math.cos(phase) + 1) / 2),
    bend: Math.sin(phase) * FLAME.sway,
  };
}

export function dustMote(index: number, time: number) {
  const start = index * FIELD.width / MOTES.count;
  const offset = (start - time * MOTES.speed / 1000) % FIELD.width;
  return {
    x: (offset + FIELD.width) % FIELD.width,
    y: mix(MOTES.minY, MOTES.maxY, (index * 0.618) % 1)
      + MOTES.sway * Math.sin((time / MOTES.cycleMs + index / MOTES.count) * TAU),
    radius: mix(MOTES.minRadius, MOTES.maxRadius, (index * 0.37) % 1),
  };
}

export function sandTexture(terrain: readonly Point[]) {
  let seed = SAND_TEXTURE.seed;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  return Array.from({ length: SAND_TEXTURE.count }, (_, i) => {
    const x = mix(0, FIELD.width, (i + next()) / SAND_TEXTURE.count);
    const right = terrain.findIndex((point) => point.x > x);
    const a = terrain[right - 1];
    const b = terrain[right];
    const surface = mix(a.y, b.y, (x - a.x) / (b.x - a.x));
    return {
      x,
      y: mix(surface + SAND_TEXTURE.margin, FIELD.height, next()),
      rx: mix(SAND_TEXTURE.minRx, SAND_TEXTURE.maxRx, next()),
      ry: mix(SAND_TEXTURE.minRy, SAND_TEXTURE.maxRy, next()),
      rotation: mix(-SAND_TEXTURE.tilt, SAND_TEXTURE.tilt, next()),
      color: SAND_TEXTURE.colors[i % SAND_TEXTURE.colors.length],
    };
  });
}
