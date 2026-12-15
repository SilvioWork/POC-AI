import type { SaveDocumentAdapter } from './local-save-repository.ts';

export const SAVE_STORAGE_KEY = 'poc-ai.save';

export function createLocalStorageAdapter(getStorage = () => window.localStorage): SaveDocumentAdapter {
  // El acceso al propio objeto Storage puede lanzar SecurityError; se difiere a cada operación.
  return {
    read: () => getStorage().getItem(SAVE_STORAGE_KEY),
    replace: (document) => getStorage().setItem(SAVE_STORAGE_KEY, document),
    remove: () => getStorage().removeItem(SAVE_STORAGE_KEY),
  };
}
