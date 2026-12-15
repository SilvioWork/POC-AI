export const HOME_HASH = '#/';
export const LAB_HASH = '#/laboratorio';

export function mountNavigation(root: HTMLElement, home: HTMLElement, laboratory: HTMLElement) {
  const screens = {
    home: { view: home, title: 'POC-AI' },
    laboratory: { view: laboratory, title: 'Laboratorio de Tanques · POC-AI' },
  };
  let active: keyof typeof screens | undefined;

  function render() {
    const route = window.location.hash === LAB_HASH ? 'laboratory' : 'home';
    const previous = active;
    if (previous && previous !== route) {
      screens[previous].view.querySelector<HTMLDialogElement>('dialog[open]')?.close('cancel');
    }

    home.hidden = route !== 'home';
    laboratory.hidden = route !== 'laboratory';
    document.title = screens[route].title;
    active = route;

    if (previous && previous !== route) screens[route].view.querySelector('h1')?.focus();
  }

  root.replaceChildren(home, laboratory);
  render();
  window.addEventListener('hashchange', render);
}
