import type { CosmeticUnlocks, TankAppearance } from '../types/save.ts';
import { CHASSIS_IDS } from './chassis.ts';
import { DECAL_IDS } from './decals.ts';

export const DEFAULT_TANK: TankAppearance = {
  chassisId: 'scout',
  colors: {
    hull: '#2D7FF9',
    turret: '#4EA3FF',
    barrel: '#D9E8FF',
    treads: '#28313D',
  },
  decalId: 'bolt',
};

export const INITIAL_UNLOCKS: CosmeticUnlocks = {
  ownedChassisIds: [...CHASSIS_IDS],
  ownedDecalIds: DECAL_IDS.filter((id) => id !== 'dune-veteran'),
};
