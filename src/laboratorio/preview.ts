import { CHASSIS, DECALS, type TankPart } from '../catalog/index.ts';
import type { TankAppearance } from '../types/save.ts';

type Point = readonly [number, number];
type Polygon = readonly Point[];

interface Silhouette {
  parts: Record<TankPart, readonly Polygon[]>;
  strokes: readonly string[];
}

const DECAL_REACH = 5.2;

const SILHOUETTES: Record<string, Silhouette> = {
  scout: {
    parts: {
      treads: [[[18, 40], [60, 40], [64, 43], [64, 48], [60, 50], [18, 50], [14, 47], [14, 43]]],
      hull: [[[22, 34], [42, 28], [56, 28], [70, 36], [66, 44], [20, 44], [20, 37]]],
      turret: [[[32, 24], [36, 16], [50, 16], [56, 24], [54, 34], [34, 34]]],
      barrel: [[[49, 21], [78, 20], [78, 23], [49, 24]]],
    },
    strokes: ['M24 43 V48 M36 43 V48 M48 43 V48'],
  },
  bulwark: {
    parts: {
      treads: [[[10, 42], [88, 42], [88, 52], [10, 52]]],
      hull: [
        [[12, 26], [76, 26], [76, 47], [12, 47]],
        [[18, 18], [70, 18], [70, 28], [18, 28]],
      ],
      turret: [[[34, 12], [68, 12], [68, 36], [34, 36]]],
      barrel: [[[66, 17], [80, 17], [80, 25], [66, 25]]],
    },
    strokes: ['M18 26 H70', 'M22 44 H40 M48 44 H66'],
  },
  striker: {
    parts: {
      treads: [[[16, 43], [72, 43], [72, 51], [16, 51]]],
      hull: [[[14, 48], [20, 33], [72, 31], [80, 48]]],
      turret: [[[30, 22], [54, 22], [54, 38], [30, 38]]],
      barrel: [[[52, 30], [96, 30], [96, 38], [52, 38]]],
    },
    strokes: ['M24 40 H68'],
  },
};

const STAR = 'M0.00 -5.00 L1.20 -1.66 L4.76 -1.55 L1.95 0.63 L2.94 4.05 L0.00 2.05 L-2.94 4.05 L-1.95 0.63 L-4.76 -1.55 L-1.20 -1.66 Z';

const DECAL_MARKUP: Record<string, string> = {
  bolt: '<path d="M-1.4 -5 L2.1 -1.1 H0.15 L1.7 5 L-2.1 0.55 H-0.15 Z"/>',
  shark: '<path d="M-5 1 C-2.2 1.4 -0.4 -0.7 2.2 -1.3 L5 0.2 L2.3 1.6 C0.1 2.4 -2.6 2.1 -5 1 Z"/><path d="M0.3 -1.1 L1.4 -4.4 L2.4 -1 Z"/><path d="M3.4 0.3 L4.6 2.2 L2.6 1.2 Z"/>',
  star: `<path d="${STAR}"/>`,
  chevrons: '<path fill="none" stroke="#141A22" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="M-5 -3.6 L-1.6 0 L-5 3.6 M-1.4 -3.6 L2 0 L-1.4 3.6 M2.2 -3.6 L5 0 L2.2 3.6"/><path fill="none" stroke="#F4F1E6" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" d="M-5 -3.6 L-1.6 0 L-5 3.6 M-1.4 -3.6 L2 0 L-1.4 3.6 M2.2 -3.6 L5 0 L2.2 3.6"/>',
  skull: '<path fill-rule="evenodd" d="M-4.2 0 a4.2 4.2 0 1 0 8.4 0 a4.2 4.2 0 1 0 -8.4 0 Z M-1.7 -1.1 a0.75 0.95 0 1 0 0.02 0 Z M1.1 -1.1 a0.75 0.95 0 1 0 0.02 0 Z M-0.45 0.85 h0.9 v1.15 h-0.9 Z"/><path d="M-2.1 2.5 h4.2 v1.4 h-1 v0.9 h-2.2 v-0.9 h-1 Z"/>',
};

export interface TankPreviewLayer {
  id: string;
  part: TankPart;
  d: string;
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
  strokes: readonly string[];
  decal: TankPreviewDecal | null;
}

function polygonPath(polygon: Polygon): string {
  return polygon.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join('') + 'Z';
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
    layers.push({
      id: chassis.layers[part],
      part,
      d: polygons.map(polygonPath).join(''),
      fill: appearance.colors[part],
    });
    for (const polygon of polygons) points.push(...polygon);
  }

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
    strokes: silhouette.strokes,
    decal,
  };
}

export function renderTankSvg(appearance: TankAppearance): string {
  const model = describeTank(appearance);
  const parts = model.layers.map((layer) => (
    `<path id="${layer.id}" data-part="${layer.part}" fill="${layer.fill}" stroke="#10151C" stroke-width="0.8" stroke-linejoin="round" d="${layer.d}"/>`
  )).join('');
  const strokes = model.strokes.map((d) => `<path data-detail="true" fill="none" d="${d}"/>`).join('');
  const decal = model.decal
    ? `<g data-layer="decal" data-decal="${model.decal.id}" transform="translate(${model.decal.x} ${model.decal.y}) rotate(${model.decal.rotationDeg}) scale(${model.decal.scale})" fill="#F4F1E6" stroke="#141A22" stroke-width="0.45" stroke-linejoin="round">${model.decal.markup}</g>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${model.viewBox}" role="img" aria-label="${escapeAttr(model.title)}" overflow="visible">${parts}<g fill="none" stroke="#10151C" stroke-width="0.7" stroke-linecap="round">${strokes}</g>${decal}</svg>`;
}
