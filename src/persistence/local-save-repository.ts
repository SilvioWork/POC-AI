import type { LocalSaveV2 } from '../types/save.ts';
import { validateSave } from './validate-save.ts';

export type LocalLoadResult =
  | { kind: 'empty' }
  | { kind: 'ready'; save: LocalSaveV2; storedSchemaVersion: 1 | 2 }
  | { kind: 'unavailable'; reason: 'io' | 'invalid' | 'unsupported-version' };

export interface LocalSaveRepository {
  load(): Promise<LocalLoadResult>;
  save(snapshot: LocalSaveV2): Promise<void>;
  clear(): Promise<void>;
}

/** Reemplazar y borrar deben ser atómicos: si fallan, se conserva el documento anterior. */
export interface SaveDocumentAdapter {
  read(): string | null;
  replace(document: string): void;
  remove(): void;
}

export function createLocalSaveRepository(adapter: SaveDocumentAdapter): LocalSaveRepository {
  return {
    async load() {
      let document: string | null;
      try {
        document = adapter.read();
      } catch {
        return { kind: 'unavailable', reason: 'io' };
      }

      if (document === null) return { kind: 'empty' };
      let parsed: unknown;
      try {
        parsed = JSON.parse(document);
      } catch {
        return { kind: 'unavailable', reason: 'invalid' };
      }
      return validateSave(parsed);
    },

    async save(snapshot) {
      const result = validateSave(snapshot);
      if (result.kind !== 'ready' || result.save.schemaVersion !== 2) {
        throw new Error('El guardado no es un documento válido.');
      }
      adapter.replace(JSON.stringify(result.save));
    },

    async clear() {
      adapter.remove();
    },
  };
}
