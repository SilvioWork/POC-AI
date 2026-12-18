import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAMPAIGN_CONTENT_VERSION, CAMPAIGN_NODES, type CampaignNodeId } from '../src/campaign/content.ts';
import {
  commitClear, loadCampaignSave, nodeAvailability, objectiveMet, retryClear, type AcceptedShot,
} from '../src/campaign/progress.ts';
import { RIVAL_SCRIPT, RIVAL_SCRIPT_VERSION } from '../src/campaign/rival-script.ts';
import { CampaignSession } from '../src/campaign/session.ts';
import { DEFAULT_TANK, INITIAL_UNLOCKS } from '../src/catalog/index.ts';
import { createMatch, resolveShot } from '../src/combat/index.ts';
import type { MatchResult, WeaponId } from '../src/combat/index.ts';
import { createLaboratorioController, type TimerHandle } from '../src/laboratorio/controller.ts';
import { createLocalSaveRepository } from '../src/persistence/local-save-repository.ts';
import { createMemoryAdapter } from '../src/persistence/memory-adapter.ts';
import type { LocalSaveV1, LocalSaveV2 } from '../src/types/save.ts';
import { parseAppHash } from '../src/ui/navigation.ts';

const PROFILE_ID = '00000000-0000-4000-8000-0000000000bb';

function v1(): LocalSaveV1 {
  return {
    schemaVersion: 1,
    profile: { id: PROFILE_ID, displayName: 'Nilo', selectedTank: structuredClone(DEFAULT_TANK) },
    unlocks: structuredClone(INITIAL_UNLOCKS),
  };
}

function pilot() {
  return { name: 'Nilo', tank: structuredClone(DEFAULT_TANK) };
}

function clock() {
  type Item = { at: number; fn: () => void; cancelled: boolean };
  let now = 0;
  const items: Item[] = [];
  return {
    schedule(fn: () => void, ms: number): TimerHandle {
      const item: Item = { at: now + ms, fn, cancelled: false };
      items.push(item);
      return { cancel() { item.cancelled = true; } };
    },
    tick(ms: number) {
      now += ms;
      const due = items.filter((item) => !item.cancelled && item.at <= now);
      for (const item of due) item.cancelled = true;
      for (const item of due) item.fn();
    },
  };
}

function aimFor(style: 'miss' | 'hit' | 'alternate', index: number, weapon: WeaponId) {
  const miss = style === 'miss' || (style === 'alternate' && index % 2 === 1) || weapon === 'basic';
  if (miss) return { angle: 5, power: 20 };
  return weapon === 'mortar' ? { angle: 8, power: 99 } : { angle: 20, power: 99 };
}

function drive(nodeId: CampaignNodeId, style: 'miss' | 'hit' | 'alternate') {
  const session = new CampaignSession(nodeId, pilot());
  assert.equal(session.wind, nodeId === 'dunes-arc' ? 0 : -6);
  assert.equal(session.state.activePlayerId, 'j1');
  assert.equal(session.fireScripted(), false);
  const rival: Array<{ weaponId: WeaponId; angle: number; power: number }> = [];
  let playerShots = 0;
  while (session.state.result === null) {
    assert.equal(session.activeSlot, 0);
    const weapon = session.availableWeapons[0];
    if (!weapon) throw new Error('Sin arma disponible.');
    const aim = aimFor(style, playerShots, weapon);
    session.selectWeapon(weapon);
    session.setAim('angle', aim.angle);
    session.setAim('power', aim.power);
    const before = session.accepted.length;
    assert.equal(session.fire(), true);
    assert.equal(session.fire(), false);
    assert.equal(session.fireScripted(), false);
    assert.equal(session.accepted.length, before + 1);
    session.showImpact();
    session.finishShot();
    playerShots += 1;
    if (session.state.result) break;
    assert.equal(session.activeSlot, 1);
    assert.equal(session.fire(), false);
    const scripted = RIVAL_SCRIPT[rival.length];
    if (!scripted) throw new Error('El guion no cubre este disparo.');
    const inventory = session.state.players[1].inventory;
    if (scripted.weaponId === 'basic') {
      assert.equal(inventory.standard, 0);
      assert.equal(inventory.mortar, 0);
    } else {
      assert.equal(inventory[scripted.weaponId] > 0, true);
    }
    assert.equal(session.fireScripted(), true);
    const action = session.state.replay.actions.at(-1);
    assert.equal(action?.playerId, 'j2');
    assert.equal(action?.turnNumber, rival.length * 2 + 2);
    assert.deepEqual(
      { weaponId: action?.weaponId, angle: action?.angle, power: action?.power },
      scripted,
    );
    rival.push(scripted);
    session.showImpact();
    session.finishShot();
  }
  assert.equal(session.state.result === null, false);
  return { session, rival };
}

