export const HOME_HASH = '#/';
export const LAB_HASH = '#/laboratorio';
export const ARENA_HASH = '#/arena';

type Route = 'home' | 'laboratory' | 'arena';

export interface NavigationHost {
  home: HTMLElement;
  laboratory: HTMLElement;
  arena: HTMLElement;
  reloadHome?: () => Promise<void>;
  reloadLaboratory?: () => Promise<void>;
  confirmLeaveLaboratory?: () => Promise<boolean>;
  enterArena: () => Promise<void>;
  leaveArena: () => void;
  confirmLeaveArena: () => Promise<boolean>;
}

export function mountNavigation(root: HTMLElement, screens: NavigationHost) {
  const { home, laboratory, arena } = screens;
  const elements = { home, laboratory, arena };
  const hashes: Record<Route, string> = { home: HOME_HASH, laboratory: LAB_HASH, arena: ARENA_HASH };
  const titles: Record<Route, string> = {
    home: 'POC-AI',
    laboratory: 'Laboratorio de Tanques · POC-AI',
    arena: 'Arena local · POC-AI',
  };
  let active: Route | undefined;
  let busy = false;

  function routeFromHash(): Route {
    const { hash } = window.location;
    return hash === LAB_HASH ? 'laboratory' : hash === ARENA_HASH ? 'arena' : 'home';
  }

  async function apply(route: Route) {
    const previous = active;
    if (previous) {
      for (const dialog of elements[previous].querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close('cancel');
      if (previous === 'arena') screens.leaveArena();
    }

    active = route;
    for (const [name, element] of Object.entries(elements)) element.hidden = name !== route;
    document.title = titles[route];
    if (previous) elements[route].querySelector('h1')?.focus();
    if (route === 'arena') await screens.enterArena();
    else if (previous && route === 'home') await screens.reloadHome?.();
    else if (previous && route === 'laboratory') await screens.reloadLaboratory?.();
  }

  async function render() {
    if (busy) return;
    busy = true;
    try {
      while (routeFromHash() !== active) {
        const confirm = active === 'arena' ? screens.confirmLeaveArena
          : active === 'laboratory' ? screens.confirmLeaveLaboratory : undefined;
        if (active && confirm && !await confirm()) {
          if (routeFromHash() !== active) window.history.replaceState(window.history.state, '', hashes[active]);
          break;
        }
        const route = routeFromHash();
        if (route !== active) await apply(route);
      }
    } finally {
      busy = false;
    }
  }

  root.replaceChildren(home, laboratory, arena);
  window.addEventListener('hashchange', () => {
    void render();
  });
  void render();
}
