import { createField } from '../arena/field.ts';
import {
  AIM_LIMITS, ARENA_SCENARIO, loadPilots, MAP_NAME, MAX_TURNS, newArena, WEAPONS,
} from '../arena/session.ts';
import type { ArenaSession } from '../arena/session.ts';
import { effectiveBarrelAngle, IMPACT } from '../arena/visuals.ts';
import type { Point, ShotResolution, TankSlot, WeaponId } from '../combat/index.ts';
import { renderTankSvg } from '../laboratorio/preview.ts';
import type { LocalSaveRepository } from '../persistence/local-save-repository.ts';
import { HOME_HASH } from './navigation.ts';

const SIDES = [0, 1] as const;
const FINITE = ['standard', 'mortar'] as const;
const ALL_WEAPONS = [...FINITE, 'basic'] as const;
const MIN_WIDTH = '(min-width: 1024px)';
const STEP_MS = 1000 / 120;
const sideLabel = (slot: TankSlot) => `J${slot + 1}`;

function shownState({ phase, shot, state }: ArenaSession) {
  return phase === 'flight' && shot ? shot.before : state;
}

function icon(id: WeaponId) {
  return `<span class="arena-weapon-icon" aria-hidden="true">${WEAPONS[id].icon}</span>`;
}

function aimControl(id: keyof typeof AIM_LIMITS, label: string) {
  const [min, max] = AIM_LIMITS[id];
  return `<div class="arena-dial">
    <label for="arena-${id}">${label}</label><span data-value="${id}" aria-hidden="true"></span>
    <input id="arena-${id}" type="range" min="${min}" max="${max}" step="1">
  </div>`;
}

function impactMessage(shot: ShotResolution): string {
  const { end, damage } = shot;
  const cause = end.cause === 'rival-hitbox' ? 'Impacto directo en tanque'
    : end.cause === 'terrain' ? 'Choque con el terreno' : 'Fuera de alcance';
  return `${cause} · ${damage.amount ? `${damage.amount} puntos de daño a ${damage.playerId.toUpperCase()}` : 'sin daño'}.`;
}