test('las rutas de campaña y los fragmentos desconocidos', () => {
  assert.equal(CAMPAIGN_CONTENT_VERSION, '1.0.0');
  assert.equal(RIVAL_SCRIPT_VERSION, '1.0.0');
  assert.deepEqual(CAMPAIGN_NODES.map((node) => node.id), ['dunes-arc', 'dunes-reckoning']);
  assert.deepEqual(parseAppHash('#/campana'), { name: 'campaign', nodeId: null });
  assert.deepEqual(parseAppHash('#/campana/dunes-arc'), { name: 'campaign', nodeId: 'dunes-arc' });
  assert.deepEqual(parseAppHash('#/campana/dunes-reckoning'), { name: 'campaign', nodeId: 'dunes-reckoning' });
  assert.deepEqual(parseAppHash('#/campana/otro'), { name: 'home' });
  assert.deepEqual(parseAppHash('#/laboratorio'), { name: 'laboratory' });
  assert.deepEqual(parseAppHash('#/arena'), { name: 'arena' });
  assert.deepEqual(parseAppHash('#/'), { name: 'home' });
});

test('la disponibilidad se deriva del avance y no se guarda aparte', () => {
  assert.deepEqual(nodeAvailability([]), { 'dunes-arc': 'available', 'dunes-reckoning': 'locked' });
  assert.deepEqual(nodeAvailability(['dunes-arc']), { 'dunes-arc': 'completed', 'dunes-reckoning': 'available' });
  assert.deepEqual(nodeAvailability(['dunes-arc', 'dunes-reckoning']), {
    'dunes-arc': 'completed', 'dunes-reckoning': 'completed',
  });
});

for (const nodeId of ['dunes-arc', 'dunes-reckoning'] as const) {
  for (const style of ['miss', 'hit', 'alternate'] as const) {
    test(`el guion del rival es legal en ${nodeId} cuando el jugador ${style === 'miss' ? 'falla' : style === 'hit' ? 'acierta' : 'alterna'}`, () => {
      const { session, rival } = drive(nodeId, style);
      assert.equal(rival.length > 0, true);
      if (style === 'miss') {
        assert.equal(rival.length, RIVAL_SCRIPT.length);
        assert.equal(rival.at(-1)?.weaponId, 'basic');
        assert.equal(session.turns, 12);
      }
      assert.equal(rival.length <= RIVAL_SCRIPT.length, true);
    });
  }
}

function playUntilEnd(nodeId: CampaignNodeId, choose: (session: CampaignSession, index: number) => { weapon: WeaponId; angle: number; power: number }) {
  const session = new CampaignSession(nodeId, pilot());
  let index = 0;
  while (session.state.result === null) {
    const choice = choose(session, index);
    session.selectWeapon(choice.weapon);
    session.setAim('angle', choice.angle);
    session.setAim('power', choice.power);
    assert.equal(session.fire(), true);
    session.finishShot();
    index += 1;
    if (session.state.result) break;
    assert.equal(session.fireScripted(), true);
    session.finishShot();
  }
  return session;
}

test('dunes-arc: el estándar no cumple, el mortero sin daño no, y el mortero con daño sí', () => {
  const standard = playUntilEnd('dunes-arc', (session) => {
    const weapon = session.availableWeapons[0] === 'mortar' ? 'mortar' : session.availableWeapons[0]!;
    const damaging = weapon === 'standard';
    return damaging ? { weapon, angle: 20, power: 99 } : { weapon, angle: 5, power: 20 };
  });
  assert.equal(standard.accepted.some((shot) => shot.action.weaponId === 'standard' && shot.resolution.damage.amount > 0), true);
  assert.equal(standard.objectiveMet, false);

  const splashless = playUntilEnd('dunes-arc', (session) => ({
    weapon: session.availableWeapons[0]!, angle: 5, power: 20,
  }));
  assert.equal(splashless.accepted.some((shot) => shot.action.weaponId === 'mortar'), true);
  assert.equal(splashless.objectiveMet, false);

  const mortar = playUntilEnd('dunes-arc', (_session, index) => (
    index === 0 ? { weapon: 'mortar', angle: 8, power: 99 } : { weapon: 'standard', angle: 5, power: 20 }
  ));
  assert.equal(mortar.objectiveMet, true);
  assert.equal(mortar.state.result?.winnerId, 'j1');
  const loss: MatchResult = { kind: 'win', winnerId: 'j2', reason: 'knockout' };
  assert.equal(objectiveMet('dunes-arc', mortar.accepted, loss), true);
});

