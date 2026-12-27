import { VisualQuality } from './settings';
import { getAnimationFrameIndex, getSpriteFrameAsset, getSpriteSpec } from './sprites';
import { FloorTheme } from './types';

export interface BiomeRetroPalette {
  scanTint: string;
  glowA: string;
  glowB: string;
  edgeInk: string;
  foilA: string;
  foilB: string;
}

const BIOME_RETRO_PALETTES: Record<FloorTheme, BiomeRetroPalette> = {
  crypt: {
    scanTint: 'rgba(12, 6, 20, 0.24)',
    glowA: '#f43f5e',
    glowB: '#a855f7',
    edgeInk: '#0a0514',
    foilA: '#fb7185',
    foilB: '#38bdf8',
  },
  reactor: {
    scanTint: 'rgba(8, 16, 20, 0.22)',
    glowA: '#fbbf24',
    glowB: '#22d3ee',
    edgeInk: '#060a0d',
    foilA: '#fde047',
    foilB: '#06b6d4',
  },
  void: {
    scanTint: 'rgba(14, 6, 24, 0.28)',
    glowA: '#e879f9',
    glowB: '#38bdf8',
    edgeInk: '#05020b',
    foilA: '#c084fc',
    foilB: '#fb7185',
  },
  foundry: {
    scanTint: 'rgba(20, 8, 6, 0.24)',
    glowA: '#fb923c',
    glowB: '#fde047',
    edgeInk: '#0c0403',
    foilA: '#f97316',
    foilB: '#f43f5e',
  },
  cryo: {
    scanTint: 'rgba(6, 16, 26, 0.2)',
    glowA: '#7dd3fc',
    glowB: '#fde68a',
    edgeInk: '#040a12',
    foilA: '#bae6fd',
    foilB: '#f5d0fe',
  },
};

export function getBiomeRetroPalette(theme: FloorTheme): BiomeRetroPalette {
  return BIOME_RETRO_PALETTES[theme];
}

export function computeChromaticShift(
  trauma: number,
  lowHpPulse: number,
  burstBoost: number,
  enabled: boolean
): number {
  if (!enabled) return 0;
  const safeTrauma = Number.isFinite(trauma) ? Math.max(0, Math.min(1, trauma)) : 0;
  const safeLowHp = Number.isFinite(lowHpPulse) ? Math.max(0, Math.min(1, lowHpPulse)) : 0;
  const safeBurst = Number.isFinite(burstBoost) ? Math.max(0, Math.min(1, burstBoost)) : 0;
  const raw = safeTrauma * safeTrauma * 5.2 + safeLowHp * 1.45 + safeBurst * 3.8;
  return Math.max(0, Math.min(6.5, Number(raw.toFixed(3))));
}

export function computePolychromeHue(time: number, offset = 0): string {
  const safeTime = Number.isFinite(time) ? time : 0;
  const safeOffset = Number.isFinite(offset) ? offset : 0;
  const hue = Math.round((safeTime * 115 + safeOffset * 58) % 360);
  const normHue = ((hue % 360) + 360) % 360;
  return `hsl(${normHue}, 95%, 68%)`;
}

export function computePopBounceScale(life: number, maxLife: number): number {
  if (!Number.isFinite(life) || !Number.isFinite(maxLife) || maxLife <= 0) return 1;
  const age = Math.max(0, Math.min(1, 1 - life / maxLife));
  if (age < 0.18) {
    const t = age / 0.18;
    return 0.7 + t * 0.62;
  }
  if (age < 0.36) {
    const t = (age - 0.18) / 0.18;
    return 1.32 - t * 0.32;
  }
  return 1 - (age - 0.36) * 0.12;
}

export function computeTextTilt(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  const hash = Math.sin(seed * 12.9898) * 43758.5453;
  const frac = hash - Math.floor(hash);
  return Number(((frac * 2 - 1) * 0.14).toFixed(4));
}

export function computeLightPulse(time: number, phase = 0, speed = 7.5): number {
  const safeT = Number.isFinite(time) ? time : 0;
  const safeP = Number.isFinite(phase) ? phase : 0;
  const safeS = Number.isFinite(speed) ? speed : 7.5;
  const wave =
    Math.sin(safeT * safeS + safeP) * 0.13 +
    Math.cos(safeT * (safeS * 1.93) + safeP * 2.1) * 0.06 +
    Math.sin(safeT * (safeS * 0.47) + safeP * 0.7) * 0.04;
  return Math.max(0.65, Math.min(1.22, Number((0.92 + wave).toFixed(4))));
}

