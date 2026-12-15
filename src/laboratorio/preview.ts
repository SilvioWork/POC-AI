import { CHASSIS, DECALS, type TankPart } from '../catalog/index.ts';
import type { TankAppearance } from '../types/save.ts';

type Point = readonly [number, number];
type Polygon = readonly Point[];

interface Silhouette {
  parts: Record<TankPart, readonly Polygon[]>;
  paths: Record<TankPart, string>;
  plates?: Partial<Record<TankPart, string>>;
  outlines?: Partial<Record<TankPart, string>>;
  shadow: string;
  strokes: readonly string[];
  frame: readonly Point[];
}

/** Lado del cuadrado local de cada marca. El dibujo cabe dentro. */
const DECAL_REACH = 3.4;

const SILHOUETTES: Record<string, Silhouette> = {
  scout: {
    parts: {
      treads: [[[16, 44], [64, 44], [64, 54], [16, 54]]],
      hull: [[[22, 32], [66, 32], [66, 46], [22, 46]]],
      turret: [[[34, 18], [52, 18], [52, 34], [34, 34]]],
      barrel: [[[48, 21], [80, 21], [80, 25], [48, 25]]],
    },
    paths: {
      treads: 'M20 44 H60 Q66 44 66 48 V50 Q66 54 60 54 H20 Q14 54 14 50 V48 Q14 44 20 44 Z',
      hull: 'M24 40 C24 32 30 28 40 28 H54 C62 28 68 32 70 38 C72 42 70 48 64 48 H26 C20 48 18 44 24 40 Z',
      turret: 'M40 32 C34 32 32 26 36 20 C40 15 48 14 52 18 C56 22 56 30 50 34 H42 C40 34 40 33 40 32 Z',
      barrel: 'M50 21.6 H76 Q80 21.6 80 23.2 Q80 24.8 76 24.8 H50 Z',
    },
    outlines: {
      barrel: 'M54 21.6 H76 Q80 21.6 80 23.2 Q80 24.8 76 24.8 H54',
    },
    shadow: '<ellipse cx="42" cy="56" rx="28" ry="2.2" fill="#000" opacity="0.28"/>',
    strokes: ['M24 49 H30 M36 49 H42 M48 49 H54'],
    frame: [[10, 12], [84, 58]],
  },
  bulwark: {
    parts: {
      treads: [[[8, 46], [88, 46], [88, 56], [8, 56]]],
      hull: [[[16, 33], [80, 33], [80, 50], [16, 50]]],
      turret: [[[38, 18], [62, 18], [62, 36], [38, 36]]],
      barrel: [[[58, 19], [76, 19], [76, 28], [58, 28]]],
    },
    paths: {
      treads: 'M14 46 H80 Q90 46 90 50 V52 Q90 56 80 56 H14 Q6 56 6 52 V50 Q6 46 14 46 Z',
      hull: 'M18 42 C16 34 24 28 36 27 H64 C76 27 86 32 88 40 C90 46 86 51 76 51 H20 C12 51 12 46 18 42 Z',
      turret: 'M46 34 C36 34 34 26 38 18 C42 12 54 11 60 16 C66 21 66 32 58 36 H48 C46 36 46 35 46 34 Z',
      barrel: 'M56 19.5 H70 Q76 19.5 76 23.2 Q76 27 70 27 H56 Z',
    },
    plates: {
      hull: 'M24 31 H62 Q70 31 70 35 V36 Q70 39 62 39 H26 Q20 39 20 35 V34 Q20 31 24 31 Z',
    },
    outlines: {
      barrel: 'M60 19.5 H70 Q76 19.5 76 23.2 Q76 27 70 27 H60',
    },
    shadow: '<ellipse cx="48" cy="58" rx="40" ry="2.4" fill="#000" opacity="0.3"/>',
    strokes: ['M16 52 H28 M36 52 H48 M56 52 H68 M76 52 H82'],
    frame: [[2, 8], [94, 60]],
  },
  striker: {
    parts: {
      treads: [[[14, 45], [76, 45], [76, 55], [14, 55]]],
      hull: [[[18, 34], [76, 34], [76, 49], [18, 49]]],
      turret: [[[34, 24], [54, 24], [54, 38], [34, 38]]],
      barrel: [[[48, 30], [98, 30], [98, 38], [48, 38]]],
    },
    paths: {
      treads: 'M18 46 H70 Q78 46 78 50 V52 Q78 55 70 55 H18 Q12 55 12 51 V49 Q12 46 18 46 Z',
      hull: 'M22 46 L30 34 H68 L78 42 L74 49 H20 Q16 49 18 46 Z',
      turret: 'M40 36 H50 C56 36 58 32 56 26 C54 22 48 21 42 24 C36 27 36 33 40 36 Z',
      barrel: 'M50 31 H94 Q98 31 98 34 Q98 37 94 37 H50 Z',
    },
    outlines: {
      barrel: 'M54 31 H94 Q98 31 98 34 Q98 37 94 37 H54',
    },
    shadow: '<ellipse cx="48" cy="57" rx="36" ry="2.2" fill="#000" opacity="0.28"/>',
    strokes: ['M22 51 H32 M40 51 H50 M58 51 H68'],
    frame: [[8, 16], [102, 58]],
  },
};

