import { HOME_HASH } from './navigation.ts';

export function createLaboratoryPlaceholder() {
  const view = document.createElement('main');
  view.className = 'screen';
  view.innerHTML = `
    <header>
      <p class="eyebrow">Próximamente</p>
      <h1 class="brand" tabindex="-1">Laboratorio de Tanques</h1>
      <p class="lede">El Laboratorio de Tanques llega en la fase 01.</p>
    </header>
    <a class="btn btn-ghost" href="${HOME_HASH}">Volver a Inicio</a>
  `;
  return view;
}
