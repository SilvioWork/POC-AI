import { CATALOG, TANK_PARTS, normalizeHex, type TankPart } from '../catalog/index.ts';
import {
  SAVE_STATUS_LABEL,
  createLaboratorioController,
  type LaboratorioController,
  type LaboratorioState,
} from '../laboratorio/controller.ts';
import { renderTankSvg } from '../laboratorio/preview.ts';
import { inspectAlias } from '../persistence/alias.ts';
import type { LocalSaveRepository } from '../persistence/local-save-repository.ts';
import { SAVE_RECOVERY_COPY } from './recovery-copy.ts';
import { CAMPAIGN_HASH, HOME_HASH } from './navigation.ts';

const PART_LABEL: Record<TankPart, string> = {
  hull: 'Casco',
  turret: 'Torreta',
  barrel: 'Cañón',
  treads: 'Orugas',
};

function fieldError(id: string): HTMLParagraphElement {
  const error = document.createElement('p');
  error.id = id;
  error.className = 'field-error';
  error.hidden = true;
  return error;
}

function radioChoice(name: string, value: string, title: string, detail = ''): HTMLLabelElement {
  const label = document.createElement('label');
  label.className = 'choice';
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = name;
  input.value = value;
  const copy = document.createElement('span');
  copy.className = 'choice-copy';
  const nameEl = document.createElement('span');
  nameEl.className = 'choice-name';
  nameEl.textContent = title;
  copy.append(nameEl);
  if (detail) {
    const detailEl = document.createElement('span');
    detailEl.className = 'choice-detail';
    detailEl.textContent = detail;
    copy.append(detailEl);
  }
  const chip = document.createElement('span');
  chip.className = 'part-chip';
  chip.hidden = name !== 'part';
  const flag = document.createElement('span');
  flag.className = 'choice-flag';
  label.append(input, copy, chip, flag);
  return label;
}

function markChoice(label: HTMLLabelElement, selected: boolean, locked: boolean) {
  const input = label.querySelector('input');
  const flag = label.querySelector('.choice-flag');
  if (!input || !flag) return;
  input.checked = selected;
  input.disabled = locked;
  flag.textContent = locked ? 'Bloqueado' : selected ? 'Seleccionado' : '';
  flag.classList.toggle('is-locked', locked);
  flag.classList.toggle('is-selected', selected);
}

function ask(dialog: HTMLDialogElement): Promise<string> {
  const result = new Promise<string>((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true });
  });
  dialog.returnValue = '';
  dialog.showModal();
  return result;
}

