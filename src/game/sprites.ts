import { BossId, EnemyKind, WeaponId } from './types';

export type SpriteEntityKey =
  | 'player'
  | Exclude<EnemyKind, 'boss'>
  | BossId
  | `weapon:${WeaponId}`;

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
];

export const ALL_SPRITE_BOSS_IDS: readonly BossId[] = ['warden', 'ibera_lord', 'nameless'];

export const ALL_SPRITE_WEAPON_IDS: readonly WeaponId[] = [
  'pulse',
  'scatter_blaster',
  'railgun',
  'plasma_smg',
  'plasma_launcher',
  'ricochet_disc',
  'arc_cannon',
  'sonic_wave',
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
  warden: { key: 'warden', width: 128, height: 128, frameCount: 2, fps: 3.2 },
  ibera_lord: { key: 'ibera_lord', width: 132, height: 132, frameCount: 2, fps: 4 },
  nameless: { key: 'nameless', width: 136, height: 136, frameCount: 2, fps: 3.6 },
  'weapon:pulse': { key: 'weapon:pulse', width: 64, height: 32, frameCount: 1, fps: 1 },
  'weapon:scatter_blaster': { key: 'weapon:scatter_blaster', width: 64, height: 32, frameCount: 1, fps: 1 },
  'weapon:railgun': { key: 'weapon:railgun', width: 80, height: 32, frameCount: 1, fps: 1 },
  'weapon:plasma_smg': { key: 'weapon:plasma_smg', width: 60, height: 32, frameCount: 1, fps: 1 },
  'weapon:plasma_launcher': { key: 'weapon:plasma_launcher', width: 72, height: 36, frameCount: 1, fps: 1 },
  'weapon:ricochet_disc': { key: 'weapon:ricochet_disc', width: 64, height: 36, frameCount: 1, fps: 1 },
  'weapon:arc_cannon': { key: 'weapon:arc_cannon', width: 72, height: 36, frameCount: 1, fps: 1 },
  'weapon:sonic_wave': { key: 'weapon:sonic_wave', width: 68, height: 36, frameCount: 1, fps: 1 },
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
  id: WeaponId,
  _w: number,
  h: number
): void {
  const ox = 10;
  const cy = h / 2;
  b.strokeStyle = INK;
  b.lineWidth = 2.2;
  b.lineCap = 'round';
  b.lineJoin = 'round';

  if (id === 'pulse') {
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
  } else if (id === 'scatter_blaster') {
    b.fillStyle = '#292524';
    roundRectPath(b, ox, cy - 7, 22, 14, 2);
    b.fill();
    b.stroke();
    b.fillStyle = '#475569';
    b.fillRect(ox + 18, cy - 6.5, 22, 5.5);
    b.strokeRect(ox + 18, cy - 6.5, 22, 5.5);
    b.fillRect(ox + 18, cy + 1, 22, 5.5);
    b.strokeRect(ox + 18, cy + 1, 22, 5.5);
    e.fillStyle = '#fb923c';
    e.fillRect(ox + 8, cy - 3.5, 8, 7);
    e.fillStyle = '#fed7aa';
    e.fillRect(ox + 23, cy - 4.5, 3, 2);
    e.fillRect(ox + 23, cy + 2.5, 3, 2);
  } else if (id === 'railgun') {
    b.fillStyle = '#1e293b';
    roundRectPath(b, ox, cy - 6, 20, 12, 2);
    b.fill();
    b.stroke();
    b.fillStyle = '#334155';
    b.fillRect(ox + 18, cy - 6.5, 44, 4);
    b.strokeRect(ox + 18, cy - 6.5, 44, 4);
    b.fillRect(ox + 18, cy + 2.5, 44, 4);
    b.strokeRect(ox + 18, cy + 2.5, 44, 4);
    e.fillStyle = '#22d3ee';
    e.fillRect(ox + 16, cy - 2, 46, 4);
    e.fillStyle = '#e0f2fe';
    e.fillRect(ox + 22, cy - 0.8, 38, 1.6);
  } else if (id === 'plasma_smg') {
    b.fillStyle = '#1e293b';
    roundRectPath(b, ox, cy - 5.5, 30, 11, 2.5);
    b.fill();
    b.stroke();
    b.fillStyle = '#0f172a';
    b.fillRect(ox + 12, cy + 4, 8, 9);
    b.strokeRect(ox + 12, cy + 4, 8, 9);
    b.fillStyle = '#334155';
    b.fillRect(ox + 28, cy - 3.5, 10, 7);
    b.strokeRect(ox + 28, cy - 3.5, 10, 7);
    e.fillStyle = '#34d399';
    e.fillRect(ox + 5, cy - 2, 20, 3);
    e.fillRect(ox + 13.5, cy + 6, 5, 5);
  } else if (id === 'plasma_launcher') {
    b.fillStyle = '#2e1065';
    roundRectPath(b, ox, cy - 8.5, 44, 17, 4);
    b.fill();
    b.stroke();
    b.fillStyle = '#475569';
    b.fillRect(ox + 38, cy - 9.5, 10, 19);
    b.strokeRect(ox + 38, cy - 9.5, 10, 19);
    e.fillStyle = '#e879f9';
    e.beginPath();
    e.arc(ox + 20, cy, 5.5, 0, Math.PI * 2);
    e.fill();
    e.fillStyle = '#fae8ff';
    e.beginPath();
    e.arc(ox + 20, cy, 2.6, 0, Math.PI * 2);
    e.fill();
  } else if (id === 'ricochet_disc') {
    b.fillStyle = '#1e293b';
    roundRectPath(b, ox, cy - 6, 22, 12, 2);
    b.fill();
    b.stroke();
    b.fillStyle = '#334155';
    b.fillRect(ox + 20, cy - 8.5, 16, 4);
    b.strokeRect(ox + 20, cy - 8.5, 16, 4);
    b.fillRect(ox + 20, cy + 4.5, 16, 4);
    b.strokeRect(ox + 20, cy + 4.5, 16, 4);
    e.strokeStyle = '#2dd4bf';
    e.lineWidth = 2.6;
    e.beginPath();
    e.arc(ox + 32, cy, 6.2, 0, Math.PI * 2);
    e.stroke();
    e.fillStyle = '#ccfbf1';
    e.beginPath();
    e.arc(ox + 32, cy, 2.3, 0, Math.PI * 2);
    e.fill();
  } else if (id === 'arc_cannon') {
    b.fillStyle = '#1e293b';
    roundRectPath(b, ox, cy - 6, 26, 12, 2.5);
    b.fill();
    b.stroke();
    // Tesla coil rings
    b.fillStyle = '#64748b';
    for (let r = 0; r < 3; r++) {
      b.fillRect(ox + 26 + r * 7, cy - 8.5 + r * 1, 4.5, 17 - r * 2);
      b.strokeRect(ox + 26 + r * 7, cy - 8.5 + r * 1, 4.5, 17 - r * 2);
    }
    e.fillStyle = '#facc15';
    e.beginPath();
    e.arc(ox + 49, cy, 4.2, 0, Math.PI * 2);
    e.fill();
    e.strokeStyle = '#fef08a';
    e.lineWidth = 1.8;
    e.beginPath();
    e.moveTo(ox + 18, cy);
    e.lineTo(ox + 31, cy - 3);
    e.lineTo(ox + 39, cy + 3);
    e.lineTo(ox + 48, cy);
    e.stroke();
  } else {
    // sonic_wave parabolic emitter
    b.fillStyle = '#1e293b';
    roundRectPath(b, ox, cy - 5.5, 24, 11, 2.5);
    b.fill();
    b.stroke();
    b.fillStyle = '#334155';
    poly(b, [
      [ox + 22, cy - 4],
      [ox + 40, cy - 12],
      [ox + 44, cy - 9],
      [ox + 34, cy],
      [ox + 44, cy + 9],
      [ox + 40, cy + 12],
      [ox + 22, cy + 4],
    ]);
    b.fill();
    b.stroke();
    e.strokeStyle = '#818cf8';
    e.lineWidth = 2.4;
    e.beginPath();
    e.arc(ox + 34, cy, 7.5, -Math.PI * 0.42, Math.PI * 0.42);
    e.stroke();
    e.strokeStyle = '#c7d2fe';
    e.lineWidth = 1.6;
    e.beginPath();
    e.arc(ox + 34, cy, 4.2, -Math.PI * 0.45, Math.PI * 0.45);
    e.stroke();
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
  } else {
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
  } else if (key === 'warden' || key === 'ibera_lord' || key === 'nameless') {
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