test('una derrota real del núcleo con mortero dañino cumple el arco y no cierra el segundo reto', () => {
  let state = createMatch({
    mapId: 'amber-dunes', rulesVersion: '1.0.0', contentVersion: '1.0.0',
    playerIds: ['j1', 'j2'], firstPlayerId: 'j1', wind: 0,
  });
  const shots: AcceptedShot[] = [];
  const plan = [
    { playerId: 'j1', weaponId: 'mortar', angle: 8, power: 99 },
    { playerId: 'j2', weaponId: 'standard', angle: 20, power: 100 },
    { playerId: 'j1', weaponId: 'standard', angle: 5, power: 20 },
    { playerId: 'j2', weaponId: 'standard', angle: 20, power: 100 },
    { playerId: 'j1', weaponId: 'standard', angle: 5, power: 20 },
    { playerId: 'j2', weaponId: 'standard', angle: 20, power: 100 },
    { playerId: 'j1', weaponId: 'standard', angle: 5, power: 20 },
    { playerId: 'j2', weaponId: 'mortar', angle: 8, power: 100 },
    { playerId: 'j1', weaponId: 'standard', angle: 5, power: 20 },
    { playerId: 'j2', weaponId: 'standard', angle: 20, power: 100 },
  ] as const;
  for (const action of plan) {
    if (state.result) break;
    assert.equal(state.activePlayerId, action.playerId);
    const shot = resolveShot(state, { ...action, turnNumber: state.turnNumber });
    assert.equal(shot.accepted, true);
    if (!shot.accepted) return;
    shots.push({ action: shot.state.replay.actions.at(-1)!, resolution: shot.resolution });
    state = shot.state;
  }
  assert.equal(state.result?.winnerId, 'j2');
  assert.equal(objectiveMet('dunes-arc', shots, state.result), true);
  assert.equal(objectiveMet('dunes-reckoning', shots, state.result), false);
});

test('dunes-reckoning: ganar por vida o por KO cierra el recorrido; un empate no', () => {
  const draw = playUntilEnd('dunes-reckoning', (session) => ({
    weapon: session.availableWeapons[0]!, angle: 5, power: 20,
  }));
  assert.equal(draw.state.result?.kind, 'draw');
  assert.equal(draw.objectiveMet, false);

  const life = playUntilEnd('dunes-reckoning', (session, index) => {
    const weapon = session.availableWeapons[0]!;
    return index === 0 ? { weapon: 'standard', angle: 20, power: 99 } : { weapon, angle: 5, power: 20 };
  });
  assert.deepEqual(life.state.result, { kind: 'win', winnerId: 'j1', reason: 'turn-limit' });
  assert.equal(life.objectiveMet, true);

  const knockout = playUntilEnd('dunes-reckoning', (session) => {
    const weapon = session.availableWeapons.includes('mortar') && session.state.players[1].health <= 40
      ? 'mortar' : session.availableWeapons[0]!;
    const aim = weapon === 'mortar' ? { angle: 8, power: 99 } : weapon === 'standard' ? { angle: 20, power: 99 } : { angle: 5, power: 20 };
    return { weapon, ...aim };
  });
  assert.deepEqual(knockout.state.result, { kind: 'win', winnerId: 'j1', reason: 'knockout' });
  assert.equal(knockout.objectiveMet, true);
});

