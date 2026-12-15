import { FIELD } from './scenario.ts';
import type { FireAction, FlightEnd, Hitbox, Point, Scenario, TankSlot } from './types.ts';

const STEP = 1 / 120;
const MAX_STEPS = 720;
const GRAVITY = 320;
export const MAX_ANGLE = 85;

type Interval = readonly [number, number];
type Contact = Readonly<{ t: number; cause: Exclude<FlightEnd['cause'], 'flight-limit'> }>;
type Flight = Readonly<{ trajectory: readonly Point[]; end: FlightEnd }>;

function clipAxis(interval: Interval, start: number, delta: number, min: number, max: number): Interval | null {
  if (delta === 0) return start >= min && start <= max ? interval : null;
  const first = (min - start) / delta;
  const second = (max - start) / delta;
  const enter = Math.max(interval[0], Math.min(first, second));
  const exit = Math.min(interval[1], Math.max(first, second));
  return enter <= exit ? [enter, exit] : null;
}

function terrainEntry(from: Point, dx: number, dy: number, start: Point, end: Point): number | undefined {
  const range = clipAxis([0, 1], from.x, dx, start.x, end.x);
  if (!range) return undefined;
  const [enter, exit] = range;
  const slope = (end.y - start.y) / (end.x - start.x);
  // Comprueba ambos extremos del intervalo en x para incluir vértices y contactos colineales.
  const gap = (t: number): number => {
    const x = from.x + dx * t;
    const groundY = t === (start.x - from.x) / dx || x <= start.x ? start.y
      : t === (end.x - from.x) / dx || x >= end.x ? end.y : start.y + (x - start.x) * slope;
    return from.y + dy * t - groundY;
  };
  const firstGap = gap(enter);
  if (firstGap === 0) return enter;
  const lastGap = gap(exit);
  if (lastGap === 0) return exit;
  if ((firstGap < 0) === (lastGap < 0)) return undefined;
  const t = (start.y - from.y + (from.x - start.x) * slope) / (dy - dx * slope);
  return Math.max(enter, Math.min(exit, t));
}

export function firstContact(from: Point, to: Point, terrain: readonly Point[], rival: Hitbox): Contact | undefined {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let closest: Contact | undefined;
  const consider = (t: number, cause: Contact['cause']): void => {
    // En un empate se conserva el primer candidato: tanque, terreno, lateral.
    if (!closest || t < closest.t) closest = { t, cause };
  };
  const x = clipAxis([0, 1], from.x, dx, rival.left, rival.right);
  const hit = x && clipAxis(x, from.y, dy, rival.top, rival.bottom);
  if (hit) consider(hit[0], 'rival-hitbox');
  for (let i = 1; i < terrain.length; i++) {
    const t = terrainEntry(from, dx, dy, terrain[i - 1], terrain[i]);
    if (t !== undefined) consider(t, 'terrain');
  }
  if (dx < 0 && to.x <= 0) consider(-from.x / dx, 'lateral-exit');
  if (dx > 0 && to.x >= FIELD.width) consider((FIELD.width - from.x) / dx, 'lateral-exit');
  return closest;
}

export function traceFlight(
  origin: Point, velocity: Point, wind: number, terrain: readonly Point[], rival: Hitbox,
): Flight {
  const trajectory = [origin];
  let position = origin;
  let { x: vx, y: vy } = velocity;
  const ax = wind * 0.8;
  for (let step = 0; step < MAX_STEPS; step++) {
    vx += ax * STEP;
    vy += GRAVITY * STEP;
    const next = { x: position.x + vx * STEP, y: position.y + vy * STEP };
    const contact = firstContact(position, next, terrain, rival);
    if (contact) {
      const { t, cause } = contact;
      position = {
        x: cause === 'lateral-exit' ? (vx < 0 ? 0 : FIELD.width) : position.x + (next.x - position.x) * t,
        y: position.y + (next.y - position.y) * t,
      };
      trajectory.push(position);
      return { trajectory, end: { cause, position } };
    }
    position = next;
    trajectory.push(position);
  }
  return { trajectory, end: { cause: 'flight-limit', position } };
}

export function simulateShot(scenario: Scenario, shooter: TankSlot, wind: number, action: FireAction): Flight {
  const angle = Math.min(MAX_ANGLE, action.angle + scenario.weapons[action.weaponId].addedAngle);
  const radians = angle * (Math.PI / 180);
  const speed = action.power * 5;
  return traceFlight(
    scenario.tanks[shooter].origin,
    { x: speed * Math.cos(radians) * (shooter === 0 ? 1 : -1), y: -speed * Math.sin(radians) },
    wind,
    scenario.terrain,
    scenario.tanks[shooter === 0 ? 1 : 0].hitbox,
  );
}

export function calculateDamage(end: FlightEnd, rival: Hitbox, damage: number, radius: number): number {
  if (end.cause === 'rival-hitbox') return damage;
  if (end.cause !== 'terrain') return 0;
  const { x, y } = end.position;
  const dx = Math.max(rival.left - x, 0, x - rival.right);
  const dy = Math.max(rival.top - y, 0, y - rival.bottom);
  return Math.round(damage * Math.max(0, 1 - Math.hypot(dx, dy) / radius));
}
