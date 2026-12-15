import { FIELD } from '../combat/index.ts';
import type { Pair, Point, Scenario, ShotResolution, TankSlot } from '../combat/index.ts';
import { describeTank, renderTankModelSvg } from '../laboratorio/preview.ts';
import type { TankAppearance } from '../types/save.ts';

type Sprite = { image: HTMLImageElement; x: number; y: number; width: number; height: number };
type Frame = {
  active: TankSlot | null;
  guide?: readonly Point[];
  flight?: { path: readonly Point[]; sample: number };
  impact?: { shot: ShotResolution; progress: number; still: boolean };
};

const SIDES = ['#76beff', '#ffa28c'] as const;

function sprite(tank: TankAppearance, onLoad: () => void): Sprite {
  const model = describeTank(tank);
  const [minX, minY, width, height] = model.viewBox.split(' ').map(Number);
  const [center, base] = model.groundAnchor;
  const image = new Image();
  image.addEventListener('load', onLoad, { once: true });
  image.src = `data:image/svg+xml,${encodeURIComponent(renderTankModelSvg(model))}`;
  const scale = 0.55;
  return { image, x: (minX - center) * scale, y: (minY - base) * scale, width: width * scale, height: height * scale };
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
  ctx.restore();
  trace(ctx, scenario.terrain);
  ctx.strokeStyle = '#ffdb91';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function createField(canvas: HTMLCanvasElement, scenario: Scenario, redraw: () => void) {
  const ctx = canvas.getContext('2d');
  const sky = ctx && makeLayer(paintSky);
  const dunes = ctx && makeLayer(paintDunes);
  const terrain = ctx && makeLayer((layer) => paintTerrain(layer, scenario));
  let sprites: Pair<Sprite> | null = null;

  function draw({ active, guide, flight, impact }: Frame) {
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
    const shake = impact && !impact.still && contact
      ? Math.sin(impact.progress * 120) * Math.max(0, 1 - impact.progress * 5) * 2 : 0;
    // Las dunas lejanas apenas se desplazan; el terreno jugable y los tanques comparten cámara.
    ctx.drawImage(dunes, -5 - drift + shake * 0.25, 0, FIELD.width + 10, FIELD.height);
    ctx.save();
    ctx.translate(shake, 0);
    ctx.drawImage(terrain, 0, 0, FIELD.width, FIELD.height);
    for (const slot of [0, 1] as const) {
      const { centerX, baseY, hitbox } = scenario.tanks[slot];
      const tank = sprites?.[slot];
      if (tank?.image.naturalWidth) {
        ctx.save();
        ctx.translate(centerX, baseY);
        ctx.scale(slot === 0 ? 1 : -1, 1);
        ctx.drawImage(tank.image, tank.x, tank.y, tank.width, tank.height);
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

      const labelY = baseY - 47;
      ctx.fillStyle = '#171d2d';
      ctx.fillRect(centerX - 18, labelY - 10, 36, 20);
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
    if (flight) {
      const point = flight.path[last];
      const next = flight.path[last + 1] ?? point;
      const blend = flight.sample % 1;
      const head = { x: point.x + (next.x - point.x) * blend, y: point.y + (next.y - point.y) * blend };
      trace(ctx, [...flight.path.slice(Math.max(0, last - 45), last + 1), head]);
      ctx.strokeStyle = '#ffdc9cbe';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff1be';
      ctx.beginPath();
      ctx.arc(head.x, head.y, 3.5, 0, 2 * Math.PI);
      ctx.fill();
    }
    if (impact) {
      const { end } = impact.shot;
      if (impact.still) {
        trace(ctx, impact.shot.trajectory);
        ctx.strokeStyle = '#fff0ceae';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (end.cause === 'rival-hitbox' || end.cause === 'terrain') {
        const { x, y } = end.position;
        const progress = impact.still ? 0.35 : impact.progress;
        ctx.globalAlpha = 1 - progress;
        ctx.strokeStyle = end.cause === 'rival-hitbox' ? '#fff1be' : '#ffc988';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(x, y, 5 + progress * 31, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = '#fff0bd';
        ctx.globalAlpha = Math.max(0, 0.85 - progress * 1.7);
        ctx.beginPath();
        ctx.arc(x, y, 9 + progress * 16, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  return {
    draw,
    available: !!(ctx && sky && dunes && terrain),
    equip: (tanks: Pair<TankAppearance>) => { sprites = [sprite(tanks[0], redraw), sprite(tanks[1], redraw)]; },
  };
}
