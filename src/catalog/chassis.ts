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
      bolt: { x: 42, y: 28, scale: 0.85, rotationDeg: 0 },
      shark: { x: 58, y: 36, scale: 0.7, rotationDeg: -8 },
      star: { x: 40, y: 24, scale: 0.75, rotationDeg: 0 },
      chevrons: { x: 28, y: 40, scale: 0.8, rotationDeg: 0 },
      skull: { x: 30, y: 38, scale: 0.7, rotationDeg: 0 },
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
      bolt: { x: 48, y: 30, scale: 0.9, rotationDeg: 0 },
      shark: { x: 62, y: 38, scale: 0.75, rotationDeg: -4 },
      star: { x: 46, y: 26, scale: 0.8, rotationDeg: 0 },
      chevrons: { x: 24, y: 44, scale: 0.95, rotationDeg: 0 },
      skull: { x: 26, y: 42, scale: 0.85, rotationDeg: 0 },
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
      bolt: { x: 44, y: 32, scale: 0.8, rotationDeg: 2 },
      shark: { x: 70, y: 34, scale: 0.65, rotationDeg: -12 },
      star: { x: 42, y: 28, scale: 0.7, rotationDeg: 0 },
      chevrons: { x: 26, y: 42, scale: 0.85, rotationDeg: 4 },
      skull: { x: 28, y: 40, scale: 0.75, rotationDeg: 0 },
    }),
  },
] as const;

export const CHASSIS_IDS = CHASSIS.map((chassis) => chassis.id);
