import { CHASSIS } from './chassis.ts';
import { DECALS } from './decals.ts';
import { PALETTE } from './palette.ts';
import type { CatalogBundle } from './types.ts';
import { validateCatalog } from './validate.ts';

export const CATALOG_VERSION = '1.0.0';

export const CATALOG: CatalogBundle = {
  version: CATALOG_VERSION,
  chassis: [...CHASSIS],
  decals: [...DECALS],
  palette: [...PALETTE],
};

const validation = validateCatalog(CATALOG);
if (!validation.ok) {
  throw new Error(
    `Catálogo inválido (${CATALOG_VERSION}): ${validation.issues.map((i) => i.code).join(', ')}`,
  );
}

export { CHASSIS, CHASSIS_IDS } from './chassis.ts';
export { DECALS, DECAL_IDS } from './decals.ts';
export { PALETTE } from './palette.ts';
export { DEFAULT_TANK, INITIAL_UNLOCKS } from './defaults.ts';
export { TANK_PARTS, type CatalogBundle, type ChassisDefinition, type DecalAnchor, type DecalDefinition, type PaletteSwatch, type TankPart } from './types.ts';
export { normalizeHex, validateCatalog, type CatalogValidationIssue, type CatalogValidationResult } from './validate.ts';