// Cached CRT scanline + subtle phosphor aperture grille + analog micro-grain + glass sheen
let cachedScanPattern: CanvasPattern | null = null;
let cachedScanCanvas: HTMLCanvasElement | null = null;
let cachedGrainPattern: CanvasPattern | null = null;
let cachedGrainCanvas: HTMLCanvasElement | null = null;
let cachedCrtVignette: CanvasGradient | null = null;
let cachedGlassSheen: CanvasGradient | null = null;
let cachedHalationGrad: CanvasGradient | null = null;
let cachedCrtW = 0;
let cachedCrtH = 0;
let cachedCrtTheme: FloorTheme | null = null;

// Pre-baked high-detail pixel-art title scene (384x216 upscaled crisp — zero per-frame ImageData work!)
let cachedTitleSkyCanvas: HTMLCanvasElement | null = null;
let cachedSkullCanvas: HTMLCanvasElement | null = null;
let cachedRuinsCanvas: HTMLCanvasElement | null = null;

export function clearRetroFxCaches(): void {
  cachedScanPattern = null;
  cachedScanCanvas = null;
  cachedGrainPattern = null;
  cachedGrainCanvas = null;
  cachedCrtVignette = null;
  cachedGlassSheen = null;
  cachedHalationGrad = null;
  cachedCrtW = 0;
  cachedCrtH = 0;
  cachedCrtTheme = null;
  cachedTitleSkyCanvas = null;
  cachedSkullCanvas = null;
  cachedRuinsCanvas = null;
}

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  if (!cachedGrainCanvas) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (!gctx) return null;
    const img = gctx.createImageData(size, size);
    const data = img.data;
    // Deterministic xorshift32 noise tile baked once (zero per-frame CPU pixel loops)
    let seed = 0x51a7c3d9;
    for (let i = 0; i < data.length; i += 4) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const lum = (seed >>> 24) & 0xff;
      const warm = (seed >>> 16) & 15;
      data[i] = Math.min(255, lum + warm);
      data[i + 1] = lum;
      data[i + 2] = Math.max(0, lum - (warm >> 1));
      data[i + 3] = 28;
    }
    gctx.putImageData(img, 0, 0);
    cachedGrainCanvas = c;
    cachedGrainPattern = null;
  }
  if (!cachedGrainPattern) {
    cachedGrainPattern = ctx.createPattern(cachedGrainCanvas, 'repeat');
  }
  return cachedGrainPattern;
}

function getScanlinePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  if (!cachedScanCanvas) {
    const c = document.createElement('canvas');
    c.width = 6;
    c.height = 4;
    const pctx = c.getContext('2d');
    if (!pctx) return null;
    pctx.fillStyle = 'rgba(255, 45, 95, 0.018)';
    pctx.fillRect(0, 0, 2, 2);
    pctx.fillStyle = 'rgba(56, 189, 248, 0.016)';
    pctx.fillRect(2, 0, 2, 2);
    pctx.fillStyle = 'rgba(168, 85, 247, 0.02)';
    pctx.fillRect(4, 0, 2, 2);
    pctx.fillStyle = 'rgba(6, 2, 12, 0.22)';
    pctx.fillRect(0, 2, 6, 1);
    pctx.fillStyle = 'rgba(6, 2, 12, 0.1)';
    pctx.fillRect(0, 3, 6, 1);
    cachedScanCanvas = c;
    cachedScanPattern = null;
  }
  if (!cachedScanPattern) {
    cachedScanPattern = ctx.createPattern(cachedScanCanvas, 'repeat');
  }
  return cachedScanPattern;
}

export interface RetroOverlayOptions {
  width: number;
  height: number;
  time: number;
  theme: FloorTheme;
  trauma: number;
  lowHpPulse: number;
  burstBoost: number;
  flashColor?: string;
  enabled: boolean;
  visualQuality: VisualQuality;
}

