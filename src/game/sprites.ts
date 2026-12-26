import { BossId, EnemyKind, OffhandRelicId, WeaponId } from './types';

export type SpriteEntityKey =
  | 'player'
  | Exclude<EnemyKind, 'boss'>
  | BossId
  | `weapon:${WeaponId}`
  | `relic:${OffhandRelicId}`;

export interface SpriteSpec {
  key: SpriteEntityKey;
  width: number;
  height: number;
  frameCount: number;
  fps: number;
}

export interface SpriteFrameAsset {
  base: HTMLCanvasElement;
  emissive: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  width: number;
  height: number;
}

export const ALL_SPRITE_ENEMY_KINDS: readonly Exclude<EnemyKind, 'boss'>[] = [
  'rusher',
  'sniper',
  'shotgunner',
  'orbiter',
  'shieldbearer',
  'predictor',
  'hex_caster',
  'chispa',
  'artillero',
  'blindado',
  'sombra',
  'devorador',
  'eco',
  'forjador',
  'piroclasto',
  'brasa',
  'prisma',
  'glaciar',
  'serafin',
];

export const ALL_SPRITE_BOSS_IDS: readonly BossId[] = [
  'warden',
  'ibera_lord',
  'nameless',
  'crucible',
  'cryo_seraph',
];

export const ALL_SPRITE_WEAPON_IDS: readonly WeaponId[] = ['pulse'];

export const ALL_SPRITE_RELIC_IDS: readonly OffhandRelicId[] = [
  'healing_potion',
  'aegis_core',
  'immortality_totem',
  'emp_pulse',
];

export const PLAYER_SPRITE_FRAME_COUNT = 4;

const SPRITE_SPECS: Record<SpriteEntityKey, SpriteSpec> = {
  player: { key: 'player', width: 72, height: 72, frameCount: PLAYER_SPRITE_FRAME_COUNT, fps: 9 },
  rusher: { key: 'rusher', width: 64, height: 64, frameCount: 3, fps: 10 },
  sniper: { key: 'sniper', width: 64, height: 64, frameCount: 2, fps: 3.5 },
  shotgunner: { key: 'shotgunner', width: 68, height: 68, frameCount: 2, fps: 4.5 },
  orbiter: { key: 'orbiter', width: 72, height: 72, frameCount: 2, fps: 5 },
  shieldbearer: { key: 'shieldbearer', width: 72, height: 72, frameCount: 2, fps: 4.5 },
  predictor: { key: 'predictor', width: 68, height: 68, frameCount: 2, fps: 5.5 },
  hex_caster: { key: 'hex_caster', width: 72, height: 72, frameCount: 3, fps: 5 },
  chispa: { key: 'chispa', width: 64, height: 64, frameCount: 3, fps: 14 },
  artillero: { key: 'artillero', width: 72, height: 72, frameCount: 2, fps: 3.8 },
  blindado: { key: 'blindado', width: 80, height: 80, frameCount: 2, fps: 3.5 },
  sombra: { key: 'sombra', width: 68, height: 68, frameCount: 3, fps: 7 },
  devorador: { key: 'devorador', width: 80, height: 80, frameCount: 3, fps: 6 },
  eco: { key: 'eco', width: 72, height: 72, frameCount: 2, fps: 5 },
  forjador: { key: 'forjador', width: 80, height: 80, frameCount: 2, fps: 3.2 },
  piroclasto: { key: 'piroclasto', width: 72, height: 72, frameCount: 2, fps: 4.8 },
  brasa: { key: 'brasa', width: 64, height: 64, frameCount: 3, fps: 11 },
  prisma: { key: 'prisma', width: 72, height: 72, frameCount: 2, fps: 4.5 },
  glaciar: { key: 'glaciar', width: 80, height: 80, frameCount: 2, fps: 3.4 },
  serafin: { key: 'serafin', width: 76, height: 76, frameCount: 2, fps: 5.2 },
  warden: { key: 'warden', width: 128, height: 128, frameCount: 2, fps: 3.2 },
  ibera_lord: { key: 'ibera_lord', width: 132, height: 132, frameCount: 2, fps: 4 },
  nameless: { key: 'nameless', width: 136, height: 136, frameCount: 2, fps: 3.6 },
  crucible: { key: 'crucible', width: 140, height: 140, frameCount: 2, fps: 3.4 },
  cryo_seraph: { key: 'cryo_seraph', width: 144, height: 144, frameCount: 2, fps: 3.8 },
  'weapon:pulse': { key: 'weapon:pulse', width: 64, height: 32, frameCount: 1, fps: 1 },
  'relic:healing_potion': { key: 'relic:healing_potion', width: 48, height: 48, frameCount: 1, fps: 1 },
  'relic:aegis_core': { key: 'relic:aegis_core', width: 48, height: 48, frameCount: 1, fps: 1 },
  'relic:immortality_totem': { key: 'relic:immortality_totem', width: 48, height: 48, frameCount: 1, fps: 1 },
  'relic:emp_pulse': { key: 'relic:emp_pulse', width: 48, height: 48, frameCount: 1, fps: 1 },
};

export function getAllSpriteKeys(): readonly SpriteEntityKey[] {
  return Object.keys(SPRITE_SPECS) as SpriteEntityKey[];
}

export function getSpriteSpec(key: SpriteEntityKey): SpriteSpec {
  return SPRITE_SPECS[key];
}

export function shouldFlipSpriteX(aimAngle: number): boolean {
  return Number.isFinite(aimAngle) && Math.cos(aimAngle) < 0;
}

export function getAnimationFrameIndex(time: number, fps: number, frameCount: number): number {
  if (frameCount <= 1 || !Number.isFinite(time) || !Number.isFinite(fps) || fps <= 0) return 0;
  const raw = Math.floor(Math.max(0, time) * fps);
  return raw % frameCount;
}

const SPRITE_CACHE = new Map<string, SpriteFrameAsset>();

export function getSpriteCacheSize(): number {
  return SPRITE_CACHE.size;
}

