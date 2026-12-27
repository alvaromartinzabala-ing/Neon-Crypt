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

export const ALL_SPRITE_WEAPON_IDS: readonly WeaponId[] = [
  'pulse',
  'smg',
  'shotgun',
  'rail',
  'plasma_blaster',
];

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
  'weapon:smg': { key: 'weapon:smg', width: 64, height: 32, frameCount: 1, fps: 1 },
  'weapon:shotgun': { key: 'weapon:shotgun', width: 72, height: 32, frameCount: 1, fps: 1 },
  'weapon:rail': { key: 'weapon:rail', width: 76, height: 32, frameCount: 1, fps: 1 },
  'weapon:plasma_blaster': { key: 'weapon:plasma_blaster', width: 72, height: 36, frameCount: 1, fps: 1 },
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
const FILTERED_SPRITE_CACHE = new Map<string, SpriteFrameAsset>();
const MAX_FILTERED_SPRITE_CACHE = 128;

export function getSpriteCacheSize(): number {
  return SPRITE_CACHE.size;
}

export function clearSpriteCache(): void {
  SPRITE_CACHE.clear();
  FILTERED_SPRITE_CACHE.clear();
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Deep retro plum-black comic/pixel ink outline
const INK = '#0a0514';
const INK_RGB: readonly [number, number, number] = [10, 5, 20];

/**
 * Crisp integer-snapped pixel-art surface helper.
 * Sprites are drawn at half-res (e.g. 36x36 for player, 64x64 for bosses),
 * auto-outlined with 1px plum-black ink, and upscaled 2x with nearest-neighbor.
 */
class PixelPainter {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly w: number;
  public readonly h: number;

  constructor(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.w = w;
    this.h = h;
    this.ctx.imageSmoothingEnabled = false;
  }

  public px(x: number, y: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = -Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    this.ctx.fillStyle = color;
    while (true) {
      this.ctx.fillRect(ix0, iy0, 1, 1);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public disc(cx: number, cy: number, r: number, color: string): void {
    this.ellipse(cx, cy, r, r, color);
  }

  public ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    if (rx <= 0 || ry <= 0) return;
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const irx = Math.ceil(rx);
    const iry = Math.ceil(ry);
    this.ctx.fillStyle = color;
    for (let dy = -iry; dy <= iry; dy++) {
      for (let dx = -irx; dx <= irx; dx++) {
        const nx = dx / rx;
        const ny = dy / ry;
        if (nx * nx + ny * ny <= 1.0) {
          this.ctx.fillRect(icx + dx, icy + dy, 1, 1);
        }
      }
    }
  }

  /** Draws a chunky cel-shaded pixel ellipse with Bayer checkerboard dither bands. */
  public shadedEllipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    dark: string,
    mid: string,
    light: string,
    specular?: string
  ): void {
    if (rx <= 0 || ry <= 0) return;
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const irx = Math.ceil(rx);
    const iry = Math.ceil(ry);
    for (let dy = -iry; dy <= iry; dy++) {
      for (let dx = -irx; dx <= irx; dx++) {
        const nx = dx / rx;
        const ny = dy / ry;
        const d2 = nx * nx + ny * ny;
        if (d2 > 1.0) continue;
        // Top-left directional lighting scalar
        const shade = -nx * 0.48 - ny * 0.62 + (1 - Math.sqrt(d2)) * 0.42;
        const dither = ((icx + dx + icy + dy) & 1) === 0 ? 0.09 : -0.09;
        const v = shade + dither;
        let col = mid;
        if (specular && v > 0.72) col = specular;
        else if (v > 0.34) col = light;
        else if (v < -0.18) col = dark;
        this.ctx.fillStyle = col;
        this.ctx.fillRect(icx + dx, icy + dy, 1, 1);
      }
    }
  }

  public shadedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    dark: string,
    mid: string,
    light: string
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    this.rect(ix, iy, iw, ih, mid);
    this.rect(ix, iy, iw, Math.max(1, Math.floor(ih * 0.28)), light);
    this.rect(ix, iy + ih - Math.max(1, Math.floor(ih * 0.28)), iw, Math.max(1, Math.floor(ih * 0.28)), dark);
    this.rect(ix, iy, 1, ih, light);
    this.rect(ix + iw - 1, iy, 1, ih, dark);
  }

  public poly(pts: ReadonlyArray<readonly [number, number]>, color: string): void {
    if (pts.length < 3) return;
    let minY = this.h;
    let maxY = 0;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i][1] < minY) minY = pts[i][1];
      if (pts[i][1] > maxY) maxY = pts[i][1];
    }
    minY = Math.max(0, Math.floor(minY));
    maxY = Math.min(this.h - 1, Math.ceil(maxY));
    this.ctx.fillStyle = color;

    for (let y = minY; y <= maxY; y++) {
      const scanY = y + 0.5;
      const xs: number[] = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0];
        const yi = pts[i][1];
        const xj = pts[j][0];
        const yj = pts[j][1];
        if ((yi > scanY) !== (yj > scanY)) {
          const xInt = xi + ((scanY - yi) * (xj - xi)) / (yj - yi);
          xs.push(xInt);
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xStart = Math.max(0, Math.floor(xs[k] + 0.25));
        const xEnd = Math.min(this.w - 1, Math.floor(xs[k + 1] + 0.25));
        if (xEnd >= xStart) {
          this.ctx.fillRect(xStart, y, xEnd - xStart + 1, 1);
        }
      }
    }
  }

  /** Draws expressive rounded Isaac-inspired eye with bright pupil & dark rim. */
  public eye(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    iris: string,
    glint = '#ffffff',
    socket = INK
  ): void {
    this.ellipse(cx, cy, rx + 0.7, ry + 0.7, socket);
    this.ellipse(cx, cy, rx, ry, iris);
    this.px(cx + (rx >= 2 ? 0.5 : 0), cy - (ry >= 2 ? 0.6 : 0), glint);
  }

  /** Adds a razor-sharp 4-neighbor outer pixel outline around all opaque pixels. */
  public applyOutline(rgb: readonly [number, number, number] = INK_RGB): void {
    const img = this.ctx.getImageData(0, 0, this.w, this.h);
    const src = img.data;
    const out = new Uint8ClampedArray(src);
    const w = this.w;
    const h = this.h;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (src[idx + 3] > 20) continue;
        const left = x > 0 && src[idx - 4 + 3] > 40;
        const right = x < w - 1 && src[idx + 4 + 3] > 40;
        const up = y > 0 && src[idx - w * 4 + 3] > 40;
        const down = y < h - 1 && src[idx + w * 4 + 3] > 40;
        if (left || right || up || down) {
          out[idx] = rgb[0];
          out[idx + 1] = rgb[1];
          out[idx + 2] = rgb[2];
          out[idx + 3] = 255;
        }
      }
    }
    img.data.set(out);
    this.ctx.putImageData(img, 0, 0);
  }
}

/**
 * Player ("The Hooded Crypt Seeker") — expressive chunky chibi silhouette:
 * Oversized rounded cowl hood, big expressive glowing cyan eyes, cute tucked poncho/scarf,
 * flapping cape tail, and waddling stubby boots (4 frames).
 */
