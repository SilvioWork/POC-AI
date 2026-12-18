import { CHASSIS, DECALS, type DecalAnchor, type TankPart } from '../catalog/index.ts';
import type { TankAppearance } from '../types/save.ts';

type Point = readonly [number, number];
type Polygon = readonly Point[];

interface Silhouette {
  parts: Record<TankPart, readonly Polygon[]>;
  paths: Record<TankPart, string>;
  overlays: Record<TankPart, string>;
  outlines?: Partial<Record<TankPart, string>>;
  /** Tubo del cañón. Una marca de la torreta no puede caer aquí. */
  barrelGuard: Polygon;
  shadow: string;
  strokes: readonly string[];
  frame: readonly Point[];
}

const DECAL_HOST: Record<string, 'hull' | 'turret'> = {
  bolt: 'turret',
  star: 'turret',
  shark: 'hull',
  chevrons: 'hull',
  skull: 'hull',
  'dune-veteran': 'hull',
};

/** Extensión local de cada marca, incluido el trazo con el que se pinta. */
const DECAL_BOUNDS: Record<string, readonly [number, number, number, number]> = {
  bolt: [-1.55, -3.35, 1.5, 3.35],
  shark: [-3.3, -2.7, 3.4, 1.45],
  star: [-2.75, -2.85, 2.75, 2.35],
  chevrons: [-3.3, -2.15, 3.85, 2.15],
  skull: [-2.5, -2.5, 2.5, 3.25],
  'dune-veteran': [-3.225, -2.525, 3.225, 2.525],
};

const SCOUT_HULL: Polygon = [[20, 47], [54, 47], [61, 39], [49, 28], [27, 28], [18, 35]];
const SCOUT_TURRET: Polygon = [[28, 30], [43, 30], [47, 24], [44, 18], [36, 15], [30, 17], [26, 23]];
const BULWARK_HULL: Polygon = [[14, 50], [90, 50], [100, 42], [96, 32], [84, 26], [28, 26], [14, 34]];
const BULWARK_TURRET: Polygon = [[34, 34], [68, 34], [74, 27], [74, 16], [66, 11], [44, 11], [36, 16], [32, 25]];
const STRIKER_HULL: Polygon = [[16, 48], [64, 48], [86, 37], [68, 25], [24, 25], [14, 35]];
const STRIKER_TURRET: Polygon = [[30, 33], [56, 33], [64, 25], [56, 19], [32, 19], [24, 26]];

function poly(points: Polygon): string {
  return `${points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')} Z`;
}

function stadium(x0: number, x1: number, cy: number, radius: number): string {
  const top = cy - radius;
  const bottom = cy + radius;
  return `M${x0} ${top} H${x1} A${radius} ${radius} 0 0 1 ${x1} ${bottom} H${x0} A${radius} ${radius} 0 0 1 ${x0} ${top} Z`;
}

