import { FIELD } from '../combat/index.ts';
import type { Pair, Point, Scenario, ShotResolution, TankSlot } from '../combat/index.ts';
import { describeTank, renderArenaTankLayers } from '../laboratorio/preview.ts';
import type { TankAppearance } from '../types/save.ts';
import {
  barrelRotation, damageEffects, DISTANT_DUNES, dustMote, flameTongue, FLAME, IMPACT, IMPACT_DUST,
  impactRecoil, mix, MOTES, muzzlePoint, MUZZLE, PROJECTILE, sandTexture, SHADOW, smokePuff, SMOKE,
  spritePoint, tankLabelOffset, TANK_EFFECT_ANCHORS, TANK_LABEL, TANK_SPRITE_SCALE,
} from './visuals.ts';

type Sprite = {
  body: HTMLImageElement; barrel: HTMLImageElement; offset: Point; width: number; height: number;
  pivot: Point; muzzle: Point; exhaust: Point; shadowRadius: number; labelOffset: number;
};
type Frame = {
  active: TankSlot | null;
  tanks: Pair<{ angle: number; health: number }>;
  time: number;
  still: boolean;
  guide?: readonly Point[];
  flight?: { path: readonly Point[]; sample: number; shooter: TankSlot; elapsed: number };
  impact?: { shot: ShotResolution; shooter: TankSlot; progress: number; still: boolean };
};

const SIDES = ['#76beff', '#ffa28c'] as const;

function image(svg: string, onLoad: () => void): HTMLImageElement {
  const asset = new Image();
  asset.addEventListener('load', onLoad, { once: true });
  asset.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return asset;
}

function sprite(tank: TankAppearance, onLoad: () => void): Sprite {
  const model = describeTank(tank);
  const [minX, minY, width, height] = model.viewBox.split(' ').map(Number);
  const anchors = TANK_EFFECT_ANCHORS[tank.chassisId as keyof typeof TANK_EFFECT_ANCHORS];
  const { body, barrel } = renderArenaTankLayers(model);
  const pivot = spritePoint(anchors.pivot, model.groundAnchor);
  const muzzle = spritePoint(anchors.muzzle, model.groundAnchor);
  const exhaust = spritePoint(anchors.exhaust, model.groundAnchor);
  return {
    body: image(body, onLoad), barrel: image(barrel, onLoad),
    offset: spritePoint([minX, minY], model.groundAnchor),
    width: width * TANK_SPRITE_SCALE, height: height * TANK_SPRITE_SCALE,
    pivot, muzzle, exhaust,
    shadowRadius: model.treadWidth / 2 * SHADOW.widthFactor * TANK_SPRITE_SCALE,
    labelOffset: tankLabelOffset(pivot, muzzle, exhaust),
  };
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
}

function trace(ctx: CanvasRenderingContext2D, points: readonly Point[]): void {
  ctx.beginPath();
  for (const [index, point] of points.entries()) {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
}

function makeLayer(paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const layer = document.createElement('canvas');
  layer.width = FIELD.width * 2;
  layer.height = FIELD.height * 2;
  const ctx = layer.getContext('2d');
  if (!ctx) return null;
  ctx.scale(2, 2);
  paint(ctx);
  return layer;
}

function paintSky(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, 410);
  sky.addColorStop(0, '#11192d');
  sky.addColorStop(0.55, '#403347');
  sky.addColorStop(1, '#a66a58');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const glow = ctx.createRadialGradient(515, 296, 12, 515, 296, 315);
  glow.addColorStop(0, '#ffb57059');
  glow.addColorStop(1, '#ff9e5800');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = '#ffd29b';
  ctx.beginPath();
  ctx.arc(515, 305, 39, 0, 2 * Math.PI);
  ctx.fill();
}

function paintDunes(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalAlpha = DISTANT_DUNES.opacity;
  ctx.fillStyle = DISTANT_DUNES.color;
  ctx.fill(new Path2D(DISTANT_DUNES.path));
  ctx.restore();
  ctx.fillStyle = '#775063';
  ctx.fill(new Path2D('M0 348 Q95 317 182 328 T348 352 Q427 367 512 351 T687 330 Q798 303 860 326 T1000 332 V500 H0 Z'));
  ctx.fillStyle = '#664556';
  ctx.fill(new Path2D('M0 371 Q94 353 176 365 T312 377 Q408 363 480 380 T650 380 Q750 361 825 370 T1000 351 V500 H0 Z'));
}