function bakePlayer(
  b: PixelPainter,
  e: PixelPainter,
  cx: number,
  cy: number,
  frame: number
): void {
  const stepL = frame === 1 ? -2 : frame === 3 ? 2 : 0;
  const stepR = -stepL;
  const bob = frame === 1 || frame === 3 ? -1 : 0;
  const sway = frame === 1 ? -2 : frame === 2 ? 1 : frame === 3 ? 2 : 0;

  // Flowing tattered scarf tail behind head/shoulders
  b.poly(
    [
      [cx - 5, cy - 1 + bob],
      [cx - 13, cy + 2 + Math.round(sway * 0.5)],
      [cx - 14, cy + 8 + sway],
      [cx - 8, cy + 7 + bob],
      [cx - 5, cy + 10 + Math.round(sway * 0.6)],
      [cx - 1, cy + 5 + bob],
    ],
    '#0e7490'
  );
  b.poly(
    [
      [cx - 6, cy + bob],
      [cx - 11, cy + 3 + Math.round(sway * 0.4)],
      [cx - 11, cy + 6 + Math.round(sway * 0.8)],
      [cx - 5, cy + 4 + bob],
    ],
    '#22d3ee'
  );

  // Stubby chunky waddling boots
  b.shadedRect(cx - 5 + stepL, cy + 7, 4, 5, '#0f172a', '#1e293b', '#475569');
  b.shadedRect(cx + 1 + stepR, cy + 7, 4, 5, '#0f172a', '#1e293b', '#475569');

  // Chunky little hooded cloak torso / poncho
  b.shadedEllipse(cx, cy + 5 + bob, 7.5, 5.2, '#0c4a6e', '#1e293b', '#334155');
  // Scarf wrap around neck
  b.rect(cx - 6, cy + 2 + bob, 12, 3, '#0891b2');
  b.rect(cx - 5, cy + 2 + bob, 10, 1, '#67e8f9');
  // Tiny stubby glove hands
  b.disc(cx - 7, cy + 5 + bob, 2, '#475569');
  b.disc(cx + 7, cy + 5 + bob, 2, '#64748b');

  // Oversized expressive chibi hood head (~60% of character!)
  b.shadedEllipse(cx, cy - 4 + bob, 9.2, 8.2, '#1e293b', '#334155', '#64748b', '#94a3b8');
  // Pointy hood crest curl at back-top
  b.poly(
    [
      [cx - 8, cy - 7 + bob],
      [cx - 12, cy - 11 + bob],
      [cx - 3, cy - 12 + bob],
    ],
    '#475569'
  );
  // Subtle forehead pale rim stitch
  b.rect(cx - 4, cy - 11 + bob, 8, 1, '#cbd5e1');

  // Deep shadowy hood face opening
  b.ellipse(cx + 1, cy - 3 + bob, 6.2, 4.8, '#0b0618');
  b.ellipse(cx + 1, cy - 4 + bob, 5.4, 3.6, '#130b26');

  // Cute rosy/cool cheek ticks inside mask
  b.px(cx - 3, cy - 1 + bob, '#38bdf8');
  b.px(cx + 5, cy - 1 + bob, '#38bdf8');

  // Emissive expressive eyes (wide, alive, subtle squint on frame 2)
  const eyeRy = frame === 2 ? 1.5 : 2.1;
  e.eye(cx - 1.5, cy - 3.5 + bob, 1.8, eyeRy, '#22d3ee', '#f0f9ff', '#0b0618');
  e.eye(cx + 3.8, cy - 3.5 + bob, 1.8, eyeRy, '#22d3ee', '#f0f9ff', '#0b0618');

  // Glowing chest core charm pin
  e.rect(cx, cy + 5 + bob, 2, 2, '#67e8f9');
  e.px(cx, cy + 5 + bob, '#ffffff');
}

function bakeWeapon(b: PixelPainter, e: PixelPainter, weaponId: WeaponId, cx: number, cy: number): void {
  if (weaponId === 'smg') {
    // Compact rapid-fire emerald Viper SMG with extended vertical mag & perforated shroud
    const ox = cx - 9;
    b.shadedRect(ox - 2, cy - 3, 5, 4, '#0f172a', '#1e293b', '#475569'); // folding stub stock
    b.shadedRect(ox + 1, cy - 4, 13, 6, '#0f172a', '#334155', '#64748b'); // compact receiver
    b.shadedRect(ox + 14, cy - 2, 7, 3, '#1e293b', '#475569', '#94a3b8'); // stub barrel
    b.rect(ox + 3, cy + 2, 3, 4, '#1e293b'); // grip
    b.rect(ox + 9, cy + 2, 3, 6, '#0f172a'); // tall curved SMG mag
    b.rect(ox + 10, cy + 3, 1, 4, '#10b981');
    b.rect(ox + 6, cy - 5, 4, 1, '#94a3b8'); // reflex dot rail
    e.rect(ox + 4, cy - 2, 7, 2, '#34d399');
    e.rect(ox + 6, cy - 2, 4, 1, '#d1fae5');
    e.rect(ox + 20, cy - 1, 2, 1, '#6ee7b7');
    return;
  }

  if (weaponId === 'shotgun') {
    // Heavy Crypt Scatter trench shotgun: warm walnut stock, twin wide brass-capped barrel & pump
    const ox = cx - 12;
    b.shadedRect(ox - 1, cy - 1, 7, 5, '#451a03', '#78350f', '#b45309'); // wood stock
    b.shadedRect(ox + 4, cy - 3, 10, 6, '#1e293b', '#475569', '#94a3b8'); // receiver
    b.shadedRect(ox + 12, cy - 4, 12, 5, '#0f172a', '#334155', '#94a3b8'); // chunky double barrel
    b.shadedRect(ox + 13, cy + 1, 7, 3, '#451a03', '#92400e', '#d97706'); // wood pump grip
    b.rect(ox + 22, cy - 4, 2, 5, '#f59e0b'); // brass choke ring
    e.rect(ox + 7, cy - 1, 5, 2, '#fb923c');
    e.rect(ox + 23, cy - 3, 2, 3, '#fde047');
    return;
  }

  if (weaponId === 'rail') {
    // Sleek Void Railgun: split twin accelerator prongs & crackling magenta plasma core
    const ox = cx - 13;
    b.shadedRect(ox, cy - 2, 8, 5, '#1e1033', '#3b1d5e', '#6d28d9'); // chassis butt
    b.shadedRect(ox + 6, cy - 3, 11, 6, '#0f172a', '#1e293b', '#64748b'); // capacitor core
    // Split twin rail prongs leaving glowing gap down center
    b.shadedRect(ox + 14, cy - 4, 14, 2, '#1e293b', '#475569', '#cbd5e1');
    b.shadedRect(ox + 14, cy + 2, 14, 2, '#1e293b', '#475569', '#cbd5e1');
    b.rect(ox + 6, cy + 3, 3, 3, '#1e293b');
    b.rect(ox + 12, cy - 5, 4, 2, '#a855f7'); // scope node
    e.rect(ox + 8, cy - 1, 18, 2, '#e879f9');
    e.rect(ox + 14, cy, 12, 1, '#fdf4ff');
    e.rect(ox + 26, cy - 1, 2, 2, '#f0abfc');
    return;
  }

  if (weaponId === 'plasma_blaster') {
    // Bulky Inferno Cannon: armored orange-iron drum, twin exhaust vents & blazing core tank
    const ox = cx - 11;
    b.shadedRect(ox, cy - 3, 10, 7, '#1c1917', '#44403c', '#78716c'); // rear housing
    b.shadedRect(ox + 8, cy - 5, 11, 10, '#431407', '#9a3412', '#f97316'); // armored furnace drum
    b.shadedRect(ox + 18, cy - 4, 6, 8, '#0f172a', '#334155', '#64748b'); // flared mortar nozzle
    b.rect(ox + 3, cy + 4, 4, 3, '#1c1917');
    b.rect(ox + 10, cy - 6, 2, 2, '#78716c'); // vent cap
    b.rect(ox + 14, cy - 6, 2, 2, '#78716c');
    e.rect(ox + 10, cy - 2, 7, 4, '#ff9914');
    e.rect(ox + 11, cy - 1, 5, 2, '#fff04d');
    e.rect(ox + 22, cy - 2, 2, 4, '#ff4229');
    e.rect(ox + 23, cy - 1, 1, 2, '#fff04d');
    return;
  }

  // Chunky retro pixel Pulse Carbine
  const ox = cx - 10;
  b.shadedRect(ox, cy - 3, 18, 6, '#0f172a', '#334155', '#64748b');
  b.shadedRect(ox + 15, cy - 2, 6, 4, '#1e293b', '#475569', '#94a3b8');
  b.rect(ox + 3, cy + 3, 4, 3, '#1e293b');
  b.rect(ox + 10, cy + 2, 3, 2, '#0f172a');
  // Top iron sight nub
  b.rect(ox + 16, cy - 4, 2, 2, '#94a3b8');
  // Glowing cyan energy chamber & muzzle core
  e.rect(ox + 4, cy - 1, 9, 2, '#22d3ee');
  e.rect(ox + 6, cy - 1, 5, 1, '#e0f2fe');
  e.rect(ox + 20, cy - 1, 2, 2, '#7dd3fc');
}

