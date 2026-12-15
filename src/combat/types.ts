export type WeaponId = 'standard' | 'mortar' | 'basic';
export type FiniteWeaponId = Exclude<WeaponId, 'basic'>;
export type TankSlot = 0 | 1;
export type Pair<T> = readonly [T, T];

export type Point = Readonly<{ x: number; y: number }>;
export type Hitbox = Readonly<{ left: number; top: number; right: number; bottom: number }>;

export type ScenarioKey = Readonly<{
  rulesVersion: string;
  contentVersion: string;
  mapId: string;
}>;

export type MatchConfig = ScenarioKey & Readonly<{
  // El orden asigna la plaza izquierda y derecha; no determina quién empieza.
  playerIds: Pair<string>;
  firstPlayerId: string;
  wind: number;
}>;

export type TankPosition = Readonly<{
  centerX: number;
  baseY: number;
  origin: Point;
  hitbox: Hitbox;
}>;

type WeaponParameters = Readonly<{ damage: number; radius: number; addedAngle: number }>;

export type Scenario = ScenarioKey & Readonly<{
  terrain: readonly Point[];
  tanks: Pair<TankPosition>;
  weapons: Readonly<Record<FiniteWeaponId, WeaponParameters & { readonly ammo: number }>
    & { basic: WeaponParameters & { readonly ammo: null } }>;
}>;

export type FireAction = Readonly<{
  turnNumber: number;
  playerId: string;
  weaponId: WeaponId;
  angle: number;
  power: number;
}>;

export type ReplayRecord = Readonly<{
  config: MatchConfig;
  actions: readonly FireAction[];
}>;

export type PlayerState = Readonly<{
  playerId: string;
  health: number;
  inventory: Readonly<Record<FiniteWeaponId, number>>;
}>;

export type MatchResult =
  | Readonly<{ kind: 'win'; winnerId: string; reason: 'knockout' | 'turn-limit' }>
  | Readonly<{ kind: 'draw'; winnerId: null; reason: 'turn-limit' }>;

export type MatchState = Readonly<{
  scenario: Scenario;
  players: Pair<PlayerState>;
  turnNumber: number;
  replay: ReplayRecord;
}> & (
  | Readonly<{ activePlayerId: string; result: null }>
  | Readonly<{ activePlayerId: null; result: MatchResult }>
);

export type FlightEnd = Readonly<{
  cause: 'rival-hitbox' | 'terrain' | 'lateral-exit' | 'flight-limit';
  position: Point;
}>;

export type ShotResolution = Readonly<{
  trajectory: readonly Point[];
  end: FlightEnd;
  damage: Readonly<{ playerId: string; amount: number }>;
  consumption: Readonly<{ weaponId: WeaponId; amount: 0 | 1 }>;
  result: MatchResult | null;
}>;

export type RejectionReason =
  | 'match-closed'
  | 'turn-mismatch'
  | 'inactive-player'
  | 'weapon-disabled'
  | 'out-of-ammo'
  | 'invalid-angle'
  | 'invalid-power';

export type FireResult =
  | Readonly<{ accepted: false; state: MatchState; reason: RejectionReason }>
  | Readonly<{ accepted: true; state: MatchState; resolution: ShotResolution }>;