export function clearSpriteCache(): void {
  SPRITE_CACHE.clear();
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function poly(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

const INK = '#070a10';

function bakePlayer(
  b: CanvasRenderingContext2D,
  e: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  frame: number
): void {
  const stride = frame === 1 ? 4.5 : frame === 3 ? -4.5 : 0;
  const bob = frame === 1 || frame === 3 ? -1.4 : frame === 2 ? 0.6 : 0;
  const capeSway = frame === 1 ? -4 : frame === 2 ? 2.5 : frame === 3 ? 4 : -1.5;

  // Flowing cloak / tactical scarf behind hunter
  b.fillStyle = '#0e7490';
  b.strokeStyle = INK;
  b.lineWidth = 2.6;
  poly(b, [
    [cx - 10, cy - 8 + bob],
    [cx - 24, cy + 4 + capeSway * 0.45],
    [cx - 19, cy + 16 + capeSway],
    [cx - 7, cy + 11 + bob],
    [cx - 3, cy + 15 + capeSway * 0.6],
    [cx + 6, cy + 6 + bob],
  ]);
  b.fill();
  b.stroke();

  b.fillStyle = '#06b6d4';
  b.globalAlpha = 0.35;
  poly(b, [
    [cx - 9, cy - 5 + bob],
    [cx - 19, cy + 4 + capeSway * 0.35],
    [cx - 14, cy + 11 + capeSway * 0.7],
    [cx - 5, cy + 6 + bob],
  ]);
  b.fill();
  b.globalAlpha = 1;

  // Articulated armored boots (stride cycle)
  b.fillStyle = '#1e293b';
  b.strokeStyle = INK;
  b.lineWidth = 2.4;
  roundRectPath(b, cx - 9 + stride, cy + 11 + bob * 0.2, 8, 12, 3);
  b.fill();
  b.stroke();
  roundRectPath(b, cx + 1 - stride, cy + 11 - bob * 0.2, 8, 12, 3);
  b.fill();
  b.stroke();

  // Armor chestplate & shoulder pauldrons
  const chestGrad = b.createLinearGradient(cx - 14, cy - 8, cx + 14, cy + 14);
  chestGrad.addColorStop(0, '#334155');
  chestGrad.addColorStop(1, '#0f172a');
  b.fillStyle = chestGrad;
  b.strokeStyle = INK;
  b.lineWidth = 2.6;
  roundRectPath(b, cx - 12, cy - 4 + bob, 24, 18, 6);
  b.fill();
  b.stroke();

  // Shoulder pauldrons
  b.fillStyle = '#1e3a5f';
  b.strokeStyle = INK;
  b.lineWidth = 2.2;
  b.beginPath();
  b.ellipse(cx - 13, cy + 1 + bob, 6.5, 7.5, -0.25, 0, Math.PI * 2);
  b.fill();
  b.stroke();
  b.beginPath();
  b.ellipse(cx + 13, cy + 1 + bob, 6.5, 7.5, 0.25, 0, Math.PI * 2);
  b.fill();
  b.stroke();

  // Pauldron trim highlights
  b.strokeStyle = '#38bdf8';
  b.lineWidth = 1.6;
  b.beginPath();
  b.arc(cx - 13, cy - 1 + bob, 4.5, Math.PI, Math.PI * 1.9);
  b.stroke();
  b.beginPath();
  b.arc(cx + 13, cy - 1 + bob, 4.5, Math.PI * 1.1, 0);
  b.stroke();

  // Hooded tactical helmet
  const helmGrad = b.createLinearGradient(cx - 12, cy - 22, cx + 12, cy - 2);
  helmGrad.addColorStop(0, '#475569');
  helmGrad.addColorStop(0.55, '#1e293b');
  helmGrad.addColorStop(1, '#0b1220');
  b.fillStyle = helmGrad;
  b.strokeStyle = INK;
  b.lineWidth = 2.6;
  poly(b, [
    [cx - 11, cy - 16 + bob],
    [cx - 5, cy - 23 + bob],
    [cx + 6, cy - 23 + bob],
    [cx + 12, cy - 15 + bob],
    [cx + 11, cy - 4 + bob],
    [cx - 11, cy - 4 + bob],
  ]);
  b.fill();
  b.stroke();

  // Helmet top bevel ridge
  b.fillStyle = 'rgba(224, 242, 254, 0.24)';
  b.fillRect(cx - 4, cy - 21 + bob, 9, 2.5);

  // Ear sensor fins
  b.fillStyle = '#0f172a';
  b.fillRect(cx - 13, cy - 15 + bob, 3, 7);
  b.fillRect(cx + 10, cy - 15 + bob, 3, 7);

  // Emissive layer: glowing cyan visor & chest core strip
  e.fillStyle = '#0ea5e9';
  roundRectPath(e, cx - 5, cy - 14 + bob, 14, 6.5, 2.5);
  e.fill();
  e.fillStyle = '#e0f2fe';
  e.fillRect(cx - 2, cy - 12.5 + bob, 9, 2.8);

  // Chest reactor core
  e.fillStyle = '#22d3ee';
  e.beginPath();
  e.arc(cx + 1, cy + 4 + bob, 4, 0, Math.PI * 2);
  e.fill();
  e.fillStyle = '#f0f9ff';
  e.beginPath();
  e.arc(cx + 1, cy + 4 + bob, 1.9, 0, Math.PI * 2);
  e.fill();
}

function bakeWeapon(
  b: CanvasRenderingContext2D,
  e: CanvasRenderingContext2D,
  _id: WeaponId,
  _w: number,
  h: number
): void {
  const ox = 10;
  const cy = h / 2;
  b.strokeStyle = INK;
  b.lineWidth = 2.2;
  b.lineCap = 'round';
  b.lineJoin = 'round';

  b.fillStyle = '#1e293b';
  roundRectPath(b, ox, cy - 5, 36, 10, 2);
  b.fill();
  b.stroke();
  b.fillStyle = '#334155';
  b.fillRect(ox + 26, cy - 4, 14, 8);
  b.strokeRect(ox + 26, cy - 4, 14, 8);
  b.fillStyle = '#0f172a';
  b.fillRect(ox + 8, cy + 4, 7, 7);
  e.fillStyle = '#38bdf8';
  e.fillRect(ox + 6, cy - 2, 18, 3.2);
  e.fillStyle = '#e0f2fe';
  e.fillRect(ox + 38, cy - 2.5, 4, 5);
}

function bakeRelic(
  b: CanvasRenderingContext2D,
  e: CanvasRenderingContext2D,
  id: OffhandRelicId,
  cx: number,
  cy: number
): void {
  b.strokeStyle = INK;
  b.lineWidth = 2.4;
  b.lineJoin = 'round';
  b.lineCap = 'round';

  if (id === 'healing_potion') {
    // Glass flask with cork stopper and crimson plasma liquid
    b.fillStyle = '#92400e';
    roundRectPath(b, cx - 5, cy - 19, 10, 6, 2);
    b.fill();
    b.stroke();
    b.fillStyle = '#1e293b';
    b.fillRect(cx - 6, cy - 13, 12, 5);
    b.strokeRect(cx - 6, cy - 13, 12, 5);
    const bulb = b.createRadialGradient(cx - 4, cy + 2, 2, cx, cy + 4, 16);
    bulb.addColorStop(0, '#9f1239');
    bulb.addColorStop(1, '#4c0519');
    b.fillStyle = bulb;
    b.beginPath();
    b.arc(cx, cy + 5, 13.5, 0, Math.PI * 2);
    b.fill();
    b.stroke();

    e.fillStyle = '#fb7185';
    e.beginPath();
    e.arc(cx, cy + 6, 9.5, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#ffe4e6';
    e.fillRect(cx - 1.8, cy + 1, 3.6, 10);
    e.fillRect(cx - 5, cy + 4.2, 10, 3.6);
  } else if (id === 'aegis_core') {
    // Hexagonal cyan hard-light shield generator core
    const grad = b.createLinearGradient(cx - 15, cy - 16, cx + 15, cy + 16);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.55, '#0f172a');
    grad.addColorStop(1, '#082f49');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 18],
      [cx + 15, cy - 10],
      [cx + 13, cy + 7],
      [cx, cy + 19],
      [cx - 13, cy + 7],
      [cx - 15, cy - 10],
    ]);
    b.fill();
    b.stroke();

    e.strokeStyle = '#38bdf8';
    e.lineWidth = 2.6;
    poly(e, [
      [cx, cy - 11],
      [cx + 8, cy - 5],
      [cx + 7, cy + 4],
      [cx, cy + 11],
      [cx - 7, cy + 4],
      [cx - 8, cy - 5],
    ]);
    e.stroke();
    e.fillStyle = '#e0f2fe';
    e.beginPath();
    e.arc(cx, cy - 1, 4.2, 0, Math.PI * 2);
    e.fill();
  } else if (id === 'immortality_totem') {
    // Golden winged relic totem with radiant emerald/gold core
    const goldGrad = b.createLinearGradient(cx - 14, cy - 18, cx + 14, cy + 18);
    goldGrad.addColorStop(0, '#fde68a');
    goldGrad.addColorStop(0.5, '#d97706');
    goldGrad.addColorStop(1, '#78350f');
    b.fillStyle = goldGrad;
    // Outstretched wing arms
    poly(b, [
      [cx - 19, cy - 6],
      [cx - 7, cy - 2],
      [cx - 9, cy + 5],
      [cx - 17, cy + 1],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 19, cy - 6],
      [cx + 7, cy - 2],
      [cx + 9, cy + 5],
      [cx + 17, cy + 1],
    ]);
    b.fill();
    b.stroke();
    // Central idol torso & crown
    poly(b, [
      [cx, cy - 19],
      [cx + 9, cy - 12],
      [cx + 7, cy + 14],
      [cx, cy + 19],
      [cx - 7, cy + 14],
      [cx - 9, cy - 12],
    ]);
    b.fill();
    b.stroke();

    e.fillStyle = '#fef08a';
    e.beginPath();
    e.arc(cx, cy - 7, 3.6, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#34d399';
    e.fillRect(cx - 4.5, cy - 11, 2.8, 2.8);
    e.fillRect(cx + 1.7, cy - 11, 2.8, 2.8);
    e.fillStyle = '#fef9c3';
    poly(e, [
      [cx, cy - 1],
      [cx + 4.5, cy + 5],
      [cx, cy + 11],
      [cx - 4.5, cy + 5],
    ]);
    e.fill();
  } else {
    // emp_pulse: violet capacitor grenade/coil emitter
    b.fillStyle = '#2e1065';
    b.beginPath();
    b.arc(cx, cy, 13.5, 0, Math.PI * 2);
    b.fill();
    b.stroke();
    // Side coil fins
    b.fillStyle = '#64748b';
    b.fillRect(cx - 18, cy - 4, 6, 8);
    b.strokeRect(cx - 18, cy - 4, 6, 8);
    b.fillRect(cx + 12, cy - 4, 6, 8);
    b.strokeRect(cx + 12, cy - 4, 6, 8);
    b.fillRect(cx - 4, cy - 18, 8, 6);
    b.strokeRect(cx - 4, cy - 18, 8, 6);
    b.fillRect(cx - 4, cy + 12, 8, 6);
    b.strokeRect(cx - 4, cy + 12, 8, 6);

    e.strokeStyle = '#d946ef';
    e.lineWidth = 2.4;
    e.beginPath();
    e.arc(cx, cy, 8.5, 0, Math.PI * 2);
    e.stroke();
    e.fillStyle = '#f5d0fe';
    poly(e, [
      [cx + 2, cy - 6],
      [cx - 4, cy + 1],
      [cx, cy + 1],
      [cx - 2, cy + 6],
      [cx + 4, cy - 1],
      [cx, cy - 1],
    ]);
    e.fill();
  }
}