function bakeRelic(
  b: PixelPainter,
  e: PixelPainter,
  id: OffhandRelicId,
  cx: number,
  cy: number
): void {
  if (id === 'healing_potion') {
    // Chunky bubbly pixel health flask with heart highlight
    b.shadedRect(cx - 2, cy - 9, 4, 3, '#78350f', '#b45309', '#d97706');
    b.rect(cx - 3, cy - 6, 6, 2, '#94a3b8');
    b.shadedEllipse(cx, cy + 2, 6.5, 6.5, '#4c0519', '#9f1239', '#e11d48', '#fda4af');
    e.ellipse(cx, cy + 3, 4.5, 4.2, '#fb7185');
    e.rect(cx - 1, cy + 1, 2, 5, '#fff1f2');
    e.rect(cx - 3, cy + 2, 6, 2, '#fff1f2');
    // Glossy glass bubble gleam
    b.rect(cx - 4, cy - 1, 2, 2, '#ffe4e6');
  } else if (id === 'aegis_core') {
    // Chunky retro hexagonal shield gem
    b.poly(
      [
        [cx, cy - 9],
        [cx + 8, cy - 4],
        [cx + 6, cy + 5],
        [cx, cy + 9],
        [cx - 6, cy + 5],
        [cx - 8, cy - 4],
      ],
      '#0369a1'
    );
    b.poly(
      [
        [cx, cy - 7],
        [cx + 6, cy - 3],
        [cx + 5, cy + 4],
        [cx, cy + 7],
        [cx - 5, cy + 4],
        [cx - 6, cy - 3],
      ],
      '#0ea5e9'
    );
    b.rect(cx - 3, cy - 5, 3, 2, '#bae6fd');
    e.disc(cx, cy, 3.2, '#38bdf8');
    e.rect(cx - 1, cy - 1, 2, 2, '#f0f9ff');
  } else if (id === 'immortality_totem') {
    // Chunky cute golden winged idol with crying emerald eyes
    b.poly([[cx - 9, cy - 3], [cx - 3, cy - 1], [cx - 4, cy + 3], [cx - 9, cy + 1]], '#fbbf24');
    b.poly([[cx + 9, cy - 3], [cx + 3, cy - 1], [cx + 4, cy + 3], [cx + 9, cy + 1]], '#fbbf24');
    b.shadedRect(cx - 4, cy - 7, 8, 14, '#78350f', '#d97706', '#fde68a');
    b.rect(cx - 3, cy - 8, 6, 2, '#fef08a');
    e.rect(cx - 3, cy - 4, 2, 2, '#34d399');
    e.rect(cx + 1, cy - 4, 2, 2, '#34d399');
    e.rect(cx - 1, cy + 1, 2, 3, '#fef9c3');
  } else {
    // emp_pulse: chunky purple spark bomb coil
    b.shadedEllipse(cx, cy, 6.2, 6.2, '#2e1065', '#6b21a8', '#a855f7', '#e9d5ff');
    b.rect(cx - 9, cy - 2, 3, 4, '#64748b');
    b.rect(cx + 6, cy - 2, 3, 4, '#64748b');
    b.rect(cx - 2, cy - 9, 4, 3, '#64748b');
    b.rect(cx - 2, cy + 6, 4, 3, '#64748b');
    e.disc(cx, cy, 3.2, '#e879f9');
    e.line(cx + 1, cy - 3, cx - 2, cy, '#ffffff');
    e.line(cx - 2, cy, cx + 1, cy, '#ffffff');
    e.line(cx + 1, cy, cx - 1, cy + 3, '#ffffff');
  }
}

