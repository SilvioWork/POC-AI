import type { ChassisDefinition, DecalAnchor } from './types.ts';
import { DECAL_IDS } from './decals.ts';

function anchors(map: Record<string, DecalAnchor>): Record<string, DecalAnchor> {
  for (const id of DECAL_IDS) {
    if (!(id in map)) {
      throw new Error(`Anclaje ausente para marca «${id}» al construir el chasis.`);
    }
  }
  return map;
}

export const CHASSIS: readonly ChassisDefinition[] = [
  {
    id: 'scout',
    label: 'Explorador',
    description: 'Casco compacto, orugas cortas y cañón fino.',
    layers: {
      hull: 'scout-hull',
      turret: 'scout-turret',
      barrel: 'scout-barrel',
      treads: 'scout-treads',
    },
    decalAnchors: anchors({
      bolt: { x: 33, y: 24, scale: 0.82, rotationDeg: 0 },
      shark: { x: 50, y: 39, scale: 0.84, rotationDeg: 0 },
      star: { x: 37, y: 23, scale: 0.88, rotationDeg: 0 },
      chevrons: { x: 32, y: 41, scale: 0.9, rotationDeg: 0 },
      skull: { x: 42, y: 36.5, scale: 0.86, rotationDeg: 0 },
      'dune-veteran': { x: 40, y: 38.5, scale: 0.86, rotationDeg: 0 },
    }),
  },
  {
    id: 'bulwark',
    label: 'Bastión',
    description: 'Casco ancho, blindaje por capas y cañón corto.',
    layers: {
      hull: 'bulwark-hull',
      turret: 'bulwark-turret',
      barrel: 'bulwark-barrel',
      treads: 'bulwark-treads',
    },
    decalAnchors: anchors({
      bolt: { x: 44, y: 24, scale: 1.05, rotationDeg: 0 },
      shark: { x: 86, y: 40, scale: 0.95, rotationDeg: 0 },
      star: { x: 54, y: 22, scale: 1.05, rotationDeg: 0 },
      chevrons: { x: 34, y: 43, scale: 1.05, rotationDeg: 0 },
      skull: { x: 56, y: 42, scale: 1.05, rotationDeg: 0 },
      'dune-veteran': { x: 56, y: 41, scale: 1.05, rotationDeg: 0 },
    }),
  },
  {
    id: 'striker',
    label: 'Vanguardia',
    description: 'Casco anguloso, torreta baja y cañón largo.',
    layers: {
      hull: 'striker-hull',
      turret: 'striker-turret',
      barrel: 'striker-barrel',
      treads: 'striker-treads',
    },
    decalAnchors: anchors({
      bolt: { x: 36, y: 27, scale: 0.86, rotationDeg: 0 },
      shark: { x: 72, y: 39, scale: 0.84, rotationDeg: 0 },
      star: { x: 46, y: 26, scale: 0.9, rotationDeg: 0 },
      chevrons: { x: 32, y: 41, scale: 0.95, rotationDeg: 0 },
      skull: { x: 50, y: 38.5, scale: 0.92, rotationDeg: 0 },
      'dune-veteran': { x: 48, y: 39, scale: 0.92, rotationDeg: 0 },
    }),
  },
] as const;

export const CHASSIS_IDS = CHASSIS.map((chassis) => chassis.id);
