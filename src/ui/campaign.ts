import { createField } from '../arena/field.ts';
import { AIM_LIMITS, ARENA_SCENARIO, MAP_NAME, MAX_TURNS, WEAPONS } from '../arena/session.ts';
import { effectiveBarrelAngle, IMPACT } from '../arena/visuals.ts';
import { CAMPAIGN_NODES, campaignNode, type CampaignNodeId } from '../campaign/content.ts';
import {
  commitClear, loadCampaignSave, nodeAvailability, retryClear,
  type CampaignLoad, type CommitOutcome,
} from '../campaign/progress.ts';
import { CampaignSession } from '../campaign/session.ts';
import type { ShotResolution, TankSlot } from '../combat/index.ts';
import { DUNE_VETERAN_LOCKED_FILL, renderDuneVeteranEmblem, renderTankSvg } from '../laboratorio/preview.ts';
import type { LocalSaveRepository } from '../persistence/local-save-repository.ts';
import type { LocalSaveV2 } from '../types/save.ts';
import { setOpenedFromCampaign } from './campaign-origin.ts';
import { CAMPAIGN_HASH, HOME_HASH, LAB_HASH, type CampaignNodeRoute } from './navigation.ts';
import { SAVE_RECOVERY_COPY } from './recovery-copy.ts';

const SIDES = [0, 1] as const;
const FINITE = ['standard', 'mortar'] as const;
const ALL_WEAPONS = [...FINITE, 'basic'] as const;
const MIN_WIDTH = '(min-width: 1024px)';
const STEP_MS = 1000 / 120;
const STATE_LABEL = { locked: 'Bloqueado', available: 'Disponible', completed: 'Completado' } as const;

type Mode = 'loading' | 'recovery' | 'no-profile' | 'map' | 'prep' | 'battle' | 'result' | 'unsaved';

function sideLabel(slot: TankSlot) {
  return slot === 0 ? 'J1' : 'Rival';
}

function namedSide(slot: TankSlot, name: string) {
  return name === sideLabel(slot) ? sideLabel(slot) : `${sideLabel(slot)} · ${name}`;
}

function windText(wind: number): string {
  if (wind === 0) return 'Viento: calma (0)';
  return `Viento: ${wind > 0 ? `+${wind} → derecha` : `−${Math.abs(wind)} ← izquierda`}`;
}

function impactMessage(shot: ShotResolution): string {
  const { end, damage } = shot;
  const cause = end.cause === 'rival-hitbox' ? 'Impacto directo en tanque'
    : end.cause === 'terrain' ? 'Choque con el terreno' : 'Fuera de alcance';
  const hurt = damage.playerId === 'j1' ? 'J1' : 'Rival';
  return `${cause} · ${damage.amount ? `${damage.amount} puntos de daño a ${hurt}` : 'sin daño'}.`;
}

function screenOf(mode: Mode): string | null {
  if (mode === 'no-profile') return 'campaign-no-profile';
  if (mode === 'map') return 'campaign-map';
  if (mode === 'prep') return 'campaign-prep';
  if (mode === 'battle') return 'campaign-battle';
  if (mode === 'result') return 'campaign-result';
  if (mode === 'unsaved') return 'campaign-unsaved';
  return null;
}