function bakeCommonEnemy(
  b: PixelPainter,
  e: PixelPainter,
  kind: Exclude<EnemyKind, 'boss'>,
  cx: number,
  cy: number,
  frame: number
): void {
  const bob = frame === 1 ? -1 : frame === 2 ? 1 : 0;

  if (kind === 'rusher') {
    // Faces RIGHT (+X): frenzied horned crimson imp-hound with wild bulging eyes & toothy grin
    const leg = frame === 1 ? 2 : frame === 2 ? -2 : 0;
    // Stubby charging legs
    b.rect(cx - 8 + leg, cy + 5, 4, 4, '#4c0519');
    b.rect(cx - 8 - leg, cy - 9, 4, 4, '#4c0519');
    b.rect(cx + 1 - leg, cy + 6, 4, 4, '#881337');
    b.rect(cx + 1 + leg, cy - 10, 4, 4, '#881337');
    // Swept bone horns pointing back
    b.poly([[cx - 2, cy - 7], [cx - 10, cy - 12], [cx - 6, cy - 4]], '#fef3c7');
    b.poly([[cx - 2, cy + 7], [cx - 10, cy + 12], [cx - 6, cy + 4]], '#fef3c7');
    // Chunky round crimson body/head
    b.shadedEllipse(cx, cy, 9.2, 8.2, '#4c0519', '#be123c', '#f43f5e', '#fda4af');
    // Wide manic toothy grin on right front
    b.ellipse(cx + 5, cy, 4.2, 5.2, '#1c050d');
    b.px(cx + 6, cy - 3, '#ffffff');
    b.px(cx + 6, cy, '#ffffff');
    b.px(cx + 6, cy + 3, '#ffffff');
    // Bulging furious yellow eyes
    e.eye(cx + 2, cy - 4.2, 2.2, 2, '#fde047', '#ffffff');
    e.eye(cx + 2, cy + 4.2, 2.2, 2, '#fde047', '#ffffff');
  } else if (kind === 'sniper') {
    // Tall pointy-hooded pale cyclops watcher with giant staring violet eye
    b.poly(
      [
        [cx - 8, cy + 9],
        [cx - 7, cy - 3 + bob],
        [cx, cy - 12 + bob],
        [cx + 7, cy - 3 + bob],
        [cx + 8, cy + 9],
        [cx + 3, cy + 7 + (frame === 1 ? 1 : 0)],
        [cx, cy + 10],
        [cx - 3, cy + 7],
      ],
      '#3b0764'
    );
    b.poly(
      [
        [cx - 5, cy + 6],
        [cx - 5, cy - 3 + bob],
        [cx, cy - 9 + bob],
        [cx + 5, cy - 3 + bob],
        [cx + 5, cy + 6],
      ],
      '#6d28d9'
    );
    // Pointy hood highlight
    b.line(cx - 4, cy - 3 + bob, cx, cy - 9 + bob, '#c084fc');
    // Side brass spyglass lens tube
    b.shadedRect(cx + 5, cy - 2 + bob, 8, 3, '#1e1b4b', '#475569', '#94a3b8');
    // Huge creepy peeking cyclops eye
    b.ellipse(cx, cy - 1 + bob, 4.4, 4.1, '#0b0618');
    e.eye(cx, cy - 1 + bob, 3.2, 3.1, '#f0abfc', '#ffffff', '#0b0618');
    e.px(cx + 12, cy - 1 + bob, '#e879f9');
  } else if (kind === 'shotgunner') {
    // Chunky bulbous orange furnace-toad brute with puffed cheeks & twin wide blunderbusses
    const step = frame === 1 ? 1 : 0;
    b.shadedRect(cx - 8, cy + 7 + step, 5, 4, '#292524', '#44403c', '#78716c');
    b.shadedRect(cx + 3, cy + 7 - step, 5, 4, '#292524', '#44403c', '#78716c');
    b.shadedEllipse(cx - 1, cy + bob, 9.8, 9.0, '#7c2d12', '#c2410c', '#fb923c', '#fed7aa');
    // Twin heavy wide snout cannons protruding right
    b.shadedRect(cx + 6, cy - 5 + bob, 7, 4, '#0f172a', '#334155', '#94a3b8');
    b.shadedRect(cx + 6, cy + 1 + bob, 7, 4, '#0f172a', '#334155', '#94a3b8');
    // Puffed grumpy cheeks & furrowed unibrow
    b.rect(cx - 7, cy - 5 + bob, 11, 2, '#431407');
    b.ellipse(cx - 5, cy + 2 + bob, 2.5, 2, '#f97316');
    // Angry glowing yellow eyes
    e.eye(cx - 4, cy - 2 + bob, 2.1, 1.8, '#fde047', '#ffffff');
    e.eye(cx + 2, cy - 2 + bob, 2.1, 1.8, '#fde047', '#ffffff');
    e.px(cx + 12, cy - 3 + bob, '#fbbf24');
    e.px(cx + 12, cy + 3 + bob, '#fbbf24');
  } else if (kind === 'orbiter') {
    // Floating wide-eyed cyan eyeball-orb with cracked metal eyelids & orbiting beads
    const orbitOff = frame === 1 ? 1 : 0;
    // Outer metal eyelid petals
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + (frame === 1 ? 0.25 : 0);
      const bx = cx + Math.cos(ang) * (11 + orbitOff);
      const by = cy + Math.sin(ang) * (11 + orbitOff);
      b.disc(bx, by, 2.5, '#334155');
      e.px(bx, by, '#67e8f9');
    }
    // Giant glossy floating eyeball head
    b.shadedEllipse(cx, cy + bob * 0.5, 9, 8.6, '#082f49', '#cbd5e1', '#f8fafc', '#ffffff');
    // Armored upper & lower eyelid caps
    b.poly([[cx - 9, cy - 2 + bob * 0.5], [cx - 5, cy - 8 + bob * 0.5], [cx + 5, cy - 8 + bob * 0.5], [cx + 9, cy - 2 + bob * 0.5]], '#1e293b');
    b.poly([[cx - 8, cy + 5 + bob * 0.5], [cx, cy + 9 + bob * 0.5], [cx + 8, cy + 5 + bob * 0.5]], '#0f172a');
    // Giant staring cyan iris
    e.disc(cx, cy + 1 + bob * 0.5, 4.4, '#0284c7');
    e.disc(cx, cy + 1 + bob * 0.5, 3.0, '#38bdf8');
    e.disc(cx + 0.5, cy + 1 + bob * 0.5, 1.4, '#082f49');
    e.rect(cx - 2, cy - 1 + bob * 0.5, 2, 2, '#ffffff');
  } else if (kind === 'shieldbearer') {
    // Dumpy round iron pot-knight dumpling with tuft plume & bright peeking visor eyes
    const step = frame === 1 ? 1 : 0;
    b.shadedRect(cx - 7, cy + 8 + step, 5, 4, '#0f172a', '#334155', '#64748b');
    b.shadedRect(cx + 2, cy + 8 - step, 5, 4, '#0f172a', '#334155', '#64748b');
    // Chunky iron plume crest
    b.poly([[cx - 2, cy - 9 + bob], [cx + 1, cy - 14 + bob], [cx + 5, cy - 10 + bob], [cx + 2, cy - 8 + bob]], '#f59e0b');
    // Big round pot-helm body
    b.shadedEllipse(cx, cy + bob, 9.5, 9.5, '#1e293b', '#475569', '#94a3b8', '#e2e8f0');
    // Visor slit
    b.rect(cx - 7, cy - 3 + bob, 14, 4, '#0a0514');
    // Peeking intense amber eyes
    e.rect(cx - 4, cy - 2 + bob, 3, 2, '#fbbf24');
    e.rect(cx + 2, cy - 2 + bob, 3, 2, '#fbbf24');
    e.px(cx - 3, cy - 2 + bob, '#fef3c7');
    e.px(cx + 3, cy - 2 + bob, '#fef3c7');
  } else if (kind === 'predictor') {
    // Floating gilded-purple oracle mask with hypnotic magenta third eye
    const flt = frame === 1 ? -1.5 : 0.5;
    // Dangling scarf ribbons underneath
    b.poly([[cx - 6, cy + 5 + flt], [cx - 8, cy + 12], [cx - 4, cy + 10 + flt]], '#4a044e');
    b.poly([[cx + 6, cy + 5 + flt], [cx + 8, cy + 12], [cx + 4, cy + 10 + flt]], '#4a044e');
    // Triangular mask silhouette
    b.poly(
      [
        [cx, cy - 11 + flt],
        [cx + 10, cy + 2 + flt],
        [cx, cy + 10 + flt],
        [cx - 10, cy + 2 + flt],
      ],
      '#701a75'
    );
    b.poly(
      [
        [cx, cy - 8 + flt],
        [cx + 7, cy + 1 + flt],
        [cx, cy + 7 + flt],
        [cx - 7, cy + 1 + flt],
      ],
      '#a21caf'
    );
    b.poly(
      [
        [cx, cy - 8 + flt],
        [cx + 3, cy - 1 + flt],
        [cx - 3, cy - 1 + flt],
      ],
      '#e879f9'
    );
    // Big hypnotic glowing pink eye + side oracle dots
    e.eye(cx, cy + 1 + flt, 3.0, 2.8, '#f472b6', '#fdf2f8');
    e.px(cx - 5, cy + 2 + flt, '#fde047');
    e.px(cx + 5, cy + 2 + flt, '#fde047');
  } else if (kind === 'hex_caster') {
    // Squat wide-brimmed violet cultist-mage blob with glowing orb staff
    const sway = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    // Robed bell body
    b.poly(
      [
        [cx - 7, cy - 2],
        [cx + 7, cy - 2],
        [cx + 10 + sway, cy + 11],
        [cx + 4, cy + 9],
        [cx + sway, cy + 12],
        [cx - 4, cy + 9],
        [cx - 10 + sway, cy + 11],
      ],
      '#2e1065'
    );
    b.poly(
      [
        [cx - 5, cy],
        [cx + 5, cy],
        [cx + 6 + sway, cy + 8],
        [cx - 6 + sway, cy + 8],
      ],
      '#5b21b6'
    );
    // Oversized floppy pointed mage hat
    b.ellipse(cx, cy - 3, 10.5, 3.5, '#4c1d95');
    b.poly([[cx - 6, cy - 4], [cx - 1, cy - 12], [cx + 5, cy - 10], [cx + 6, cy - 4]], '#6d28d9');
    b.rect(cx - 5, cy - 5, 10, 1, '#c084fc');
    // Crooked cursed staff
    b.line(cx + 9, cy + 10, cx + 10, cy - 8, '#94a3b8');
    e.disc(cx + 10, cy - 9, 2.5, '#e879f9');
    e.px(cx + 10, cy - 10, '#ffffff');
    // Glowing twinkling eyes beneath brim
    e.rect(cx - 4, cy - 1, 2, 2, '#f0abfc');
    e.rect(cx + 2, cy - 1, 2, 2, '#f0abfc');
  } else if (kind === 'chispa') {
    // Faces RIGHT (+X): hyperactive electric battery-gremlin bug
    const z = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    // Crackling rear prongs
    b.line(cx - 8, cy - 4, cx - 13, cy - 6 + z, '#fde047');
    b.line(cx - 8, cy + 4, cx - 13, cy + 6 - z, '#fde047');
    // Tiny buzz legs
    b.rect(cx - 4, cy - 8, 3, 3, '#0e7490');
    b.rect(cx - 4, cy + 5, 3, 3, '#0e7490');
    // Plump oval lightning body
    b.shadedEllipse(cx, cy, 8.8, 7.2, '#082f49', '#0284c7', '#38bdf8', '#bae6fd');
    // Copper battery cap back stripe
    b.rect(cx - 7, cy - 5, 3, 10, '#f59e0b');
    // Huge manic sparking eyes facing right
    e.eye(cx + 3, cy - 3.2, 2.4, 2.1, '#fef08a', '#ffffff');
    e.eye(cx + 3, cy + 3.2, 2.4, 2.1, '#fef08a', '#ffffff');
    e.px(cx - 13, cy - 6 + z, '#67e8f9');
    e.px(cx - 13, cy + 6 - z, '#67e8f9');
  } else if (kind === 'artillero') {
    // Chubby brass bomb-belly pot-golem with smoking fuse crown
    const bounce = frame === 1 ? 1 : 0;
    b.shadedRect(cx - 8, cy + 6 + bounce, 5, 5, '#1e293b', '#475569', '#94a3b8');
    b.shadedRect(cx + 3, cy + 6 - bounce, 5, 5, '#1e293b', '#475569', '#94a3b8');
    // Round pot belly mortar body
    b.shadedEllipse(cx, cy + 1 + bounce, 9.6, 8.8, '#451a03', '#b45309', '#f59e0b', '#fde68a');
    // Dark iron belt band
    b.rect(cx - 9, cy + 3 + bounce, 18, 2, '#1e293b');
    // Top cannon mouth + lit fuse spark
    b.rect(cx - 4, cy - 9 + bounce, 8, 4, '#334155');
    b.line(cx, cy - 9 + bounce, cx + 3, cy - 13 + bounce, '#d97706');
    e.disc(cx + 3, cy - 13 + bounce, frame === 1 ? 2.1 : 1.5, '#fef08a');
    // Grumpy squinting glowing eyes & wide jaw line
    e.rect(cx - 5, cy - 1 + bounce, 3, 2, '#fef08a');
    e.rect(cx + 2, cy - 1 + bounce, 3, 2, '#fef08a');
    b.rect(cx - 4, cy + 2 + bounce, 8, 1, '#451a03');
  } else if (kind === 'blindado') {
    // Huge grumpy armored beetle-brute facing RIGHT; bright emerald glowing weak-point rump LEFT
    const stom = frame === 1 ? 1 : 0;
    b.shadedRect(cx - 8, cy + 8 + stom, 6, 5, '#0f172a', '#334155', '#64748b');
    b.shadedRect(cx + 2, cy + 8 - stom, 6, 5, '#0f172a', '#334155', '#64748b');
    // Massive pulsing emerald weak-point rear orb
    b.disc(cx - 9, cy + 1, 5.2, '#065f46');
    e.disc(cx - 9, cy + 1, 3.8, '#10b981');
    e.rect(cx - 10, cy - 1, 2, 2, '#d1fae5');
    // Heavy domed steel carapace
    b.shadedEllipse(cx + 2, cy, 11.2, 9.6, '#1e293b', '#475569', '#94a3b8', '#e2e8f0');
    // Thick sloped brow plate on front right
    b.shadedRect(cx + 8, cy - 6, 5, 12, '#334155', '#94a3b8', '#e2e8f0');
    // Angry tiny glowing amber eyes peeking under brow
    e.rect(cx + 5, cy - 3, 3, 2, '#fbbf24');
    e.rect(cx + 5, cy + 2, 3, 2, '#fbbf24');
  } else if (kind === 'sombra') {
    // Creepy-cute tattered plum-ink sheet-phantom with expressive tilted pink eyes
    const wave = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    b.poly(
      [
        [cx, cy - 11],
        [cx + 8, cy - 5],
        [cx + 9 + wave * 0.5, cy + 9],
        [cx + 4, cy + 6],
        [cx + wave * 0.4, cy + 11],
        [cx - 4, cy + 6],
        [cx - 9 + wave * 0.5, cy + 9],
        [cx - 8, cy - 5],
      ],
      '#1e1b4b'
    );
    b.shadedEllipse(cx, cy - 2, 7.6, 8.2, '#1e1b4b', '#4c1d95', '#7e22ce', '#c084fc');
    // Hollow tilted spooky cute eyes
    e.eye(cx - 3.2, cy - 3, 2.0, 2.6, '#f472b6', '#fdf2f8');
    e.eye(cx + 3.2, cy - 3, 2.0, 2.6, '#f472b6', '#fdf2f8');
    // Wailing tiny pixel O mouth
    b.ellipse(cx, cy + 2, 1.6, 2.1, '#0a0514');
  } else if (kind === 'devorador') {
    // Round squishy abyssal maw-blob with giant grinning teeth & vortex belly
    const jaw = frame === 1 ? 1.5 : frame === 2 ? -0.5 : 0;
    b.shadedEllipse(cx, cy, 12.2, 11.4, '#1e1b4b', '#581c87', '#9333ea', '#e879f9');
    // Huge grinning mouth cavity across center
    b.ellipse(cx, cy + 2, 8.2, 4.6 + jaw * 0.5, '#090312');
    // Chunky pixel teeth top & bottom
    for (let tx = -6; tx <= 6; tx += 3) {
      b.rect(cx + tx - 1, cy - 2, 2, 2, '#f8fafc');
      b.rect(cx + tx - 1, cy + 4, 2, 2, '#e2e8f0');
    }
    // Wide ringed crazy eyes
    e.eye(cx - 4.8, cy - 5.2, 2.4, 2.3, '#f472b6', '#ffffff');
    e.eye(cx + 4.8, cy - 5.2, 2.4, 2.3, '#f472b6', '#ffffff');
    e.disc(cx, cy + 2, 2.2, '#d946ef');
  } else if (kind === 'forjador') {
    // Stout soot-stained blacksmith imp-golem with molten grin & heavy hammer
    const heave = frame === 1 ? -1 : 1;
    b.shadedRect(cx - 8, cy + 8, 5, 5, '#1a0e0a', '#44403c', '#78716c');
    b.shadedRect(cx + 3, cy + 8, 5, 5, '#1a0e0a', '#44403c', '#78716c');
    // Big blocky iron forge hammer held beside body
    b.rect(cx + 9, cy - 8 + heave, 3, 14, '#78716c');
    b.shadedRect(cx + 6, cy - 11 + heave, 9, 6, '#1e293b', '#475569', '#94a3b8');
    // Chunky squat smith torso-head
    b.shadedEllipse(cx - 1, cy + heave * 0.4, 10.6, 9.6, '#1f110d', '#573022', '#7c2d12', '#c2410c');
    // Heavy iron brow bar
    b.rect(cx - 8, cy - 5 + heave * 0.4, 14, 2, '#334155');
    // Blazing molten grate-mouth & fierce eyes
    e.rect(cx - 5, cy - 2 + heave * 0.4, 3, 2, '#fef08a');
    e.rect(cx + 1, cy - 2 + heave * 0.4, 3, 2, '#fef08a');
    e.rect(cx - 5, cy + 3 + heave * 0.4, 9, 3, '#ea580c');
    b.rect(cx - 2, cy + 3 + heave * 0.4, 1, 3, '#1f110d');
    b.rect(cx + 1, cy + 3 + heave * 0.4, 1, 3, '#1f110d');
    e.px(cx + 10, cy - 9 + heave, '#fb923c');
  } else if (kind === 'piroclasto') {
    // Puff-cheeked terracotta flame-puffer with dual fuel tanks
    const puff = frame === 1 ? 0.8 : 0;
    b.shadedRect(cx - 11, cy - 5, 4, 10, '#431407', '#b91c1c', '#f97316');
    b.shadedRect(cx + 7, cy - 5, 4, 10, '#431407', '#b91c1c', '#f97316');
    b.shadedEllipse(cx, cy, 8.2 + puff, 8.2, '#431407', '#9a3412', '#ea580c', '#fb923c');
    // Forward flame snout
    b.shadedRect(cx - 3, cy + 5, 6, 5, '#1e293b', '#475569', '#94a3b8');
    // Glowing fuel gauges
    e.rect(cx - 10, cy - 2, 2, 4, '#fbbf24');
    e.rect(cx + 8, cy - 2, 2, 4, '#fbbf24');
    // Expressive puffy eyes
    e.eye(cx - 3.5, cy - 2, 2.0, 2.0, '#fef08a', '#ffffff');
    e.eye(cx + 3.5, cy - 2, 2.0, 2.0, '#fef08a', '#ffffff');
    e.rect(cx - 1, cy + 9, 2, 2, '#fef08a');
  } else if (kind === 'brasa') {
    // Hyperactive grinning teardrop ember-sprite with dancing flame hair
    const fl = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    b.rect(cx - 4, cy + 6, 3, 3, '#7c2d12');
    b.rect(cx + 1, cy + 6, 3, 3, '#7c2d12');
    // Dancing crown flame hair
    b.poly([[cx - 6, cy - 2], [cx - 3 + fl * 0.4, cy - 12], [cx + 1, cy - 5]], '#f97316');
    b.poly([[cx - 1, cy - 4], [cx + 3 - fl * 0.4, cy - 11], [cx + 6, cy - 2]], '#fbbf24');
    b.shadedEllipse(cx, cy, 7.6, 7.2, '#9a3412', '#f97316', '#fde047', '#fef9c3');
    // Big mischievous eyes & tiny grin
    e.eye(cx - 2.8, cy - 1, 2.0, 2.1, '#ffffff', '#fef9c3', '#431407');
    e.eye(cx + 2.8, cy - 1, 2.0, 2.1, '#ffffff', '#fef9c3', '#431407');
    b.rect(cx - 2, cy + 3, 4, 1, '#431407');
  } else if (kind === 'prisma') {
    // Chubby faceted ice-gemling skull with big glassy eyes & floating ear crystals
    const shift = frame === 1 ? 1 : 0;
    b.poly([[cx - 11, cy - 2 - shift], [cx - 8, cy - 6 - shift], [cx - 7, cy + 2 - shift]], '#7dd3fc');
    b.poly([[cx + 11, cy - 2 + shift], [cx + 8, cy - 6 + shift], [cx + 7, cy + 2 + shift]], '#7dd3fc');
    b.poly(
      [
        [cx, cy - 10],
        [cx + 8, cy - 3],
        [cx + 6, cy + 8],
        [cx, cy + 10],
        [cx - 6, cy + 8],
        [cx - 8, cy - 3],
      ],
      '#0284c7'
    );
    b.poly(
      [
        [cx, cy - 8],
        [cx + 6, cy - 2],
        [cx + 4, cy + 6],
        [cx - 4, cy + 6],
        [cx - 6, cy - 2],
      ],
      '#7dd3fc'
    );
    b.poly([[cx, cy - 8], [cx + 4, cy - 2], [cx - 4, cy - 2]], '#e0f2fe');
    // Big glassy cute eyes
    e.eye(cx - 3, cy, 2.0, 2.2, '#ffffff', '#e0f2fe', '#082f49');
    e.eye(cx + 3, cy, 2.0, 2.2, '#ffffff', '#e0f2fe', '#082f49');
  } else if (kind === 'glaciar') {
    // Hulking round frosted yeti-lump with shaggy ice brow & twin icicle horns
    const heave = frame === 1 ? -1 : 0;
    b.shadedRect(cx - 9, cy + 8, 6, 5, '#082032', '#1e3a5f', '#38bdf8');
    b.shadedRect(cx + 3, cy + 8, 6, 5, '#082032', '#1e3a5f', '#38bdf8');
    // Twin jagged icicle horns
    b.poly([[cx - 9, cy - 7 + heave], [cx - 12, cy - 14 + heave], [cx - 4, cy - 10 + heave]], '#bae6fd');
    b.poly([[cx + 9, cy - 7 + heave], [cx + 12, cy - 14 + heave], [cx + 4, cy - 10 + heave]], '#bae6fd');
    b.shadedEllipse(cx, cy + heave * 0.5, 11.4, 10.2, '#0c4a6e', '#1e3a5f', '#38bdf8', '#e0f2fe');
    // Shaggy frost unibrow
    b.rect(cx - 8, cy - 5 + heave * 0.5, 16, 3, '#e0f2fe');
    // Peeking bright cyan eyes
    e.rect(cx - 5, cy - 1 + heave * 0.5, 3, 2, '#7dd3fc');
    e.rect(cx + 2, cy - 1 + heave * 0.5, 3, 2, '#7dd3fc');
    e.px(cx - 4, cy - 1 + heave * 0.5, '#ffffff');
    e.px(cx + 3, cy - 1 + heave * 0.5, '#ffffff');
  } else if (kind === 'serafin') {
    // Eerie-cute winged ivory/cyan cherub mask with golden halo & single staring eye
    const flap = frame === 1 ? -2 : 1;
    // Outstretched pixel angel wings
    b.poly([[cx - 14, cy - 4 + flap], [cx - 5, cy - 1], [cx - 12, cy + 6], [cx - 7, cy + 2]], '#38bdf8');
    b.poly([[cx + 14, cy - 4 + flap], [cx + 5, cy - 1], [cx + 12, cy + 6], [cx + 7, cy + 2]], '#38bdf8');
    b.poly([[cx - 13, cy - 5 + flap], [cx - 6, cy - 2], [cx - 10, cy + 1 + flap]], '#e0f2fe');
    b.poly([[cx + 13, cy - 5 + flap], [cx + 6, cy - 2], [cx + 10, cy + 1 + flap]], '#e0f2fe');
    // Golden halo ring above mask
    e.ellipse(cx, cy - 10, 6, 2, '#fde68a');
    b.ellipse(cx, cy - 10, 3.8, 1, '#082f49');
    // Ivory mask diamond head
    b.shadedEllipse(cx, cy, 7.2, 8.2, '#0284c7', '#bae6fd', '#f8fafc', '#ffffff');
    // Single serene staring golden eye
    e.eye(cx, cy - 1, 3.2, 2.8, '#fde047', '#ffffff', '#082f49');
  } else {
    // eco: floating cracked twin-lobed turquoise spirit-mask with orbiting baby shards
    const split = frame === 1 ? 1.5 : 0;
    b.poly([[cx - 11 - split, cy - 2], [cx - 8 - split, cy - 6], [cx - 7 - split, cy + 3]], '#2dd4bf');
    b.poly([[cx + 11 + split, cy - 2], [cx + 8 + split, cy - 6], [cx + 7 + split, cy + 3]], '#2dd4bf');
    b.shadedEllipse(cx, cy, 7.8, 9.2, '#115e59', '#0891b2', '#22d3ee', '#cffafe');
    // Center hairline split crack
    b.line(cx, cy - 8, cx - 1, cy - 2, '#082f49');
    b.line(cx - 1, cy - 2, cx + 1, cy + 3, '#082f49');
    b.line(cx + 1, cy + 3, cx, cy + 8, '#082f49');
    // Hollow crying cyan spirit eyes
    e.eye(cx - 3.5, cy - 1, 1.9, 2.5, '#cffafe', '#ffffff', '#082f49');
    e.eye(cx + 3.5, cy - 1, 1.9, 2.5, '#cffafe', '#ffffff', '#082f49');
  }
}

