import type { LocalLoadResult } from '../persistence/local-save-repository.ts';

export type SaveRecoveryReason = Extract<LocalLoadResult, { kind: 'unavailable' }>['reason'];

export const SAVE_RECOVERY_COPY: Record<SaveRecoveryReason, string> = {
  io: 'No se pudo acceder al guardado local. Puedes reintentar la lectura.',
  invalid: 'El guardado local no es válido. No se ha modificado. Puedes borrarlo para volver a empezar.',
  'unsupported-version': 'Esta versión del juego no reconoce el formato de tu guardado. No se ha modificado. Puedes conservarlo o borrarlo para volver a empezar.',
};