export function createCampaign(repository: LocalSaveRepository) {
  const view = document.createElement('main');
  view.className = 'campaign-screen';
  view.innerHTML = `
    <header class="campaign-header">
      <div>
        <p class="campaign-kicker">POC‑AI / CAMPAÑA</p>
        <h1 tabindex="-1">Campaña</h1>
      </div>
      <a class="btn btn-ghost" href="${HOME_HASH}">Volver a Inicio</a>
    </header>
    <section class="campaign-panel campaign-width" data-width hidden aria-labelledby="campaign-width-title">
      <h2 id="campaign-width-title" tabindex="-1">Hace falta más espacio para el campo</h2>
      <p>La Campaña requiere al menos 1024 px de ancho. Amplía la ventana o vuelve al mapa.</p>
      <p data-preserved hidden>El duelo está pausado y se conserva. Podrás continuar al recuperar el ancho.</p>
      <a class="btn btn-ghost" href="${CAMPAIGN_HASH}">Volver al mapa</a>
    </section>
    <section class="campaign-panel" data-recovery hidden aria-labelledby="campaign-recovery-title">
      <h2 id="campaign-recovery-title">Aviso de guardado local</h2>
      <p data-recovery-copy></p>
      <div class="campaign-actions">
        <button class="btn btn-ghost" type="button" data-retry-read>Reintentar lectura</button>
        <a class="btn btn-ghost" href="${HOME_HASH}">Volver a Inicio</a>
      </div>
    </section>
    <section data-profile-gate hidden>
      <h2>Hace falta un perfil</h2>
      <p>La Campaña usa un perfil local guardado. Créalo en el Laboratorio y vuelve al mapa.</p>
      <div class="campaign-actions">
        <a class="btn btn-primary" href="${LAB_HASH}">Crear perfil en el Laboratorio</a>
        <a class="btn btn-ghost" href="${HOME_HASH}">Volver a Inicio</a>
      </div>
    </section>
    <section data-map hidden aria-label="Mapa de la campaña">
      <p class="campaign-kicker">${MAP_NAME}</p>
      <p data-migration role="status" hidden></p>
      <p data-notice role="status" hidden></p>
      <ol class="campaign-nodes">
        ${CAMPAIGN_NODES.map((node) => `
          <li>
            <article class="campaign-panel campaign-node" data-node="${node.id}" data-state="locked">
              <p class="campaign-kicker">${node.mapLabel}</p>
              <h2>${node.label}</h2>
              <p class="node-state"><span class="node-shape" data-shape="locked" aria-hidden="true"></span><span data-state-label>Bloqueado</span></p>
              <p>${node.objective}</p>
              <p>${windText(node.wind)}. Empieza el jugador.</p>
              ${node.rewardDecalId ? `<div class="campaign-reward" data-reward></div>` : ''}
              <a class="btn btn-primary" href="#/campana/${node.id}" hidden>Abrir reto</a>
            </article>
          </li>`).join('')}
      </ol>
      <a class="btn btn-ghost" href="${LAB_HASH}">Ir al Laboratorio</a>
    </section>
    <section data-prep hidden aria-labelledby="campaign-prep-title">
      <p class="campaign-kicker" data-prep-kicker></p>
      <h2 id="campaign-prep-title" tabindex="-1"></h2>
      <p data-prep-objective></p>
      <p data-prep-wind></p>
      <div class="campaign-pilots">
        ${SIDES.map((slot) => `
          <article class="campaign-panel campaign-side" data-side="${slot}">
            <p class="campaign-kicker">${sideLabel(slot)} · ${slot === 0 ? 'LOCAL / IZQUIERDA' : 'RIVAL / DERECHA'}</p>
            <h3 data-pilot="${slot}"></h3>
            <div class="campaign-preview" data-preview="${slot}"></div>
          </article>`).join('')}
      </div>
      <p data-narrow-prep hidden>Amplía la ventana hasta 1024 px para comenzar el reto.</p>
      <button class="btn btn-primary" type="button" data-start>Comenzar</button>
      <a class="btn btn-ghost" href="${CAMPAIGN_HASH}">Volver al mapa</a>
    </section>
    <section class="campaign-match" data-battle hidden aria-label="Reto en Dunas de Ámbar">
      <header class="campaign-hud" aria-label="Marcador">
        ${SIDES.map((slot) => `
          <section class="campaign-panel campaign-side" data-score="${slot}" data-side="${slot}" aria-label="Estado de ${sideLabel(slot)}">
            <h2><span>${sideLabel(slot)}</span> <span data-name></span></h2>
            <p><label for="campaign-health-${slot}">Vida <b data-life></b></label>
              <meter id="campaign-health-${slot}" min="0" max="100" value="100"></meter></p>
            <ul class="campaign-loadout" aria-label="Munición">
              ${FINITE.map((id) => `<li>${WEAPONS[id].name} <b data-ammo="${id}"></b></li>`).join('')}
            </ul>
          </section>
          ${slot === 0 ? `<div class="campaign-panel campaign-weather">
            <p class="campaign-kicker" data-battle-name>${MAP_NAME}</p>
            <p data-wind></p>
            <p data-first></p>
            <p data-turns></p>
          </div>` : ''}`).join('')}
      </header>
      <div class="campaign-stage">
        <canvas width="1000" height="500" role="img" aria-label="Campo de Dunas de Ámbar. J1 a la izquierda, Rival a la derecha."></canvas>
      </div>
      <p class="campaign-announcement" role="status" tabindex="-1" data-status></p>
      <div class="campaign-panel campaign-controls" data-controls>
        <fieldset data-weapons>
          <legend>Arma</legend>
          <div class="campaign-weapons">
            ${ALL_WEAPONS.map((id) => `
              <button type="button" class="btn btn-ghost" data-weapon="${id}" aria-pressed="false" ${id === 'basic' ? 'hidden' : ''}>
                ${WEAPONS[id].name} <b data-stock></b>
              </button>`).join('')}
          </div>
        </fieldset>
        <fieldset class="campaign-aim" data-aim aria-label="Puntería">
          <div class="campaign-dial">
            <label for="campaign-angle">Ángulo</label><span data-value="angle" aria-hidden="true"></span>
            <input id="campaign-angle" type="range" min="${AIM_LIMITS.angle[0]}" max="${AIM_LIMITS.angle[1]}" step="1">
          </div>
          <div class="campaign-dial">
            <label for="campaign-power">Potencia</label><span data-value="power" aria-hidden="true"></span>
            <input id="campaign-power" type="range" min="${AIM_LIMITS.power[0]}" max="${AIM_LIMITS.power[1]}" step="1">
          </div>
          <button type="button" class="btn btn-primary" data-fire>Disparar</button>
        </fieldset>
        <button type="button" class="btn btn-ghost" data-pause>Pausar</button>
        <p class="campaign-hint">Atajos: 1 / 2 eligen arma, ↑ ↓ ángulo, ← → potencia, Espacio dispara, Esc pausa. En el turno de Rival no puedes apuntar.</p>
      </div>
      <section class="campaign-panel campaign-paused" data-paused hidden aria-labelledby="campaign-pause-title">
        <div><h2 id="campaign-pause-title">Reto en pausa</h2><p>El turno y el disparo se conservan.</p></div>
        <button type="button" class="btn btn-primary" data-resume>Continuar</button>
        <a class="btn btn-ghost" href="${CAMPAIGN_HASH}">Volver al mapa</a>
      </section>
    </section>
    <section class="campaign-panel campaign-result" data-result hidden aria-labelledby="campaign-result-title">
      <p class="campaign-kicker">RETO CERRADO</p>
      <h2 id="campaign-result-title" tabindex="-1"></h2>
      <p data-reason></p>
      <p data-objective></p>
      <p data-reward-copy hidden></p>
      <div class="campaign-reward" data-result-emblem hidden></div>
      <div class="campaign-actions">
        <a class="btn btn-primary" data-next href="${CAMPAIGN_HASH}" hidden>Siguiente reto</a>
        <button class="btn btn-ghost" type="button" data-repeat>Repetir reto</button>
        <a class="btn btn-ghost" data-map href="${CAMPAIGN_HASH}">Volver al mapa</a>
        <a class="btn btn-ghost" data-lab href="${LAB_HASH}" hidden>Ir al Laboratorio</a>
        <button class="btn btn-primary" type="button" data-retry-save hidden>Reintentar guardado</button>
        <button class="btn btn-danger" type="button" data-exit-unsaved hidden>Salir sin guardar</button>
      </div>
    </section>
    <dialog aria-labelledby="campaign-leave-title" aria-describedby="campaign-leave-copy">
      <h2 id="campaign-leave-title">¿Abandonar el reto?</h2>
      <p id="campaign-leave-copy">Se perderá esta partida. No se guardará avance ni recompensa.</p>
      <form class="campaign-actions" method="dialog">
        <button class="btn btn-ghost" type="submit" value="cancel" autofocus>Quedarme</button>
        <button class="btn btn-danger" type="submit" value="leave" data-leave-confirm>Abandonar el reto</button>
      </form>
    </dialog>
  `;

  const query = <T extends HTMLElement = HTMLElement>(selector: string) => view.querySelector<T>(selector)!;
  const widthNotice = query('[data-width]');
  const recovery = query('[data-recovery]');
  const profileGate = query('[data-profile-gate]');
  const map = query('[data-map]');
  const prep = query('[data-prep]');
  const battle = query('[data-battle]');
  const resultPane = query('[data-result]');
  const pausePane = query('[data-paused]');
  const controls = query('[data-controls]');
  const status = query('[data-status]');
  const canvas = query<HTMLCanvasElement>('canvas');
  const dialog = query<HTMLDialogElement>('dialog');
  const angle = query<HTMLInputElement>('#campaign-angle');
  const power = query<HTMLInputElement>('#campaign-power');
  const start = query<HTMLButtonElement>('[data-start]');
  const fireButton = query<HTMLButtonElement>('[data-fire]');
  const resumeButton = query<HTMLButtonElement>('[data-resume]');
  const resultTitle = query('#campaign-result-title');
  const weaponButtons = ALL_WEAPONS.map((id) => query<HTMLButtonElement>(`[data-weapon="${id}"]`));
  const wide = window.matchMedia(MIN_WIDTH);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const field = createField(canvas, ARENA_SCENARIO, repaint);
  let canDraw = field.available;
  let mode: Mode = 'loading';
  let confirmed: LocalSaveV2 | null = null;
  let pending: LocalSaveV2 | null = null;
  let migrationNote = '';
  let notice = '';
  let routeNode: CampaignNodeId | null = null;
  let session: CampaignSession | null = null;
  let outcome: CommitOutcome | null = null;
  let objective = false;
  let settled = false;
  let feedback = '';
  let guide: readonly { x: number; y: number }[] = [];
  let elapsed = 0;
  let visualTime = 0;
  let since = 0;
  let frame = 0;
  let timeout = 0;
  let rivalTimer = 0;

  function shownState(current: CampaignSession) {
    return current.phase === 'flight' && current.shot ? current.shot.before : current.state;
  }

  function stopClock() {
    cancelAnimationFrame(frame);
    window.clearTimeout(timeout);
    frame = timeout = 0;
  }

  function stopRival() {
    window.clearTimeout(rivalTimer);
    rivalTimer = 0;
  }

  function clearBattle() {
    stopClock();
    stopRival();
    session = null;
    outcome = null;
    objective = false;
    settled = false;
    feedback = '';
    elapsed = 0;
  }

  function paintMode(next: Mode) {
    mode = next;
    const name = screenOf(next);
    if (name) view.dataset.screen = name;
    else delete view.dataset.screen;
    if (routeNode) view.dataset.node = routeNode;
    else delete view.dataset.node;
  }

  function renderMap() {
    const states = nodeAvailability(confirmed?.campaign.completedNodeIds ?? []);
    const owned = confirmed?.unlocks.ownedDecalIds.includes('dune-veteran') ?? false;
    for (const node of CAMPAIGN_NODES) {
      const card = query(`[data-node="${node.id}"]`);
      const state = states[node.id];
      card.dataset.state = state;
      const shape = card.querySelector<HTMLElement>('[data-shape]');
      const label = card.querySelector('[data-state-label]');
      if (shape) shape.dataset.shape = state;
      if (label) label.textContent = STATE_LABEL[state];
      const link = card.querySelector<HTMLAnchorElement>('a');
      if (link) {
        link.hidden = state === 'locked';
        link.textContent = state === 'completed' ? 'Repetir reto' : 'Abrir reto';
      }
      const reward = card.querySelector<HTMLElement>('[data-reward]');
      if (reward) {
        const fill = owned ? '#F4F1E6' : DUNE_VETERAN_LOCKED_FILL;
        reward.innerHTML = `${renderDuneVeteranEmblem(fill, 'dune-veteran-clip-map')}<p>${owned ? 'Premio conseguido' : 'Premio bloqueado'}: Veterano de las dunas</p>`;
      }
    }
    const migration = query('[data-migration]');
    migration.hidden = migrationNote === '';
    migration.textContent = migrationNote;
    const banner = query('[data-notice]');
    banner.hidden = notice === '';
    banner.textContent = notice;
  }

  function renderPrep() {
    if (!routeNode || !confirmed) return;
    const node = campaignNode(routeNode);
    query('[data-prep-kicker]').textContent = `${node.mapLabel} · ${node.label}`;
    query('#campaign-prep-title').textContent = node.label;
    query('[data-prep-objective]').textContent = node.objective;
    query('[data-prep-wind]').textContent = `${windText(node.wind)}. Empieza J1.`;
    const pilots = [
      { name: confirmed.profile.displayName, tank: confirmed.profile.selectedTank },
      { name: 'Rival', tank: { chassisId: 'bulwark', decalId: 'chevrons', colors: { hull: '#E36A4A', turret: '#F08A70', barrel: '#FFD8CC', treads: '#28313D' } } },
    ] as const;
    for (const slot of SIDES) {
      const pilot = pilots[slot];
      query(`[data-pilot="${slot}"]`).textContent = pilot.name;
      query(`[data-preview="${slot}"]`).innerHTML = renderTankSvg(pilot.tank);
    }
    query('[data-narrow-prep]').hidden = wide.matches;
    start.disabled = !wide.matches;
  }

  function renderScore(slot: TankSlot, current: CampaignSession) {
    const panel = query(`[data-score="${slot}"]`);
    const player = shownState(current).players[slot];
    const name = current.pilots[slot].name;
    panel.querySelector('[data-name]')!.textContent = name === sideLabel(slot) ? '' : name;
    panel.querySelector('[data-life]')!.textContent = `${player.health}/100`;
    panel.querySelector('meter')!.value = player.health;
    for (const id of FINITE) panel.querySelector(`[data-ammo="${id}"]`)!.textContent = `×${player.inventory[id]}`;
  }

  function renderBattle() {
    if (!session) return;
    const { activeSlot, phase, paused, shot, state } = session;
    const shown = shownState(session);
    query('[data-battle-name]').textContent = campaignNode(session.nodeId).label;
    query('[data-wind]').textContent = windText(session.wind);
    query('[data-first]').textContent = 'Empieza J1';
    query('[data-turns]').textContent = `Turnos consumidos: ${session.turns}/${MAX_TURNS}`;
    for (const slot of SIDES) renderScore(slot, session);
    const actor = activeSlot === null ? '' : namedSide(activeSlot, session.pilots[activeSlot].name);
    const announcement = phase === 'result' && !outcome ? 'Comprobando el objetivo…'
      : phase === 'flight' ? `Disparo de ${actor} en vuelo.`
      : phase === 'impact' ? `${actor} · ${feedback}`
      : feedback ? `${feedback} Siguiente turno: ${actor}.` : `Turno de ${actor}.`;
    if (status.textContent !== announcement) status.textContent = announcement;
    controls.hidden = phase === 'result';
    controls.inert = paused;
    pausePane.hidden = !paused || !wide.matches;
    if (activeSlot !== null) {
      const available = session.availableWeapons;
      const chosen = shot ? state.replay.actions.at(-1)?.weaponId : session.weapon;
      for (const [index, id] of ALL_WEAPONS.entries()) {
        const button = weaponButtons[index];
        if (!button) continue;
        button.hidden = id === 'basic' && !available.includes(id) && chosen !== id;
        button.disabled = !session.canAim || !available.includes(id);
        button.setAttribute('aria-pressed', String(chosen === id));
        button.querySelector('[data-stock]')!.textContent = id === 'basic' ? '∞' : `×${shown.players[activeSlot].inventory[id]}`;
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

  function renderResult() {
    if (!session?.state.result || !routeNode || !confirmed) return;
    const result = session.state.result;
    const node = campaignNode(routeNode);
    const winner = result.kind === 'win' && result.winnerId === 'j1';
    resultTitle.textContent = result.kind === 'draw' ? 'Empate' : winner ? `Victoria de J1 · ${session.pilots[0].name}` : 'Victoria de Rival';
    const reason = result.reason === 'knockout' ? 'KO: un tanque se quedó sin vida'
      : result.kind === 'draw' ? 'Límite de turnos con la misma vida' : 'Ventaja de vida al límite de turnos';
    query('[data-reason]').textContent = `${reason} · J1: ${session.state.players[0].health} · Rival: ${session.state.players[1].health} · ${session.turns}/${MAX_TURNS} turnos`;
    const kept = outcome?.status === 'already';
    query('[data-objective]').textContent = `${objective ? 'Objetivo cumplido.' : 'Objetivo no cumplido.'}${kept ? ' El avance se conserva.' : ''}`;
    const reward = query('[data-reward-copy]');
    const emblem = query('[data-result-emblem]');
    const granted = mode === 'result' && outcome?.status === 'saved' && node.rewardDecalId !== null;
    reward.hidden = !granted;
    emblem.hidden = !granted;
    if (granted) {
      reward.textContent = 'Marca concedida: Veterano de las dunas.';
      emblem.innerHTML = renderDuneVeteranEmblem('#F4F1E6', 'dune-veteran-clip-result');
    }
    const next = query<HTMLAnchorElement>('[data-next]');
    const states = nodeAvailability(confirmed.campaign.completedNodeIds);
    const nextId = routeNode === 'dunes-arc' && states['dunes-reckoning'] !== 'locked' ? 'dunes-reckoning' : null;
    next.hidden = mode !== 'result' || !nextId;
    if (nextId) next.href = `#/campana/${nextId}`;
    query('[data-repeat]').hidden = mode !== 'result';
    query('[data-map]').hidden = mode !== 'result';
    query('[data-lab]').hidden = mode !== 'result' || !confirmed.unlocks.ownedDecalIds.includes('dune-veteran');
    query('[data-retry-save]').hidden = mode !== 'unsaved';
    query('[data-exit-unsaved]').hidden = mode !== 'unsaved';
    if (mode === 'unsaved') resultTitle.textContent = 'Resultado sin guardar';
  }

  function render() {
    const narrowBattle = !wide.matches && mode === 'battle';
    widthNotice.hidden = !narrowBattle;
    query('[data-preserved]').hidden = !session?.paused;
    recovery.hidden = mode !== 'recovery';
    profileGate.hidden = mode !== 'no-profile';
    map.hidden = mode !== 'map';
    prep.hidden = mode !== 'prep';
    battle.hidden = mode !== 'battle' || narrowBattle;
    resultPane.hidden = mode !== 'result' && mode !== 'unsaved';
    if (mode === 'map') renderMap();
    if (mode === 'prep') renderPrep();
    if (mode === 'battle' && session && !narrowBattle) renderBattle();
    if (mode === 'result' || mode === 'unsaved') renderResult();
    if (session && mode === 'battle' && !narrowBattle && session.phase === 'aiming' && session.activeSlot === 1 && !session.paused) {
      if (!rivalTimer) scheduleRival();
    } else if (rivalTimer) stopRival();
  }

  function redraw() {
    if (!session || !canDraw || battle.hidden || view.hidden || mode !== 'battle') return;
    const { phase, shot } = session;
    const shown = shownState(session);
    const current = session;
    const pose = (slot: TankSlot) => {
      const aim = current.aimFor(slot);
      return { angle: effectiveBarrelAngle(shown.scenario, aim.angle, aim.weapon), health: shown.players[slot].health };
    };
    field.draw({
      active: session.activeSlot,
      tanks: [pose(0), pose(1)],
      time: visualTime,
      still: reduced.matches,
      guide,
      flight: phase === 'flight' && shot && !reduced.matches
        ? { path: shot.resolution.trajectory, sample: elapsed / STEP_MS, shooter: shot.shooter, elapsed } : undefined,
      impact: phase === 'impact' && shot
        ? { shot: shot.resolution, shooter: shot.shooter, progress: Math.min(1, elapsed / duration()), still: reduced.matches } : undefined,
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

  function duration() {
    if (session?.phase === 'impact') return reduced.matches ? IMPACT.stillDurationMs : IMPACT.durationMs;
    if (session?.shot && !reduced.matches) return (session.shot.resolution.trajectory.length - 1) * STEP_MS;
    return 0;
  }

  function finishPresentation() {
    if (!session?.shot || session.paused) return;
    stopClock();
    feedback = impactMessage(session.shot.resolution);
    session.finishShot();
    elapsed = 0;
    render();
    if (session.phase === 'result') void settle();
    else play();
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
    if (!frame && canDraw && (!reduced.matches || session.shot)) frame = requestAnimationFrame(tick);
  }

  function play() {
    stopClock();
    if (!session || session.paused || session.phase === 'result') return;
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
      if (remaining !== null) timeout = window.setTimeout(advance, remaining + 200);
    } catch {
      finishPresentation();
    }
  }

  function scheduleRival() {
    window.clearTimeout(rivalTimer);
    rivalTimer = window.setTimeout(() => {
      rivalTimer = 0;
      if (!session || view.hidden || !wide.matches || session.paused || session.phase !== 'aiming' || session.activeSlot !== 1) return;
      if (!session.fireScripted()) return;
      elapsed = 0;
      feedback = '';
      render();
      play();
    }, reduced.matches ? 0 : 400);
  }

  async function settle() {
    const current = session;
    const base = confirmed;
    if (!current || current.phase !== 'result' || !base || settled) return;
    settled = true;
    objective = current.objectiveMet;
    const next = await commitClear(repository, base, current.nodeId, objective);
    if (session !== current) return;
    outcome = next;
    if (next.status === 'saved') {
      confirmed = next.save;
      pending = null;
      paintMode('result');
    } else if (next.status === 'unsaved') {
      pending = next.pending;
      paintMode('unsaved');
    } else {
      pending = null;
      paintMode('result');
    }
    render();
    if (!view.hidden && wide.matches) resultTitle.focus();
  }

  function showMap() {
    clearBattle();
    pending = null;
    routeNode = null;
    paintMode('map');
    render();
  }

  function showPrep(nodeId: CampaignNodeId) {
    clearBattle();
    pending = null;
    routeNode = nodeId;
    notice = '';
    paintMode('prep');
    render();
  }

  function showRecovery(reason: 'io' | 'invalid' | 'unsupported-version') {
    clearBattle();
    confirmed = null;
    pending = null;
    query('[data-recovery-copy]').textContent = SAVE_RECOVERY_COPY[reason];
    paintMode('recovery');
    render();
  }

  function showNoProfile() {
    clearBattle();
    confirmed = null;
    pending = null;
    routeNode = null;
    paintMode('no-profile');
    render();
  }

  function applyLoad(loaded: CampaignLoad, requested: CampaignNodeId | null): { nodeId: CampaignNodeRoute | null; rewrite: boolean } {
    migrationNote = '';
    if (loaded.kind === 'empty') {
      showNoProfile();
      return { nodeId: null, rewrite: requested !== null };
    }
    if (loaded.kind === 'unavailable') {
      showRecovery(loaded.reason);
      return { nodeId: requested, rewrite: false };
    }
    confirmed = loaded.save;
    if (loaded.migration === 'failed') {
      migrationNote = 'No se pudo guardar la actualización del guardado. Se reintentará al volver a abrir la Campaña.';
    }
    if (requested && nodeAvailability(confirmed.campaign.completedNodeIds)[requested] === 'locked') {
      notice = 'Ese reto está bloqueado.';
      showMap();
      return { nodeId: null, rewrite: true };
    }
    notice = '';
    if (requested) showPrep(requested);
    else showMap();
    return { nodeId: requested, rewrite: false };
  }

  function askLeave(kind: 'abandon' | 'unsaved'): Promise<boolean> {
    query('#campaign-leave-title').textContent = kind === 'abandon' ? '¿Abandonar el reto?' : '¿Salir sin guardar?';
    query('#campaign-leave-copy').textContent = kind === 'abandon'
      ? 'Se perderá esta partida. No se guardará avance ni recompensa.'
      : 'El resultado de este reto no está guardado. El último guardado confirmado se conserva.';
    query('[data-leave-confirm]').textContent = kind === 'abandon' ? 'Abandonar el reto' : 'Salir sin guardar';
    return new Promise((resolve) => {
      dialog.returnValue = 'cancel';
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'leave'), { once: true });
      dialog.showModal();
    });
  }

  async function confirmDiscard(): Promise<boolean> {
    const inDuel = !!session && session.phase !== 'result';
    const wasPaused = session?.paused ?? false;
    if (inDuel) pause(false);
    const allowed = pending ? await askLeave('unsaved') : inDuel ? await askLeave('abandon') : true;
    if (!allowed && inDuel && session && !wasPaused && wide.matches) resume(false);
    return allowed;
  }

  function begin() {
    if (!confirmed || !routeNode || !wide.matches) return;
    clearBattle();
    session = new CampaignSession(routeNode, {
      name: confirmed.profile.displayName,
      tank: confirmed.profile.selectedTank,
    });
    field.equip([session.pilots[0].tank, session.pilots[1].tank]);
    visualTime = 0;
    paintMode('battle');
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
    if (moveFocus) status.focus();
    play();
  }

  function resize() {
    if (view.hidden) return;
    if (!wide.matches && mode === 'battle') pause(false);
    render();
    if (!wide.matches && mode === 'battle' && !dialog.open) query('#campaign-width-title').focus();
  }

  start.addEventListener('click', begin);
  fireButton.addEventListener('click', (event) => {
    if ((event as MouseEvent).detail < 2) fire();
  });
  query('[data-pause]').addEventListener('click', () => pause());
  resumeButton.addEventListener('click', () => resume());
  query('[data-repeat]').addEventListener('click', () => {
    if (routeNode && mode === 'result') showPrep(routeNode);
  });
  query('[data-retry-save]').addEventListener('click', () => {
    if (!pending) return;
    void retryClear(repository, pending).then((next) => {
      outcome = next;
      if (next.status === 'saved') {
        confirmed = next.save;
        pending = null;
        paintMode('result');
      } else if (next.status === 'unsaved') pending = next.pending;
      render();
    });
  });
  query('[data-exit-unsaved]').addEventListener('click', () => {
    pending = null;
    clearBattle();
    if (window.location.hash !== CAMPAIGN_HASH) window.location.hash = CAMPAIGN_HASH;
    else showMap();
  });
  query('[data-retry-read]').addEventListener('click', () => {
    void loadCampaignSave(repository).then((loaded) => applyLoad(loaded, routeNode));
  });
  for (const [index, id] of ALL_WEAPONS.entries()) {
    weaponButtons[index]?.addEventListener('click', () => {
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
  view.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(`a[href="${LAB_HASH}"]`)) setOpenedFromCampaign(true);
  });
  window.addEventListener('keydown', (event) => {
    if (view.hidden || !session || mode !== 'battle' || !wide.matches || dialog.open || event.defaultPrevented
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
      const weapon = session.availableWeapons.find((weaponId) => WEAPONS[weaponId].key === key);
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
    async enter(nodeId: CampaignNodeRoute | null) {
      routeNode = nodeId;
      const loaded = await loadCampaignSave(repository);
      return applyLoad(loaded, nodeId);
    },
    async follow(nodeId: CampaignNodeRoute | null) {
      if (!confirmed) return { accepted: true as const, nodeId: null };
      if (nodeId && nodeAvailability(confirmed.campaign.completedNodeIds)[nodeId] === 'locked') {
        notice = 'Ese reto está bloqueado.';
        showMap();
        return { accepted: true as const, nodeId: null };
      }
      if (!await confirmDiscard()) return { accepted: false as const };
      pending = null;
      if (nodeId) showPrep(nodeId);
      else showMap();
      return { accepted: true as const, nodeId };
    },
    leave() {
      stopClock();
      stopRival();
      session = null;
      pending = null;
      outcome = null;
      settled = false;
    },
    confirmLeave: confirmDiscard,
  };
}