function bakeCommonEnemy(
  b: CanvasRenderingContext2D,
  e: CanvasRenderingContext2D,
  kind: Exclude<EnemyKind, 'boss'>,
  cx: number,
  cy: number,
  frame: number
): void {
  const pulse = frame === 1 ? 1.5 : frame === 2 ? -1.2 : 0;
  b.strokeStyle = INK;
  b.lineWidth = 2.4;
  b.lineCap = 'round';
  b.lineJoin = 'round';

  if (kind === 'rusher') {
    // Crimson assault drone / mechanical hound
    const leg = frame === 1 ? 5 : frame === 2 ? -5 : 0;
    b.strokeStyle = '#4c0519';
    b.lineWidth = 4;
    b.beginPath();
    b.moveTo(cx - 8, cy + 6);
    b.lineTo(cx - 16 - leg * 0.5, cy + 15);
    b.moveTo(cx + 8, cy + 6);
    b.lineTo(cx + 16 + leg * 0.5, cy + 15);
    b.moveTo(cx - 10, cy - 4);
    b.lineTo(cx - 18 + leg * 0.4, cy - 11);
    b.moveTo(cx + 10, cy - 4);
    b.lineTo(cx + 18 - leg * 0.4, cy - 11);
    b.stroke();

    const grad = b.createLinearGradient(cx - 16, cy - 14, cx + 16, cy + 14);
    grad.addColorStop(0, '#fb7185');
    grad.addColorStop(0.5, '#be123c');
    grad.addColorStop(1, '#4c0519');
    b.fillStyle = grad;
    b.strokeStyle = INK;
    b.lineWidth = 2.4;
    poly(b, [
      [cx + 18, cy],
      [cx + 2, cy - 14],
      [cx - 16, cy - 8],
      [cx - 10, cy],
      [cx - 16, cy + 8],
      [cx + 2, cy + 14],
    ]);
    b.fill();
    b.stroke();

    e.fillStyle = '#fecdd3';
    poly(e, [
      [cx + 11, cy],
      [cx + 2, cy - 4],
      [cx + 2, cy + 4],
    ]);
    e.fill();
    e.fillStyle = '#ff2a5f';
    e.fillRect(cx - 7, cy - 2, 7, 4);
  } else if (kind === 'sniper') {
    // Tall slender violet sentinel with laser lens
    const hover = frame === 1 ? -2.2 : 0;
    b.fillStyle = '#3b0764';
    poly(b, [
      [cx - 14, cy + 12 + hover],
      [cx - 6, cy - 18 + hover],
      [cx + 6, cy - 18 + hover],
      [cx + 14, cy + 12 + hover],
      [cx, cy + 19 + hover],
    ]);
    b.fill();
    b.stroke();

    b.fillStyle = '#6d28d9';
    poly(b, [
      [cx - 7, cy - 12 + hover],
      [cx + 7, cy - 12 + hover],
      [cx + 9, cy + 8 + hover],
      [cx - 9, cy + 8 + hover],
    ]);
    b.fill();
    b.stroke();

    // Long side focus antenna
    b.fillStyle = '#1e1b4b';
    b.fillRect(cx + 8, cy - 10 + hover, 15, 5);
    b.strokeRect(cx + 8, cy - 10 + hover, 15, 5);

    e.fillStyle = '#f0abfc';
    e.beginPath();
    e.arc(cx, cy - 4 + hover, 5.2, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#ffffff';
    e.beginPath();
    e.arc(cx + 1.5, cy - 4 + hover, 2.2, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#e879f9';
    e.fillRect(cx + 21, cy - 9 + hover, 3.5, 3);
  } else if (kind === 'shotgunner') {
    // Heavy orange bruiser mech with wide dual barrel
    const step = frame === 1 ? 2 : 0;
    b.fillStyle = '#292524';
    roundRectPath(b, cx - 15, cy + 8 + step * 0.4, 10, 11, 3);
    b.fill();
    b.stroke();
    roundRectPath(b, cx + 5, cy + 8 - step * 0.4, 10, 11, 3);
    b.fill();
    b.stroke();

    const grad = b.createLinearGradient(cx - 19, cy - 16, cx + 19, cy + 14);
    grad.addColorStop(0, '#fb923c');
    grad.addColorStop(0.55, '#c2410c');
    grad.addColorStop(1, '#431407');
    b.fillStyle = grad;
    roundRectPath(b, cx - 18, cy - 16, 36, 28, 7);
    b.fill();
    b.stroke();

    // Heavy twin barrels protruding right
    b.fillStyle = '#1e293b';
    b.fillRect(cx + 12, cy - 8, 12, 6);
    b.strokeRect(cx + 12, cy - 8, 12, 6);
    b.fillRect(cx + 12, cy + 2, 12, 6);
    b.strokeRect(cx + 12, cy + 2, 12, 6);

    e.fillStyle = '#fde047';
    roundRectPath(e, cx - 9, cy - 8, 18, 6, 2);
    e.fill();
    e.fillStyle = '#ffffff';
    e.fillRect(cx - 4, cy - 6.5, 8, 2.5);
  } else if (kind === 'orbiter') {
    // Levitating octo-core with orbiting thruster pods
    const rot = frame === 1 ? 0.35 : 0;
    const grad = b.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 20);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.6, '#0369a1');
    grad.addColorStop(1, '#082f49');
    b.fillStyle = grad;
    b.beginPath();
    b.arc(cx, cy, 17, 0, Math.PI * 2);
    b.fill();
    b.stroke();

    // 4 armored shell petals
    b.fillStyle = '#1e293b';
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      const px = cx + Math.cos(a) * 21;
      const py = cy + Math.sin(a) * 21;
      b.beginPath();
      b.arc(px, py, 5.5, 0, Math.PI * 2);
      b.fill();
      b.stroke();
      e.fillStyle = '#67e8f9';
      e.beginPath();
      e.arc(px, py, 2.4, 0, Math.PI * 2);
      e.fill();
    }

    e.fillStyle = '#bae6fd';
    e.beginPath();
    e.arc(cx, cy, 7.5, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#ffffff';
    e.beginPath();
    e.arc(cx, cy, 3.6, 0, Math.PI * 2);
    e.fill();
  } else if (kind === 'shieldbearer') {
    // Stout armored soldier (curved frontal shield drawn dynamically at e.aimAngle)
    const bob = frame === 1 ? -1.4 : 0;
    b.fillStyle = '#334155';
    roundRectPath(b, cx - 12, cy + 7 + bob * 0.4, 9, 12, 2.5);
    b.fill();
    b.stroke();
    roundRectPath(b, cx + 3, cy + 7 - bob * 0.4, 9, 12, 2.5);
    b.fill();
    b.stroke();

    const grad = b.createLinearGradient(cx - 16, cy - 16, cx + 16, cy + 12);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.6, '#475569');
    grad.addColorStop(1, '#1e293b');
    b.fillStyle = grad;
    roundRectPath(b, cx - 16, cy - 15 + bob, 32, 25, 6);
    b.fill();
    b.stroke();

    b.fillStyle = '#f59e0b';
    b.fillRect(cx - 6, cy - 20 + bob, 12, 6);
    b.strokeRect(cx - 6, cy - 20 + bob, 12, 6);

    e.fillStyle = '#fbbf24';
    e.fillRect(cx - 6, cy - 9 + bob, 16, 5);
    e.fillStyle = '#fef3c7';
    e.fillRect(cx - 1, cy - 8 + bob, 8, 2.5);
  } else if (kind === 'predictor') {
    // Angular cyber-seer automaton with floating triangular crown
    const floatY = frame === 1 ? -2.4 : 0;
    b.fillStyle = '#701a75';
    poly(b, [
      [cx, cy - 22 + floatY],
      [cx + 18, cy + 2 + floatY],
      [cx, cy + 18 + floatY],
      [cx - 18, cy + 2 + floatY],
    ]);
    b.fill();
    b.stroke();

    b.fillStyle = '#a21caf';
    poly(b, [
      [cx, cy - 13 + floatY],
      [cx + 11, cy + 1 + floatY],
      [cx - 11, cy + 1 + floatY],
    ]);
    b.fill();
    b.stroke();

    e.fillStyle = '#f472b6';
    e.beginPath();
    e.arc(cx, cy + 2 + floatY, 6, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fdf2f8';
    e.beginPath();
    e.arc(cx + 1, cy + 2 + floatY, 2.5, 0, Math.PI * 2);
    e.fill();
  } else if (kind === 'hex_caster') {
    // Floating robed void cultist with rune staff
    const sway = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    const grad = b.createLinearGradient(cx, cy - 20, cx, cy + 20);
    grad.addColorStop(0, '#581c87');
    grad.addColorStop(1, '#1e1b4b');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 20],
      [cx + 14, cy - 4],
      [cx + 18 + sway, cy + 19],
      [cx + 6, cy + 13],
      [cx + sway * 0.5, cy + 21],
      [cx - 6, cy + 13],
      [cx - 18 + sway, cy + 19],
      [cx - 14, cy - 4],
    ]);
    b.fill();
    b.stroke();

    // Rune staff
    b.strokeStyle = '#94a3b8';
    b.lineWidth = 2.6;
    b.beginPath();
    b.moveTo(cx + 16, cy + 18);
    b.lineTo(cx + 18, cy - 16);
    b.stroke();
    e.fillStyle = '#d946ef';
    e.beginPath();
    e.arc(cx + 18, cy - 18, 5, 0, Math.PI * 2);
    e.fill();

    // Hood eyes
    e.fillStyle = '#f0abfc';
    e.fillRect(cx - 6, cy - 9, 4, 3);
    e.fillRect(cx + 2, cy - 9, 4, 3);
  } else if (kind === 'chispa') {
    // Fast electric delta interceptor drone with twin copper spark prongs
    const sparkJitter = frame === 1 ? 3 : frame === 2 ? -3 : 0;
    b.fillStyle = '#0f172a';
    b.fillRect(cx - 21, cy - 9, 10, 4);
    b.fillRect(cx - 21, cy + 5, 10, 4);

    const grad = b.createLinearGradient(cx - 16, cy - 12, cx + 18, cy + 12);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#082f49');
    b.fillStyle = grad;
    poly(b, [
      [cx + 19, cy],
      [cx - 8, cy - 15],
      [cx - 16, cy - 7],
      [cx - 10, cy],
      [cx - 16, cy + 7],
      [cx - 8, cy + 15],
    ]);
    b.fill();
    b.stroke();

    e.strokeStyle = '#67e8f9';
    e.lineWidth = 2.2;
    e.beginPath();
    e.moveTo(cx - 16, cy - 7);
    e.lineTo(cx - 26, cy - 4 + sparkJitter);
    e.moveTo(cx - 16, cy + 7);
    e.lineTo(cx - 26, cy + 4 - sparkJitter);
    e.stroke();
    e.fillStyle = '#fef08a';
    e.beginPath();
    e.arc(cx + 5, cy, 4.5, 0, Math.PI * 2);
    e.fill();
  } else if (kind === 'artillero') {
    // Bipedal mortar turret walker with elevated amber tube
    const crouch = frame === 1 ? 2 : 0;
    b.fillStyle = '#1e293b';
    roundRectPath(b, cx - 18, cy + 4, 9, 15, 3);
    b.fill();
    b.stroke();
    roundRectPath(b, cx + 9, cy + 4, 9, 15, 3);
    b.fill();
    b.stroke();

    const grad = b.createLinearGradient(cx - 16, cy - 14, cx + 16, cy + 10);
    grad.addColorStop(0, '#f59e0b');
    grad.addColorStop(0.6, '#b45309');
    grad.addColorStop(1, '#451a03');
    b.fillStyle = grad;
    poly(b, [
      [cx - 14, cy - 12 + crouch],
      [cx + 14, cy - 12 + crouch],
      [cx + 18, cy + 8 + crouch],
      [cx - 18, cy + 8 + crouch],
    ]);
    b.fill();
    b.stroke();

    // Overhead mortar tube
    b.fillStyle = '#334155';
    b.beginPath();
    b.arc(cx, cy - 12 + crouch, 9.5, 0, Math.PI * 2);
    b.fill();
    b.stroke();
    e.fillStyle = '#fef08a';
    e.beginPath();
    e.arc(cx, cy - 12 + crouch, 4.6, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fb923c';
    e.fillRect(cx - 9, cy + crouch, 18, 3.5);
  } else if (kind === 'blindado') {
    // Heavy industrial juggernaut with sloped front plates & bright glowing emerald rear core
    const stom = frame === 1 ? 1.5 : 0;
    b.fillStyle = '#1e293b';
    roundRectPath(b, cx - 18, cy + 12 + stom, 12, 12, 3);
    b.fill();
    b.stroke();
    roundRectPath(b, cx + 6, cy + 12 - stom, 12, 12, 3);
    b.fill();
    b.stroke();

    const grad = b.createLinearGradient(cx - 22, cy - 18, cx + 22, cy + 14);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.45, '#475569');
    grad.addColorStop(1, '#1e293b');
    b.fillStyle = grad;
    poly(b, [
      [cx + 22, cy - 12],
      [cx + 26, cy],
      [cx + 22, cy + 12],
      [cx - 16, cy + 18],
      [cx - 24, cy + 8],
      [cx - 24, cy - 8],
      [cx - 16, cy - 18],
    ]);
    b.fill();
    b.stroke();

    // Heavy front armor bevel
    b.fillStyle = '#cbd5e1';
    b.fillRect(cx + 12, cy - 10, 7, 20);
    b.strokeRect(cx + 12, cy - 10, 7, 20);

    // Highly visible rear weak-point emerald core
    e.fillStyle = '#10b981';
    e.beginPath();
    e.arc(cx - 16, cy, 8, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#d1fae5';
    e.beginPath();
    e.arc(cx - 16, cy, 4, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fbbf24';
    e.fillRect(cx + 4, cy - 4, 6, 8);
  } else if (kind === 'sombra') {
    // Hooded void wraith assassin with wispy trails
    const tail = frame === 1 ? -4 : frame === 2 ? 4 : 0;
    const grad = b.createLinearGradient(cx, cy - 22, cx, cy + 20);
    grad.addColorStop(0, '#4c1d95');
    grad.addColorStop(0.6, '#1e1b4b');
    grad.addColorStop(1, '#090612');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 21],
      [cx + 15, cy - 5],
      [cx + 13 + tail, cy + 18],
      [cx + 4, cy + 11],
      [cx - 2 + tail * 0.6, cy + 21],
      [cx - 8, cy + 12],
      [cx - 16 + tail, cy + 17],
      [cx - 15, cy - 5],
    ]);
    b.fill();
    b.stroke();

    e.fillStyle = '#f472b6';
    poly(e, [
      [cx - 7, cy - 9],
      [cx - 2, cy - 7],
      [cx - 6, cy - 5],
    ]);
    e.fill();
    poly(e, [
      [cx + 7, cy - 9],
      [cx + 2, cy - 7],
      [cx + 6, cy - 5],
    ]);
    e.fill();
    e.strokeStyle = '#c084fc';
    e.lineWidth = 1.6;
    e.beginPath();
    e.arc(cx, cy + 3, 6 + pulse * 0.4, 0, Math.PI * 2);
    e.stroke();
  } else if (kind === 'devorador') {
    // Abyssal maw-ringed horror with gravitational vortex core
    const jaw = frame === 1 ? 4 : frame === 2 ? -2 : 1;
    const grad = b.createRadialGradient(cx, cy, 4, cx, cy, 26);
    grad.addColorStop(0, '#090612');
    grad.addColorStop(0.55, '#581c87');
    grad.addColorStop(1, '#1e1b4b');
    b.fillStyle = grad;
    b.beginPath();
    b.arc(cx, cy, 24, 0, Math.PI * 2);
    b.fill();
    b.stroke();

    // Jagged chitin teeth ring
    b.fillStyle = '#e2e8f0';
    for (let t = 0; t < 8; t++) {
      const a = (t * Math.PI * 2) / 8 + frame * 0.14;
      const rOut = 24 + (t % 2 === 0 ? jaw * 0.4 : 0);
      const rIn = 12 + jaw * 0.3;
      poly(b, [
        [cx + Math.cos(a - 0.16) * rOut, cy + Math.sin(a - 0.16) * rOut],
        [cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn],
        [cx + Math.cos(a + 0.16) * rOut, cy + Math.sin(a + 0.16) * rOut],
      ]);
      b.fill();
    }

    e.strokeStyle = '#d946ef';
    e.lineWidth = 2.6;
    e.beginPath();
    e.arc(cx, cy, 10 + pulse * 0.6, 0, Math.PI * 2);
    e.stroke();
    e.fillStyle = '#f5d0fe';
    e.beginPath();
    e.arc(cx, cy, 4.2, 0, Math.PI * 2);
    e.fill();
  } else if (kind === 'forjador') {
    // Heavy foundry smith automaton with slag pauldrons & glowing magma hammer
    const heave = frame === 1 ? -2 : 1;
    const grad = b.createLinearGradient(cx - 22, cy - 22, cx + 22, cy + 22);
    grad.addColorStop(0, '#573022');
    grad.addColorStop(0.55, '#3b1f16');
    grad.addColorStop(1, '#1a0e0a');
    b.fillStyle = grad;
    poly(b, [
      [cx - 18, cy - 18 + heave],
      [cx + 18, cy - 18 + heave],
      [cx + 26, cy - 2],
      [cx + 20, cy + 20],
      [cx - 20, cy + 20],
      [cx - 26, cy - 2],
    ]);
    b.fill();
    b.stroke();

    // Heavy iron forge hammer on right arm
    b.fillStyle = '#475569';
    b.fillRect(cx + 16, cy - 20 + heave, 8, 28);
    b.strokeRect(cx + 16, cy - 20 + heave, 8, 28);
    b.fillStyle = '#334155';
    b.fillRect(cx + 10, cy - 24 + heave, 20, 12);
    b.strokeRect(cx + 10, cy - 24 + heave, 20, 12);

    // Molten anvil chest grate
    e.fillStyle = '#ea580c';
    b.fillStyle = '#1c0f0a';
    b.fillRect(cx - 10, cy - 8, 20, 16);
    e.fillRect(cx - 8, cy - 5, 16, 3.5);
    e.fillRect(cx - 8, cy + 1.5, 16, 3.5);
    e.fillStyle = '#fbbf24';
    e.fillRect(cx - 5, cy - 14 + heave, 10, 3);
    e.fillRect(cx + 12, cy - 21 + heave, 16, 6);
  } else if (kind === 'piroclasto') {
    // Armored pyromancer with dual pressurized fuel tanks & plasma nozzle
    const pulse = frame === 1 ? 1.5 : -0.5;
    b.fillStyle = '#2b1915';
    b.fillRect(cx - 18, cy - 12, 9, 24);
    b.strokeRect(cx - 18, cy - 12, 9, 24);
    b.fillRect(cx + 9, cy - 12, 9, 24);
    b.strokeRect(cx + 9, cy - 12, 9, 24);

    const grad = b.createRadialGradient(cx, cy - 4, 2, cx, cy, 18);
    grad.addColorStop(0, '#7c2d12');
    grad.addColorStop(0.6, '#431407');
    grad.addColorStop(1, '#1c0d08');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 18],
      [cx + 14, cy - 6],
      [cx + 12, cy + 14],
      [cx - 12, cy + 14],
      [cx - 14, cy - 6],
    ]);
    b.fill();
    b.stroke();

    // Forward flame nozzle
    b.fillStyle = '#475569';
    b.fillRect(cx - 5, cy + 10, 10, 11);
    b.strokeRect(cx - 5, cy + 10, 10, 11);

    e.fillStyle = '#f97316';
    e.fillRect(cx - 15, cy - 8, 3, 16);
    e.fillRect(cx + 12, cy - 8, 3, 16);
    e.fillStyle = '#fbbf24';
    e.beginPath();
    e.arc(cx, cy - 4, 6 + pulse * 0.5, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fef3c7';
    e.beginPath();
    e.arc(cx, cy + 21, 3 + pulse * 0.4, 0, Math.PI * 2);
    e.fill();
  } else if (kind === 'brasa') {
    // Agile jagged ember shard with trailing flame sparks
    const flicker = frame === 1 ? 3 : frame === 2 ? -2 : 0;
    const grad = b.createRadialGradient(cx, cy, 2, cx, cy, 18);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.55, '#f97316');
    grad.addColorStop(1, '#9a3412');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 17 - flicker * 0.5],
      [cx + 10, cy - 6],
      [cx + 16, cy + 3],
      [cx + 7, cy + 14],
      [cx, cy + 9 + flicker * 0.5],
      [cx - 7, cy + 14],
      [cx - 16, cy + 3],
      [cx - 10, cy - 6],
    ]);
    b.fill();
    b.stroke();

    e.fillStyle = '#fde047';
    poly(e, [
      [cx, cy - 12],
      [cx + 7, cy + 1],
      [cx, cy + 8],
      [cx - 7, cy + 1],
    ]);
    e.fill();
    e.fillStyle = '#fffbeb';
    e.beginPath();
    e.arc(cx, cy - 1, 3.2, 0, Math.PI * 2);
    e.fill();
  } else if (kind === 'prisma') {
    // Faceted crystalline octahedron emitter with refracting halo shards
    const shift = frame === 1 ? 2 : -1;
    const grad = b.createLinearGradient(cx - 16, cy - 20, cx + 16, cy + 20);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#082f49');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 21 - shift * 0.4],
      [cx + 15, cy - 3],
      [cx + 11, cy + 16],
      [cx, cy + 21],
      [cx - 11, cy + 16],
      [cx - 15, cy - 3],
    ]);
    b.fill();
    b.stroke();

    e.strokeStyle = '#bae6fd';
    e.lineWidth = 2.2;
    poly(e, [
      [cx, cy - 13],
      [cx + 8, cy],
      [cx, cy + 13],
      [cx - 8, cy],
    ]);
    e.stroke();
    e.fillStyle = '#f0f9ff';
    e.beginPath();
    e.arc(cx, cy, 4, 0, Math.PI * 2);
    e.fill();
  } else if (kind === 'glaciar') {
    // Heavy frosted monolith automaton with ice shoulder spikes & lance crest
    const heave = frame === 1 ? -1.5 : 1.5;
    const grad = b.createLinearGradient(cx - 22, cy - 20, cx + 22, cy + 20);
    grad.addColorStop(0, '#7dd3fc');
    grad.addColorStop(0.5, '#1e3a5f');
    grad.addColorStop(1, '#082032');
    b.fillStyle = grad;
    poly(b, [
      [cx - 16, cy - 20 + heave],
      [cx + 16, cy - 20 + heave],
      [cx + 24, cy - 4],
      [cx + 18, cy + 20],
      [cx - 18, cy + 20],
      [cx - 24, cy - 4],
    ]);
    b.fill();
    b.stroke();

    // Shoulder glacier spikes
    b.fillStyle = '#bae6fd';
    poly(b, [
      [cx - 20, cy - 10],
      [cx - 28, cy - 24 + heave],
      [cx - 11, cy - 18],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 20, cy - 10],
      [cx + 28, cy - 24 + heave],
      [cx + 11, cy - 18],
    ]);
    b.fill();
    b.stroke();

    e.fillStyle = '#38bdf8';
    e.fillRect(cx - 10, cy - 6, 20, 12);
    e.fillStyle = '#e0f2fe';
    e.fillRect(cx - 6, cy - 3, 12, 6);
  } else if (kind === 'serafin') {
    // Floating geometric astral sentinel with golden halo wings
    const wingLift = frame === 1 ? -3 : 2;
    b.fillStyle = '#164e63';
    poly(b, [
      [cx - 26, cy - 10 + wingLift],
      [cx - 8, cy - 2],
      [cx - 22, cy + 12],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 26, cy - 10 + wingLift],
      [cx + 8, cy - 2],
      [cx + 22, cy + 12],
    ]);
    b.fill();
    b.stroke();

    const grad = b.createRadialGradient(cx, cy, 2, cx, cy, 16);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.55, '#0ea5e9');
    grad.addColorStop(1, '#082f49');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 20],
      [cx + 12, cy],
      [cx, cy + 20],
      [cx - 12, cy],
    ]);
    b.fill();
    b.stroke();

    e.strokeStyle = '#fde68a';
    e.lineWidth = 2.4;
    e.beginPath();
    e.arc(cx, cy, 9, 0, Math.PI * 2);
    e.stroke();
    e.fillStyle = '#fffbeb';
    e.beginPath();
    e.arc(cx, cy, 3.8, 0, Math.PI * 2);
    e.fill();
  } else {
    // eco: fractured crystal construct with orbiting shard fragments
    const split = frame === 1 ? 3 : 0;
    const grad = b.createLinearGradient(cx - 14, cy - 18, cx + 14, cy + 18);
    grad.addColorStop(0, '#a5f3fc');
    grad.addColorStop(0.5, '#0891b2');
    grad.addColorStop(1, '#164e63');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 19],
      [cx + 12, cy - 4],
      [cx + 8, cy + 15],
      [cx - 8, cy + 15],
      [cx - 12, cy - 4],
    ]);
    b.fill();
    b.stroke();

    // Floating side shard crystals
    b.fillStyle = '#22d3ee';
    poly(b, [
      [cx - 19 - split, cy - 6],
      [cx - 13 - split, cy - 12],
      [cx - 12 - split, cy + 4],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 19 + split, cy - 6],
      [cx + 13 + split, cy - 12],
      [cx + 12 + split, cy + 4],
    ]);
    b.fill();
    b.stroke();

    e.fillStyle = '#ecfeff';
    poly(e, [
      [cx, cy - 9],
      [cx + 5, cy + 1],
      [cx, cy + 9],
      [cx - 5, cy + 1],
    ]);
    e.fill();
  }
}

