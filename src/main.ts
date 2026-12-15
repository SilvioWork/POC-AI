import './style.css';
import { createLocalSaveRepository } from './persistence/local-save-repository.ts';
import { createLocalStorageAdapter } from './persistence/local-storage-adapter.ts';
import { createHome } from './ui/home.ts';
import { createLaboratoryPlaceholder } from './ui/laboratorio-placeholder.ts';
import { mountNavigation } from './ui/navigation.ts';

const app = document.querySelector<HTMLElement>('#app');
if (app) {
  const repository = createLocalSaveRepository(createLocalStorageAdapter());
  mountNavigation(app, createHome(repository), createLaboratoryPlaceholder());
}