test('abrir la campaña migra un v1, el primer arco abre el siguiente y concede la marca una vez', async () => {
  const document = JSON.stringify(v1());
  const memory = createMemoryAdapter(document);
  const repository = createLocalSaveRepository(memory.adapter);
  const opened = await loadCampaignSave(repository);
  assert.equal(opened.kind, 'ready');
  if (opened.kind !== 'ready') return;
  assert.equal(opened.migration, 'written');
  assert.equal(opened.save.unlocks.ownedDecalIds.includes('dune-veteran'), false);
  assert.deepEqual(opened.save.campaign.completedNodeIds, []);
  assert.equal(JSON.parse(memory.adapter.read()!).schemaVersion, 2);
  assert.deepEqual(nodeAvailability(opened.save.campaign.completedNodeIds)['dunes-reckoning'], 'locked');

  const empty = createMemoryAdapter(null);
  assert.deepEqual(await loadCampaignSave(createLocalSaveRepository(empty.adapter)), { kind: 'empty' });
  assert.equal(empty.adapter.read(), null);

  memory.setFailure('replace');
  const played = playUntilEnd('dunes-arc', (_session, index) => (
    index === 0 ? { weapon: 'mortar', angle: 8, power: 99 } : { weapon: 'standard', angle: 5, power: 20 }
  ));
  const migrated = memory.adapter.read();
  const failed = await commitClear(repository, opened.save, 'dunes-arc', played.objectiveMet);
  assert.equal(failed.status, 'unsaved');
  if (failed.status !== 'unsaved') return;
  assert.equal(memory.adapter.read(), migrated);
  const untouched = JSON.parse(migrated!) as LocalSaveV2;
  assert.deepEqual(untouched.campaign.completedNodeIds, []);
  assert.equal(untouched.unlocks.ownedDecalIds.includes('dune-veteran'), false);

  memory.setFailure('replace', false);
  const saved = await retryClear(repository, failed.pending);
  assert.equal(saved.status, 'saved');
  if (saved.status !== 'saved') return;
  assert.deepEqual(saved.save.campaign.completedNodeIds, ['dunes-arc']);
  assert.equal(saved.save.unlocks.ownedDecalIds.filter((id) => id === 'dune-veteran').length, 1);
  const repeatedWrite = await retryClear(repository, failed.pending);
  assert.equal(repeatedWrite.status, 'saved');
  if (repeatedWrite.status !== 'saved') return;
  assert.equal(repeatedWrite.save.unlocks.ownedDecalIds.filter((id) => id === 'dune-veteran').length, 1);

  const lost = playUntilEnd('dunes-arc', (session) => ({ weapon: session.availableWeapons[0]!, angle: 5, power: 20 }));
  assert.equal(lost.objectiveMet, false);
  const before = memory.adapter.read();
  const repeat = await commitClear(repository, saved.save, 'dunes-arc', lost.objectiveMet);
  assert.equal(repeat.status, 'already');
  assert.equal(memory.adapter.read(), before);

  const timer = clock();
  const lab = createLaboratorioController({ repository, schedule: timer.schedule });
  await lab.load();
  assert.equal(lab.setDecal('dune-veteran'), true);
  timer.tick(300);
  await lab.whenIdle();
  const reloaded = await repository.load();
  assert.equal(reloaded.kind, 'ready');
  if (reloaded.kind !== 'ready') return;
  assert.equal(reloaded.save.profile.selectedTank.decalId, 'dune-veteran');
  assert.deepEqual(reloaded.save.campaign.completedNodeIds, ['dunes-arc']);
  assert.equal(reloaded.save.unlocks.ownedDecalIds.filter((id) => id === 'dune-veteran').length, 1);
  assert.deepEqual(nodeAvailability(reloaded.save.campaign.completedNodeIds), {
    'dunes-arc': 'completed', 'dunes-reckoning': 'available',
  });
});

test('una migración fallida deja el v1 intacto y se reintenta al volver a abrir', async () => {
  const document = JSON.stringify(v1());
  const memory = createMemoryAdapter(document);
  const repository = createLocalSaveRepository(memory.adapter);
  memory.setFailure('replace');
  const failed = await loadCampaignSave(repository);
  assert.equal(failed.kind, 'ready');
  if (failed.kind !== 'ready') return;
  assert.equal(failed.migration, 'failed');
  assert.equal(failed.save.schemaVersion, 2);
  assert.equal(memory.adapter.read(), document);
  memory.setFailure('replace', false);
  const retried = await loadCampaignSave(repository);
  assert.equal(retried.kind, 'ready');
  if (retried.kind !== 'ready') return;
  assert.equal(retried.migration, 'written');
  assert.equal(JSON.parse(memory.adapter.read()!).schemaVersion, 2);
  assert.equal(JSON.parse(memory.adapter.read()!).unlocks.ownedDecalIds.includes('dune-veteran'), false);
});

test('abandonar un duelo en curso no escribe', async () => {
  const document = JSON.stringify({ ...v1(), schemaVersion: 2, campaign: { completedNodeIds: [] } });
  const memory = createMemoryAdapter(document);
  const repository = createLocalSaveRepository(memory.adapter);
  const opened = await repository.load();
  assert.equal(opened.kind, 'ready');
  const session = new CampaignSession('dunes-arc', pilot());
  session.selectWeapon('standard');
  session.setAim('angle', 20);
  session.setAim('power', 99);
  assert.equal(session.fire(), true);
  session.finishShot();
  assert.equal(memory.adapter.read(), document);
  assert.equal(repository && opened.kind === 'ready', true);
});
