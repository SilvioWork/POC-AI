import './style.css';
import './arena.css';
import { createLocalSaveRepository } from './persistence/local-save-repository.ts';
import { createLocalStorageAdapter } from './persistence/local-storage-adapter.ts';
import { createArena } from './ui/arena.ts';
import { createHome } from './ui/home.ts';
import { createLaboratory } from './ui/laboratorio.ts';
import { mountNavigation } from './ui/navigation.ts';

const app = document.querySelector<HTMLElement>('#app');
if (app) {
  const repository = createLocalSaveRepository(createLocalStorageAdapter());
  const home = createHome(repository);
  const laboratory = createLaboratory(repository);
  const arena = createArena(repository);
  mountNavigation(app, {
    home: home.element,
    laboratory: laboratory.element,
    arena: arena.element,
    reloadHome: () => home.reload(),
    reloadLaboratory: () => laboratory.reload(),
    confirmLeaveLaboratory: () => laboratory.confirmLeave(),
    enterArena: arena.enter,
    leaveArena: arena.leave,
    confirmLeaveArena: arena.confirmLeave,
  });
}