export function createLaboratory(repository: LocalSaveRepository) {
  const controller: LaboratorioController = createLaboratorioController({ repository });
  const view = document.createElement('main');
  view.className = 'screen lab-screen';

  const loading = document.createElement('p');
  loading.className = 'lede';
  loading.textContent = 'Cargando el laboratorio…';

  const recovery = document.createElement('section');
  recovery.className = 'save-status notice';
  recovery.hidden = true;
  const recoveryTitle = document.createElement('h2');
  recoveryTitle.textContent = 'Aviso de guardado local';
  const recoveryMessage = document.createElement('p');
  recoveryMessage.className = 'save-message';
  const recoveryNote = document.createElement('p');
  recoveryNote.className = 'save-message';
  recoveryNote.textContent = 'No se ha creado un perfil nuevo. Vuelve a Inicio para reintentar la lectura o borrar el guardado.';
  const recoveryLink = document.createElement('a');
  recoveryLink.className = 'btn btn-ghost';
  recoveryLink.href = HOME_HASH;
  recoveryLink.textContent = 'Volver a Inicio';
  recovery.append(recoveryTitle, recoveryMessage, recoveryNote, recoveryLink);

  const editor = document.createElement('div');
  editor.className = 'lab-layout';
  editor.hidden = true;

  const controls = document.createElement('div');
  controls.className = 'lab-controls';

  const aliasLabel = document.createElement('label');
  aliasLabel.htmlFor = 'lab-alias';
  aliasLabel.textContent = 'Alias';
  const aliasInput = document.createElement('input');
  aliasInput.id = 'lab-alias';
  aliasInput.type = 'text';
  aliasInput.autocomplete = 'off';
  aliasInput.spellcheck = false;
  aliasInput.setAttribute('autocapitalize', 'off');
  aliasInput.setAttribute('aria-describedby', 'lab-alias-error');
  const aliasError = fieldError('lab-alias-error');

  const chassisSet = document.createElement('fieldset');
  const chassisLegend = document.createElement('legend');
  chassisLegend.textContent = 'Chasis';
  const chassisList = document.createElement('div');
  chassisList.className = 'choice-list';
  chassisList.setAttribute('role', 'presentation');
  for (const chassis of CATALOG.chassis) {
    chassisList.append(radioChoice('chassis', chassis.id, chassis.label, chassis.description));
  }
  chassisSet.append(chassisLegend, chassisList);

  const partSet = document.createElement('fieldset');
  const partLegend = document.createElement('legend');
  partLegend.textContent = 'Pieza activa';
  const partList = document.createElement('div');
  partList.className = 'part-list';
  for (const part of TANK_PARTS) {
    partList.append(radioChoice('part', part, PART_LABEL[part]));
  }
  partSet.append(partLegend, partList);

  const paletteSet = document.createElement('fieldset');
  const paletteLegend = document.createElement('legend');
  paletteLegend.textContent = 'Paleta';
  const swatchList = document.createElement('div');
  swatchList.className = 'swatch-grid';
  for (const swatch of CATALOG.palette) {
    const label = document.createElement('label');
    label.className = 'swatch';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'swatch';
    input.value = swatch.hex;
    const chip = document.createElement('span');
    chip.className = 'swatch-chip';
    chip.style.backgroundColor = swatch.hex;
    const name = document.createElement('span');
    name.className = 'swatch-name';
    name.textContent = swatch.label;
    const flag = document.createElement('span');
    flag.className = 'choice-flag';
    label.append(input, chip, name, flag);
    swatchList.append(label);
  }
  paletteSet.append(paletteLegend, swatchList);

  const colorLabel = document.createElement('label');
  colorLabel.htmlFor = 'lab-color';
  colorLabel.textContent = 'Color personalizado para Casco';
  const colorInput = document.createElement('input');
  colorInput.id = 'lab-color';
  colorInput.type = 'text';
  colorInput.spellcheck = false;
  colorInput.maxLength = 7;
  colorInput.placeholder = '#RRGGBB';
  colorInput.setAttribute('autocapitalize', 'characters');
  colorInput.setAttribute('aria-describedby', 'lab-color-error');
  const colorError = fieldError('lab-color-error');

  controls.append(
    aliasLabel,
    aliasInput,
    aliasError,
    chassisSet,
    partSet,
    paletteSet,
    colorLabel,
    colorInput,
    colorError,
  );

  const previewColumn = document.createElement('div');
  previewColumn.className = 'lab-preview-column';
  const previewHeading = document.createElement('h2');
  previewHeading.className = 'lab-section-title';
  previewHeading.textContent = 'Previsualización';
  const stage = document.createElement('div');
  stage.className = 'preview-stage';
  stage.dataset.preview = '';
  const caption = document.createElement('p');
  caption.className = 'preview-caption';
  const statusRow = document.createElement('div');
  statusRow.className = 'lab-status-row';
  const resetButton = document.createElement('button');
  resetButton.type = 'button';
  resetButton.className = 'btn btn-ghost';
  resetButton.textContent = 'Restablecer';
  const statusGroup = document.createElement('div');
  statusGroup.className = 'lab-status-group';
  const statusEl = document.createElement('p');
  statusEl.className = 'save-pill';
  statusEl.dataset.saveStatus = 'idle';
  statusEl.setAttribute('role', 'status');
  const retryButton = document.createElement('button');
  retryButton.type = 'button';
  retryButton.className = 'btn btn-ghost';
  retryButton.textContent = 'Reintentar';
  retryButton.hidden = true;
  statusGroup.append(statusEl, retryButton);
  statusRow.append(resetButton, statusGroup);

  const decalSet = document.createElement('fieldset');
  const decalLegend = document.createElement('legend');
  decalLegend.textContent = 'Marcas';
  const decalList = document.createElement('div');
  decalList.className = 'decal-list';
  for (const decal of CATALOG.decals) {
    decalList.append(radioChoice('decal', decal.id, decal.label, decal.description));
  }
  decalList.append(radioChoice('decal', '', 'Sin marca', 'Quita la capa decorativa.'));
  decalSet.append(decalLegend, decalList);
  previewColumn.append(previewHeading, stage, caption, statusRow, decalSet);
  editor.append(controls, previewColumn);

  const header = document.createElement('header');
  header.className = 'lab-header';
  const intro = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = 'Perfil local';
  const title = document.createElement('h1');
  title.className = 'brand lab-title';
  title.tabIndex = -1;
  title.textContent = 'Laboratorio de Tanques';
  const lede = document.createElement('p');
  lede.className = 'lede';
  lede.textContent = 'Equipa el aspecto de tu tanque. Los cambios válidos se guardan solos.';
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = 'Tab avanza, las flechas recorren cada grupo y Enter selecciona.';
  intro.append(eyebrow, title, lede, hint);
  const campaignBack = document.createElement('a');
  campaignBack.className = 'btn btn-ghost';
  campaignBack.href = CAMPAIGN_HASH;
  campaignBack.textContent = 'Volver a la Campaña';
  campaignBack.hidden = true;
  const back = document.createElement('a');
  back.className = 'btn btn-ghost';
  back.href = HOME_HASH;
  back.textContent = 'Volver a Inicio';
  header.append(intro, campaignBack, back);

  const resetDialog = document.createElement('dialog');
  resetDialog.setAttribute('aria-labelledby', 'lab-reset-title');
  resetDialog.setAttribute('aria-describedby', 'lab-reset-description');
  resetDialog.innerHTML = `
    <h2 id="lab-reset-title">¿Restablecer el aspecto?</h2>
    <p id="lab-reset-description">Se recupera el diseño recomendado. El alias y los objetos desbloqueados se conservan.</p>
    <form class="actions" method="dialog">
      <button class="btn btn-ghost" type="submit" value="cancel" autofocus>Cancelar</button>
      <button class="btn btn-primary" type="submit" value="confirm">Sí, restablecer</button>
    </form>
  `;

  const invalidDialog = document.createElement('dialog');
  invalidDialog.dataset.leave = '';
  invalidDialog.setAttribute('aria-labelledby', 'lab-invalid-title');
  invalidDialog.setAttribute('aria-describedby', 'lab-invalid-description');
  invalidDialog.innerHTML = `
    <h2 id="lab-invalid-title">No se puede guardar el borrador</h2>
    <p id="lab-invalid-description">Hay un alias o un color que no es válido. Puedes corregirlo o salir y descartar los cambios. No se escribirá el guardado.</p>
    <form class="actions" method="dialog">
      <button class="btn btn-primary" type="submit" value="correct" autofocus>Corregir</button>
      <button class="btn btn-danger" type="submit" value="discard">Descartar y salir</button>
    </form>
  `;

  const failedDialog = document.createElement('dialog');
  failedDialog.dataset.leave = '';
  failedDialog.setAttribute('aria-labelledby', 'lab-failed-title');
  failedDialog.setAttribute('aria-describedby', 'lab-failed-description');
  failedDialog.innerHTML = `
    <h2 id="lab-failed-title">No se pudo guardar</h2>
    <p id="lab-failed-description">El borrador sigue en el laboratorio. Puedes reintentar o salir sin guardar.</p>
    <form class="actions" method="dialog">
      <button class="btn btn-primary" type="submit" value="retry" autofocus>Reintentar</button>
      <button class="btn btn-danger" type="submit" value="leave">Salir sin guardar</button>
    </form>
  `;

  view.append(header, loading, recovery, editor, resetDialog, invalidDialog, failedDialog);

  function shownError(element: HTMLParagraphElement, message: string | null) {
    element.hidden = !message;
    element.textContent = message ?? '';
  }

  function render(state: LaboratorioState) {
    loading.hidden = state.phase !== 'loading';
    recovery.hidden = state.phase !== 'recovery';
    editor.hidden = state.phase !== 'editor';
    if (state.phase === 'recovery' && state.recoveryReason) {
      recoveryMessage.textContent = SAVE_RECOVERY_COPY[state.recoveryReason];
    }
    if (state.phase !== 'editor') return;

    if (document.activeElement !== aliasInput && aliasInput.value !== state.alias) {
      aliasInput.value = state.alias;
    }
    aliasInput.setAttribute('aria-invalid', state.aliasError ? 'true' : 'false');
    shownError(aliasError, state.aliasError);

    for (const label of chassisList.querySelectorAll<HTMLLabelElement>('.choice')) {
      const input = label.querySelector('input');
      if (!input) continue;
      markChoice(
        label,
        input.value === state.appearance.chassisId,
        !state.unlocks.ownedChassisIds.includes(input.value),
      );
    }

    for (const label of partList.querySelectorAll<HTMLLabelElement>('.choice')) {
      const input = label.querySelector('input');
      const chip = label.querySelector<HTMLElement>('.part-chip');
      if (!input || !chip) continue;
      const part = input.value as TankPart;
      markChoice(label, part === state.activePart, false);
      chip.hidden = false;
      chip.style.backgroundColor = state.appearance.colors[part];
    }

    for (const label of swatchList.querySelectorAll<HTMLLabelElement>('.swatch')) {
      const input = label.querySelector('input');
      const flag = label.querySelector('.choice-flag');
      if (!input || !flag) continue;
      const selected = normalizeHex(input.value) === state.appearance.colors[state.activePart];
      input.checked = selected;
      flag.textContent = selected ? 'Seleccionado' : '';
      flag.classList.toggle('is-selected', selected);
    }

    colorLabel.textContent = `Color personalizado para ${PART_LABEL[state.activePart]}`;
    if (document.activeElement !== colorInput && colorInput.value !== state.customColor) {
      colorInput.value = state.customColor;
    }
    colorInput.setAttribute('aria-invalid', state.colorError ? 'true' : 'false');
    shownError(colorError, state.colorError);

    const chassis = CATALOG.chassis.find((item) => item.id === state.appearance.chassisId);
    const decalName = state.appearance.decalId
      ? CATALOG.decals.find((item) => item.id === state.appearance.decalId)?.label ?? state.appearance.decalId
      : 'Sin marca';
    caption.textContent = `${chassis?.label ?? state.appearance.chassisId}. ${decalName}.`;
    stage.innerHTML = renderTankSvg(state.appearance);
    stage.dataset.chassis = state.appearance.chassisId;
    stage.dataset.decal = state.appearance.decalId ?? '';

    const label = SAVE_STATUS_LABEL[state.status];
    if (statusEl.textContent !== label) statusEl.textContent = label;
    statusEl.dataset.saveStatus = state.status;
    retryButton.hidden = state.status !== 'error';

    for (const choice of decalList.querySelectorAll<HTMLLabelElement>('.choice')) {
      const input = choice.querySelector('input');
      if (!input) continue;
      const locked = input.value !== '' && !state.unlocks.ownedDecalIds.includes(input.value);
      markChoice(choice, input.value === (state.appearance.decalId ?? ''), locked);
    }
  }

  function focusProblem() {
    const state = controller.getState();
    if (state.aliasError) aliasInput.focus();
    else colorInput.focus();
  }

  controller.subscribe(render);

  aliasInput.addEventListener('input', () => controller.setAlias(aliasInput.value));
  aliasInput.addEventListener('blur', () => {
    const inspected = inspectAlias(aliasInput.value);
    if (!inspected.ok) return;
    aliasInput.value = inspected.alias;
    controller.setAlias(inspected.alias);
  });
  colorInput.addEventListener('input', () => controller.setCustomColor(colorInput.value));
  colorInput.addEventListener('blur', () => {
    const normalized = normalizeHex(colorInput.value.trim());
    if (!normalized) return;
    colorInput.value = normalized;
    controller.setCustomColor(normalized);
  });
  editor.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.disabled) return;
    if (target.name === 'chassis') controller.setChassis(target.value);
    if (target.name === 'part' && TANK_PARTS.includes(target.value as TankPart)) {
      controller.setActivePart(target.value as TankPart);
    }
    if (target.name === 'swatch') controller.setPaletteColor(target.value);
    if (target.name === 'decal') controller.setDecal(target.value === '' ? null : target.value);
  });
  editor.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'radio' || target.disabled) return;
    event.preventDefault();
    target.checked = true;
    target.dispatchEvent(new Event('change', { bubbles: true }));
  });
  resetButton.addEventListener('click', () => {
    resetDialog.returnValue = 'cancel';
    resetDialog.showModal();
  });
  resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue === 'confirm') controller.confirmReset();
  });
  retryButton.addEventListener('click', () => {
    void controller.retry();
  });

  let leaving = false;
  async function confirmLeave(): Promise<boolean> {
    if (leaving) return false;
    leaving = true;
    try {
      view.querySelectorAll('dialog[open]:not([data-leave])').forEach((dialog) => {
        if (dialog instanceof HTMLDialogElement) dialog.close('cancel');
      });
      let decision = await controller.attemptLeave();
      if (decision === 'invalid') {
        const choice = await ask(invalidDialog);
        if (choice === 'discard') return true;
        setTimeout(() => focusProblem(), 0);
        return false;
      }
      while (decision === 'failed') {
        const choice = await ask(failedDialog);
        if (choice === 'leave') return true;
        if (choice !== 'retry') return false;
        decision = await controller.attemptLeave();
      }
      return true;
    } finally {
      leaving = false;
    }
  }

  void controller.load();
  return {
    element: view,
    reload: () => controller.load(),
    confirmLeave,
    showCampaignReturn(visible: boolean) {
      campaignBack.hidden = !visible;
    },
  };
}
