import type { LocalLoadResult, LocalSaveRepository } from '../persistence/local-save-repository.ts';
import { LAB_HASH } from './navigation.ts';

type UnavailableReason = Extract<LocalLoadResult, { kind: 'unavailable' }>['reason'];

const WARNINGS: Record<UnavailableReason, string> = {
  io: 'No se pudo acceder al guardado local. Puedes reintentar la lectura.',
  invalid: 'El guardado local no es válido. No se ha modificado. Puedes borrarlo para volver a empezar.',
  'unsupported-version': 'Esta versión del juego no reconoce el formato de tu guardado. No se ha modificado. Puedes conservarlo o borrarlo para volver a empezar.',
};

export function createHome(repository: LocalSaveRepository) {
  const view = document.createElement('main');
  view.className = 'screen';
  view.innerHTML = `
    <header>
      <p class="eyebrow">Prototipo · Fase 00</p>
      <h1 class="brand" tabindex="-1">POC-AI</h1>
      <p class="lede">Artillería arcade por turnos. Abre el Laboratorio para ver el estado de la próxima fase.</p>
    </header>
    <a class="btn btn-primary" href="${LAB_HASH}">Entrar al Laboratorio</a>

    <section class="save-status" aria-labelledby="save-title">
      <h2 id="save-title" tabindex="-1">Guardado local</h2>
      <p class="save-message" role="status">Comprobando el guardado local…</p>
      <div class="notice-actions">
        <button class="btn btn-ghost" type="button" data-retry hidden>Reintentar lectura</button>
        <button class="btn btn-danger" type="button" data-delete hidden>Borrar guardado local</button>
      </div>
    </section>

    <footer class="credits">POC-AI · Prototipo de juego · 2026</footer>

    <dialog aria-labelledby="delete-title" aria-describedby="delete-description">
      <h2 id="delete-title">¿Borrar el guardado local?</h2>
      <p id="delete-description">Se eliminará el guardado de POC-AI de este navegador. Esta acción no se puede deshacer.</p>
      <form class="actions" method="dialog">
        <button class="btn btn-ghost" type="submit" value="cancel" autofocus>Cancelar</button>
        <button class="btn btn-danger" type="submit" value="delete">Sí, borrar el guardado</button>
      </form>
    </dialog>
  `;

  const section = view.querySelector<HTMLElement>('.save-status')!;
  const heading = view.querySelector<HTMLElement>('#save-title')!;
  const message = view.querySelector<HTMLElement>('.save-message')!;
  const retry = view.querySelector<HTMLButtonElement>('[data-retry]')!;
  const remove = view.querySelector<HTMLButtonElement>('[data-delete]')!;
  const dialog = view.querySelector<HTMLDialogElement>('dialog')!;
  let busy = false;

  function setBusy(value: boolean) {
    busy = value;
    for (const button of [retry, remove]) {
      if (value) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    }
  }

  function present(result: LocalLoadResult, focusFrom?: HTMLButtonElement, afterClear = false) {
    const invalid = result.kind === 'unavailable';
    const moveFocus = !view.hidden && document.activeElement === focusFrom;
    section.classList.toggle('notice', invalid);
    heading.textContent = invalid ? 'Aviso de guardado local' : 'Guardado local';
    retry.hidden = !(invalid && result.reason === 'io');
    remove.hidden = !(invalid && result.reason !== 'io');
    message.textContent = invalid
      ? WARNINGS[result.reason]
      : result.kind === 'ready'
        ? 'Guardado local disponible.'
        : afterClear ? 'Guardado borrado. No hay un perfil guardado.' : 'No hay un perfil guardado en este navegador.';
    if (moveFocus && focusFrom?.hidden) heading.focus();
  }

  async function read(focusFrom?: HTMLButtonElement, afterClear = false) {
    setBusy(true);
    message.textContent = 'Comprobando el guardado local…';
    let result: LocalLoadResult;
    try {
      result = await repository.load();
    } catch {
      result = { kind: 'unavailable', reason: 'io' };
    }
    setBusy(false);
    present(result, focusFrom, afterClear);
  }

  retry.addEventListener('click', () => {
    if (!busy && !retry.hidden) void read(retry);
  });
  remove.addEventListener('click', () => {
    if (busy || remove.hidden) return;
    dialog.returnValue = 'cancel';
    dialog.showModal();
  });
  dialog.addEventListener('close', async () => {
    if (dialog.returnValue !== 'delete' || busy) return;
    setBusy(true);
    message.textContent = 'Borrando el guardado local…';
    try {
      await repository.clear();
    } catch {
      message.textContent = 'No se pudo borrar el guardado local. No se ha modificado. Puedes intentarlo de nuevo.';
      setBusy(false);
      return;
    }
    await read(remove, true);
  });

  void read();
  return view;
}
