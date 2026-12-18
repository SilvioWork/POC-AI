import type { MatchResult, ShotResolution, FireAction } from '../combat/index.ts';
import type { LocalSaveRepository } from '../persistence/local-save-repository.ts';
import type { LocalSaveV2 } from '../types/save.ts';
import { campaignNode, type CampaignNodeId } from './content.ts';

export type NodeAvailability = 'locked' | 'available' | 'completed';

export type AcceptedShot = Readonly<{
  action: FireAction;
  resolution: ShotResolution;
}>;

export type CampaignLoad =
  | { kind: 'empty' }
  | { kind: 'unavailable'; reason: 'io' | 'invalid' | 'unsupported-version' }
  | { kind: 'ready'; save: LocalSaveV2; migration: 'current' | 'written' | 'failed' };

export type CommitOutcome =
  | { status: 'missed' }
  | { status: 'already' }
  | { status: 'saved'; save: LocalSaveV2 }
  | { status: 'unsaved'; pending: LocalSaveV2 };

export function nodeAvailability(completedNodeIds: readonly string[]): Record<CampaignNodeId, NodeAvailability> {
  const done = new Set(completedNodeIds);
  return {
    'dunes-arc': done.has('dunes-arc') ? 'completed' : 'available',
    'dunes-reckoning': done.has('dunes-reckoning') ? 'completed' : done.has('dunes-arc') ? 'available' : 'locked',
  };
}

export function objectiveMet(
  nodeId: CampaignNodeId,
  shots: readonly AcceptedShot[],
  result: MatchResult | null,
): boolean {
  if (nodeId === 'dunes-arc') {
    return shots.some((shot) => shot.action.playerId === 'j1'
      && shot.action.weaponId === 'mortar'
      && shot.resolution.damage.playerId === 'j2'
      && shot.resolution.damage.amount > 0);
  }
  return result?.kind === 'win' && result.winnerId === 'j1';
}

export function withFirstClear(save: LocalSaveV2, nodeId: CampaignNodeId): LocalSaveV2 {
  const reward = campaignNode(nodeId).rewardDecalId;
  const completed = save.campaign.completedNodeIds.includes(nodeId)
    ? [...save.campaign.completedNodeIds]
    : [...save.campaign.completedNodeIds, nodeId];
  const owned = new Set(save.unlocks.ownedDecalIds);
  if (reward) owned.add(reward);
  return {
    schemaVersion: 2,
    profile: structuredClone(save.profile),
    unlocks: {
      ownedChassisIds: [...save.unlocks.ownedChassisIds],
      ownedDecalIds: [...owned],
    },
    campaign: { completedNodeIds: completed },
  };
}

export async function loadCampaignSave(repository: LocalSaveRepository): Promise<CampaignLoad> {
  let result: Awaited<ReturnType<LocalSaveRepository['load']>>;
  try {
    result = await repository.load();
  } catch {
    return { kind: 'unavailable', reason: 'io' };
  }
  if (result.kind !== 'ready') return result;
  if (result.storedSchemaVersion === 2) return { kind: 'ready', save: result.save, migration: 'current' };
  try {
    await repository.save(result.save);
  } catch {
    return { kind: 'ready', save: result.save, migration: 'failed' };
  }
  return { kind: 'ready', save: result.save, migration: 'written' };
}

export async function commitClear(
  repository: LocalSaveRepository,
  save: LocalSaveV2,
  nodeId: CampaignNodeId,
  met: boolean,
): Promise<CommitOutcome> {
  if (save.campaign.completedNodeIds.includes(nodeId)) return { status: 'already' };
  if (!met) return { status: 'missed' };
  const pending = withFirstClear(save, nodeId);
  try {
    await repository.save(pending);
  } catch {
    return { status: 'unsaved', pending };
  }
  return { status: 'saved', save: pending };
}

export async function retryClear(repository: LocalSaveRepository, pending: LocalSaveV2): Promise<CommitOutcome> {
  try {
    await repository.save(pending);
  } catch {
    return { status: 'unsaved', pending };
  }
  return { status: 'saved', save: pending };
}