export function drawRetroScreenOverlay(
  ctx: CanvasRenderingContext2D,
  opts: RetroOverlayOptions
): void {
  if (!opts.enabled || opts.width <= 0 || opts.height <= 0) return;
  const pal = getBiomeRetroPalette(opts.theme);
  const shift = computeChromaticShift(opts.trauma, opts.lowHpPulse, opts.burstBoost, true);
  const isHigh = opts.visualQuality === 'high';
  const isLow = opts.visualQuality === 'low';

  ctx.save();

  // 1) Gentle biome film color-grade tint (preserves crisp foreground contrast)
  if (!isLow) {
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = isHigh ? 0.085 : 0.055;
    ctx.fillStyle = pal.glowB;
    ctx.fillRect(0, 0, opts.width, opts.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  // 2) Pre-baked phosphor aperture-grille scanlines
  const pat = getScanlinePattern(ctx);
  if (pat) {
    ctx.globalAlpha = isLow ? 0.16 : isHigh ? 0.28 : 0.22;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, opts.width, opts.height);
  }

  // 3) Subtle animated analog micro-grain texture (cached 128x128 tile shifted deterministically)
  if (!isLow) {
    const grain = getGrainPattern(ctx);
    if (grain) {
      const gx = (Math.floor(opts.time * 18) * 37) % 128;
      const gy = (Math.floor(opts.time * 18) * 53) % 128;
      ctx.save();
      ctx.translate(-gx, -gy);
      ctx.globalAlpha = isHigh ? 0.42 : 0.25;
      ctx.fillStyle = grain;
      ctx.fillRect(gx, gy, opts.width, opts.height);
      ctx.restore();
    }
  }

  // 4) Dual soft CRT phosphor refresh sweep lines (vertical sync shimmer)
  if (!isLow) {
    ctx.globalCompositeOperation = 'lighter';
    const bandY = ((opts.time * 52) % (opts.height + 200)) - 100;
    ctx.globalAlpha = isHigh ? 0.035 : 0.022;
    ctx.fillStyle = pal.glowA;
    ctx.fillRect(0, bandY, opts.width, 32);
    if (isHigh) {
      ctx.globalAlpha = 0.018;
      ctx.fillStyle = pal.glowB;
      ctx.fillRect(0, bandY + 18, opts.width, 10);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // 5) Dynamic phosphor halation / radial edge bloom during EMP, Totem, explosions or low HP
  const halation = Math.max(opts.burstBoost * 0.65, opts.lowHpPulse * 0.24);
  if (halation > 0.04 && !isLow) {
    if (!cachedHalationGrad || cachedCrtW !== opts.width || cachedCrtH !== opts.height) {
      cachedHalationGrad = ctx.createRadialGradient(
        opts.width * 0.5,
        opts.height * 0.5,
        Math.min(opts.width, opts.height) * 0.14,
        opts.width * 0.5,
        opts.height * 0.5,
        Math.max(opts.width, opts.height) * 0.68
      );
      cachedHalationGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      cachedHalationGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.16)');
      cachedHalationGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.28, halation * 0.24);
    ctx.fillStyle = cachedHalationGrad;
    ctx.fillRect(0, 0, opts.width, opts.height);
    if (opts.flashColor) {
      ctx.globalAlpha = Math.min(0.18, opts.burstBoost * 0.18);
      ctx.fillStyle = opts.flashColor;
      ctx.fillRect(0, 0, opts.width, opts.height);
    }
    ctx.restore();
  }

  // 6) Selective dual-channel chromatic aberration + horizontal sync glitch tears on impacts
  if (shift > 0.2) {
    const alpha = Math.min(0.5, shift * 0.082);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ff2a5f';
    ctx.lineWidth = Math.max(2, shift * 2.4);
    ctx.strokeRect(shift * 0.9, 0, opts.width - shift * 1.8, opts.height);

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = Math.max(2, shift * 2.1);
    ctx.strokeRect(-shift * 0.9, shift * 0.35, opts.width + shift * 1.8, opts.height - shift * 0.7);

    // Subtle RGB corner bleed lines at strong trauma/burst peaks
    if (isHigh && shift >= 1.6) {
      const sliceCount = Math.min(5, Math.floor(shift + 1));
      for (let i = 0; i < sliceCount; i++) {
        const sy = Math.floor((Math.sin(opts.time * 58 + i * 9.1) * 0.5 + 0.5) * opts.height);
        const sh = 2 + ((i * 5) % 6);
        ctx.fillStyle = i % 2 === 0 ? pal.foilA : pal.foilB;
        ctx.globalAlpha = Math.min(0.18, shift * 0.026);
        ctx.fillRect(0, sy, opts.width, sh);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // 7) Curved CRT barrel shadow vignette + subtle top-left tube glass reflection sheen
  if (
    !cachedCrtVignette ||
    !cachedGlassSheen ||
    cachedCrtW !== opts.width ||
    cachedCrtH !== opts.height ||
    cachedCrtTheme !== opts.theme
  ) {
    cachedCrtW = opts.width;
    cachedCrtH = opts.height;
    cachedCrtTheme = opts.theme;
    const vg = ctx.createRadialGradient(
      opts.width * 0.5,
      opts.height * 0.5,
      Math.min(opts.width, opts.height) * 0.41,
      opts.width * 0.5,
      opts.height * 0.5,
      Math.max(opts.width, opts.height) * 0.73
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.7, 'rgba(8,3,14,0.08)');
    vg.addColorStop(0.92, 'rgba(6,2,12,0.36)');
    vg.addColorStop(1, 'rgba(4,1,10,0.62)');
    cachedCrtVignette = vg;

    const sheen = ctx.createLinearGradient(0, 0, opts.width * 0.58, opts.height * 0.48);
    sheen.addColorStop(0, 'rgba(255, 248, 255, 0.075)');
    sheen.addColorStop(0.28, 'rgba(186, 230, 253, 0.028)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
    cachedGlassSheen = sheen;
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = cachedCrtVignette;
  ctx.fillRect(0, 0, opts.width, opts.height);

  if (isHigh) {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = cachedGlassSheen;
    ctx.fillRect(0, 0, opts.width, opts.height);
    ctx.globalCompositeOperation = 'source-over';
  }

  // Signature thin crimson-plum pixel bezel matching the reference boards
  ctx.strokeStyle = pal.glowA;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, opts.width - 3, opts.height - 3);
  ctx.strokeStyle = pal.glowB;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(5, 5, opts.width - 10, opts.height - 10);

  ctx.restore();
}

function ensureTitleSkyCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedTitleSkyCanvas) return cachedTitleSkyCanvas;

  const w = 384;
  const h = 216;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const sctx = c.getContext('2d');
  if (!sctx) return null;

  const img = sctx.createImageData(w, h);
  const data = img.data;
  const cx = w * 0.58;
  const cy = h * 0.34;

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const dx = x - cx;
      const dy = (y - cy) * 1.12;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const angle = Math.atan2(dy, dx);
      // Swirling dramatic crimson-coral vortex bands (Board 1 & Board 2 atmosphere)
      const warp =
        Math.sin(dist * 0.062 - angle * 3.0 + Math.cos(dist * 0.04 + angle) * 1.15) * 0.5 + 0.5;
      const rings = Math.cos(dist * 0.095 - angle * 2.0) * 0.5 + 0.5;
      const aura = Math.max(0, 1 - dist / 200);
      const bayer = ((x & 1) ^ (y & 1)) * 0.055 + ((x + y) % 4 === 0 ? 0.03 : -0.02);
      const v = aura * 0.58 + warp * 0.34 + rings * 0.22 - ny * 0.28 + bayer;

      let rr = 14;
      let gg = 10;
      let bb = 28;
      if (v > 0.88) {
        rr = 244; gg = 72; bb = 98;
      } else if (v > 0.72) {
        rr = 204; gg = 42; bb = 78;
      } else if (v > 0.56) {
        rr = 142; gg = 32; bb = 78;
      } else if (v > 0.41) {
        rr = 82; gg = 30; bb = 82;
      } else if (v > 0.26) {
        rr = 38; gg = 24; bb = 62;
      } else if (v > 0.14) {
        rr = 20; gg = 16; bb = 40;
      }

      const idx = (y * w + x) * 4;
      data[idx] = rr;
      data[idx + 1] = gg;
      data[idx + 2] = bb;
      data[idx + 3] = 255;
    }
  }
  sctx.putImageData(img, 0, 0);

  // Subtle scattered retro stars in deep indigo margins
  for (let i = 0; i < 64; i++) {
    const sx = (i * 97 + 13) % w;
    const sy = (i * 53 + 7) % Math.floor(h * 0.76);
    const dx = sx - cx;
    const dy = sy - cy;
    if (dx * dx + dy * dy > 4200) {
      sctx.fillStyle = i % 3 === 0 ? '#fde68a' : '#c4b5fd';
      sctx.globalAlpha = i % 4 === 0 ? 0.8 : 0.4;
      sctx.fillRect(sx, sy, 1, 1);
    }
  }
  sctx.globalAlpha = 1;

  cachedTitleSkyCanvas = c;
  return c;
}

function ensureTitleSkullCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedSkullCanvas) return cachedSkullCanvas;

  const w = 120;
  const h = 132;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  const cx = 60;
  const cy = 50;

  // High-detail pixel-art skull monolith with cranium ridges, temple cracks & jaw teeth
  for (let y = 6; y < 98; y++) {
    for (let x = 16; x < 104; x++) {
      const nx = (x - cx) / 36;
      const ny = (y - cy) / 38;
      const d = nx * nx + ny * ny;
      const isCranium = d <= 1.0 && y < 78;
      const isTemple = Math.abs(x - cx) <= 32 && y >= 54 && y <= 76 && d <= 1.24;
      const isJaw = Math.abs(x - cx) <= 22 && y >= 72 && y <= 96;
      if (!isCranium && !isTemple && !isJaw) continue;

      const browShade = Math.abs(y - 42) < 4 ? 0.14 : 0;
      const light = -nx * 0.42 - ny * 0.56 + (1 - Math.min(1, d)) * 0.36 + browShade;
      const dither = ((x + y) & 1) === 0 ? 0.08 : -0.08;
      const v = light + dither;
      if (v > 0.56) ctx.fillStyle = '#c292ae';
      else if (v > 0.32) ctx.fillStyle = '#926386';
      else if (v > 0.06) ctx.fillStyle = '#624166';
      else if (v > -0.2) ctx.fillStyle = '#3d274b';
      else ctx.fillStyle = '#241534';
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // Deep skull fissures
  ctx.fillStyle = '#180d26';
  ctx.fillRect(cx - 14, 15, 2, 14);
  ctx.fillRect(cx - 12, 27, 2, 9);
  ctx.fillRect(cx - 10, 34, 2, 6);
  ctx.fillRect(cx + 15, 19, 2, 11);
  ctx.fillRect(cx + 18, 28, 2, 12);
  ctx.fillRect(cx + 16, 39, 2, 6);

  // Carved cheek hollows
  ctx.fillStyle = '#1b0e29';
  ctx.fillRect(cx - 31, 64, 9, 12);
  ctx.fillRect(cx + 22, 64, 9, 12);

  // Huge haunting hollow sockets with crimson embers
  const drawSocket = (sx: number) => {
    for (let dy = -13; dy <= 13; dy++) {
      for (let dx = -12; dx <= 12; dx++) {
        const nd = (dx * dx) / 140 + (dy * dy) / 164;
        if (nd <= 1.0) {
          ctx.fillStyle = nd < 0.5 ? '#090412' : '#160a22';
          ctx.fillRect(sx + dx, 54 + dy, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(sx - 3, 53, 6, 4);
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(sx - 1, 54, 2, 2);
  };
  drawSocket(cx - 16);
  drawSocket(cx + 16);

  // Nasal cavity
  ctx.fillStyle = '#0c0516';
  ctx.fillRect(cx - 5, 67, 10, 4);
  ctx.fillRect(cx - 6, 71, 12, 6);
  ctx.fillRect(cx - 4, 77, 3, 3);
  ctx.fillRect(cx + 1, 77, 3, 3);

  // Monolith teeth grid
  ctx.fillStyle = '#12081c';
  for (let tx = -15; tx <= 15; tx += 6) {
    ctx.fillRect(cx + tx - 1, 82, 2, 13);
  }
  ctx.fillRect(cx - 18, 88, 36, 2);

  const fade = ctx.createLinearGradient(0, 78, 0, h);
  fade.addColorStop(0, 'rgba(28, 14, 42, 0)');
  fade.addColorStop(1, 'rgba(18, 10, 30, 0.96)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 78, w, h - 78);

  cachedSkullCanvas = c;
  return c;
}

/** Pre-bakes a crisp pixel-art ruined gothic-sci-fi skyline layer. */
function ensureRuinsCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedRuinsCanvas) return cachedRuinsCanvas;

  const w = 384;
  const h = 140;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  // Distant dark violet rubble peaks
  ctx.fillStyle = '#1b1130';
  const farTowers: ReadonlyArray<readonly [number, number, number]> = [
    [0, 30, 82],
    [36, 26, 62],
    [68, 34, 96],
    [110, 22, 54],
    [262, 28, 66],
    [294, 32, 92],
    [332, 26, 74],
    [358, 30, 108],
  ];
  for (const [x, tw, th] of farTowers) {
    const ty = h - th;
    ctx.fillStyle = '#201436';
    ctx.fillRect(x, ty, tw, th);
    // Jagged battlements
    ctx.fillRect(x, ty - 5, 6, 5);
    ctx.fillRect(x + tw - 8, ty - 8, 8, 8);
    ctx.fillStyle = '#4f2454';
    ctx.fillRect(x < 180 ? x + tw - 2 : x, ty, 2, th);
    // Small glowing lit windows
    ctx.fillStyle = x % 2 === 0 ? '#f43f5e' : '#fbbf24';
    ctx.fillRect(x + Math.floor(tw * 0.4), ty + 14, 3, 5);
    ctx.fillRect(x + Math.floor(tw * 0.55), ty + 28, 3, 4);
  }

  // Stepped brick diagonal broken arch framing the monolith (like Board 1)
  ctx.fillStyle = '#110a20';
  ctx.beginPath();
  ctx.moveTo(106, h);
  ctx.lineTo(156, 12);
  ctx.lineTo(166, 12);
  ctx.lineTo(124, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d1e48';
  ctx.fillRect(156, 12, 3, 120);

  cachedRuinsCanvas = c;
  return c;
}

export function drawCryptTitleBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  pointerNormX: number,
  pointerNormY: number,
  retroEnabled: boolean
): void {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const pxOff = (pointerNormX - 0.5) * 18;
  const pyOff = (pointerNormY - 0.5) * 10;

  ctx.save();
  ctx.fillStyle = '#0c0818';
  ctx.fillRect(0, 0, safeW, safeH);

  // 1) Pre-baked crimson-violet pixel vortex sky
  const sky = ensureTitleSkyCanvas();
  if (sky) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const pad = 28;
    ctx.drawImage(sky, -pad - pxOff * 0.35, -pad - pyOff * 0.3, safeW + pad * 2, safeH + pad * 2);
    ctx.restore();
  }

  const sceneCx = safeW * 0.59 - pxOff * 0.5;
  const sceneCy = safeH * 0.38 - pyOff * 0.35;
  const scale = Math.min(safeW / 1280, safeH / 720);
  const pulse = 0.92 + 0.08 * Math.sin(time * 1.9);

  // 2) Pulsing crimson aura + sweeping volumetric god rays + back half of orbital energy ring
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamGrad = ctx.createRadialGradient(
    sceneCx,
    sceneCy - 20 * scale,
    24 * scale,
    sceneCx,
    sceneCy,
    370 * scale * pulse
  );
  beamGrad.addColorStop(0, 'rgba(244, 63, 94, 0.5)');
  beamGrad.addColorStop(0.45, 'rgba(168, 85, 247, 0.22)');
  beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(0, 0, safeW, safeH);

  // Volumetric sweeping god rays fanning out behind the monolith skull
  for (let i = 0; i < 6; i++) {
    const rayAng = -Math.PI * 0.78 + i * 0.24 + Math.sin(time * 0.4 + i * 1.1) * 0.08;
    const rayLen = 460 * Math.max(0.75, scale);
    const rayAlpha = 0.065 + 0.045 * Math.sin(time * 1.3 + i * 1.7);
    ctx.save();
    ctx.translate(sceneCx, sceneCy + 10 * scale);
    ctx.rotate(rayAng);
    const rg = ctx.createLinearGradient(0, 0, rayLen, 0);
    rg.addColorStop(0, i % 2 === 0 ? `rgba(251, 113, 133, ${rayAlpha * 2})` : `rgba(192, 132, 252, ${rayAlpha * 1.8})`);
    rg.addColorStop(0.55, `rgba(244, 63, 94, ${rayAlpha * 0.55})`);
    rg.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -14 * scale);
    ctx.lineTo(rayLen, -92 * scale);
    ctx.lineTo(rayLen, 92 * scale);
    ctx.lineTo(0, 14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(sceneCx, sceneCy + 65 * scale);
  ctx.rotate(-0.34);
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.72)';
  ctx.lineWidth = Math.max(2.5, 7 * scale);
  ctx.beginPath();
  ctx.ellipse(0, 0, 410 * scale, 114 * scale, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // 3) Looming pixel-art monolith skull + pulsing eye socket bloom rays
  const skull = ensureTitleSkullCanvas();
  if (skull) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const skW = 445 * Math.max(0.65, scale);
    const skH = skW * (skull.height / skull.width);
    const bobY = Math.sin(time * 1.1) * 5 * scale;
    const skX = sceneCx - skW * 0.5;
    const skY = sceneCy - skH * 0.52 + bobY;
    ctx.drawImage(skull, skX, skY, skW, skH);

    // Dynamic glowing eye blooms on monolith skull
    ctx.globalCompositeOperation = 'lighter';
    const eyePulse = computeLightPulse(time, 0.4, 5.2);
    for (const side of [-1, 1]) {
      const ex = sceneCx + side * skW * 0.133;
      const ey = skY + skH * 0.415;
      const eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 58 * scale * eyePulse);
      eg.addColorStop(0, 'rgba(255, 160, 180, 0.72)');
      eg.addColorStop(0.35, 'rgba(244, 63, 94, 0.34)');
      eg.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, 58 * scale * eyePulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Front half of sweeping orbital ring
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(sceneCx, sceneCy + 65 * scale);
  ctx.rotate(-0.34);
  ctx.strokeStyle = 'rgba(253, 164, 175, 0.78)';
  ctx.lineWidth = Math.max(2, 4.5 * scale);
  ctx.beginPath();
  ctx.ellipse(0, 0, 410 * scale, 114 * scale, 0, 0.05, Math.PI - 0.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
  ctx.lineWidth = Math.max(1.5, 2.5 * scale);
  ctx.beginPath();
  ctx.ellipse(0, 0, 424 * scale, 120 * scale, 0, 0.14, Math.PI - 0.14);
  ctx.stroke();
  ctx.restore();

  // 4) Pre-baked ruined gothic-sci-fi skyline layer (parallax) + drifting violet mist veil
  const ruins = ensureRuinsCanvas();
  if (ruins) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const rH = safeH * 0.56;
    ctx.drawImage(ruins, -24 - pxOff * 0.85, safeH - rH - pyOff * 0.4, safeW + 48, rH);
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const mistDrift = ((time * 18) % (safeW * 0.6)) - safeW * 0.15;
  const mistGrad = ctx.createRadialGradient(
    safeW * 0.55 + Math.sin(time * 0.35) * 90,
    safeH * 0.72,
    30,
    safeW * 0.55 + mistDrift * 0.15,
    safeH * 0.76,
    safeW * 0.46
  );
  mistGrad.addColorStop(0, 'rgba(192, 132, 252, 0.14)');
  mistGrad.addColorStop(0.5, 'rgba(244, 63, 94, 0.08)');
  mistGrad.addColorStop(1, 'rgba(10, 5, 20, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, safeH * 0.45, safeW, safeH * 0.55);
  ctx.restore();

  // 5) Foreground stepped pixel-brick cliff citadel + our own animated Neon Crypt hunter
  const fgX = sceneCx - pxOff * 1.1;
  const fgTopY = safeH * 0.69 - pyOff * 0.65;
  const platW = Math.max(180, 290 * scale);
  const platH = Math.max(46, 72 * scale);

  ctx.fillStyle = '#0e071a';
  ctx.fillRect(fgX - platW * 0.5, fgTopY + 14, platW, safeH);

  // Chunky pixel brick courses on cliff pedestal
  const bh = Math.max(12, Math.round(platH * 0.34));
  const bw = Math.max(26, Math.round(42 * scale));
  for (let row = 0; row < 4; row++) {
    const ry = fgTopY + row * bh;
    const rowW = platW * (row === 0 ? 1.12 : row === 1 ? 1.04 : 0.96);
    const rx0 = fgX - rowW * 0.5;
    const stagger = (row % 2) * Math.floor(bw * 0.5);
    for (let bx = rx0 - stagger; bx < rx0 + rowW; bx += bw) {
      const clampedX = Math.max(rx0, bx);
      const clampedW = Math.min(rx0 + rowW, bx + bw) - clampedX;
      if (clampedW < 4) continue;
      ctx.fillStyle = row === 0 ? '#3f2954' : row === 1 ? '#29193a' : '#1b1028';
      ctx.fillRect(clampedX + 1, ry + 1, clampedW - 2, bh - 2);
      if (row === 0) {
        ctx.fillStyle = '#fb7185';
        ctx.globalAlpha = 0.55;
        ctx.fillRect(clampedX + 1, ry + 1, clampedW - 2, 3);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#090412';
      ctx.fillRect(clampedX, ry, 2, bh);
    }
  }

  // Our own Neon Crypt hunter sprite standing heroically atop the citadel ledge
  const pSpec = getSpriteSpec('player');
  const idleFrame = getAnimationFrameIndex(time * 0.55, pSpec.fps * 0.35, pSpec.frameCount);
  const hunterAsset = getSpriteFrameAsset('player', idleFrame);
  const hunterSize = Math.max(82, 134 * scale);
  const hunterX = fgX;
  const hunterY = fgTopY - hunterSize * 0.36 + Math.sin(time * 3.1) * 2.5;
  if (hunterAsset) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 2, 12, 0.78)';
    ctx.beginPath();
    ctx.ellipse(hunterX, fgTopY + 4, hunterSize * 0.25, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(hunterX, hunterY, 6, hunterX, hunterY, hunterSize * 0.82);
    aura.addColorStop(0, 'rgba(251, 113, 133, 0.4)');
    aura.addColorStop(0.45, 'rgba(56, 189, 248, 0.24)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(hunterX - hunterSize, hunterY - hunterSize, hunterSize * 2, hunterSize * 2);
    // Warm crimson floor rim reflection on the brick ledge under the hunter
    const ledgeBounce = ctx.createRadialGradient(hunterX, fgTopY + 5, 2, hunterX, fgTopY + 5, platW * 0.44);
    ledgeBounce.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
    ledgeBounce.addColorStop(0.5, 'rgba(244, 63, 94, 0.2)');
    ledgeBounce.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ledgeBounce;
    ctx.fillRect(fgX - platW * 0.55, fgTopY - 10, platW * 1.1, 36);
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hunterAsset.base, hunterX - hunterSize * 0.5, hunterY - hunterSize * 0.5, hunterSize, hunterSize);
    ctx.drawImage(hunterAsset.emissive, hunterX - hunterSize * 0.5, hunterY - hunterSize * 0.5, hunterSize, hunterSize);
    // Soft additive emissive bloom halo on hunter visor/armor accents
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.48;
    ctx.drawImage(hunterAsset.emissive, hunterX - hunterSize * 0.54, hunterY - hunterSize * 0.54, hunterSize * 1.08, hunterSize * 1.08);
    ctx.restore();
  }

  // 6) Drifting crisp pixel embers
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const emberPalette = ['#fb7185', '#fbbf24', '#c084fc', '#38bdf8'];
  for (let i = 0; i < 36; i++) {
    const px = (((i * 97 + time * (8 + (i % 4) * 5) - pxOff * 0.6) % safeW) + safeW) % safeW;
    const py = (((i * 67 - time * (16 + (i % 5) * 6)) % safeH) + safeH) % safeH;
    const sz = i % 4 === 0 ? 5 : 3;
    ctx.fillStyle = emberPalette[i % emberPalette.length];
    ctx.globalAlpha = 0.22 + 0.26 * (0.5 + 0.5 * Math.sin(time * 3.0 + i * 1.1));
    ctx.fillRect(Math.round(px / 2) * 2, Math.round(py / 2) * 2, sz, sz);
  }
  ctx.restore();

  // 7) Clean left scrim for the stacked logo & crimson arcade buttons
  const leftScrim = ctx.createLinearGradient(0, 0, safeW * 0.48, 0);
  leftScrim.addColorStop(0, 'rgba(10, 5, 19, 0.84)');
  leftScrim.addColorStop(0.62, 'rgba(10, 5, 19, 0.36)');
  leftScrim.addColorStop(1, 'rgba(10, 5, 19, 0)');
  ctx.fillStyle = leftScrim;
  ctx.fillRect(0, 0, safeW * 0.48, safeH);

  const bottomScrim = ctx.createLinearGradient(0, safeH * 0.78, 0, safeH);
  bottomScrim.addColorStop(0, 'rgba(8, 4, 16, 0)');
  bottomScrim.addColorStop(1, 'rgba(8, 4, 16, 0.88)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, safeH * 0.78, safeW, safeH * 0.22);

  if (retroEnabled) {
    drawRetroScreenOverlay(ctx, {
      width: safeW,
      height: safeH,
      time,
      theme: 'crypt',
      trauma: 0,
      lowHpPulse: 0,
      burstBoost: 0,
      enabled: true,
      visualQuality: 'high',
    });
  }

  ctx.restore();
}

export const drawBalatroTitleBackdrop = drawCryptTitleBackdrop;
