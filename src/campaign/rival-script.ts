import type { WeaponId } from '../combat/index.ts';

export const RIVAL_SCRIPT_VERSION = '1.0.0';

export type RivalAction = Readonly<{ weaponId: WeaponId; angle: number; power: number }>;

/** Provisional. Con la física actual estas punterías son legales y no hacen daño en viento 0 ni −6. */
export const RIVAL_SCRIPT: readonly RivalAction[] = [
  { weaponId: 'standard', angle: 45, power: 60 },
  { weaponId: 'standard', angle: 50, power: 70 },
  { weaponId: 'standard', angle: 40, power: 75 },
  { weaponId: 'mortar', angle: 50, power: 65 },
  { weaponId: 'standard', angle: 55, power: 65 },
  { weaponId: 'basic', angle: 45, power: 60 },
];
