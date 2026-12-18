import { DEFAULT_TANK, INITIAL_UNLOCKS, TANK_PARTS, normalizeHex, type TankPart } from '../catalog/index.ts';
import { aliasErrorMessage, inspectAlias } from '../persistence/alias.ts';
import type { LocalSaveRepository } from '../persistence/local-save-repository.ts';
import type { CosmeticUnlocks, LocalSaveV2, TankAppearance } from '../types/save.ts';

export type LaboratorioPhase = 'loading' | 'recovery' | 'editor';
export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';
export type LeaveDecision = 'leave' | 'invalid' | 'failed';
export type RecoveryReason = 'io' | 'invalid' | 'unsupported-version';

export const SAVE_STATUS_LABEL: Record<SaveStatus, string> = {
  idle: '',
  dirty: 'Cambios sin guardar',
  saving: 'Guardando',
  saved: 'Guardado',
  error: 'No se pudo guardar',
};

const COLOR_ERROR = 'El color debe ser un hexadecimal de seis dígitos con almohadilla, por ejemplo #2D7FF9.';

export interface LaboratorioState {
  phase: LaboratorioPhase;
  recoveryReason: RecoveryReason | null;
  alias: string;
  aliasError: string | null;
  appearance: TankAppearance;
  activePart: TankPart;
  customColor: string;
  colorError: string | null;
  status: SaveStatus;
  unlocks: CosmeticUnlocks;
  profileId: string | null;
}

export interface TimerHandle {
  cancel(): void;
}

export interface LaboratorioControllerDeps {
  repository: LocalSaveRepository;
  schedule?: (fn: () => void, ms: number) => TimerHandle;
  createId?: () => string;
  debounceMs?: number;
}

interface SaveJob {
  snapshot: LocalSaveV2;
  settle: () => void;
}

function sameAppearance(left: TankAppearance, right: TankAppearance): boolean {
  return left.chassisId === right.chassisId
    && left.decalId === right.decalId
    && TANK_PARTS.every((part) => left.colors[part] === right.colors[part]);
}

function cloneAppearance(appearance: TankAppearance): TankAppearance {
  return {
    chassisId: appearance.chassisId,
    decalId: appearance.decalId,
    colors: { ...appearance.colors },
  };
}

function defaultSchedule(fn: () => void, ms: number): TimerHandle {
  const id = setTimeout(fn, ms);
  return { cancel: () => clearTimeout(id) };
}

