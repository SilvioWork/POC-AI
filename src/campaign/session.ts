import { AIM_LIMITS, ARENA_SCENARIO, GUIDE_STEPS } from '../arena/session.ts';
import { createMatch, resolveShot } from '../combat/index.ts';
import type { FireAction, MatchState, ShotResolution, TankSlot, WeaponId } from '../combat/index.ts';
import { simulateShot } from '../combat/flight.ts';
import type { TankAppearance } from '../types/save.ts';
import { campaignNode, type CampaignNodeId } from './content.ts';
import { objectiveMet, type AcceptedShot } from './progress.ts';
import { RIVAL_SCRIPT } from './rival-script.ts';

export const CAMPAIGN_PLAYER_ID = 'j1';
export const CAMPAIGN_RIVAL_ID = 'j2';

type Aim = Readonly<{ angle: number; power: number }>;
type Phase = 'aiming' | 'flight' | 'impact' | 'result';
type PendingShot = Readonly<{
  before: MatchState;
  shooter: TankSlot;
  resolution: ShotResolution;
}>;

export type CampaignPilot = Readonly<{ name: string; tank: TankAppearance }>;

export const CAMPAIGN_RIVAL: CampaignPilot = Object.freeze({
  name: 'Rival',
  tank: Object.freeze({
    chassisId: 'bulwark',
    decalId: 'chevrons',
    colors: Object.freeze({ hull: '#E36A4A', turret: '#F08A70', barrel: '#FFD8CC', treads: '#28313D' }),
  }),
});

function freezePilot(pilot: CampaignPilot): CampaignPilot {
  return Object.freeze({
    name: pilot.name,
    tank: Object.freeze({ ...pilot.tank, colors: Object.freeze({ ...pilot.tank.colors }) }),
  });
}

export class CampaignSession {
  readonly nodeId: CampaignNodeId;
  readonly pilots: readonly [CampaignPilot, CampaignPilot];
  readonly firstSlot = 0 as const;
  readonly #resolve: typeof resolveShot;
  #state: MatchState;
  #phase: Phase = 'aiming';
  #shot: PendingShot | null = null;
  #paused = false;
  #aim: [Aim, Aim] = [{ angle: 45, power: 60 }, { angle: 45, power: 60 }];
  #weapon: [WeaponId, WeaponId] = ['standard', 'standard'];
  #accepted: AcceptedShot[] = [];

