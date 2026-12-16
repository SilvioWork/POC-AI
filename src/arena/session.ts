import { DEFAULT_TANK } from '../catalog/index.ts';
import { createMatch, getScenario, resolveShot } from '../combat/index.ts';
import type {
  FireAction, MatchConfig, MatchState, Pair, Point, ShotResolution, TankSlot, WeaponId,
} from '../combat/index.ts';
import { MAX_ANGLE, simulateShot } from '../combat/flight.ts';
import type { LocalLoadResult, LocalSaveRepository } from '../persistence/local-save-repository.ts';
import type { TankAppearance } from '../types/save.ts';

const PLAYER_IDS = ['j1', 'j2'] as const;
export const MAP_NAME = 'Dunas de Ámbar';
export const ARENA_SCENARIO = getScenario({
  mapId: 'amber-dunes', rulesVersion: '1.0.0', contentVersion: '1.0.0',
});
export const MAX_TURNS = 12;
export const AIM_LIMITS = { angle: [5, MAX_ANGLE], power: [20, 100] } as const;
export const GUIDE_STEPS = 72;

export const WEAPONS = {
  standard: { name: 'Cañón estándar', icon: '▰', key: '1' },
  mortar: { name: 'Mortero', icon: '◒', key: '2' },
  basic: { name: 'Disparo básico', icon: '◈', key: '1' },
} as const;

type Pilot = Readonly<{ name: string; tank: TankAppearance }>;
type Aim = Readonly<{ angle: number; power: number }>;
type Phase = 'aiming' | 'flight' | 'impact' | 'result';
type PendingShot = Readonly<{
  before: MatchState;
  shooter: TankSlot;
  resolution: ShotResolution;
}>;

const GUEST: Pilot = {
  name: 'Invitado',
  tank: {
    chassisId: 'scout', decalId: null,
    colors: { hull: '#E36A4A', turret: '#F08A70', barrel: '#FFD8CC', treads: '#28313D' },
  },
};

function snapshot({ name, tank }: Pilot): Pilot {
  return Object.freeze({ name, tank: Object.freeze({ ...tank, colors: Object.freeze({ ...tank.colors }) }) });
}

export async function loadPilots(repository: Pick<LocalSaveRepository, 'load'>) {
  let result: LocalLoadResult;
  try {
    result = await repository.load();
  } catch {
    result = { kind: 'unavailable', reason: 'io' };
  }
  const profile = result.kind === 'ready' ? result.save.profile : undefined;
  const pilots: Pair<Pilot> = [
    snapshot({ name: profile?.displayName ?? 'Jugador 1', tank: profile?.selectedTank ?? DEFAULT_TANK }),
    snapshot(GUEST),
  ];
  return { pilots, readFailed: result.kind === 'unavailable' };
}

function other(slot: TankSlot): TankSlot {
  return slot === 0 ? 1 : 0;
}

export function newArena(
  pilots: Pair<Pilot>, random: () => number = Math.random, resolve: typeof resolveShot = resolveShot,
): ArenaSession {
  const firstSlot = random() < 0.5 ? 0 : 1;
  const wind = Math.floor(random() * 21) - 10;
  return new ArenaSession([snapshot(pilots[0]), snapshot(pilots[1])], firstSlot, wind, resolve);
}

export class ArenaSession {
  readonly pilots: Pair<Pilot>;
  readonly firstSlot: TankSlot;
  readonly #resolve: typeof resolveShot;
  #state: MatchState;
  #phase: Phase = 'aiming';
  #shot: PendingShot | null = null;
  #paused = false;
  #aim: [Aim, Aim] = [{ angle: 45, power: 60 }, { angle: 45, power: 60 }];
  #weapon: [WeaponId, WeaponId] = ['standard', 'standard'];

  constructor(pilots: Pair<Pilot>, firstSlot: TankSlot, wind: number, resolve: typeof resolveShot) {
    this.pilots = pilots;
    this.firstSlot = firstSlot;
    this.#resolve = resolve;
    const { mapId, rulesVersion, contentVersion } = ARENA_SCENARIO;
    const config: MatchConfig = {
      mapId, rulesVersion, contentVersion, playerIds: PLAYER_IDS, firstPlayerId: PLAYER_IDS[firstSlot], wind,
    };
    this.#state = createMatch(config);
  }

  get state() { return this.#state; }
  get phase() { return this.#phase; }
  get paused() { return this.#paused; }
  get shot() { return this.#shot; }
  get turns() { return this.state.replay.actions.length; }
  get wind() { return this.state.replay.config.wind; }
  get canAim() { return this.phase === 'aiming' && !this.paused; }
  get activeSlot(): TankSlot | null {
    if (this.shot) return this.shot.shooter;
    return this.state.activePlayerId === null ? null : this.state.activePlayerId === 'j1' ? 0 : 1;
  }

  get aim() { return this.#aim[this.activeSlot ?? 0]; }
  get weapon(): WeaponId {
    const choices = this.availableWeapons;
    const selected = this.#weapon[this.activeSlot ?? 0];
    return choices.includes(selected) ? selected : choices[0] ?? selected;
  }

  aimFor(slot: TankSlot): Readonly<{ angle: number; weapon: WeaponId }> {
    if (this.phase === 'aiming' && slot === this.activeSlot) {
      return { angle: this.aim.angle, weapon: this.weapon };
    }
    // También conserva el arma realmente disparada si la selección cayó al básico
    // (o a otra arma finita) al agotar el inventario.
    const { actions } = this.state.replay;
    for (let i = actions.length - 1; i >= 0; i--) {
      const { playerId, angle, weaponId } = actions[i];
      if (playerId === PLAYER_IDS[slot]) return { angle, weapon: weaponId };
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
    const slot = this.activeSlot!;
    const [min, max] = AIM_LIMITS[part];
    this.#aim[slot] = { ...this.aim, [part]: Math.min(max, Math.max(min, Math.round(value))) };
  }

  selectWeapon(id: WeaponId): void {
    if (this.canAim && this.availableWeapons.includes(id)) this.#weapon[this.activeSlot!] = id;
  }

  #action(slot: TankSlot): FireAction {
    return { ...this.aim, playerId: PLAYER_IDS[slot], turnNumber: this.state.turnNumber, weaponId: this.weapon };
  }

  guide(): readonly Point[] {
    if (!this.canAim) return [];
    const slot = this.activeSlot!;
    // La primera muestra es el origen (t=0); las siguientes son pasos del simulador.
    return simulateShot(this.state.scenario, slot, this.wind, this.#action(slot)).trajectory.slice(0, GUIDE_STEPS + 1);
  }

  fire(): boolean {
    if (!this.canAim) return false;
    const shooter = this.activeSlot!;
    const before = this.state;
    const result = this.#resolve(before, this.#action(shooter));
    if (!result.accepted) return false;
    this.#state = result.state;
    this.#shot = { before, shooter, resolution: result.resolution };
    this.#phase = 'flight';
    return true;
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
  }

  rematch(): ArenaSession | null {
    if (this.phase !== 'result') return null;
    return new ArenaSession(this.pilots, other(this.firstSlot), this.wind, this.#resolve);
  }
}