function bakeBoss(
  b: CanvasRenderingContext2D,
  e: CanvasRenderingContext2D,
  bossId: BossId,
  cx: number,
  cy: number,
  frame: number
): void {
  const breathe = frame === 1 ? 2.5 : 0;
  b.strokeStyle = INK;
  b.lineWidth = 3.2;
  b.lineJoin = 'round';
  b.lineCap = 'round';

  if (bossId === 'warden') {
    // Obsidian & bronze citadel guardian
    const grad = b.createLinearGradient(cx - 42, cy - 44, cx + 42, cy + 44);
    grad.addColorStop(0, '#44403c');
    grad.addColorStop(0.5, '#1c1917');
    grad.addColorStop(1, '#090b10');
    b.fillStyle = grad;
    poly(b, [
      [cx - 26, cy - 44 - breathe],
      [cx - 10, cy - 34],
      [cx + 10, cy - 34],
      [cx + 26, cy - 44 - breathe],
      [cx + 42, cy - 18],
      [cx + 38, cy + 20],
      [cx + 18, cy + 40 + breathe],
      [cx - 18, cy + 40 + breathe],
      [cx - 38, cy + 20],
      [cx - 42, cy - 18],
    ]);
    b.fill();
    b.stroke();

    // Bronze chest trim & horned crown
    b.fillStyle = '#b45309';
    b.fillRect(cx - 24, cy - 26, 48, 8);
    b.strokeRect(cx - 24, cy - 26, 48, 8);
    poly(b, [
      [cx - 18, cy + 16],
      [cx + 18, cy + 16],
      [cx + 12, cy + 32],
      [cx - 12, cy + 32],
    ]);
    b.fill();
    b.stroke();

    // Heavy armored shoulder pauldrons
    b.fillStyle = '#292524';
    roundRectPath(b, cx - 50, cy - 20, 18, 34, 6);
    b.fill();
    b.stroke();
    roundRectPath(b, cx + 32, cy - 20, 18, 34, 6);
    b.fill();
    b.stroke();

    // Emissive furnace core & glowing eye slits
    e.fillStyle = '#f43f5e';
    e.beginPath();
    e.arc(cx, cy - 2, 16 + breathe * 0.5, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fde047';
    e.beginPath();
    e.arc(cx, cy - 2, 8.5, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fffbeb';
    e.beginPath();
    e.arc(cx, cy - 2, 4, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fb7185';
    e.fillRect(cx - 18, cy - 24, 12, 4);
    e.fillRect(cx + 6, cy - 24, 12, 4);
  } else if (bossId === 'ibera_lord') {
    // Hydrothermal biomechanical leviathan with voltaic crest & side turbines
    const grad = b.createRadialGradient(cx, cy - 10, 8, cx, cy, 52);
    grad.addColorStop(0, '#0e7490');
    grad.addColorStop(0.55, '#164e63');
    grad.addColorStop(1, '#082f49');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 48 - breathe],
      [cx + 30, cy - 30],
      [cx + 46, cy + 2],
      [cx + 36, cy + 34],
      [cx, cy + 46 + breathe],
      [cx - 36, cy + 34],
      [cx - 46, cy + 2],
      [cx - 30, cy - 30],
    ]);
    b.fill();
    b.stroke();

    // Armored dorsal fins / voltaic crest
    b.fillStyle = '#334155';
    poly(b, [
      [cx - 18, cy - 40],
      [cx - 28, cy - 54 - breathe],
      [cx - 8, cy - 44],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 18, cy - 40],
      [cx + 28, cy - 54 - breathe],
      [cx + 8, cy - 44],
    ]);
    b.fill();
    b.stroke();

    // Side hydrothermal turbine housings
    b.fillStyle = '#0f172a';
    b.beginPath();
    b.arc(cx - 42, cy + 2, 14, 0, Math.PI * 2);
    b.fill();
    b.stroke();
    b.beginPath();
    b.arc(cx + 42, cy + 2, 14, 0, Math.PI * 2);
    b.fill();
    b.stroke();

    // Emissive coolant conduits & reactor core
    e.strokeStyle = '#67e8f9';
    e.lineWidth = 4;
    e.beginPath();
    e.moveTo(cx - 36, cy + 2);
    e.lineTo(cx, cy - 2);
    e.lineTo(cx + 36, cy + 2);
    e.moveTo(cx, cy - 38);
    e.lineTo(cx, cy + 34);
    e.stroke();

    e.fillStyle = '#22d3ee';
    e.beginPath();
    e.arc(cx, cy - 2, 15 + breathe * 0.4, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#ecfeff';
    e.beginPath();
    e.arc(cx, cy - 2, 7.5, 0, Math.PI * 2);
    e.fill();
  } else if (bossId === 'nameless') {
    // Nameless: astral/abyssal monolith with crowned spectral torso & eye fissure
    const sway = frame === 1 ? 3 : -2;
    const grad = b.createLinearGradient(cx, cy - 54, cx, cy + 54);
    grad.addColorStop(0, '#581c87');
    grad.addColorStop(0.55, '#2e1065');
    grad.addColorStop(1, '#090612');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 54 - breathe],
      [cx + 22, cy - 28],
      [cx + 42, cy - 10],
      [cx + 28, cy + 20],
      [cx + 34 + sway, cy + 50],
      [cx + 10, cy + 38],
      [cx, cy + 54 + breathe],
      [cx - 10, cy + 38],
      [cx - 34 + sway, cy + 50],
      [cx - 28, cy + 20],
      [cx - 42, cy - 10],
      [cx - 22, cy - 28],
    ]);
    b.fill();
    b.stroke();

    // Jagged monolith shoulder shards
    b.fillStyle = '#3b0764';
    poly(b, [
      [cx - 36, cy - 36 - breathe],
      [cx - 50, cy - 8],
      [cx - 32, cy + 4],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 36, cy - 36 - breathe],
      [cx + 50, cy - 8],
      [cx + 32, cy + 4],
    ]);
    b.fill();
    b.stroke();

    // Central dimensional eye fissure
    e.strokeStyle = '#d946ef';
    e.lineWidth = 3.5;
    poly(e, [
      [cx, cy - 28],
      [cx + 14, cy - 2],
      [cx, cy + 22],
      [cx - 14, cy - 2],
    ]);
    e.stroke();
    e.fillStyle = '#e879f9';
    e.beginPath();
    e.ellipse(cx, cy - 2, 10, 18, 0, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#090612';
    e.beginPath();
    e.ellipse(cx, cy - 2, 3.6, 13, 0, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fdf4ff';
    e.beginPath();
    e.arc(cx, cy - 4, 2.5, 0, Math.PI * 2);
    e.fill();
  } else if (bossId === 'crucible') {
    // The Crucible: colossal blast-furnace juggernaut with smokestacks & molten heart grate
    const heave = frame === 1 ? -2 : 2;
    const grad = b.createRadialGradient(cx, cy - 8, 10, cx, cy, 56);
    grad.addColorStop(0, '#7c2d12');
    grad.addColorStop(0.55, '#3b1d14');
    grad.addColorStop(1, '#140b09');
    b.fillStyle = grad;
    poly(b, [
      [cx - 32, cy - 46 + heave],
      [cx + 32, cy - 46 + heave],
      [cx + 50, cy - 22],
      [cx + 52, cy + 18],
      [cx + 34, cy + 48 - heave],
      [cx - 34, cy + 48 - heave],
      [cx - 52, cy + 18],
      [cx - 50, cy - 22],
    ]);
    b.fill();
    b.stroke();

    // Twin upper exhaust smokestacks
    b.fillStyle = '#291813';
    b.fillRect(cx - 42, cy - 58 + heave, 16, 22);
    b.strokeRect(cx - 42, cy - 58 + heave, 16, 22);
    b.fillRect(cx + 26, cy - 58 + heave, 16, 22);
    b.strokeRect(cx + 26, cy - 58 + heave, 16, 22);

    // Reinforced shoulder plates
    b.fillStyle = '#475569';
    b.fillRect(cx - 58, cy - 20, 18, 42);
    b.strokeRect(cx - 58, cy - 20, 18, 42);
    b.fillRect(cx + 40, cy - 20, 18, 42);
    b.strokeRect(cx + 40, cy - 20, 18, 42);

    // Furnace mouth / core grate
    b.fillStyle = '#0c0705';
    b.fillRect(cx - 24, cy - 16, 48, 36);
    e.fillStyle = '#ea580c';
    e.fillRect(cx - 20, cy - 12, 40, 28);
    e.fillStyle = '#fbbf24';
    e.fillRect(cx - 16, cy - 8, 32, 16);
    b.fillStyle = '#1f1411';
    for (let gx = cx - 12; gx <= cx + 12; gx += 8) {
      b.fillRect(gx - 2, cy - 16, 4, 36);
    }

    // Glowing furnace exhaust cores & visor slits
    e.fillStyle = '#fb923c';
    e.fillRect(cx - 39, cy - 56 + heave, 10, 4);
    e.fillRect(cx + 29, cy - 56 + heave, 10, 4);
    e.fillStyle = '#fef08a';
    e.fillRect(cx - 20, cy - 32 + heave, 14, 5);
    e.fillRect(cx + 6, cy - 32 + heave, 14, 5);
    e.beginPath();
    e.arc(cx, cy, 7 + Math.abs(heave) * 0.5, 0, Math.PI * 2);
    e.fill();
  } else if (bossId === 'cryo_seraph') {
    // Cryo-Seraph: final astral-glacial seraph with crystal wings, golden halo & star core
    const lift = frame === 1 ? -3 : 2;

    // Outer glacial crystal pinions
    b.fillStyle = '#0c4a6e';
    poly(b, [
      [cx - 58, cy - 30 + lift],
      [cx - 16, cy - 10],
      [cx - 48, cy + 20],
      [cx - 26, cy + 8],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 58, cy - 30 + lift],
      [cx + 16, cy - 10],
      [cx + 48, cy + 20],
      [cx + 26, cy + 8],
    ]);
    b.fill();
    b.stroke();

    // Inner pale-ice wing blades
    b.fillStyle = '#38bdf8';
    poly(b, [
      [cx - 48, cy - 42 + lift],
      [cx - 10, cy - 18],
      [cx - 32, cy - 2],
    ]);
    b.fill();
    b.stroke();
    poly(b, [
      [cx + 48, cy - 42 + lift],
      [cx + 10, cy - 18],
      [cx + 32, cy - 2],
    ]);
    b.fill();
    b.stroke();

    // Central marble-prism diamond torso
    const grad = b.createLinearGradient(cx, cy - 52, cx, cy + 52);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#082f49');
    b.fillStyle = grad;
    poly(b, [
      [cx, cy - 54 - lift * 0.5],
      [cx + 24, cy - 18],
      [cx + 28, cy + 14],
      [cx, cy + 52 + lift * 0.5],
      [cx - 28, cy + 14],
      [cx - 24, cy - 18],
    ]);
    b.fill();
    b.stroke();

    // Golden crown halo & radiant astral core
    e.strokeStyle = '#fde68a';
    e.lineWidth = 3.5;
    e.beginPath();
    e.arc(cx, cy - 4, 24, 0, Math.PI * 2);
    e.stroke();
    e.fillStyle = '#bae6fd';
    poly(e, [
      [cx, cy - 24],
      [cx + 14, cy - 4],
      [cx, cy + 16],
      [cx - 14, cy - 4],
    ]);
    e.fill();
    e.fillStyle = '#fffbeb';
    e.beginPath();
    e.arc(cx, cy - 4, 7.5, 0, Math.PI * 2);
    e.fill();
  }
}

