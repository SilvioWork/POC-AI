export const HOME_HASH = '#/';
export const LAB_HASH = '#/laboratorio';

type Route = 'home' | 'laboratory';

export interface NavigationHost {
  home: HTMLElement;
  laboratory: HTMLElement;
  reloadHome?: () => Promise<void>;
  reloadLaboratory?: () => Promise<void>;
  confirmLeaveLaboratory?: () => Promise<boolean>;
}

export function mountNavigation(root: HTMLElement, screens: NavigationHost) {
  const { home, laboratory } = screens;
  const titles: Record<Route, string> = {
    home: 'POC-AI',
    laboratory: 'Laboratorio de Tanques · POC-AI',
  };
  let active: Route | undefined;
  let busy = false;

  function routeFromHash(): Route {
    return window.location.hash === LAB_HASH ? 'laboratory' : 'home';
  }

  async function apply(route: Route) {
    const previous = active;
    if (previous && previous !== route) {
      const leaving = previous === 'home' ? home : laboratory;
      leaving.querySelectorAll('dialog[open]').forEach((dialog) => {
        if (dialog instanceof HTMLDialogElement) dialog.close('cancel');
      });
    }

    home.hidden = route !== 'home';
    laboratory.hidden = route !== 'laboratory';
    document.title = titles[route];
    if (route === 'home' && previous === 'laboratory') await screens.reloadHome?.();
    if (route === 'laboratory' && previous === 'home') await screens.reloadLaboratory?.();
    active = route;
    if (previous && previous !== route) {
      (route === 'home' ? home : laboratory).querySelector('h1')?.focus();
    }
  }

  async function render() {
    if (busy) return;
    busy = true;
    try {
      const route = routeFromHash();
      if (route === active) return;
      if (active === 'laboratory' && route === 'home' && screens.confirmLeaveLaboratory) {
        const allowed = await screens.confirmLeaveLaboratory();
        if (!allowed) {
          if (window.location.hash !== LAB_HASH) window.location.hash = LAB_HASH;
          return;
        }
      }
      if (routeFromHash() !== route) return;
      await apply(route);
    } finally {
      busy = false;
    }
  }

  root.replaceChildren(home, laboratory);
  window.addEventListener('hashchange', () => {
    void render();
  });
  void render();
}