function bounds(x0: number, y0: number, x1: number, y1: number): Polygon {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

function rollers(wheels: ReadonlyArray<readonly [number, number, number]>): string {
  return wheels.map(([cx, cy, radius]) => (
    `<g data-detail="wheel">`
    + `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="#1A212B" stroke="#F4F7FB" stroke-width="0.5"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(radius * 0.58).toFixed(2)}" fill="none" stroke="#F4F7FB" stroke-width="0.45"/>`
    + `<circle cx="${cx}" cy="${cy}" r="${(radius * 0.2).toFixed(2)}" fill="#F4F7FB"/>`
    + `</g>`
  )).join('');
}

function shoes(x0: number, x1: number, cy: number, radius: number): string {
  const commands: string[] = [];
  const outer = cy + radius - 0.35;
  const inner = outer - 2.15;
  for (let x = x0; x <= x1 + 0.01; x += 4.5) {
    commands.push(`M${x} ${inner} V${outer}`);
  }
  return `<path data-detail="tread-shoe" fill="none" stroke="#F4F7FB" stroke-width="0.7" stroke-linecap="butt" d="${commands.join(' ')}"/>`;
}

function treads(
  x0: number,
  x1: number,
  cy: number,
  radius: number,
  wheels: ReadonlyArray<readonly [number, number, number]>,
): { d: string; overlay: string; box: Polygon } {
  const groove = stadium(x0, x1, cy, radius - 1.7);
  const overlay = `<path data-detail="tread-groove" fill="#000" fill-opacity="0.32" d="${groove}"/>`
    + `<path data-detail="tread-line" fill="none" stroke="#10151C" stroke-width="0.75" d="${groove}"/>`
    + rollers(wheels)
    + shoes(x0, x1, cy, radius);
  return {
    d: stadium(x0, x1, cy, radius),
    overlay,
    box: bounds(x0 - radius, cy - radius, x1 + radius, cy + radius),
  };
}

function face(detail: string, color: string, opacity: number, points: Polygon): string {
  return `<path data-detail="${detail}" fill="${color}" fill-opacity="${opacity}" d="${poly(points)}"/>`;
}

function seam(points: readonly Point[]): string {
  return `<path data-detail="seam" fill="none" stroke="#10151C" stroke-width="0.6" stroke-opacity="0.8" stroke-linecap="round" d="${points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')}"/>`;
}

const SCOUT_TREADS = treads(24, 52, 52, 6, [[24, 52, 4.1], [33.5, 52, 3.25], [42.5, 52, 3.25], [52, 52, 4.1]]);
const BULWARK_TREADS = treads(20, 88, 55, 7, [
  [20, 55, 4.7], [32, 55, 4], [44, 55, 4], [56, 55, 4], [68, 55, 4], [80, 55, 4], [88, 55, 4.7],
]);
const STRIKER_TREADS = treads(22, 68, 52, 6, [[22, 52, 4.15], [33.5, 52, 3.3], [45, 52, 3.3], [56.5, 52, 3.3], [68, 52, 4.15]]);

const SCOUT_BARREL = 'M42 20.5 H49 L51 21.15 H70 L72 20.15 H77 A1.85 1.85 0 0 1 77 24.35 H72 L70 23.35 H51 L49 24 H42 Z';
const BULWARK_BARREL = 'M64 16 H80 L83 13.2 H90 A4.4 4.4 0 0 1 90 30.8 H83 L80 28 H64 Z';
const STRIKER_BARREL = 'M52 23.5 H108 L111 22.25 H118 A2.35 2.35 0 0 1 118 30.55 H111 L108 29.3 H52 Z';

const SILHOUETTES: Record<string, Silhouette> = {
  scout: {
    parts: {
      treads: [SCOUT_TREADS.box],
      hull: [SCOUT_HULL],
      turret: [SCOUT_TURRET],
      barrel: [bounds(42, 20, 79, 25)],
    },
    paths: {
      treads: SCOUT_TREADS.d,
      hull: poly(SCOUT_HULL),
      turret: poly(SCOUT_TURRET),
      barrel: SCOUT_BARREL,
    },
    overlays: {
      treads: SCOUT_TREADS.overlay,
      hull: face('hull-top', '#fff', 0.24, [[29, 28], [47, 28], [44, 32], [31, 32]])
        + face('hull-front', '#000', 0.2, [[50, 33], [57, 38], [55, 44], [47, 42]])
        + seam([[31, 32], [44, 32], [50, 33]]),
      turret: face('turret-roof', '#fff', 0.28, [[32, 19], [41, 18], [43, 22], [31, 23]])
        + `<path data-detail="hatch" fill="none" stroke="#10151C" stroke-width="0.65" d="M33 19.2 H39 V21.4 H33 Z"/>`,
      barrel: `<path data-detail="barrel-sheen" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="0.5" stroke-linecap="round" d="M51 21.4 H70"/>`
        + `<circle data-detail="muzzle" cx="76.2" cy="22.25" r="0.72" fill="#10151C"/>`,
    },
    outlines: {
      barrel: 'M46 20.5 H49 L51 21.15 H70 L72 20.15 H77 A1.85 1.85 0 0 1 77 24.35 H72 L70 23.35 H51 L49 24 H46',
    },
    barrelGuard: bounds(46, 20, 79, 24.6),
    shadow: '<ellipse cx="39" cy="60" rx="24" ry="2.2" fill="#000" opacity="0.28"/>',
    strokes: [],
    frame: [[14, 12], [84, 64]],
  },
  bulwark: {
    parts: {
      treads: [BULWARK_TREADS.box],
      hull: [BULWARK_HULL],
      turret: [BULWARK_TURRET],
      barrel: [bounds(64, 13, 95, 32)],
    },
    paths: {
      treads: BULWARK_TREADS.d,
      hull: poly(BULWARK_HULL),
      turret: poly(BULWARK_TURRET),
      barrel: BULWARK_BARREL,
    },
    overlays: {
      treads: BULWARK_TREADS.overlay,
      hull: face('hull-top', '#fff', 0.2, [[30, 26], [80, 26], [76, 31], [34, 31]])
        + face('hull-front', '#000', 0.18, [[86, 30], [94, 34], [96, 42], [88, 44]])
        + seam([[34, 31], [76, 31], [86, 30]])
        + `<g data-detail="plate">`
        + `<path fill="#000" fill-opacity="0.24" stroke="#10151C" stroke-width="0.9" stroke-linejoin="miter" d="M20 37 H88 V47 H18 Z"/>`
        + `<path fill="#fff" fill-opacity="0.16" stroke="#10151C" stroke-width="0.9" stroke-linejoin="miter" d="M28 30 H78 L84 39 H24 Z"/>`
        + `<path fill="#000" fill-opacity="0.16" stroke="#10151C" stroke-width="1" stroke-linejoin="miter" d="M46 33 H70 L76 39 V45 H42 V38 Z"/>`
        + `<circle cx="50" cy="37" r="0.75" fill="#10151C"/>`
        + `<circle cx="60" cy="37" r="0.75" fill="#10151C"/>`
        + `<circle cx="70" cy="37" r="0.75" fill="#10151C"/>`
        + `<circle cx="54" cy="42" r="0.75" fill="#F4F7FB"/>`
        + `<circle cx="66" cy="42" r="0.75" fill="#F4F7FB"/>`
        + `</g>`,
      turret: face('turret-roof', '#fff', 0.22, [[40, 14], [64, 14], [68, 18], [38, 18]])
        + `<path data-detail="hatch" fill="none" stroke="#10151C" stroke-width="0.7" d="M46 14.5 H58 V18 H46 Z"/>`,
      barrel: `<path data-detail="barrel-sheen" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="0.7" stroke-linecap="round" d="M66 16.6 H80"/>`
        + `<circle data-detail="muzzle" cx="88.4" cy="22" r="1.55" fill="#10151C"/>`,
    },
    outlines: {
      barrel: 'M68 16 H80 L83 13.2 H90 A4.4 4.4 0 0 1 90 30.8 H83 L80 28 H68',
    },
    barrelGuard: bounds(64, 13, 95, 31.2),
    shadow: '<ellipse cx="54" cy="64" rx="46" ry="2.5" fill="#000" opacity="0.3"/>',
    strokes: [],
    frame: [[8, 8], [108, 68]],
  },
  striker: {
    parts: {
      treads: [STRIKER_TREADS.box],
      hull: [STRIKER_HULL],
      turret: [STRIKER_TURRET],
      barrel: [bounds(52, 22, 121, 31)],
    },
    paths: {
      treads: STRIKER_TREADS.d,
      hull: poly(STRIKER_HULL),
      turret: poly(STRIKER_TURRET),
      barrel: STRIKER_BARREL,
    },
    overlays: {
      treads: STRIKER_TREADS.overlay,
      hull: face('hull-top', '#fff', 0.22, [[26, 25], [64, 25], [60, 30], [28, 30]])
        + face('hull-front', '#000', 0.22, [[66, 29], [84, 36], [76, 42], [60, 36]])
        + seam([[28, 30], [60, 30], [66, 29]]),
      turret: face('turret-roof', '#fff', 0.24, [[34, 21], [54, 21], [58, 24], [30, 24]])
        + `<path data-detail="hatch" fill="none" stroke="#10151C" stroke-width="0.6" d="M40 21.4 H49 V23.4 H40 Z"/>`,
      barrel: `<path data-detail="barrel-sheen" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="0.5" stroke-linecap="round" d="M56 23.9 H108"/>`
        + `<circle data-detail="muzzle" cx="116.6" cy="26.4" r="1" fill="#10151C"/>`,
    },
    outlines: {
      barrel: 'M58 23.5 H108 L111 22.25 H118 A2.35 2.35 0 0 1 118 30.55 H111 L108 29.3 H58',
    },
    barrelGuard: bounds(56, 22, 121, 31),
    shadow: '<ellipse cx="48" cy="60" rx="34" ry="2.2" fill="#000" opacity="0.28"/>',
    strokes: [],
    frame: [[10, 14], [126, 66]],
  },
};

const STAR = 'M0.00 -2.55 L0.62 -0.85 L2.43 -0.79 L1.00 0.32 L1.50 2.06 L0.00 1.05 L-1.50 2.06 L-1.00 0.32 L-2.43 -0.79 L-0.62 -0.85 Z';

/** Silueta bloqueada de dune-veteran. El premio concedido hereda el relleno del grupo. */
export const DUNE_VETERAN_LOCKED_FILL = '#9AABC4';

const DUNE_VETERAN_DUNES = '<path d="M-0.25 -0.55 L-0.24 -0.68 L-0.22 -0.80 L-0.19 -0.92 L-0.15 -1.04 L-0.09 -1.15 L-0.02 -1.26 L0.06 -1.35 L0.15 -1.44 L0.24 -1.52 L0.35 -1.59 L0.46 -1.65 L0.58 -1.69 L0.70 -1.72 L0.82 -1.74 L0.95 -1.75 L1.08 -1.74 L1.20 -1.72 L1.32 -1.69 L1.44 -1.65 L1.55 -1.59 L1.66 -1.52 L1.75 -1.44 L1.84 -1.35 L1.92 -1.26 L1.99 -1.15 L2.05 -1.04 L2.09 -0.92 L2.12 -0.80 L2.14 -0.68 L2.15 -0.55 Z"/>'
  + '<path d="M-3.30 -0.15 L-3.22 -0.18 L-3.13 -0.20 L-3.05 -0.23 L-2.97 -0.25 L-2.89 -0.27 L-2.80 -0.28 L-2.72 -0.29 L-2.64 -0.30 L-2.56 -0.31 L-2.47 -0.31 L-2.39 -0.31 L-2.31 -0.30 L-2.23 -0.29 L-2.15 -0.28 L-2.06 -0.27 L-1.98 -0.25 L-1.90 -0.23 L-1.81 -0.20 L-1.73 -0.18 L-1.65 -0.15 L-1.57 -0.12 L-1.48 -0.09 L-1.40 -0.06 L-1.32 -0.03 L-1.24 0.00 L-1.15 0.03 L-1.07 0.06 L-0.99 0.09 L-0.91 0.11 L-0.82 0.14 L-0.74 0.16 L-0.66 0.17 L-0.58 0.19 L-0.50 0.20 L-0.41 0.21 L-0.33 0.21 L-0.25 0.21 L-0.17 0.21 L-0.08 0.20 L0.00 0.19 L0.08 0.18 L0.17 0.16 L0.25 0.14 L0.33 0.12 L0.41 0.09 L0.49 0.07 L0.58 0.04 L0.66 0.01 L0.74 -0.02 L0.83 -0.05 L0.91 -0.08 L0.99 -0.11 L1.07 -0.14 L1.16 -0.17 L1.24 -0.20 L1.32 -0.22 L1.40 -0.24 L1.48 -0.26 L1.57 -0.28 L1.65 -0.29 L1.73 -0.30 L1.82 -0.31 L1.90 -0.31 L1.98 -0.31 L2.06 -0.30 L2.14 -0.30 L2.23 -0.29 L2.31 -0.27 L2.39 -0.25 L2.48 -0.23 L2.56 -0.21 L2.64 -0.18 L2.72 -0.16 L2.80 -0.13 L2.89 -0.10 L2.97 -0.07 L3.05 -0.04 L3.13 -0.01 L3.22 0.02 L3.30 0.05 L3.30 3.30 L-3.30 3.30 Z"/>'
  + '<path d="M-3.30 0.77 L-3.22 0.80 L-3.13 0.82 L-3.05 0.85 L-2.97 0.88 L-2.89 0.91 L-2.80 0.94 L-2.72 0.97 L-2.64 1.00 L-2.56 1.03 L-2.47 1.06 L-2.39 1.09 L-2.31 1.11 L-2.23 1.13 L-2.15 1.15 L-2.06 1.17 L-1.98 1.19 L-1.90 1.20 L-1.81 1.21 L-1.73 1.21 L-1.65 1.21 L-1.57 1.21 L-1.48 1.20 L-1.40 1.19 L-1.32 1.18 L-1.24 1.16 L-1.15 1.14 L-1.07 1.12 L-0.99 1.09 L-0.91 1.07 L-0.82 1.04 L-0.74 1.01 L-0.66 0.98 L-0.58 0.95 L-0.50 0.92 L-0.41 0.89 L-0.33 0.86 L-0.25 0.83 L-0.17 0.80 L-0.08 0.78 L0.00 0.76 L0.08 0.74 L0.17 0.72 L0.25 0.71 L0.33 0.70 L0.41 0.69 L0.49 0.69 L0.58 0.69 L0.66 0.70 L0.74 0.70 L0.83 0.71 L0.91 0.73 L0.99 0.75 L1.07 0.77 L1.16 0.79 L1.24 0.82 L1.32 0.84 L1.40 0.87 L1.48 0.90 L1.57 0.93 L1.65 0.96 L1.73 0.99 L1.82 1.02 L1.90 1.05 L1.98 1.08 L2.06 1.10 L2.14 1.13 L2.23 1.15 L2.31 1.17 L2.39 1.18 L2.48 1.19 L2.56 1.20 L2.64 1.21 L2.72 1.21 L2.80 1.21 L2.89 1.20 L2.97 1.19 L3.05 1.18 L3.13 1.17 L3.22 1.15 L3.30 1.13 L3.30 3.30 L-3.30 3.30 Z"/>';

function duneVeteranMarkup(clipId: string): string {
  const plate = `<rect x="-3" y="-2.3" width="6" height="4.6" rx="0.6"/>`;
  return `${plate}<clipPath id="${clipId}">${plate}</clipPath><g clip-path="url(#${clipId})">${DUNE_VETERAN_DUNES}</g>`;
}

export function renderDuneVeteranEmblem(fill = '#F4F1E6', clipId = 'dune-veteran-clip-emblem'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3.4 -3.4 6.8 6.8" role="img" aria-hidden="true"><g fill="${fill}" stroke="#141A22" stroke-width="0.45" stroke-linejoin="round">${duneVeteranMarkup(clipId)}</g></svg>`;
}

const DECAL_MARKUP: Record<string, string> = {
  bolt: '<path d="M-0.55 -3 L1.15 -0.55 H0.15 L0.95 3 L-1.2 0.35 H-0.15 Z"/>',
  shark: '<path d="M-3 0.55 C-1.4 0.15 0.2 -0.7 1.7 -0.75 L3.1 0.05 L1.7 0.85 C0.1 1.15 -1.5 1.05 -3 0.55 Z"/><path d="M0.15 -0.7 L0.85 -2.4 L1.45 -0.55 Z"/>',
  star: `<path d="${STAR}"/>`,
  chevrons: '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#141A22" stroke-width="1.35" d="M-2.5 -1.35 L-0.85 0 L-2.5 1.35 M-0.55 -1.35 L1.1 0 L-0.55 1.35 M1.4 -1.35 L3.05 0 L1.4 1.35"/><path stroke="#F7F4EA" stroke-width="0.7" d="M-2.5 -1.35 L-0.85 0 L-2.5 1.35 M-0.55 -1.35 L1.1 0 L-0.55 1.35 M1.4 -1.35 L3.05 0 L1.4 1.35"/></g>',
  skull: '<path fill-rule="evenodd" d="M-2.15 0 a2.15 2.15 0 1 0 4.3 0 a2.15 2.15 0 1 0 -4.3 0 Z M-0.95 -0.45 a0.42 0.52 0 1 0 0.02 0 Z M0.55 -0.45 a0.42 0.52 0 1 0 0.02 0 Z M-0.28 0.55 h0.56 v0.7 h-0.56 Z"/><path d="M-1.35 1.55 h2.7 v0.85 h-0.7 v0.55 h-1.3 v-0.55 h-0.7 Z"/>',
  'dune-veteran': duneVeteranMarkup('dune-veteran-clip'),
};

export interface TankPreviewLayer {
  id: string;
  part: TankPart;
  d: string;
  outline: string;
  fill: string;
  overlay: string;
}

export interface TankPreviewDecal {
  id: string;
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
  markup: string;
}

export interface TankPreviewModel {
  title: string;
  viewBox: string;
  groundAnchor: Point;
  treadWidth: number;
  layers: TankPreviewLayer[];
  shadow: string;
  strokes: readonly string[];
  decal: TankPreviewDecal | null;
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function polygonFromPath(d: string): Polygon {
  const points: Point[] = [];
  for (const match of d.matchAll(/[ML]\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)) {
    points.push([Number(match[1]), Number(match[2])]);
  }
  return points;
}

function pointInPolygon(x: number, y: number, polygon: Polygon): boolean {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const [x1, y1] = polygon[index]!;
    const [x2, y2] = polygon[previous]!;
    if (distanceToSegment(x, y, x1, y1, x2, y2) <= 0.04) return true;
    const crosses = (y1 > y) !== (y2 > y)
      && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1;
    if (crosses) inside = !inside;
  }
  return inside;
}

function distanceToSegment(x: number, y: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return Math.hypot(x - x1, y - y1);
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSq));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

