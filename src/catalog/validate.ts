import { TANK_PARTS, type CatalogBundle, type ChassisDefinition } from './types.ts';

const HEX_PATTERN = /^#[0-9A-F]{6}$/;

export type CatalogValidationIssue =
  | { code: 'duplicate-id'; kind: 'chassis' | 'decal'; id: string }
  | { code: 'invalid-hex'; hex: string; context: string }
  | { code: 'missing-layer'; chassisId: string; part: string }
  | { code: 'missing-anchor' | 'invalid-anchor'; chassisId: string; decalId: string };

export interface CatalogValidationResult {
  ok: boolean;
  issues: CatalogValidationIssue[];
}

function findDuplicateIds(
  items: ReadonlyArray<{ id: string }>,
  kind: 'chassis' | 'decal',
): CatalogValidationIssue[] {
  const seen = new Set<string>();
  const issues: CatalogValidationIssue[] = [];
  for (const item of items) {
    if (seen.has(item.id)) {
      issues.push({ code: 'duplicate-id', kind, id: item.id });
    }
    seen.add(item.id);
  }
  return issues;
}

function validateChassis(
  chassis: ChassisDefinition,
  decalIds: ReadonlySet<string>,
): CatalogValidationIssue[] {
  const issues: CatalogValidationIssue[] = [];

  for (const part of TANK_PARTS) {
    const layer = chassis.layers[part];
    if (!Object.hasOwn(chassis.layers, part) || typeof layer !== 'string' || layer.trim() === '') {
      issues.push({ code: 'missing-layer', chassisId: chassis.id, part });
    }
  }

  for (const decalId of decalIds) {
    const anchor = chassis.decalAnchors[decalId];
    if (!Object.hasOwn(chassis.decalAnchors, decalId) || !anchor) {
      issues.push({ code: 'missing-anchor', chassisId: chassis.id, decalId });
    } else if (
      ![anchor.x, anchor.y, anchor.scale, anchor.rotationDeg].every(Number.isFinite)
      || anchor.scale <= 0
    ) {
      issues.push({ code: 'invalid-anchor', chassisId: chassis.id, decalId });
    }
  }

  return issues;
}

export function normalizeHex(value: unknown): string | null {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : null;
}

export function validateCatalog(catalog: CatalogBundle): CatalogValidationResult {
  const issues: CatalogValidationIssue[] = [];

  issues.push(...findDuplicateIds(catalog.chassis, 'chassis'));
  issues.push(...findDuplicateIds(catalog.decals, 'decal'));

  const decalIds = new Set(catalog.decals.map((decal) => decal.id));

  for (const chassis of catalog.chassis) {
    issues.push(...validateChassis(chassis, decalIds));
  }

  for (const swatch of catalog.palette) {
    if (!HEX_PATTERN.test(swatch.hex)) {
      issues.push({
        code: 'invalid-hex',
        hex: swatch.hex,
        context: `palette:${swatch.label}`,
      });
    }
  }

  return { ok: issues.length === 0, issues };
}
