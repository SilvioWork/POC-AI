import { calculateDamage, MAX_ANGLE, simulateShot } from './flight.ts';
import type {
  FireAction, FireResult, MatchResult, MatchState, Pair, PlayerState, RejectionReason, TankSlot,
} from './types.ts';

const TURN_LIMIT = 12;

function decideResult(shooter: PlayerState, rival: PlayerState, turnNumber: number): MatchResult | null {
  if (rival.health === 0) return { kind: 'win', winnerId: shooter.playerId, reason: 'knockout' };
  if (turnNumber < TURN_LIMIT) return null;
  if (shooter.health === rival.health) return { kind: 'draw', winnerId: null, reason: 'turn-limit' };
  const winner = shooter.health > rival.health ? shooter : rival;
  return { kind: 'win', winnerId: winner.playerId, reason: 'turn-limit' };
}

export function resolveShot(state: MatchState, action: FireAction): FireResult {
  const reject = (reason: RejectionReason): FireResult => ({ accepted: false, state, reason });
  if (state.result !== null) return reject('match-closed');
  const { turnNumber, playerId, weaponId, angle, power } = action;
  if (turnNumber !== state.turnNumber) return reject('turn-mismatch');
  if (playerId !== state.activePlayerId) return reject('inactive-player');
  const shooterSlot: TankSlot = playerId === state.players[0].playerId ? 0 : 1;
  const rivalSlot = shooterSlot === 0 ? 1 : 0;
  const shooter = state.players[shooterSlot];
  const rival = state.players[rivalSlot];

  if (weaponId === 'basic') {
    if (shooter.inventory.standard !== 0 || shooter.inventory.mortar !== 0) return reject('weapon-disabled');
  } else {
    if (weaponId !== 'standard' && weaponId !== 'mortar') return reject('weapon-disabled');
    if (shooter.inventory[weaponId] === 0) return reject('out-of-ammo');
  }
  if (!Number.isInteger(angle) || angle < 5 || angle > MAX_ANGLE) return reject('invalid-angle');
  if (!Number.isInteger(power) || power < 20 || power > 100) return reject('invalid-power');

  const shot = { turnNumber, playerId, weaponId, angle, power };
  const flight = simulateShot(state.scenario, shooterSlot, state.replay.config.wind, shot);
  const weapon = state.scenario.weapons[weaponId];
  const damage = calculateDamage(flight.end, state.scenario.tanks[rivalSlot].hitbox, weapon.damage, weapon.radius);
  const nextRival = { ...rival, health: Math.max(0, rival.health - damage) };
  const nextShooter = weaponId === 'basic' ? shooter : {
    ...shooter,
    inventory: { ...shooter.inventory, [weaponId]: shooter.inventory[weaponId] - 1 },
  };
  const players: Pair<PlayerState> = shooterSlot === 0 ? [nextShooter, nextRival] : [nextRival, nextShooter];
  const result = decideResult(nextShooter, nextRival, turnNumber);
  const nextState: MatchState = {
    scenario: state.scenario,
    players,
    turnNumber: turnNumber + 1,
    replay: { config: state.replay.config, actions: [...state.replay.actions, shot] },
    ...(result ? { activePlayerId: null, result } : { activePlayerId: rival.playerId, result: null }),
  };
  return {
    accepted: true,
    state: nextState,
    resolution: {
      ...flight,
      damage: { playerId: rival.playerId, amount: damage },
      consumption: { weaponId, amount: weaponId === 'basic' ? 0 : 1 },
      result,
    },
  };
}