function transformPoint(anchor: DecalAnchor, x: number, y: number): Point {
  const radians = (anchor.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return [
    anchor.x + anchor.scale * (x * cos - y * sin),
    anchor.y + anchor.scale * (x * sin + y * cos),
  ];
}

function decalSamples(anchor: DecalAnchor, decalId: string): Point[] {
  const boundsOfMark = DECAL_BOUNDS[decalId];
  if (!boundsOfMark) return [];
  const [minX, minY, maxX, maxY] = boundsOfMark;
  const steps = 5;
  const samples: Point[] = [];
  for (let column = 0; column <= steps; column += 1) {
    for (let row = 0; row <= steps; row += 1) {
      const x = minX + ((maxX - minX) * column) / steps;
      const y = minY + ((maxY - minY) * row) / steps;
      samples.push(transformPoint(anchor, x, y));
    }
  }
  return samples;
}

export function decalStaysOnTank(chassisId: string, decalId: string): boolean {
  const host = DECAL_HOST[decalId];
  const chassis = CHASSIS.find((item) => item.id === chassisId);
  const anchor = chassis?.decalAnchors[decalId];
  const silhouette = SILHOUETTES[chassisId];
  if (!host || !anchor || !silhouette) return false;

  let model: TankPreviewModel;
  try {
    model = describeTank({
      chassisId,
      decalId,
      colors: { hull: '#000000', turret: '#000000', barrel: '#000000', treads: '#000000' },
    });
  } catch {
    return false;
  }

  const layer = model.layers.find((item) => item.part === host);
  const turretLayer = model.layers.find((item) => item.part === 'turret');
  if (!layer || !turretLayer) return false;
  const polygon = polygonFromPath(layer.d);
  const samples = decalSamples(anchor, decalId);
  if (polygon.length < 3 || samples.length === 0) return false;
  if (!samples.every(([x, y]) => pointInPolygon(x, y, polygon))) return false;

  if (host === 'hull') {
    const turret = polygonFromPath(turretLayer.d);
    if (samples.some(([x, y]) => pointInPolygon(x, y, turret))) return false;
  } else if (samples.some(([x, y]) => pointInPolygon(x, y, silhouette.barrelGuard))) {
    return false;
  }
  return true;
}

export function describeTank(appearance: TankAppearance): TankPreviewModel {
  const chassis = CHASSIS.find((item) => item.id === appearance.chassisId);
  const silhouette = SILHOUETTES[appearance.chassisId];
  if (!chassis || !silhouette) {
    throw new Error(`Chasis desconocido: ${appearance.chassisId}`);
  }

  const layers: TankPreviewLayer[] = [];
  const points: Point[] = [];
  for (const part of ['treads', 'hull', 'turret', 'barrel'] as const) {
    layers.push({
      id: chassis.layers[part],
      part,
      d: silhouette.paths[part],
      outline: silhouette.outlines?.[part] ?? silhouette.paths[part],
      fill: appearance.colors[part],
      overlay: silhouette.overlays[part],
    });
    for (const polygon of silhouette.parts[part]) points.push(...polygon);
  }
  points.push(...silhouette.frame);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const pad = 4;
  const viewBox = `${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;

  let decal: TankPreviewDecal | null = null;
  let decalLabel = 'Sin marca';
  if (appearance.decalId !== null) {
    const anchor = chassis.decalAnchors[appearance.decalId];
    const markup = DECAL_MARKUP[appearance.decalId];
    const definition = DECALS.find((item) => item.id === appearance.decalId);
    if (!anchor || !markup || !definition) {
      throw new Error(`Marca desconocida: ${appearance.decalId}`);
    }
    decal = {
      id: appearance.decalId,
      x: anchor.x,
      y: anchor.y,
      scale: anchor.scale,
      rotationDeg: anchor.rotationDeg,
      markup,
    };
    decalLabel = definition.label;
  }

  return {
    title: `${chassis.label}. ${decalLabel}.`,
    viewBox,
    groundAnchor: [
      (silhouette.parts.treads[0][0][0] + silhouette.parts.treads[0][1][0]) / 2,
      silhouette.parts.treads[0][2][1],
    ],
    treadWidth: silhouette.parts.treads[0][1][0] - silhouette.parts.treads[0][0][0],
    layers,
    shadow: silhouette.shadow,
    strokes: silhouette.strokes,
    decal,
  };
}

export function renderTankSvg(appearance: TankAppearance): string {
  return renderTankModelSvg(describeTank(appearance));
}

export function renderTankModelSvg(model: TankPreviewModel): string {
  const parts = model.layers.map((layer) => {
    const join = layer.part === 'hull' || layer.part === 'turret' ? 'miter' : 'round';
    return `<path id="${layer.id}" data-part="${layer.part}" fill="${layer.fill}" d="${layer.d}"/>`
      + layer.overlay
      + `<path data-outline="${layer.part}" fill="none" stroke="#10151C" stroke-width="1.05" stroke-linejoin="${join}" stroke-miterlimit="2" stroke-linecap="round" d="${layer.outline}"/>`;
  }).join('');
  const strokes = model.strokes.length === 0
    ? ''
    : `<g fill="none" stroke="#10151C" stroke-width="0.65" stroke-linecap="round">${model.strokes.map((d) => `<path data-detail="true" fill="none" d="${d}"/>`).join('')}</g>`;
  const decal = model.decal
    ? `<g data-layer="decal" data-decal="${model.decal.id}" transform="translate(${model.decal.x} ${model.decal.y}) rotate(${model.decal.rotationDeg}) scale(${model.decal.scale})" fill="#F4F1E6" stroke="#141A22" stroke-width="0.45" stroke-linejoin="round">${model.decal.markup}</g>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${model.viewBox}" role="img" aria-label="${escapeAttr(model.title)}">${model.shadow}${parts}${strokes}${decal}</svg>`;
}

export function renderArenaTankLayers(model: TankPreviewModel) {
  return {
    body: renderTankModelSvg({ ...model, layers: model.layers.filter(({ part }) => part !== 'barrel') }),
    barrel: renderTankModelSvg({
      ...model, layers: model.layers.filter(({ part }) => part === 'barrel'), shadow: '', strokes: [], decal: null,
    }),
  };
}
