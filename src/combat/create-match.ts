import { getScenario } from './scenario.ts';
import type { MatchConfig, MatchState, PlayerState } from './types.ts';

export function createMatch(config: MatchConfig): MatchState {
  const { rulesVersion, contentVersion, mapId, playerIds, firstPlayerId, wind } = config;
  if (!Array.isArray(playerIds) || playerIds.length !== 2) {
    throw new RangeError('Se requieren dos identificadores de jugador');
  }
  const [leftId, rightId] = playerIds;
  if (typeof leftId !== 'string' || typeof rightId !== 'string'
    || leftId.trim() === '' || rightId.trim() === '' || leftId === rightId) {
    throw new RangeError('Los identificadores de jugador deben ser distintos y no vacíos');
  }
  if (firstPlayerId !== leftId && firstPlayerId !== rightId) {
    throw new RangeError('El primer jugador no participa en la partida');
  }
  if (!Number.isInteger(wind) || wind < -10 || wind > 10) {
    throw new RangeError('El viento debe ser un entero de −10 a +10');
  }

  const scenarioKey = { rulesVersion, contentVersion, mapId };
  const scenario = getScenario(scenarioKey);
  const initialPlayer = (playerId: string): PlayerState => ({
    playerId,
    health: 100,
    inventory: { standard: scenario.weapons.standard.ammo, mortar: scenario.weapons.mortar.ammo },
  });
  return {
    scenario,
    players: [initialPlayer(leftId), initialPlayer(rightId)],
    turnNumber: 1,
    activePlayerId: firstPlayerId,
    result: null,
    replay: {
      config: { ...scenarioKey, playerIds: [leftId, rightId], firstPlayerId, wind },
      actions: [],
    },
  };
}