  constructor(
    nodeId: CampaignNodeId,
    player: CampaignPilot,
    resolve: typeof resolveShot = resolveShot,
  ) {
    this.nodeId = nodeId;
    this.pilots = [freezePilot(player), freezePilot(CAMPAIGN_RIVAL)];
    this.#resolve = resolve;
    const { mapId, rulesVersion, contentVersion } = ARENA_SCENARIO;
    this.#state = createMatch({
      mapId,
      rulesVersion,
      contentVersion,
      playerIds: [CAMPAIGN_PLAYER_ID, CAMPAIGN_RIVAL_ID],
      firstPlayerId: CAMPAIGN_PLAYER_ID,
      wind: campaignNode(nodeId).wind,
    });
  }

  get state() { return this.#state; }
  get phase() { return this.#phase; }
  get paused() { return this.#paused; }
  get shot() { return this.#shot; }
  get turns() { return this.state.replay.actions.length; }
  get wind() { return this.state.replay.config.wind; }
  get accepted() { return this.#accepted as readonly AcceptedShot[]; }
  get canAim() { return this.phase === 'aiming' && !this.paused && this.activeSlot === 0; }
  get objectiveMet() {
    return this.state.result !== null && objectiveMet(this.nodeId, this.#accepted, this.state.result);
  }

  get activeSlot(): TankSlot | null {
    if (this.shot) return this.shot.shooter;
    return this.state.activePlayerId === null ? null : this.state.activePlayerId === CAMPAIGN_PLAYER_ID ? 0 : 1;
  }

  get aim() { return this.#aim[this.activeSlot ?? 0]; }
  get weapon(): WeaponId {
    const choices = this.availableWeapons;
    const selected = this.#weapon[this.activeSlot ?? 0];
    return choices.includes(selected) ? selected : choices[0] ?? selected;
  }

  get rivalShotCount() {
    return this.#accepted.filter((shot) => shot.action.playerId === CAMPAIGN_RIVAL_ID).length;
  }

  aimFor(slot: TankSlot): Readonly<{ angle: number; weapon: WeaponId }> {
    if (this.phase === 'aiming' && slot === this.activeSlot) {
      return { angle: this.aim.angle, weapon: this.weapon };
    }
    const { actions } = this.state.replay;
    for (let i = actions.length - 1; i >= 0; i--) {
      const action = actions[i];
      if (action && action.playerId === (slot === 0 ? CAMPAIGN_PLAYER_ID : CAMPAIGN_RIVAL_ID)) {
        return { angle: action.angle, weapon: action.weaponId };
      }
    }
    return { angle: this.#aim[slot].angle, weapon: this.#weapon[slot] };
  }

  get availableWeapons(): readonly WeaponId[] {
    const slot = this.activeSlot;
    if (slot === null || this.phase !== 'aiming') return [];
    const inventory = this.state.players[slot].inventory;
    const finite = (['standard', 'mortar'] as const).filter((id) => inventory[id] > 0);
    return finite.length ? finite : ['basic'];
  }

  setAim(part: keyof Aim, value: number): void {
    if (!this.canAim || !Number.isFinite(value)) return;
    const [min, max] = AIM_LIMITS[part];
    this.#aim[0] = { ...this.aim, [part]: Math.min(max, Math.max(min, Math.round(value))) };
  }

  selectWeapon(id: WeaponId): void {
    if (this.canAim && this.availableWeapons.includes(id)) this.#weapon[0] = id;
  }

  guide(): readonly { x: number; y: number }[] {
    if (this.phase !== 'aiming' || this.paused || this.activeSlot === null) return [];
    const slot = this.activeSlot;
    const action = this.#action(slot);
    return simulateShot(this.state.scenario, slot, this.wind, action).trajectory.slice(0, GUIDE_STEPS + 1);
  }

  fire(): boolean {
    if (!this.canAim) return false;
    return this.#accept(0, this.#action(0));
  }

  fireScripted(): boolean {
    if (this.phase !== 'aiming' || this.paused || this.activeSlot !== 1) return false;
    const scripted = RIVAL_SCRIPT[this.rivalShotCount];
    if (!scripted) return false;
    return this.#accept(1, {
      weaponId: scripted.weaponId,
      angle: scripted.angle,
      power: scripted.power,
      playerId: CAMPAIGN_RIVAL_ID,
      turnNumber: this.state.turnNumber,
    });
  }

  pause(): void {
    if (this.phase !== 'result') this.#paused = true;
  }

  resume(): void {
    this.#paused = false;
  }

  showImpact(): void {
    if (!this.paused && this.phase === 'flight') this.#phase = 'impact';
  }

  finishShot(): void {
    if (this.paused || !this.shot) return;
    this.#shot = null;
    this.#phase = this.state.result ? 'result' : 'aiming';
    this.#syncScriptAim();
  }

  #action(slot: TankSlot): FireAction {
    const playerId = slot === 0 ? CAMPAIGN_PLAYER_ID : CAMPAIGN_RIVAL_ID;
    return {
      ...this.#aim[slot],
      playerId,
      turnNumber: this.state.turnNumber,
      weaponId: slot === this.activeSlot ? this.weapon : this.#weapon[slot],
    };
  }

  #accept(slot: TankSlot, action: FireAction): boolean {
    const before = this.state;
    const result = this.#resolve(before, action);
    if (!result.accepted) return false;
    this.#accepted.push({ action, resolution: result.resolution });
    this.#state = result.state;
    this.#shot = { before, shooter: slot, resolution: result.resolution };
    this.#phase = 'flight';
    return true;
  }

  #syncScriptAim(): void {
    if (this.phase !== 'aiming' || this.activeSlot !== 1) return;
    const scripted = RIVAL_SCRIPT[this.rivalShotCount];
    if (!scripted) return;
    this.#aim[1] = { angle: scripted.angle, power: scripted.power };
    this.#weapon[1] = scripted.weaponId;
  }
}
