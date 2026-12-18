import type { TankPart } from '../catalog/types.ts';

export type { TankPart };

export interface TankAppearance {
  chassisId: string;
  colors: Record<TankPart, string>;
  decalId: string | null;
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  selectedTank: TankAppearance;
}

export interface CosmeticUnlocks {
  ownedChassisIds: string[];
  ownedDecalIds: string[];
}

export interface LocalSaveV1 {
  schemaVersion: 1;
  profile: PlayerProfile;
  unlocks: CosmeticUnlocks;
}

export interface CampaignProgress {
  completedNodeIds: string[];
}

export interface LocalSaveV2 {
  schemaVersion: 2;
  profile: PlayerProfile;
  unlocks: CosmeticUnlocks;
  campaign: CampaignProgress;
}
