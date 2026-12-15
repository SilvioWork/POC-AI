import { CATALOG, normalizeHex, TANK_PARTS } from '../catalog/index.ts';
import type { LocalSaveV1 } from '../types/save.ts';

type SaveValidation =
  | { kind: 'ready'; save: LocalSaveV1 }
  | { kind: 'unavailable'; reason: 'invalid' | 'unsupported-version' };

const INVALID = { kind: 'unavailable', reason: 'invalid' } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALIAS_FORBIDDEN = /[\p{Cc}\u2028\u2029]/u;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateAlias(value: unknown): string | null {
  if (typeof value !== 'string' || ALIAS_FORBIDDEN.test(value)) return null;
  const alias = value.trim();
  const segments = new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(alias);
  let length = 0;
  for (const _ of segments) {
    if (++length > 16) return null;
  }
  return length >= 3 ? alias : null;
}

function validateOwnership(value: unknown, catalog: readonly { id: string }[]): string[] | null {
  if (!Array.isArray(value)) return null;
  const owned = new Set<string>();
  for (const id of value) {
    if (typeof id !== 'string' || owned.has(id) || !catalog.some((item) => item.id === id)) return null;
    owned.add(id);
  }
  return [...owned];
}

export function validateSave(value: unknown): SaveValidation {
  if (!isRecord(value)) return INVALID;
  const { schemaVersion, profile, unlocks } = value;
  if (schemaVersion !== 1) {
    return typeof schemaVersion === 'number' && Number.isSafeInteger(schemaVersion) && schemaVersion > 0
      ? { kind: 'unavailable', reason: 'unsupported-version' }
      : INVALID;
  }

  if (!isRecord(profile) || !isRecord(unlocks)) return INVALID;
  const { id, selectedTank } = profile;
  const displayName = validateAlias(profile.displayName);
  if (typeof id !== 'string' || !UUID.test(id) || displayName === null || !isRecord(selectedTank)) return INVALID;

  const ownedChassisIds = validateOwnership(unlocks.ownedChassisIds, CATALOG.chassis);
  const ownedDecalIds = validateOwnership(unlocks.ownedDecalIds, CATALOG.decals);
  if (!ownedChassisIds || !ownedDecalIds) return INVALID;

  const { chassisId, decalId, colors } = selectedTank;
  if (typeof chassisId !== 'string' || !ownedChassisIds.includes(chassisId) || !isRecord(colors)) return INVALID;
  const chassis = CATALOG.chassis.find((item) => item.id === chassisId);
  if (!chassis || (decalId !== null && (
    typeof decalId !== 'string' || !ownedDecalIds.includes(decalId) || !Object.hasOwn(chassis.decalAnchors, decalId)
  ))) return INVALID;

  const normalizedColors = { hull: '', turret: '', barrel: '', treads: '' };
  for (const part of TANK_PARTS) {
    const color = normalizeHex(colors[part]);
    if (!color) return INVALID;
    normalizedColors[part] = color;
  }

  return {
    kind: 'ready',
    save: {
      schemaVersion: 1,
      profile: { id, displayName, selectedTank: { chassisId, colors: normalizedColors, decalId } },
      unlocks: { ownedChassisIds, ownedDecalIds },
    },
  };
}
