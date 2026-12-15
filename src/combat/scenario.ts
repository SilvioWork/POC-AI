import type { Pair, Point, Scenario, ScenarioKey, TankPosition } from './types.ts';

export const FIELD = Object.freeze({ width: 1000, height: 500 });

type TankPlacement = Omit<TankPosition, 'hitbox'>;
type ScenarioInput = Omit<Scenario, 'tanks'> & { readonly tanks: Pair<TankPlacement> };

function assertScenario(valid: boolean, detail: string): asserts valid {
  if (!valid) throw new RangeError(`Escenario inválido: ${detail}`);
}

function placeTank(placement: TankPlacement, terrain: readonly Point[]): TankPosition {
  const { centerX, baseY, origin } = placement;
  const hitbox = Object.freeze({ left: centerX - 14, right: centerX + 14, top: baseY - 16, bottom: baseY });
  assertScenario(
    Number.isFinite(centerX) && Number.isFinite(baseY)
      && hitbox.left >= 0 && hitbox.right <= FIELD.width && hitbox.top >= 0 && baseY <= FIELD.height,
    'tanque fuera del campo',
  );
  assertScenario(terrain.every((end, index) => {
    if (index === 0) return true;
    const start = terrain[index - 1];
    return end.x <= hitbox.left || start.x >= hitbox.right || (start.y === baseY && end.y === baseY);
  }), 'la hitbox no se apoya en una plataforma plana');
  assertScenario(
    Number.isFinite(origin.x) && Number.isFinite(origin.y)
      && origin.x > 0 && origin.x < FIELD.width && origin.y >= 0,
    'origen fuera del campo',
  );
  const rightIndex = terrain.findIndex((point) => point.x >= origin.x);
  const start = terrain[rightIndex - 1];
  const end = terrain[rightIndex];
  const groundY = start.y + (end.y - start.y) * ((origin.x - start.x) / (end.x - start.x));
  assertScenario(origin.y < groundY, 'origen sobre o debajo del terreno');
  return Object.freeze({ centerX, baseY, origin: Object.freeze({ x: origin.x, y: origin.y }), hitbox });
}

// Valida y toma una instantánea del contenido registrado antes de que pueda usarse en una partida.
export function defineScenario(input: ScenarioInput): Scenario {
  const { mapId, rulesVersion, contentVersion, terrain, tanks, weapons } = input;
  assertScenario([mapId, rulesVersion, contentVersion].every((id) => typeof id === 'string' && id.trim() !== ''),
    'identificador o versión vacíos');
  assertScenario(
    terrain.length >= 2 && terrain[0].x === 0 && terrain[terrain.length - 1].x === FIELD.width,
    'el perfil no abarca todo el campo',
  );
  assertScenario(terrain.every(({ x, y }, i) => Number.isFinite(x) && Number.isFinite(y)
    && y >= 0 && y <= FIELD.height && (i === 0 || terrain[i - 1].x < x)),
  'perfil desordenado o fuera del campo');
  assertScenario(tanks.length === 2, 'se requieren dos tanques');
  const left = placeTank(tanks[0], terrain);
  const right = placeTank(tanks[1], terrain);
  assertScenario(left.hitbox.right < left.origin.x && left.origin.x < right.hitbox.left
    && left.hitbox.right < right.origin.x && right.origin.x < right.hitbox.left,
  'los orígenes deben quedar entre las hitboxes');

  for (const id of ['standard', 'mortar', 'basic'] as const) {
    const weapon = weapons[id];
    assertScenario(weapon !== undefined && Number.isSafeInteger(weapon.damage) && weapon.damage > 0
      && Number.isFinite(weapon.radius) && weapon.radius > 0
      && Number.isInteger(weapon.addedAngle) && weapon.addedAngle >= 0 && weapon.addedAngle <= 80
      && (id === 'basic' ? weapon.ammo === null
        : weapon.ammo !== null && Number.isSafeInteger(weapon.ammo) && weapon.ammo > 0),
    `parámetros del arma ${id}`);
  }

  return Object.freeze({
    mapId, rulesVersion, contentVersion,
    terrain: Object.freeze(terrain.map(({ x, y }) => Object.freeze({ x, y }))),
    tanks: Object.freeze([left, right] as const),
    weapons: Object.freeze({
      standard: Object.freeze({ ...weapons.standard }),
      mortar: Object.freeze({ ...weapons.mortar }),
      basic: Object.freeze({ ...weapons.basic }),
    }),
  });
}

const amberDunes = defineScenario({
  mapId: 'amber-dunes',
  rulesVersion: '1.0.0',
  contentVersion: '1.0.0',
  terrain: [
    { x: 0, y: 390 }, { x: 160, y: 400 }, { x: 290, y: 400 }, { x: 415, y: 444 },
    { x: 500, y: 462 }, { x: 585, y: 444 }, { x: 710, y: 400 }, { x: 840, y: 400 },
    { x: 1000, y: 390 },
  ],
  tanks: [
    { centerX: 225, baseY: 400, origin: { x: 241, y: 386 } },
    { centerX: 775, baseY: 400, origin: { x: 759, y: 386 } },
  ],
  weapons: {
    standard: { ammo: 4, damage: 18, radius: 30, addedAngle: 0 },
    mortar: { ammo: 1, damage: 40, radius: 55, addedAngle: 12 },
    basic: { ammo: null, damage: 8, radius: 20, addedAngle: 0 },
  },
});

export function getScenario(key: ScenarioKey): Scenario {
  if (key.mapId !== amberDunes.mapId) throw new RangeError('Mapa no registrado');
  if (key.rulesVersion !== amberDunes.rulesVersion || key.contentVersion !== amberDunes.contentVersion) {
    throw new RangeError('Versión de reglas o contenido no registrada');
  }
  return amberDunes;
}