export function createArena(repository: LocalSaveRepository) {
  const view = document.createElement('main');
  view.className = 'arena-screen';
  view.innerHTML = `
    <header class="arena-header">
      <div><p class="arena-kicker">POC‑AI / DUELO LOCAL</p><h1 tabindex="-1">Arena local</h1></div>
      <a class="btn btn-ghost" href="${HOME_HASH}">Volver a Inicio</a>
    </header>
    <section class="arena-panel arena-width" data-width hidden aria-labelledby="arena-width-title">
      <h2 id="arena-width-title" tabindex="-1">Hace falta más espacio para el campo</h2>
      <p>La Arena requiere al menos 1024 px de ancho. Amplía la ventana o vuelve a Inicio.</p>
      <p data-preserved hidden>El duelo está pausado y se conserva. Podrás continuar al recuperar el ancho.</p>
    </section>
    <section class="arena-prep" data-prep aria-labelledby="arena-map">
      <div class="arena-intro">
        <p class="arena-kicker">ESCENARIO 01 · 2 JUGADORES</p>
        <h2 id="arena-map">${MAP_NAME}</h2>
        <p>Dos tanques, un dispositivo. Ajusta el arco y turna el control.</p>
      </div>
      <p class="arena-warning" data-profile role="status">Comprobando el perfil local…</p>
      <div class="arena-pilots">
        ${SIDES.map((slot) => `
          <article class="arena-panel arena-side" data-side="${slot}">
            <p class="arena-kicker">${sideLabel(slot)} · ${slot === 0 ? 'LOCAL / IZQUIERDA' : 'INVITADO / DERECHA'}</p>
            <h3 data-pilot="${slot}"></h3>
            <div class="arena-preview" data-preview="${slot}"></div>
            <ul class="arena-loadout" aria-label="Armamento inicial">
              ${FINITE.map((id) => `<li>${icon(id)} ${WEAPONS[id].name} <b>×${ARENA_SCENARIO.weapons[id].ammo}</b></li>`).join('')}
            </ul>
          </article>`).join('')}
      </div>
      <button class="btn btn-primary" type="button" data-start disabled>Comenzar</button>
    </section>
    <section class="arena-match" data-match hidden aria-label="Duelo en Dunas de Ámbar">
      <header class="arena-hud" aria-label="Marcador">
        ${SIDES.map((slot) => `
          <section class="arena-panel arena-side arena-score" data-score="${slot}" data-side="${slot}" aria-label="Estado de ${sideLabel(slot)}">
            <h2><span>${sideLabel(slot)}</span> <span data-name></span></h2>
            <p><label for="arena-health-${slot}">Vida <b data-life></b></label><meter id="arena-health-${slot}" min="0" max="100" value="100"></meter></p>
            <ul class="arena-loadout" aria-label="Munición">
              ${FINITE.map((id) => `<li>${icon(id)} ${WEAPONS[id].name} <b data-ammo="${id}"></b></li>`).join('')}
            </ul>
          </section>
          ${slot === 0 ? `<div class="arena-panel arena-weather">
            <p class="arena-kicker">${MAP_NAME}</p>
            <p data-wind></p>
            <p data-first></p>
            <p data-turns></p>
          </div>` : ''}
        `).join('')}
      </header>
      <div class="arena-stage">
        <canvas width="1000" height="500" role="img" aria-label="Campo de Dunas de Ámbar. J1 a la izquierda, J2 a la derecha; los contornos punteados indican las zonas de impacto."></canvas>
      </div>
      <p class="arena-announcement" role="status" tabindex="-1" data-status></p>
      <div class="arena-panel arena-controls" data-controls>
        <fieldset data-weapons>
          <legend>Arma</legend>
          <div class="arena-weapons">
            ${ALL_WEAPONS.map((id) => `
              <button type="button" class="btn btn-ghost" data-weapon="${id}" aria-pressed="false" ${id === 'basic' ? 'hidden' : ''}>
                ${icon(id)} ${WEAPONS[id].name} <b data-stock></b>
              </button>`).join('')}
          </div>
        </fieldset>
        <fieldset class="arena-aim" data-aim aria-label="Puntería">
          ${aimControl('angle', 'Ángulo')}
          ${aimControl('power', 'Potencia')}
          <button type="button" class="btn btn-primary" data-fire>Disparar</button>
        </fieldset>
        <button type="button" class="btn btn-ghost" data-pause>Pausar</button>
        <p class="arena-hint">Atajos: 1 / 2 eligen arma, ↑ ↓ ángulo, ← → potencia, Espacio dispara, Esc pausa.</p>
      </div>
      <section class="arena-panel arena-result" data-result hidden aria-labelledby="arena-result-title">
        <div><p class="arena-kicker">DUELO CERRADO</p><h2 id="arena-result-title" tabindex="-1"></h2><p data-reason></p></div>
        <button type="button" class="btn btn-primary" data-rematch>Revancha</button>
        <a class="btn btn-ghost" href="${HOME_HASH}">Volver a Inicio</a>
      </section>
    </section>
    <section class="arena-panel arena-paused" data-paused hidden aria-labelledby="arena-pause-title">
      <div><h2 id="arena-pause-title">Duelo en pausa</h2><p>El turno y el disparo se conservan.</p></div>
      <button type="button" class="btn btn-primary" data-resume>Continuar</button>
      <a class="btn btn-ghost" href="${HOME_HASH}">Salir a Inicio</a>
    </section>
    <dialog aria-labelledby="arena-leave-title" aria-describedby="arena-leave-copy">
      <h2 id="arena-leave-title">¿Salir del duelo?</h2>
      <p id="arena-leave-copy">Se perderá esta partida. El perfil del Laboratorio no se modifica.</p>
      <form class="actions" method="dialog">
        <button class="btn btn-ghost" type="submit" value="cancel" autofocus>Quedarme</button>
        <button class="btn btn-danger" type="submit" value="leave">Salir del duelo</button>
      </form>
    </dialog>
  `;

  const query = <T extends HTMLElement = HTMLElement>(selector: string) => view.querySelector<T>(selector)!;
  const widthNotice = query('[data-width]');
  const match = query('[data-match]');
  const controls = query('[data-controls]');
  const status = query('[data-status]');
  const canvas = query<HTMLCanvasElement>('canvas');
  const pausePane = query('[data-paused]');
  const resultPane = query('[data-result]');
  const resultTitle = query('#arena-result-title');
  const start = query<HTMLButtonElement>('[data-start]');
  const fireButton = query<HTMLButtonElement>('[data-fire]');
  const resumeButton = query<HTMLButtonElement>('[data-resume]');
  const dialog = query<HTMLDialogElement>('dialog');
  const angle = query<HTMLInputElement>('#arena-angle');
  const power = query<HTMLInputElement>('#arena-power');
  const weaponButtons = ALL_WEAPONS.map((id) => query<HTMLButtonElement>(`[data-weapon="${id}"]`));
  const wide = window.matchMedia(MIN_WIDTH);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const field = createField(canvas, ARENA_SCENARIO, repaint);
  let canDraw = field.available;
  let loaded: Awaited<ReturnType<typeof loadPilots>> | null = null;
  let session: ArenaSession | null = null;
  let feedback = '';
  let guide: readonly Point[] = [];
  let elapsed = 0;
  let visualTime = 0;
  let since = 0;
  let frame = 0;
  let timeout = 0;

  function redraw() {
    if (!session || !canDraw || match.hidden || view.hidden) return;
    const { phase, shot } = session;
    const shown = shownState(session);
    const { matches: still } = reduced;
    const current = session;
    const pose = (slot: TankSlot) => {
      const { angle, weapon } = current.aimFor(slot);
      return { angle: effectiveBarrelAngle(shown.scenario, angle, weapon), health: shown.players[slot].health };
    };
    field.draw({
      active: session.activeSlot,
      tanks: [pose(0), pose(1)],
      time: visualTime,
      still,
      guide,
      flight: phase === 'flight' && shot && !still
        ? { path: shot.resolution.trajectory, sample: elapsed / STEP_MS, shooter: shot.shooter, elapsed } : undefined,
      impact: phase === 'impact' && shot
        ? { shot: shot.resolution, shooter: shot.shooter, progress: Math.min(1, elapsed / duration()), still } : undefined,
    });
  }

  function repaint() {
    try {
      redraw();
    } catch {
      canDraw = false;
      if (session?.shot && !session.paused) finishPresentation();
    }
  }

  function windText(wind: number): string {
    if (wind === 0) return 'Viento: calma (0)';
    return `Viento: ${wind > 0 ? `+${wind} → derecha` : `−${Math.abs(wind)} ← izquierda`}`;
  }

  function renderScore(slot: TankSlot, shown: ArenaSession['state']) {
    const panel = query(`[data-score="${slot}"]`);
    const player = shown.players[slot];
    panel.querySelector('[data-name]')!.textContent = session!.pilots[slot].name;
    panel.querySelector('[data-life]')!.textContent = `${player.health}/100`;
    panel.querySelector('meter')!.value = player.health;
    for (const id of FINITE) panel.querySelector(`[data-ammo="${id}"]`)!.textContent = `×${player.inventory[id]}`;
  }

  function render() {
    const narrow = !wide.matches;
    widthNotice.hidden = !narrow;
    query('[data-preserved]').hidden = !session?.paused;
    query('[data-prep]').hidden = narrow || session !== null;
    match.hidden = narrow || session === null;
    pausePane.hidden = narrow || !session?.paused;
    if (!session) return;

    const { activeSlot, phase, paused, shot, state } = session;
    const shown = shownState(session);
    query('[data-wind]').textContent = windText(session.wind);
    query('[data-first]').textContent = `Empieza ${sideLabel(session.firstSlot)} · ${session.pilots[session.firstSlot].name}`;
    query('[data-turns]').textContent = `Turnos consumidos: ${session.turns}/${MAX_TURNS}`;
    for (const slot of SIDES) renderScore(slot, shown);
    const actor = activeSlot === null ? '' : `${sideLabel(activeSlot)} · ${session.pilots[activeSlot].name}`;
    const announcement = phase === 'flight' ? `Disparo de ${actor} en vuelo.`
      : phase === 'impact' ? `${actor} · ${feedback}`
      : phase === 'result' ? `${feedback} Duelo finalizado.`
      : feedback ? `${feedback} Siguiente turno: ${actor}.` : `Turno de ${actor}.`;
    if (status.textContent !== announcement) status.textContent = announcement;

    controls.hidden = phase === 'result';
    controls.inert = paused;
    resultPane.hidden = phase !== 'result';
    if (phase === 'result' && state.result) {
      const { result } = state;
      const winner = result.winnerId === 'j1' ? 0 : 1;
      resultTitle.textContent = result.kind === 'draw' ? 'Empate'
        : `Victoria de ${sideLabel(winner)} · ${session.pilots[winner].name}`;
      const reason = result.reason === 'knockout' ? 'KO: el rival se quedó sin vida'
        : result.kind === 'draw' ? 'Límite de turnos con la misma vida' : 'Ventaja de vida al límite de turnos';
      query('[data-reason]').textContent = `${reason} · J1: ${state.players[0].health} · J2: ${state.players[1].health} · ${session.turns}/${MAX_TURNS} turnos`;
    }
    if (activeSlot !== null) {
      const available = session.availableWeapons;
      const chosen = shot ? state.replay.actions.at(-1)?.weaponId : session.weapon;
      for (const [i, id] of ALL_WEAPONS.entries()) {
        const button = weaponButtons[i];
        button.hidden = id === 'basic' && !available.includes(id) && chosen !== id;
        button.disabled = !session.canAim || !available.includes(id);
        button.setAttribute('aria-pressed', String(chosen === id));
        button.querySelector('[data-stock]')!.textContent =
          id === 'basic' ? '∞' : `×${shown.players[activeSlot].inventory[id]}`;
      }
      angle.valueAsNumber = session.aim.angle;
      power.valueAsNumber = session.aim.power;
      angle.setAttribute('aria-valuetext', `${session.aim.angle} grados`);
      query('[data-value="angle"]').textContent = `${angle.value}°`;
      query('[data-value="power"]').textContent = power.value;
    }
    query<HTMLFieldSetElement>('[data-aim]').disabled = !session.canAim;
    guide = session.guide();
    repaint();
  }

  function duration() {
    if (session?.phase === 'impact') return reduced.matches ? IMPACT.stillDurationMs : IMPACT.durationMs;
    if (session?.shot && !reduced.matches) return (session.shot.resolution.trajectory.length - 1) * STEP_MS;
    return 0;
  }

  function stopClock() {
    cancelAnimationFrame(frame);
    window.clearTimeout(timeout);
    frame = timeout = 0;
  }

  function finishPresentation() {
    if (!session?.shot || session.paused) return;
    stopClock();
    feedback = impactMessage(session.shot.resolution);
    session.finishShot();
    elapsed = 0;
    render();
    if (session.phase === 'result' && wide.matches) resultTitle.focus();
    play();
  }

  function advance() {
    if (!session?.shot || session.paused) return;
    if (session.phase === 'impact') {
      finishPresentation();
      return;
    }
    stopClock();
    feedback = impactMessage(session.shot.resolution);
    session.showImpact();
    elapsed = 0;
    render();
    play();
  }

  function tick(now: number) {
    frame = 0;
    if (!session || session.paused || view.hidden) return;
    const delta = Math.max(0, now - since);
    since = now;
    if (!reduced.matches) visualTime += delta;
    if (session.shot) {
      elapsed += delta;
      if (elapsed >= duration()) {
        advance();
        return;
      }
    }
    if (!reduced.matches) repaint();
    if (!frame && canDraw && (!reduced.matches || session?.shot)) frame = requestAnimationFrame(tick);
  }

  function play() {
    stopClock();
    if (!session || session.paused) return;
    if (!canDraw) {
      finishPresentation();
      return;
    }
    const remaining = session.shot ? duration() - elapsed : null;
    if (remaining !== null && remaining <= 0) {
      advance();
      return;
    }
    if (remaining === null && reduced.matches) return;
    since = performance.now();
    try {
      frame = requestAnimationFrame(tick);
      // Si el navegador no entrega frames, se presenta el resultado ya resuelto.
      if (remaining !== null) timeout = window.setTimeout(advance, remaining + 200);
    } catch {
      finishPresentation();
    }
  }

  function begin(next: ArenaSession) {
    stopClock();
    session = next;
    elapsed = 0;
    visualTime = 0;
    feedback = '';
    field.equip([next.pilots[0].tank, next.pilots[1].tank]);
    render();
    status.focus();
    play();
  }

  function fire() {
    if (!wide.matches || !session?.fire()) return;
    elapsed = 0;
    feedback = '';
    render();
    if (session.phase !== 'result') status.focus();
    play();
  }

  function pause(moveFocus = true) {
    if (!session || session.paused || session.phase === 'result') return;
    stopClock();
    session.pause();
    render();
    if (moveFocus) resumeButton.focus();
  }

  function resume(moveFocus = true) {
    if (!wide.matches || !session?.paused) return;
    session.resume();
    render();
    if (moveFocus) (session.phase === 'result' ? resultTitle : status).focus();
    play();
  }

  function resize() {
    if (view.hidden) return;
    if (!wide.matches) pause(false);
    render();
    if (!wide.matches && !dialog.open) query('#arena-width-title').focus();
    else if (session?.paused && !dialog.open) resumeButton.focus();
  }

  start.addEventListener('click', () => {
    if (loaded && !session && wide.matches) begin(newArena(loaded.pilots));
  });
  query('[data-rematch]').addEventListener('click', () => {
    const next = wide.matches ? session?.rematch() : null;
    if (next) begin(next);
  });
  fireButton.addEventListener('click', (event) => {
    if ((event as MouseEvent).detail < 2) fire();
  });
  query('[data-pause]').addEventListener('click', () => pause());
  resumeButton.addEventListener('click', () => resume());
  for (const [i, id] of ALL_WEAPONS.entries()) {
    weaponButtons[i].addEventListener('click', () => {
      session?.selectWeapon(id);
      render();
    });
  }
  for (const [input, id] of [[angle, 'angle'], [power, 'power']] as const) {
    input.addEventListener('input', () => {
      session?.setAim(id, input.valueAsNumber);
      render();
    });
  }

  window.addEventListener('keydown', (event) => {
    if (view.hidden || !session || !wide.matches || dialog.open || event.defaultPrevented
      || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const target = event.target instanceof Element ? event.target : null;
    const { key } = event;
    const native = target?.closest('input, select, textarea, [contenteditable], [role="slider"]');
    if (native && (key !== 'Escape' || !native.matches('input[type="range"]'))) return;
    if (event.repeat && (key === ' ' || key === 'Enter' || key === 'Escape')) {
      event.preventDefault();
      return;
    }
    if (key === 'Escape' && session.phase !== 'result') {
      event.preventDefault();
      if (session.paused) resume();
      else pause();
      return;
    }
    if (!session.canAim) return;
    if (key === ' ') {
      if (!target?.closest('button, a[href], summary, [role="button"]')) {
        event.preventDefault();
        fire();
      }
    } else if (key === '1' || key === '2') {
      const weapon = session.availableWeapons.find((id) => WEAPONS[id].key === key);
      if (weapon) {
        event.preventDefault();
        session.selectWeapon(weapon);
        render();
      }
    } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      event.preventDefault();
      const part = key === 'ArrowUp' || key === 'ArrowDown' ? 'angle' : 'power';
      session.setAim(part, session.aim[part] + (key === 'ArrowUp' || key === 'ArrowRight' ? 1 : -1));
      render();
    }
  });
  wide.addEventListener('change', resize);
  reduced.addEventListener('change', () => {
    if (view.hidden) return;
    repaint();
    play();
  });
  new ResizeObserver(repaint).observe(canvas);

  return {
    element: view,
    async enter() {
      render();
      start.disabled = true;
      loaded = await loadPilots(repository);
      for (const slot of SIDES) {
        const { name, tank } = loaded.pilots[slot];
        query(`[data-pilot="${slot}"]`).textContent = name;
        query(`[data-preview="${slot}"]`).innerHTML = renderTankSvg(tank);
      }
      const notice = query('[data-profile]');
      notice.hidden = !loaded.readFailed;
      notice.textContent = loaded.readFailed ? 'No se pudo leer el perfil. Se usa el tanque recomendado para J1.' : '';
      start.disabled = false;
    },
    leave() {
      stopClock();
      session = null;
      loaded = null;
      query('[data-profile]').hidden = false;
      query('[data-profile]').textContent = 'Comprobando el perfil local…';
    },
    async confirmLeave() {
      if (!session || session.phase === 'result') return true;
      const wasPaused = session.paused;
      const trigger = document.activeElement;
      pause(false);
      const allowed = await new Promise<boolean>((resolve) => {
        dialog.returnValue = 'cancel';
        dialog.addEventListener('close', () => resolve(dialog.returnValue === 'leave'), { once: true });
        dialog.showModal();
      });
      if (!allowed) {
        if (!wasPaused && wide.matches) resume(false);
        if (trigger instanceof HTMLElement && trigger !== document.body && trigger.getClientRects().length) trigger.focus();
        else resize();
      }
      return allowed;
    },
  };
}