export function getSpriteFrameAsset(
  key: SpriteEntityKey,
  frame = 0
): SpriteFrameAsset | null {
  if (typeof document === 'undefined') return null;
  const spec = SPRITE_SPECS[key];
  const safeFrame = ((Math.floor(frame) % spec.frameCount) + spec.frameCount) % spec.frameCount;
  const cacheKey = `${key}#${safeFrame}`;
  const existing = SPRITE_CACHE.get(cacheKey);
  if (existing) return existing;

  const base = makeCanvas(spec.width, spec.height);
  const emissive = makeCanvas(spec.width, spec.height);
  const flash = makeCanvas(spec.width, spec.height);
  if (!base || !emissive || !flash) return null;

  const bctx = base.getContext('2d');
  const ectx = emissive.getContext('2d');
  const fctx = flash.getContext('2d');
  if (!bctx || !ectx || !fctx) return null;

  const cx = spec.width / 2;
  const cy = spec.height / 2;

  if (key === 'player') {
    bakePlayer(bctx, ectx, cx, cy, safeFrame);
  } else if (key.startsWith('weapon:')) {
    bakeWeapon(bctx, ectx, key.slice(7) as WeaponId, spec.width, spec.height);
  } else if (key.startsWith('relic:')) {
    bakeRelic(bctx, ectx, key.slice(6) as OffhandRelicId, cx, cy);
  } else if (
    key === 'warden' ||
    key === 'ibera_lord' ||
    key === 'nameless' ||
    key === 'crucible' ||
    key === 'cryo_seraph'
  ) {
    bakeBoss(bctx, ectx, key, cx, cy, safeFrame);
  } else {
    bakeCommonEnemy(bctx, ectx, key as Exclude<EnemyKind, 'boss'>, cx, cy, safeFrame);
  }

  // Pre-bake pure white hit-flash silhouette once from base + emissive
  fctx.drawImage(base, 0, 0);
  fctx.drawImage(emissive, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#ffffff';
  fctx.fillRect(0, 0, spec.width, spec.height);
  fctx.globalCompositeOperation = 'source-over';

  const asset: SpriteFrameAsset = {
    base,
    emissive,
    flash,
    width: spec.width,
    height: spec.height,
  };
  SPRITE_CACHE.set(cacheKey, asset);
  return asset;
}

export function drawSpriteAsset(
  ctx: CanvasRenderingContext2D,
  asset: SpriteFrameAsset,
  x: number,
  y: number,
  drawWidth: number,
  drawHeight: number,
  options?: { flipX?: boolean; flipY?: boolean; flash?: boolean; alpha?: number }
): void {
  ctx.save();
  if (options?.alpha !== undefined) ctx.globalAlpha *= options.alpha;
  ctx.translate(x, y);
  if (options?.flipX || options?.flipY) {
    ctx.scale(options.flipX ? -1 : 1, options.flipY ? -1 : 1);
  }
  ctx.imageSmoothingEnabled = true;
  if (options?.flash) {
    ctx.drawImage(asset.flash, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  } else {
    ctx.drawImage(asset.base, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.drawImage(asset.emissive, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  }
  ctx.restore();
}
