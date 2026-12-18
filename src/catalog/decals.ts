import type { DecalDefinition } from './types.ts';

export const DECALS: readonly DecalDefinition[] = [
  {
    id: 'bolt',
    label: 'Rayo',
    description: 'Lateral de la torreta.',
  },
  {
    id: 'shark',
    label: 'Tiburón',
    description: 'Frontal del cañón o casco.',
  },
  {
    id: 'star',
    label: 'Estrella',
    description: 'Centro de la torreta.',
  },
  {
    id: 'chevrons',
    label: 'Galones',
    description: 'Laterales del casco.',
  },
  {
    id: 'skull',
    label: 'Calavera estilizada',
    description: 'Lateral del casco.',
  },
  {
    id: 'dune-veteran',
    label: 'Veterano de las dunas',
    description: 'Lateral del casco. Premio de la Campaña.',
  },
] as const;

export const DECAL_IDS = DECALS.map((decal) => decal.id);
