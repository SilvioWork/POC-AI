export type TankPart = 'hull' | 'turret' | 'barrel' | 'treads';

export const TANK_PARTS: readonly TankPart[] = ['hull', 'turret', 'barrel', 'treads'] as const;

export interface DecalAnchor {
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
}

export interface ChassisDefinition {
  id: string;
  label: string;
  description: string;
  layers: Record<TankPart, string>;
  decalAnchors: Record<string, DecalAnchor>;
}

export interface DecalDefinition {
  id: string;
  label: string;
  description: string;
}

export interface PaletteSwatch {
  label: string;
  hex: string;
}

export interface CatalogBundle {
  version: string;
  chassis: ChassisDefinition[];
  decals: DecalDefinition[];
  palette: PaletteSwatch[];
}
