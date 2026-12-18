import { openedFromCampaign, setOpenedFromCampaign } from './campaign-origin.ts';

export const HOME_HASH = '#/';
export const LAB_HASH = '#/laboratorio';
export const ARENA_HASH = '#/arena';
export const CAMPAIGN_HASH = '#/campana';

export type CampaignNodeRoute = 'dunes-arc' | 'dunes-reckoning';

export type AppRoute =
  | { name: 'home' }
  | { name: 'laboratory' }
  | { name: 'arena' }
  | { name: 'campaign'; nodeId: CampaignNodeRoute | null };

export type CampaignFollow =
  | { accepted: false }
  | { accepted: true; nodeId: CampaignNodeRoute | null };

export function parseAppHash(hash: string): AppRoute {
  if (hash === LAB_HASH) return { name: 'laboratory' };
  if (hash === ARENA_HASH) return { name: 'arena' };
  if (hash === CAMPAIGN_HASH) return { name: 'campaign', nodeId: null };
  if (hash === '#/campana/dunes-arc') return { name: 'campaign', nodeId: 'dunes-arc' };
  if (hash === '#/campana/dunes-reckoning') return { name: 'campaign', nodeId: 'dunes-reckoning' };
  return { name: 'home' };
}

export function hashForRoute(route: AppRoute): string {
  if (route.name === 'home') return HOME_HASH;
  if (route.name === 'laboratory') return LAB_HASH;
  if (route.name === 'arena') return ARENA_HASH;
  return route.nodeId ? `#/campana/${route.nodeId}` : CAMPAIGN_HASH;
}

function sameRoute(left: AppRoute | undefined, right: AppRoute): boolean {
  if (!left || left.name !== right.name) return false;
  if (left.name === 'campaign' && right.name === 'campaign') return left.nodeId === right.nodeId;
  return true;
}

export interface NavigationHost {
  home: HTMLElement;
  laboratory: HTMLElement;
  arena: HTMLElement;
  campaign: HTMLElement;
  reloadHome?: () => Promise<void>;
  reloadLaboratory?: () => Promise<void>;
  confirmLeaveLaboratory?: () => Promise<boolean>;
  showCampaignReturn: (visible: boolean) => void;
  enterArena: () => Promise<void>;
  leaveArena: () => void;
  confirmLeaveArena: () => Promise<boolean>;
  enterCampaign: (nodeId: CampaignNodeRoute | null) => Promise<{ nodeId: CampaignNodeRoute | null; rewrite: boolean }>;
  followCampaign: (nodeId: CampaignNodeRoute | null) => Promise<CampaignFollow>;
  leaveCampaign: () => void;
  confirmLeaveCampaign: () => Promise<boolean>;
}

export function mountNavigation(root: HTMLElement, screens: NavigationHost) {
  const { home, laboratory, arena, campaign } = screens;
  const elements = { home, laboratory, arena, campaign };
  const titles: Record<AppRoute['name'], string> = {
    home: 'POC-AI',
    laboratory: 'Laboratorio de Tanques · POC-AI',
    arena: 'Arena local · POC-AI',
    campaign: 'Campaña · POC-AI',
  };
  let active: AppRoute | undefined;
  let busy = false;

  function routeFromHash(): AppRoute {
    return parseAppHash(window.location.hash);
  }

  function screenOf(route: AppRoute): HTMLElement {
    return elements[route.name];
  }

  function replaceHash(hash: string) {
    if (window.location.hash !== hash) window.history.replaceState(window.history.state, '', hash);
  }

  async function apply(route: AppRoute) {
    const previous = active;
    if (previous) {
      for (const dialog of screenOf(previous).querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close('cancel');
      if (previous.name === 'arena') screens.leaveArena();
      if (previous.name === 'campaign') screens.leaveCampaign();
    }

    active = route;
    for (const [name, element] of Object.entries(elements)) element.hidden = name !== route.name;
    document.title = titles[route.name];
    if (previous) elements[route.name].querySelector('h1')?.focus();
    if (route.name === 'home' || route.name === 'arena') setOpenedFromCampaign(false);
    if (route.name === 'arena') await screens.enterArena();
    else if (route.name === 'campaign') {
      const shown = await screens.enterCampaign(route.nodeId);
      if (shown.rewrite) {
        replaceHash(hashForRoute({ name: 'campaign', nodeId: shown.nodeId }));
        active = routeFromHash();
      }
    } else if (route.name === 'laboratory') screens.showCampaignReturn(openedFromCampaign());
    if (previous && route.name === 'home') await screens.reloadHome?.();
    else if (previous && route.name === 'laboratory') await screens.reloadLaboratory?.();
  }

  async function render() {
    if (busy) return;
    busy = true;
    try {
      while (!sameRoute(active, routeFromHash())) {
        const next = routeFromHash();
        if (active?.name === 'campaign' && next.name === 'campaign') {
          const followed = await screens.followCampaign(next.nodeId);
          if (!followed.accepted) {
            if (active) replaceHash(hashForRoute(active));
            break;
          }
          replaceHash(hashForRoute({ name: 'campaign', nodeId: followed.nodeId }));
          active = routeFromHash();
          document.title = titles.campaign;
          continue;
        }
        const confirm = active?.name === 'arena' ? screens.confirmLeaveArena
          : active?.name === 'laboratory' ? screens.confirmLeaveLaboratory
          : active?.name === 'campaign' ? screens.confirmLeaveCampaign
          : undefined;
        if (active && confirm && !await confirm()) {
          replaceHash(hashForRoute(active));
          break;
        }
        const route = routeFromHash();
        if (!sameRoute(active, route)) await apply(route);
      }
    } finally {
      busy = false;
    }
  }

  root.replaceChildren(home, laboratory, arena, campaign);
  window.addEventListener('hashchange', () => {
    void render();
  });
  void render();
}
