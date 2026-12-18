import { CAMPAIGN_NODE_IDS } from '../campaign/content.ts';
import { CATALOG, normalizeHex, TANK_PARTS } from '../catalog/index.ts';
import type { LocalSaveV1, LocalSaveV2 } from '../types/save.ts';
import { inspectAlias } from './alias.ts';

type SaveValidation =
  | { kind: 'ready'; save: LocalSaveV2; storedSchemaVersion: 1 | 2 }
  | { kind: 'unavailable'; reason: 'invalid' | 'unsupported-version' };

const INVALID = { kind: 'unavailable', reason: 'invalid' } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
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

function validateCompletedNodes(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const completed = new Set<string>();
  for (const id of value) {
    if (typeof id !== 'string' || completed.has(id) || !CAMPAIGN_NODE_IDS.some((nodeId) => nodeId === id)) return null;
    completed.add(id);
  }
  return [...completed];
}

function validateBody(profile: unknown, unlocks: unknown, completedNodeIds: string[]): LocalSaveV2 | null {
  if (!isRecord(profile) || !isRecord(unlocks)) return null;
  const { id, selectedTank } = profile;
  const alias = inspectAlias(profile.displayName);
  if (typeof id !== 'string' || !UUID.test(id) || !alias.ok || !isRecord(selectedTank)) return null;

  const ownedChassisIds = validateOwnership(unlocks.ownedChassisIds, CATALOG.chassis);
  const ownedDecalIds = validateOwnership(unlocks.ownedDecalIds, CATALOG.decals);
  if (!ownedChassisIds || !ownedDecalIds) return null;

  const { chassisId, decalId, colors } = selectedTank;
  if (typeof chassisId !== 'string' || !ownedChassisIds.includes(chassisId) || !isRecord(colors)) return null;
  const chassis = CATALOG.chassis.find((item) => item.id === chassisId);
  if (!chassis || (decalId !== null && (
    typeof decalId !== 'string' || !ownedDecalIds.includes(decalId) || !Object.hasOwn(chassis.decalAnchors, decalId)
  ))) return null;

  const normalizedColors = { hull: '', turret: '', barrel: '', treads: '' };
  for (const part of TANK_PARTS) {
    const color = normalizeHex(colors[part]);
    if (!color) return null;
    normalizedColors[part] = color;
  }

  return {
    schemaVersion: 2,
    profile: { id, displayName: alias.alias, selectedTank: { chassisId, colors: normalizedColors, decalId } },
    unlocks: { ownedChassisIds, ownedDecalIds },
    campaign: { completedNodeIds },
  };
}

export function validateSave(value: unknown): SaveValidation {
  if (!isRecord(value)) return INVALID;
  const { schemaVersion, profile, unlocks } = value;
  if (schemaVersion !== 1 && schemaVersion !== 2) {
    return typeof schemaVersion === 'number' && Number.isSafeInteger(schemaVersion) && schemaVersion > 0
      ? { kind: 'unavailable', reason: 'unsupported-version' }
      : INVALID;
  }

  const completedNodeIds = schemaVersion === 1
    ? []
    : isRecord(value.campaign) ? validateCompletedNodes(value.campaign.completedNodeIds) : null;
  if (!completedNodeIds) return INVALID;

  const save = validateBody(profile, unlocks, completedNodeIds);
  if (!save) return INVALID;
  return { kind: 'ready', save, storedSchemaVersion: schemaVersion };
}

export function migrateV1(save: LocalSaveV1): LocalSaveV2 {
  return {
    schemaVersion: 2,
    profile: structuredClone(save.profile),
    unlocks: {
      ownedChassisIds: [...save.unlocks.ownedChassisIds],
      ownedDecalIds: [...save.unlocks.ownedDecalIds],
    },
    campaign: { completedNodeIds: [] },
  };
}
