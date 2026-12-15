import type { SaveDocumentAdapter } from './local-save-repository.ts';

type Operation = 'read' | 'replace' | 'remove';

export function createMemoryAdapter(initialDocument: string | null = null) {
  let document = initialDocument;
  const failures = new Set<Operation>();

  function check(operation: Operation) {
    if (failures.has(operation)) throw new Error(`Fallo de almacenamiento simulado: ${operation}`);
  }

  const adapter: SaveDocumentAdapter = {
    read() {
      check('read');
      return document;
    },
    replace(value) {
      check('replace');
      document = value;
    },
    remove() {
      check('remove');
      document = null;
    },
  };

  return {
    adapter,
    setFailure(operation: Operation, fail = true) {
      if (fail) failures.add(operation);
      else failures.delete(operation);
    },
  };
}