function bakeBoss(
  b: PixelPainter,
  e: PixelPainter,
  bossId: BossId,
  cx: number,
  cy: number,
  frame: number
): void {
  const breathe = frame === 1 ? 1 : 0;

  if (bossId === 'warden') {
    // Colossal horned obsidian-and-bone citadel skull-juggernaut (64x64)
    // Heavy iron shoulder pauldrons
    b.shadedEllipse(cx - 21, cy + 2 + breathe, 8, 12, '#090b10', '#292524', '#57534e');
    b.shadedEllipse(cx + 21, cy + 2 + breathe, 8, 12, '#090b10', '#292524', '#57534e');
    // Sweeping bone horns
    b.poly([[cx - 11, cy - 15 - breathe], [cx - 23, cy - 25 - breathe], [cx - 18, cy - 10]], '#d6d3d1');
    b.poly([[cx + 11, cy - 15 - breathe], [cx + 23, cy - 25 - breathe], [cx + 18, cy - 10]], '#d6d3d1');
    b.poly([[cx - 12, cy - 15 - breathe], [cx - 21, cy - 23 - breathe], [cx - 14, cy - 13]], '#fef3c7');
    b.poly([[cx + 12, cy - 15 - breathe], [cx + 21, cy - 23 - breathe], [cx + 14, cy - 13]], '#fef3c7');
    // Massive rounded skull-chest torso
    b.shadedEllipse(cx, cy + breathe * 0.5, 20, 19, '#0c0a09', '#1c1917', '#44403c', '#78716c');
    // Bronze brow crown
    b.shadedRect(cx - 13, cy - 14, 26, 4, '#78350f', '#b45309', '#fbbf24');
    // Fierce blazing eye sockets
    e.eye(cx - 8, cy - 7, 4.5, 3.2, '#f43f5e', '#fef08a', '#0a0514');
    e.eye(cx + 8, cy - 7, 4.5, 3.2, '#f43f5e', '#fef08a', '#0a0514');
    // Giant furnace rib-cage grin belly
    b.ellipse(cx, cy + 6 + breathe, 11, 7.5, '#0a0514');
    e.ellipse(cx, cy + 6 + breathe, 8.5, 5.2, '#f97316');
    e.ellipse(cx, cy + 6 + breathe, 5.5, 3.2, '#fde047');
    e.disc(cx, cy + 6 + breathe, 2.2, '#ffffff');
    // Iron jaw teeth bars
    for (let gx = -6; gx <= 6; gx += 4) {
      b.rect(cx + gx - 1, cy + 1 + breathe, 2, 10, '#1c1917');
    }
  } else if (bossId === 'ibera_lord') {
    // Bloated hydrothermal swamp-leviathan boss (66x66; turbine housings at cx ± 21, cy + 1)
    // Copper antler coils
    b.poly([[cx - 10, cy - 20], [cx - 17, cy - 29 - breathe], [cx - 6, cy - 23]], '#d97706');
    b.poly([[cx + 10, cy - 20], [cx + 17, cy - 29 - breathe], [cx + 6, cy - 23]], '#d97706');
    // Side turbine ear-vents locked to (±21, +1) -> (±42, +2) in 132x132
    b.shadedEllipse(cx - 21, cy + 1, 7.5, 7.5, '#0f172a', '#1e293b', '#475569');
    b.shadedEllipse(cx + 21, cy + 1, 7.5, 7.5, '#0f172a', '#1e293b', '#475569');
    // Massive round bloated leviathan head-belly
    b.shadedEllipse(cx, cy + breathe * 0.5, 22, 21, '#082f49', '#0e7490', '#06b6d4', '#67e8f9');
    // Belly conduit glow lines
    e.line(cx - 17, cy + 1, cx, cy - 1, '#22d3ee');
    e.line(cx + 17, cy + 1, cx, cy - 1, '#22d3ee');
    e.line(cx, cy - 16, cx, cy + 15, '#67e8f9');
    // Giant staring luminous eyes
    e.eye(cx - 9, cy - 7, 5.2, 4.6, '#67e8f9', '#ffffff', '#082f49');
    e.eye(cx + 9, cy - 7, 5.2, 4.6, '#67e8f9', '#ffffff', '#082f49');
    // Wide grinning jagged toothy swamp maw
    b.ellipse(cx, cy + 8, 12, 6, '#082f49');
    for (let tx = -8; tx <= 8; tx += 4) {
      b.poly([[cx + tx - 1, cy + 3], [cx + tx + 1, cy + 3], [cx + tx, cy + 6]], '#e0f2fe');
      b.poly([[cx + tx - 1, cy + 13], [cx + tx + 1, cy + 13], [cx + tx, cy + 10]], '#bae6fd');
    }
    e.disc(cx, cy - 1, 4.2, '#22d3ee');
    e.disc(cx, cy - 1, 2.0, '#ecfeff');
  } else if (bossId === 'nameless') {
    // Eerie weeping porcelain void mask over tattered astral robes (68x68; eye fissure centered cx, cy-1)
    const sway = frame === 1 ? 1.5 : -1.5;
    // Tattered flowing astral cloak tendrils
    b.poly(
      [
        [cx - 18, cy - 2],
        [cx + 18, cy - 2],
        [cx + 22 + sway, cy + 25],
        [cx + 10, cy + 18],
        [cx + sway, cy + 27 + breathe],
        [cx - 10, cy + 18],
        [cx - 22 + sway, cy + 25],
      ],
      '#1e1b4b'
    );
    // Floating monolith crown shards
    b.poly([[cx - 16, cy - 18 - breathe], [cx - 24, cy - 4], [cx - 13, cy + 2]], '#581c87');
    b.poly([[cx + 16, cy - 18 - breathe], [cx + 24, cy - 4], [cx + 13, cy + 2]], '#581c87');
    b.poly([[cx - 6, cy - 22 - breathe], [cx, cy - 30 - breathe], [cx + 6, cy - 22 - breathe]], '#9333ea');
    // Pale-violet oval porcelain mask face
    b.shadedEllipse(cx, cy - 1, 16, 20, '#3b0764', '#581c87', '#a855f7', '#e9d5ff');
    // Weeping dimensional tear streaks
    e.line(cx - 8, cy + 3, cx - 9, cy + 15, '#c084fc');
    e.line(cx + 8, cy + 3, cx + 9, cy + 15, '#c084fc');
    // Central vertical void eye fissure (matches tracking iris in renderer.ts)
    b.ellipse(cx, cy - 1, 6.2, 10.5, '#090612');
    e.ellipse(cx, cy - 1, 4.6, 8.8, '#e879f9');
    b.ellipse(cx, cy - 1, 2.0, 6.2, '#090612');
    e.px(cx, cy - 3, '#fdf4ff');
  } else if (bossId === 'crucible') {
    // Hulking round blast-furnace cauldron-beast with belching chimney ears & molten grin (70x70)
    const heave = frame === 1 ? -1 : 1;
    // Belching twin exhaust smokestack ears
    b.shadedRect(cx - 20, cy - 28 + heave, 8, 13, '#1c0d08', '#44403c', '#78716c');
    b.shadedRect(cx + 12, cy - 28 + heave, 8, 13, '#1c0d08', '#44403c', '#78716c');
    e.rect(cx - 18, cy - 27 + heave, 4, 2, '#fb923c');
    e.rect(cx + 14, cy - 27 + heave, 4, 2, '#fb923c');
    // Massive cauldron juggernaut body
    b.shadedEllipse(cx, cy + heave * 0.5, 24, 22, '#140b09', '#3b1d14', '#7c2d12', '#c2410c');
    // Reinforced iron shoulder rivets
    b.shadedRect(cx - 28, cy - 9, 9, 20, '#0f172a', '#334155', '#64748b');
    b.shadedRect(cx + 19, cy - 9, 9, 20, '#0f172a', '#334155', '#64748b');
    // Fierce glowing furnace visor eyes
    e.eye(cx - 9, cy - 11 + heave * 0.5, 5, 3.2, '#fef08a', '#ffffff', '#140b09');
    e.eye(cx + 9, cy - 11 + heave * 0.5, 5, 3.2, '#fef08a', '#ffffff', '#140b09');
    // Giant molten furnace grate-maw belly
    b.shadedRect(cx - 14, cy - 2, 28, 17, '#0c0705', '#1f1411', '#44403c');
    e.rect(cx - 11, cy, 22, 12, '#ea580c');
    e.rect(cx - 8, cy + 2, 16, 7, '#fbbf24');
    e.rect(cx - 4, cy + 4, 8, 4, '#fef9c3');
    for (let gx = -8; gx <= 8; gx += 5) {
      b.rect(cx + gx - 1, cy - 2, 2, 17, '#140b09');
    }
    // Molten tear drips from furnace chin
    e.rect(cx - 9, cy + 15, 2, 3, '#f97316');
    e.rect(cx + 6, cy + 15, 2, 4, '#fbbf24');
  } else {
    // cryo_seraph: serene-yet-unsettling glacial cherub-sovereign (72x72)
    const lift = frame === 1 ? -1.5 : 1.0;
    // Four crystalline angel pinions
    b.poly([[cx - 32, cy - 12 + lift], [cx - 8, cy - 4], [cx - 26, cy + 10], [cx - 15, cy + 4]], '#0c4a6e');
    b.poly([[cx + 32, cy - 12 + lift], [cx + 8, cy - 4], [cx + 26, cy + 10], [cx + 15, cy + 4]], '#0c4a6e');
    b.poly([[cx - 26, cy - 20 + lift], [cx - 6, cy - 8], [cx - 18, cy - 1]], '#38bdf8');
    b.poly([[cx + 26, cy - 20 + lift], [cx + 6, cy - 8], [cx + 18, cy - 1]], '#38bdf8');
    b.poly([[cx - 23, cy - 19 + lift], [cx - 8, cy - 9], [cx - 16, cy - 4]], '#e0f2fe');
    b.poly([[cx + 23, cy - 19 + lift], [cx + 8, cy - 9], [cx + 16, cy - 4]], '#e0f2fe');
    // Outer golden halo ring
    e.ellipse(cx, cy - 2, 16, 16, '#fde68a');
    b.ellipse(cx, cy - 2, 13.5, 13.5, '#082f49');
    // Central weeping pale marble cherub body
    b.shadedEllipse(cx, cy, 13, 21, '#0284c7', '#7dd3fc', '#e0f2fe', '#ffffff');
    // Frost tear streaks
    e.line(cx - 5, cy + 3, cx - 6, cy + 12, '#38bdf8');
    e.line(cx + 5, cy + 3, cx + 6, cy + 12, '#38bdf8');
    // Huge serene starlight eye-core
    e.eye(cx, cy - 3, 6.2, 5.4, '#bae6fd', '#ffffff', '#082f49');
    e.disc(cx, cy - 3, 2.8, '#fde68a');
    e.px(cx, cy - 4, '#fffbeb');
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

  // Bake on half-resolution crisp pixel-art grid, auto-outline, then upscale 2x nearest-neighbor
  const pw = Math.max(16, Math.round(spec.width / 2));
  const ph = Math.max(16, Math.round(spec.height / 2));
  const pBase = makeCanvas(pw, ph);
  const pEmis = makeCanvas(pw, ph);
  const base = makeCanvas(spec.width, spec.height);
  const emissive = makeCanvas(spec.width, spec.height);
  const flash = makeCanvas(spec.width, spec.height);
  if (!pBase || !pEmis || !base || !emissive || !flash) return null;

  const pbctx = pBase.getContext('2d');
  const pectx = pEmis.getContext('2d');
  const bctx = base.getContext('2d');
  const ectx = emissive.getContext('2d');
  const fctx = flash.getContext('2d');
  if (!pbctx || !pectx || !bctx || !ectx || !fctx) return null;

  const bp = new PixelPainter(pBase, pbctx, pw, ph);
  const ep = new PixelPainter(pEmis, pectx, pw, ph);
  const cx = Math.floor(pw / 2);
  const cy = Math.floor(ph / 2);

  if (key === 'player') {
    bakePlayer(bp, ep, cx, cy, safeFrame);
  } else if (key.startsWith('weapon:')) {
    bakeWeapon(bp, ep, key.slice(7) as WeaponId, cx, cy);
  } else if (key.startsWith('relic:')) {
    bakeRelic(bp, ep, key.slice(6) as OffhandRelicId, cx, cy);
  } else if (
    key === 'warden' ||
    key === 'ibera_lord' ||
    key === 'nameless' ||
    key === 'crucible' ||
    key === 'cryo_seraph'
  ) {
    bakeBoss(bp, ep, key, cx, cy, safeFrame);
  } else {
    bakeCommonEnemy(bp, ep, key as Exclude<EnemyKind, 'boss'>, cx, cy, safeFrame);
  }

  // Crisp 1-pixel retro plum-ink outline around every base silhouette
  bp.applyOutline(INK_RGB);

  // Upscale nearest-neighbor into final asset canvases
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(pBase, 0, 0, spec.width, spec.height);
  ectx.imageSmoothingEnabled = false;
  ectx.drawImage(pEmis, 0, 0, spec.width, spec.height);

  // Pre-bake pure white hit-flash silhouette once from base + emissive
  fctx.imageSmoothingEnabled = false;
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

/**
 * Pre-bakes a skin-filtered sprite frame once onto offscreen canvases so hot
 * render loops never invoke slow per-frame `ctx.filter` passes in Chromium/Canvas2D.
 */
export function getFilteredSpriteFrameAsset(
  key: SpriteEntityKey,
  frameIndex: number,
  filter: string
): SpriteFrameAsset | null {
  const baseAsset = getSpriteFrameAsset(key, frameIndex);
  if (!baseAsset || !filter || filter === 'none') return baseAsset;

  const fKey = `${key}:${frameIndex}:${filter}`;
  const cached = FILTERED_SPRITE_CACHE.get(fKey);
  if (cached) return cached;

  const fBase = makeCanvas(baseAsset.width, baseAsset.height);
  if (!fBase) return baseAsset;
  const bctx = fBase.getContext('2d');
  if (!bctx) return baseAsset;

  bctx.imageSmoothingEnabled = false;
  if ('filter' in bctx) {
    bctx.filter = filter;
  }
  bctx.drawImage(baseAsset.base, 0, 0);

  if (FILTERED_SPRITE_CACHE.size >= MAX_FILTERED_SPRITE_CACHE) {
    const firstKey = FILTERED_SPRITE_CACHE.keys().next().value;
    if (firstKey !== undefined) FILTERED_SPRITE_CACHE.delete(firstKey);
  }

  const asset: SpriteFrameAsset = {
    base: fBase,
    emissive: baseAsset.emissive,
    flash: baseAsset.flash,
    width: baseAsset.width,
    height: baseAsset.height,
  };
  FILTERED_SPRITE_CACHE.set(fKey, asset);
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
  ctx.imageSmoothingEnabled = false;
  if (options?.flash) {
    ctx.drawImage(asset.flash, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  } else {
    ctx.drawImage(asset.base, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.drawImage(asset.emissive, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  }
  ctx.restore();
}

export { INK as SPRITE_INK_HEX };