export function createLaboratorioController(deps: LaboratorioControllerDeps) {
  const schedule = deps.schedule ?? defaultSchedule;
  const createId = deps.createId ?? (() => globalThis.crypto.randomUUID());
  const debounceMs = deps.debounceMs ?? 300;
  const listeners = new Set<(state: LaboratorioState) => void>();

  let phase: LaboratorioPhase = 'loading';
  let recoveryReason: RecoveryReason | null = null;
  let alias = '';
  let appearance = cloneAppearance(DEFAULT_TANK);
  let activePart: TankPart = 'hull';
  let customColor = appearance.colors.hull;
  let colorError: string | null = null;
  let status: SaveStatus = 'idle';
  let failed = false;
  let unlocks: CosmeticUnlocks = structuredClone(INITIAL_UNLOCKS);
  let profileId: string | null = null;
  let confirmed: LocalSaveV2 | null = null;
  let timer: TimerHandle | null = null;
  let pending: SaveJob | null = null;
  let draining: Promise<void> | null = null;
  let idle: Promise<void> = Promise.resolve();
  let loadToken = 0;

  function hasUnsaved(): boolean {
    if (colorError) return true;
    const inspected = inspectAlias(alias);
    if (!inspected.ok) {
      return !(alias.trim() === '' && !confirmed && sameAppearance(appearance, DEFAULT_TANK));
    }
    if (!confirmed) return true;
    return inspected.alias !== confirmed.profile.displayName
      || !sameAppearance(appearance, confirmed.profile.selectedTank);
  }

  function canPersist(): boolean {
    return phase === 'editor' && inspectAlias(alias).ok && colorError === null;
  }

  function aliasError(): string | null {
    const inspected = inspectAlias(alias);
    if (inspected.ok) return null;
    if (alias.trim() === '' && !confirmed && sameAppearance(appearance, DEFAULT_TANK) && !colorError) return null;
    return aliasErrorMessage(inspected.issue);
  }

  function getState(): LaboratorioState {
    return {
      phase,
      recoveryReason,
      alias,
      aliasError: aliasError(),
      appearance: cloneAppearance(appearance),
      activePart,
      customColor,
      colorError,
      status,
      unlocks: {
        ownedChassisIds: [...unlocks.ownedChassisIds],
        ownedDecalIds: [...unlocks.ownedDecalIds],
      },
      profileId,
    };
  }

  function emit() {
    const state = getState();
    for (const listener of listeners) listener(state);
  }

  function publishQuietStatus() {
    if (draining) return;
    status = !hasUnsaved() ? (confirmed ? 'saved' : 'idle') : (failed && canPersist() ? 'error' : 'dirty');
    emit();
  }

  function cancelTimer() {
    timer?.cancel();
    timer = null;
  }

  function dropPending() {
    if (!pending) return;
    pending.settle();
    pending = null;
  }

  function build(): LocalSaveV2 {
    const inspected = inspectAlias(alias);
    if (!inspected.ok || colorError) {
      throw new Error('El borrador no es válido.');
    }
    if (!profileId) profileId = createId();
    return {
      schemaVersion: 2,
      profile: {
        id: profileId,
        displayName: inspected.alias,
        selectedTank: cloneAppearance(appearance),
      },
      unlocks: {
        ownedChassisIds: [...unlocks.ownedChassisIds],
        ownedDecalIds: [...unlocks.ownedDecalIds],
      },
      campaign: {
        completedNodeIds: [...(confirmed?.campaign.completedNodeIds ?? [])],
      },
    };
  }

  async function waitForWrites(): Promise<void> {
    for (let spin = 0; draining || pending; spin += 1) {
      if (spin > 50) throw new Error('El guardado no terminó.');
      const current = draining;
      if (current) await current;
      else if (pending) draining = drain();
      else await Promise.resolve();
    }
  }

  function enqueue(snapshot: LocalSaveV2): Promise<void> {
    let settle!: () => void;
    const done = new Promise<void>((resolve) => {
      settle = resolve;
    });
    if (pending) pending.settle();
    pending = { snapshot, settle };
    if (!draining) draining = drain();
    return done;
  }

  async function drain(): Promise<void> {
    try {
      while (pending) {
        const job = pending;
        pending = null;
        status = 'saving';
        emit();
        try {
          await deps.repository.save(job.snapshot);
        } catch {
          if (pending) {
            job.settle();
            continue;
          }
          failed = true;
          status = 'error';
          emit();
          job.settle();
          return;
        }
        confirmed = structuredClone(job.snapshot);
        failed = false;
        job.settle();
      }
      status = hasUnsaved() ? 'dirty' : (confirmed ? 'saved' : 'idle');
      emit();
    } finally {
      draining = null;
      if (pending) draining = drain();
    }
  }

  function track(work: Promise<void>) {
    idle = idle.then(() => work, () => work).then(() => undefined, () => undefined);
  }

  async function persistNow(): Promise<void> {
    cancelTimer();
    if (!canPersist() || !hasUnsaved()) {
      if (!canPersist()) failed = false;
      publishQuietStatus();
      return;
    }
    const snapshot = structuredClone(build());
    status = 'saving';
    emit();
    await enqueue(snapshot);
    await waitForWrites();
  }

  function syncSchedule() {
    if (phase !== 'editor') return;
    if (!canPersist() || !hasUnsaved()) {
      cancelTimer();
      if (!canPersist()) failed = false;
      publishQuietStatus();
      return;
    }
    failed = false;
    if (!draining) {
      status = 'dirty';
      emit();
    }
    cancelTimer();
    timer = schedule(() => {
      timer = null;
      track(persistNow());
    }, debounceMs);
  }

  function applyEmpty() {
    phase = 'editor';
    recoveryReason = null;
    confirmed = null;
    profileId = null;
    unlocks = structuredClone(INITIAL_UNLOCKS);
    appearance = cloneAppearance(DEFAULT_TANK);
    alias = '';
    activePart = 'hull';
    customColor = appearance.colors.hull;
    colorError = null;
    failed = false;
    status = 'idle';
  }

  function applyReady(save: LocalSaveV2) {
    phase = 'editor';
    recoveryReason = null;
    confirmed = structuredClone(save);
    profileId = save.profile.id;
    unlocks = structuredClone(save.unlocks);
    appearance = cloneAppearance(save.profile.selectedTank);
    alias = save.profile.displayName;
    activePart = 'hull';
    customColor = appearance.colors.hull;
    colorError = null;
    failed = false;
    status = 'saved';
  }

  return {
    getState,
    subscribe(listener: (state: LaboratorioState) => void) {
      listeners.add(listener);
      listener(getState());
      return () => listeners.delete(listener);
    },
    async load() {
      const token = ++loadToken;
      cancelTimer();
      dropPending();
      if (draining) await draining;
      if (token !== loadToken) return;
      phase = 'loading';
      failed = false;
      emit();
      let result: Awaited<ReturnType<LocalSaveRepository['load']>>;
      try {
        result = await deps.repository.load();
      } catch {
        result = { kind: 'unavailable', reason: 'io' };
      }
      if (token !== loadToken) return;
      if (result.kind === 'ready') applyReady(result.save);
      else if (result.kind === 'empty') applyEmpty();
      else {
        phase = 'recovery';
        recoveryReason = result.reason;
        confirmed = null;
        profileId = null;
        failed = false;
        status = 'idle';
      }
      emit();
    },
    setAlias(value: string) {
      if (phase !== 'editor') return;
      alias = value;
      syncSchedule();
    },
    setChassis(id: string): boolean {
      if (phase !== 'editor' || !unlocks.ownedChassisIds.includes(id)) return false;
      if (appearance.chassisId === id) return true;
      appearance = { ...appearance, chassisId: id, colors: { ...appearance.colors } };
      syncSchedule();
      return true;
    },
    setActivePart(part: TankPart) {
      if (phase !== 'editor' || !TANK_PARTS.includes(part)) return;
      activePart = part;
      customColor = appearance.colors[part];
      colorError = null;
      syncSchedule();
    },
    setPaletteColor(hex: string) {
      if (phase !== 'editor') return;
      const normalized = normalizeHex(hex);
      if (!normalized) return;
      customColor = normalized;
      colorError = null;
      if (appearance.colors[activePart] !== normalized) {
        appearance = {
          ...appearance,
          colors: { ...appearance.colors, [activePart]: normalized },
        };
      }
      syncSchedule();
    },
    setCustomColor(raw: string) {
      if (phase !== 'editor') return;
      customColor = raw;
      const normalized = normalizeHex(raw.trim());
      if (normalized) {
        colorError = null;
        if (appearance.colors[activePart] !== normalized) {
          appearance = {
            ...appearance,
            colors: { ...appearance.colors, [activePart]: normalized },
          };
        }
      } else {
        colorError = COLOR_ERROR;
      }
      syncSchedule();
    },
    setDecal(id: string | null): boolean {
      if (phase !== 'editor') return false;
      if (id !== null && !unlocks.ownedDecalIds.includes(id)) return false;
      if (appearance.decalId === id) return true;
      appearance = { ...appearance, decalId: id };
      syncSchedule();
      return true;
    },
    confirmReset() {
      if (phase !== 'editor') return;
      appearance = cloneAppearance(DEFAULT_TANK);
      customColor = appearance.colors[activePart];
      colorError = null;
      syncSchedule();
    },
    retry() {
      return persistNow();
    },
    async attemptLeave(): Promise<LeaveDecision> {
      if (phase !== 'editor') return 'leave';
      cancelTimer();
      if (!hasUnsaved()) {
        await waitForWrites();
        return 'leave';
      }
      if (!canPersist()) {
        dropPending();
        return 'invalid';
      }
      await persistNow();
      if (!canPersist()) return 'invalid';
      if (failed || hasUnsaved()) return 'failed';
      return 'leave';
    },
    whenIdle() {
      return idle;
    },
  };
}

export type LaboratorioController = ReturnType<typeof createLaboratorioController>;
