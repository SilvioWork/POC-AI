import { createMatch } from './create-match.ts';
import { resolveShot } from './resolve-shot.ts';
import type { MatchState, ReplayRecord, ShotResolution } from './types.ts';

export function replayMatch(record: ReplayRecord): Readonly<{
  state: MatchState;
  resolutions: readonly ShotResolution[];
}> {
  let state = createMatch(record.config);
  const resolutions: ShotResolution[] = [];
  for (const [index, action] of record.actions.entries()) {
    const shot = resolveShot(state, action);
    if (!shot.accepted) throw new RangeError(`Acción de reproducción ${index + 1} rechazada: ${shot.reason}`);
    state = shot.state;
    resolutions.push(shot.resolution);
  }
  return { state, resolutions };
}