const STAR = 'M0.00 -2.55 L0.62 -0.85 L2.43 -0.79 L1.00 0.32 L1.50 2.06 L0.00 1.05 L-1.50 2.06 L-1.00 0.32 L-2.43 -0.79 L-0.62 -0.85 Z';

const DECAL_MARKUP: Record<string, string> = {
  bolt: '<path d="M-0.55 -3 L1.15 -0.55 H0.15 L0.95 3 L-1.2 0.35 H-0.15 Z"/>',
  shark: '<path d="M-3 0.55 C-1.4 0.15 0.2 -0.7 1.7 -0.75 L3.1 0.05 L1.7 0.85 C0.1 1.15 -1.5 1.05 -3 0.55 Z"/><path d="M0.15 -0.7 L0.85 -2.4 L1.45 -0.55 Z"/>',
  star: `<path d="${STAR}"/>`,
  chevrons: '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#141A22" stroke-width="1.35" d="M-2.5 -1.35 L-0.85 0 L-2.5 1.35 M-0.55 -1.35 L1.1 0 L-0.55 1.35 M1.4 -1.35 L3.05 0 L1.4 1.35"/><path stroke="#F7F4EA" stroke-width="0.7" d="M-2.5 -1.35 L-0.85 0 L-2.5 1.35 M-0.55 -1.35 L1.1 0 L-0.55 1.35 M1.4 -1.35 L3.05 0 L1.4 1.35"/></g>',
  skull: '<path fill-rule="evenodd" d="M-2.15 0 a2.15 2.15 0 1 0 4.3 0 a2.15 2.15 0 1 0 -4.3 0 Z M-0.95 -0.45 a0.42 0.52 0 1 0 0.02 0 Z M0.55 -0.45 a0.42 0.52 0 1 0 0.02 0 Z M-0.28 0.55 h0.56 v0.7 h-0.56 Z"/><path d="M-1.35 1.55 h2.7 v0.85 h-0.7 v0.55 h-1.3 v-0.55 h-0.7 Z"/>',
};

export interface TankPreviewLayer {
  id: string;
  part: TankPart;
  d: string;
  outline: string;
  fill: string;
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
  layers: TankPreviewLayer[];
  shadow: string;
  strokes: readonly string[];
  decal: TankPreviewDecal | null;
}

function pointInConvex(x: number, y: number, polygon: Polygon): boolean {
  let sign = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const [x1, y1] = polygon[index]!;
    const [x2, y2] = polygon[(index + 1) % polygon.length]!;
    const cross = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1);
    if (Math.abs(cross) <= 1e-4) continue;
    const next = Math.sign(cross);
    if (sign === 0) sign = next;
    else if (next !== sign) return false;
  }
  return true;
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

export function decalStaysOnTank(chassisId: string, decalId: string): boolean {
  const chassis = CHASSIS.find((item) => item.id === chassisId);
  const anchor = chassis?.decalAnchors[decalId];
  const silhouette = SILHOUETTES[chassisId];
  if (!anchor || !silhouette) return false;
  const reach = DECAL_REACH * anchor.scale;
  const corners: Point[] = [
    [anchor.x - reach, anchor.y - reach],
    [anchor.x - reach, anchor.y + reach],
    [anchor.x + reach, anchor.y - reach],
    [anchor.x + reach, anchor.y + reach],
  ];
  const polygons = Object.values(silhouette.parts).flat();
  return corners.every(([x, y]) => polygons.some((polygon) => pointInConvex(x, y, polygon)));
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
    const polygons = silhouette.parts[part];
    const plate = silhouette.plates?.[part] ?? '';
    layers.push({
      id: chassis.layers[part],
      part,
      d: `${silhouette.paths[part]}${plate}`,
      outline: silhouette.outlines?.[part] ?? silhouette.paths[part],
      fill: appearance.colors[part],
    });
    for (const polygon of polygons) points.push(...polygon);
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
    layers,
    shadow: silhouette.shadow,
    strokes: silhouette.strokes,
    decal,
  };
}

export function renderTankSvg(appearance: TankAppearance): string {
  const model = describeTank(appearance);
  const parts = model.layers.map((layer) => (
    `<path id="${layer.id}" data-part="${layer.part}" fill="${layer.fill}" d="${layer.d}"/>`
    + `<path data-outline="${layer.part}" fill="none" stroke="#10151C" stroke-width="0.8" stroke-linejoin="round" stroke-linecap="round" d="${layer.outline}"/>`
  )).join('');
  const strokes = model.strokes.map((d) => `<path data-detail="true" fill="none" d="${d}"/>`).join('');
  const decal = model.decal
    ? `<g data-layer="decal" data-decal="${model.decal.id}" transform="translate(${model.decal.x} ${model.decal.y}) rotate(${model.decal.rotationDeg}) scale(${model.decal.scale})" fill="#F4F1E6" stroke="#141A22" stroke-width="0.45" stroke-linejoin="round">${model.decal.markup}</g>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${model.viewBox}" role="img" aria-label="${escapeAttr(model.title)}">${model.shadow}${parts}<g fill="none" stroke="#10151C" stroke-width="0.65" stroke-linecap="round">${strokes}</g>${decal}</svg>`;
}