function paintTerrain(ctx: CanvasRenderingContext2D, scenario: Scenario) {
  ctx.strokeStyle = '#f9dbc121';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 6]);
  for (let x = 50; x < FIELD.width; x += 50) {
    trace(ctx, [{ x, y: 38 }, { x, y: 425 }]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  trace(ctx, scenario.terrain);
  ctx.lineTo(FIELD.width, FIELD.height);
  ctx.lineTo(0, FIELD.height);
  ctx.closePath();
  const sand = ctx.createLinearGradient(0, 390, 0, FIELD.height);
  sand.addColorStop(0, '#e1a966');
  sand.addColorStop(0.35, '#ae7145');
  sand.addColorStop(1, '#503641');
  ctx.fillStyle = sand;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#ffd59835';
  for (const depth of [8, 24, 49]) {
    trace(ctx, scenario.terrain.map(({ x, y }) => ({ x, y: y + depth })));
    ctx.stroke();
  }
  for (const { x, y, rx, ry, rotation, color } of sandTexture(scenario.terrain)) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
  trace(ctx, scenario.terrain);
  ctx.strokeStyle = '#ffdb91';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function paintTankShadow(ctx: CanvasRenderingContext2D, radius: number) {
  ctx.save();
  ctx.scale(radius, SHADOW.radiusY);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, SHADOW.center);
  gradient.addColorStop(1, SHADOW.edge);
  ctx.fillStyle = gradient;
  circle(ctx, 0, 0, 1);
  ctx.fill();
  ctx.restore();
}

function paintFlame(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, width: number, bend: number) {
  ctx.beginPath();
  ctx.moveTo(x - width, y);
  ctx.quadraticCurveTo(x - width, y - height * 0.45, x + bend, y - height);
  ctx.quadraticCurveTo(x + bend + width, y - height * 0.4, x + width, y);
  ctx.fill();
}

function paintTank(
  ctx: CanvasRenderingContext2D, tank: Sprite, pose: Frame['tanks'][number], time: number, still: boolean,
) {
  const { body, barrel, offset, width, height, pivot, exhaust } = tank;
  const { smoke, fire } = damageEffects(pose.health);
  paintTankShadow(ctx, tank.shadowRadius);

  if (smoke) {
    ctx.save();
    ctx.fillStyle = SMOKE.color;
    for (let i = 0; i < SMOKE.count; i++) {
      const puff = smokePuff(i, time, still);
      ctx.globalAlpha = puff.opacity;
      circle(ctx, exhaust.x + puff.x, exhaust.y + puff.y, puff.radius);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.drawImage(body, offset.x, offset.y, width, height);
  ctx.save();
  ctx.translate(pivot.x, pivot.y);
  ctx.rotate(barrelRotation(pose.angle));
  ctx.drawImage(barrel, offset.x - pivot.x, offset.y - pivot.y, width, height);
  ctx.restore();

  if (fire) {
    for (let i = 0; i < FLAME.count; i++) {
      const tongue = flameTongue(i, time, still);
      const x = exhaust.x + tongue.x;
      ctx.fillStyle = FLAME.outer;
      paintFlame(ctx, x, exhaust.y, tongue.height, FLAME.width, tongue.bend);
      ctx.fillStyle = FLAME.inner;
      paintFlame(ctx, x, exhaust.y, tongue.height * 0.62, FLAME.width * 0.52, tongue.bend * 0.5);
    }
  }
}

function paintMuzzle(ctx: CanvasRenderingContext2D, tank: Sprite, angle: number, elapsed: number) {
  const progress = elapsed / MUZZLE.durationMs;
  const { x, y } = muzzlePoint(tank.pivot, tank.muzzle, angle);
  const radius = mix(MUZZLE.minRadius, MUZZLE.maxRadius, progress);
  ctx.save();
  ctx.globalAlpha = 1 - progress;
  ctx.fillStyle = MUZZLE.halo;
  circle(ctx, x, y, radius);
  ctx.fill();
  ctx.fillStyle = MUZZLE.inner;
  circle(ctx, x, y, radius * 0.59);
  ctx.fill();
  ctx.restore();
}

function paintProjectile(ctx: CanvasRenderingContext2D, flight: NonNullable<Frame['flight']>, last: number) {
  const { path, sample } = flight;
  const point = path[last];
  const next = path[last + 1] ?? point;
  const blend = Math.min(1, sample - last);
  const head = { x: mix(point.x, next.x, blend), y: mix(point.y, next.y, blend) };
  const start = Math.max(0, last - PROJECTILE.samples + 1);
  ctx.lineCap = 'butt';
  for (let i = start; i <= last; i++) {
    const to = i < last ? path[i + 1] : head;
    if (path[i].x === to.x && path[i].y === to.y) continue;
    const span = last - start + (blend > 0 ? 1 : 0);
    const from = (i - start) / span;
    const toStrength = (i - start + 1) / span;
    const gradient = ctx.createLinearGradient(path[i].x, path[i].y, to.x, to.y);
    gradient.addColorStop(0, `rgb(${PROJECTILE.trailRgb} / ${PROJECTILE.nearAlpha * from})`);
    gradient.addColorStop(1, `rgb(${PROJECTILE.trailRgb} / ${PROJECTILE.nearAlpha * toStrength})`);
    trace(ctx, [path[i], to]);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = mix(PROJECTILE.farWidth, PROJECTILE.nearWidth, (from + toStrength) / 2);
    ctx.stroke();
  }
  ctx.fillStyle = PROJECTILE.core;
  circle(ctx, head.x, head.y, PROJECTILE.radius);
  ctx.fill();
}

function paintImpact(ctx: CanvasRenderingContext2D, impact: NonNullable<Frame['impact']>, still: boolean) {
  const { end, trajectory } = impact.shot;
  if (still) {
    trace(ctx, trajectory);
    ctx.strokeStyle = '#fff0ceae';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const direct = end.cause === 'rival-hitbox';
  if (!direct && end.cause !== 'terrain') return;

  const { x, y } = end.position;
  const progress = still ? IMPACT.stillProgress : impact.progress;
  ctx.save();
  if (!direct) {
    const spread = IMPACT_DUST.spread * (1 - (1 - progress) ** 2);
    ctx.globalAlpha = IMPACT_DUST.opacity * (1 - progress);
    IMPACT_DUST.directions.forEach(([dx, dy], index) => {
      ctx.fillStyle = IMPACT_DUST.colors[index % IMPACT_DUST.colors.length];
      circle(ctx, x + dx * spread, y + dy * spread, mix(IMPACT_DUST.minRadius, IMPACT_DUST.maxRadius, progress));
      ctx.fill();
    });
  }

  ctx.globalAlpha = 1 - progress;
  ctx.strokeStyle = direct ? IMPACT.directRing : IMPACT.terrainRing;
  ctx.lineWidth = IMPACT.ringWidth;
  circle(ctx, x, y, mix(IMPACT.ringStart, IMPACT.ringEnd, progress));
  ctx.stroke();
  ctx.fillStyle = direct ? IMPACT.tankFlash : IMPACT.terrainFlash;
  ctx.globalAlpha = Math.max(0, IMPACT.flashOpacity - progress * IMPACT.flashFade);
  circle(ctx, x, y, direct ? mix(IMPACT.tankFlashStart, IMPACT.tankFlashEnd, 1 - (1 - progress) ** 4)
    : mix(IMPACT.terrainFlashStart, IMPACT.terrainFlashEnd, progress));
  ctx.fill();
  if (direct) {
    ctx.strokeStyle = IMPACT.tankRim;
    ctx.lineWidth = IMPACT.tankRimWidth;
    ctx.stroke();
  }
  ctx.restore();
}

export function createField(canvas: HTMLCanvasElement, scenario: Scenario, redraw: () => void) {
  const ctx = canvas.getContext('2d');
  const sky = ctx && makeLayer(paintSky);
  const dunes = ctx && makeLayer(paintDunes);
  const terrain = ctx && makeLayer((layer) => paintTerrain(layer, scenario));
  let sprites: Pair<Sprite> | null = null;

  function draw({ active, tanks, time, still, guide, flight, impact }: Frame) {
    if (!ctx || !sky || !dunes || !terrain) return;
    const { width } = canvas.getBoundingClientRect();
    if (!width) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixels = Math.round(width * ratio);
    if (canvas.width !== pixels || canvas.height !== Math.round(pixels / 2)) {
      canvas.width = pixels;
      canvas.height = Math.round(pixels / 2);
    }
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
    ctx.drawImage(sky, 0, 0, FIELD.width, FIELD.height);
    const last = flight ? Math.min(flight.path.length - 1, Math.floor(flight.sample)) : 0;
    const drift = flight ? (flight.path[last].x - flight.path[0].x) * 0.006 : 0;
    const contact = impact && (impact.shot.end.cause === 'rival-hitbox' || impact.shot.end.cause === 'terrain');
    const staticFrame = still || !!impact?.still;
    const shake = impact && !staticFrame && contact
      ? Math.sin(impact.progress * IMPACT.shakeFrequency) * Math.max(0, 1 - impact.progress * IMPACT.shakeDecay) * IMPACT.shakeAmplitude : 0;
    // Las dunas lejanas apenas se desplazan; el terreno jugable y los tanques comparten cámara.
    ctx.drawImage(dunes, -5 - drift + shake * 0.25, 0, FIELD.width + 10, FIELD.height);
    ctx.save();
    ctx.translate(shake, 0);
    ctx.drawImage(terrain, 0, 0, FIELD.width, FIELD.height);
    if (!staticFrame) {
      ctx.fillStyle = MOTES.color;
      for (let i = 0; i < MOTES.count; i++) {
        const mote = dustMote(i, time);
        circle(ctx, mote.x, mote.y, mote.radius);
        ctx.fill();
      }
    }
    for (const slot of [0, 1] as const) {
      const { centerX, baseY, hitbox } = scenario.tanks[slot];
      const tank = sprites?.[slot];
      if (tank?.body.naturalWidth && tank.barrel.naturalWidth) {
        const recoil = impact ? impactRecoil(impact.shot, impact.shooter, slot, impact.progress, staticFrame) : 0;
        ctx.save();
        ctx.translate(centerX + recoil, baseY);
        ctx.scale(slot === 0 ? 1 : -1, 1);
        paintTank(ctx, tank, tanks[slot], time, staticFrame);
        if (!staticFrame && flight?.shooter === slot && flight.elapsed < MUZZLE.durationMs) {
          paintMuzzle(ctx, tank, tanks[slot].angle, flight.elapsed);
        }
        ctx.restore();
      }
      ctx.strokeStyle = '#151b2a';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(hitbox.left, hitbox.top, hitbox.right - hitbox.left, hitbox.bottom - hitbox.top);
      ctx.strokeStyle = '#fff3dacc';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(hitbox.left, hitbox.top, hitbox.right - hitbox.left, hitbox.bottom - hitbox.top);
      ctx.setLineDash([]);

      const labelY = baseY - (tank?.labelOffset ?? TANK_LABEL.originalOffset);
      const { halfWidth, halfHeight } = TANK_LABEL;
      ctx.fillStyle = '#171d2d';
      ctx.fillRect(centerX - halfWidth, labelY - halfHeight, halfWidth * 2, halfHeight * 2);
      ctx.fillStyle = SIDES[slot];
      ctx.font = 'bold 12px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`J${slot + 1}`, centerX, labelY);
      if (slot === active) {
        ctx.fill(new Path2D(`M${centerX - 4} ${labelY - 16} h8 l-4 5 Z`));
      }
    }
    if (guide?.length) {
      trace(ctx, guide);
      ctx.setLineDash([2, 6]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff0ced0';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (flight) paintProjectile(ctx, flight, last);
    if (impact) paintImpact(ctx, impact, staticFrame);
    ctx.restore();
  }

  return {
    draw,
    available: !!(ctx && sky && dunes && terrain),
    equip: (tanks: Pair<TankAppearance>) => { sprites = [sprite(tanks[0], redraw), sprite(tanks[1], redraw)]; },
  };
}
