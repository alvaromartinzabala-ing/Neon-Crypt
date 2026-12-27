export type ExplosionVariant = 'fire' | 'plasma' | 'boss' | 'void' | 'cryo';

export interface ExplosionEffect {
  id: number;
  x: number;
  y: number;
  radius: number;
  age: number;
  duration: number;
  seed: number;
  variant: ExplosionVariant;
}

export interface ExplosionPalette {
  ink: string;
  outer: string;
  mid: string;
  inner: string;
  core: string;
  smoke: string;
  light: string;
}

const EXPLOSION_PALETTES: Record<ExplosionVariant, ExplosionPalette> = {
  fire: {
    ink: '#24060c',
    outer: '#ff4229',
    mid: '#ff9914',
    inner: '#fff04d',
    core: '#fffdf2',
    smoke: '#3b252c',
    light: '#ff9914',
  },
  plasma: {
    ink: '#1a0624',
    outer: '#e11d48',
    mid: '#f472b6',
    inner: '#fef08a',
    core: '#ffffff',
    smoke: '#34203f',
    light: '#f472b6',
  },
  boss: {
    ink: '#1f040b',
    outer: '#dc2626',
    mid: '#fb923c',
    inner: '#fde047',
    core: '#ffffff',
    smoke: '#331d24',
    light: '#fbbf24',
  },
  void: {
    ink: '#140424',
    outer: '#9333ea',
    mid: '#e879f9',
    inner: '#fdf4ff',
    core: '#ffffff',
    smoke: '#241438',
    light: '#e879f9',
  },
  cryo: {
    ink: '#071a2c',
    outer: '#0284c7',
    mid: '#38bdf8',
    inner: '#e0f2fe',
    core: '#ffffff',
    smoke: '#1a3247',
    light: '#7dd3fc',
  },
};

export const MAX_ACTIVE_EXPLOSIONS = 16;

let explosionSeq = 1;

function seeded(seed: number, offset: number): number {
  const s = Math.sin(seed * 12.9898 + offset * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function createExplosion(
  x: number,
  y: number,
  radius: number,
  variant: ExplosionVariant = 'fire',
  duration = 0.68
): ExplosionEffect {
  const safeR = Number.isFinite(radius) ? Math.max(24, Math.min(240, radius)) : 96;
  const safeDur = Number.isFinite(duration) ? Math.max(0.28, Math.min(1.6, duration)) : 0.68;
  return {
    id: explosionSeq++,
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    radius: safeR,
    age: 0,
    duration: safeDur,
    seed: (explosionSeq * 1.6180339) % 100,
    variant,
  };
}

export function pushExplosion(list: ExplosionEffect[], effect: ExplosionEffect): void {
  list.push(effect);
  if (list.length > MAX_ACTIVE_EXPLOSIONS) {
    list.splice(0, list.length - MAX_ACTIVE_EXPLOSIONS);
  }
}

export function updateExplosions(list: ExplosionEffect[], dt: number): void {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const ex = list[i];
    ex.age += safeDt;
    if (ex.age >= ex.duration) {
      list.splice(i, 1);
    }
  }
}

export function getExplosionLightMeta(
  ex: ExplosionEffect
): { radius: number; color: string; intensity: number; flash: number } {
  const p = Math.max(0, Math.min(1, ex.age / Math.max(0.01, ex.duration)));
  const pal = EXPLOSION_PALETTES[ex.variant];
  // Peak brightness hits during the X-slash & mega-billow frames (0.42–0.78)
  const curve =
    p < 0.14
      ? 0.45 + (p / 0.14) * 0.4
      : p < 0.72
        ? 0.85 + Math.sin(((p - 0.14) / 0.58) * Math.PI) * 0.15
        : Math.max(0, 1 - (p - 0.72) / 0.28);
  const flash = p < 0.16 ? 0.34 * (1 - p / 0.16) : p > 0.46 && p < 0.7 ? 0.22 * (1 - Math.abs(p - 0.58) / 0.12) : 0;
  return {
    radius: ex.radius * (1.55 + p * 0.9),
    color: pal.light,
    intensity: Math.max(0, Math.min(1, curve * 0.95)),
    flash,
  };
}

function drawFourPointSpark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rot: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = rot + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawLobeCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseR: number,
  lobeCount: number,
  lobeRadius: number,
  seed: number,
  phase: number
): void {
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.76, 0, Math.PI * 2);
  for (let i = 0; i < lobeCount; i++) {
    const ang = (i * Math.PI * 2) / lobeCount + seeded(seed, i) * 0.45 + phase * 0.22;
    const jitter = 0.76 + seeded(seed, i + 17) * 0.34;
    const lx = cx + Math.cos(ang) * baseR * 0.56 * jitter;
    const ly = cy + Math.sin(ang) * baseR * 0.56 * jitter;
    const lr = lobeRadius * (0.78 + seeded(seed, i + 31) * 0.36);
    ctx.moveTo(lx + lr, ly);
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
  }
}

function drawShockRingSegments(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  width: number,
  seed: number,
  segments = 6
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  for (let i = 0; i < segments; i++) {
    const start = (i * Math.PI * 2) / segments + seeded(seed, i + 5) * 0.35;
    const sweep = (Math.PI * 2) / segments * (0.45 + seeded(seed, i + 9) * 0.3);
    const rad = r * (0.9 + seeded(seed, i + 13) * 0.2);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, start, start + sweep);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDiagonalXBursts(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  reach: number,
  thickness: number,
  rotOffset: number,
  pal: ExplosionPalette
): void {
  // 4 dramatic diagonal X-slash flame spikes mirroring explosion.gif frames 7–8
  const angles = [
    Math.PI * 0.25 + rotOffset,
    Math.PI * 0.75 + rotOffset,
    Math.PI * 1.25 + rotOffset,
    Math.PI * 1.75 + rotOffset,
  ];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);

    // Outer ink + red-orange slash blade
    ctx.fillStyle = pal.outer;
    ctx.beginPath();
    ctx.moveTo(0, -thickness * 0.65);
    ctx.lineTo(reach * 0.74, -thickness * 1.05);
    ctx.lineTo(reach * 1.04, -thickness * 0.28);
    ctx.lineTo(reach * 0.88, 0);
    ctx.lineTo(reach * 1.08, thickness * 0.32);
    ctx.lineTo(reach * 0.68, thickness * 0.92);
    ctx.lineTo(0, thickness * 0.65);
    ctx.closePath();
    ctx.fill();

    // Inner tangerine body
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(0, -thickness * 0.42);
    ctx.lineTo(reach * 0.66, -thickness * 0.72);
    ctx.lineTo(reach * 0.92, 0);
    ctx.lineTo(reach * 0.62, thickness * 0.68);
    ctx.lineTo(0, thickness * 0.42);
    ctx.closePath();
    ctx.fill();

    // Blazing lemon-yellow flash core
    ctx.fillStyle = pal.inner;
    ctx.beginPath();
    ctx.moveTo(0, -thickness * 0.24);
    ctx.lineTo(reach * 0.56, -thickness * 0.42);
    ctx.lineTo(reach * 0.8, 0);
    ctx.lineTo(reach * 0.52, thickness * 0.4);
    ctx.lineTo(0, thickness * 0.24);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Draws a multi-stage cel-shaded pixel/comic explosion faithfully modeled after
 * `Contexto/explosion.gif`: X-spark ignition -> 3-lobe puff & cracking shock ring ->
 * 8-lobe fiery billow -> 4-way diagonal X-slash flame burst -> rounded-square mega-billow ->
 * dissipating smoke plumes & glowing embers.
 */
export function drawExplosions(ctx: CanvasRenderingContext2D, list: ExplosionEffect[]): void {
  if (list.length === 0) return;
  ctx.save();

  for (let i = 0; i < list.length; i++) {
    const ex = list[i];
    const p = Math.max(0, Math.min(1, ex.age / Math.max(0.01, ex.duration)));
    const pal = EXPLOSION_PALETTES[ex.variant];
    const { x, y, radius: R, seed } = ex;
    const rotBase = seeded(seed, 3) * 0.35 - 0.175;

    ctx.save();
    // Phase 0 (0.00–0.12): Tiny 4-point blazing X-spark inside jagged thin orange ring
    if (p < 0.12) {
      const t = p / 0.12;
      drawShockRingSegments(ctx, x, y, R * (0.28 + t * 0.16), pal.mid, 2.2, seed, 5);
      ctx.fillStyle = pal.ink;
      drawFourPointSpark(ctx, x, y, R * (0.24 + t * 0.12) + 3, R * 0.08 + 2, rotBase + Math.PI / 4);
      ctx.fill();
      ctx.fillStyle = pal.inner;
      drawFourPointSpark(ctx, x, y, R * (0.24 + t * 0.12), R * 0.075, rotBase + Math.PI / 4);
      ctx.fill();
      ctx.fillStyle = pal.core;
      ctx.beginPath();
      ctx.arc(x, y, R * 0.07, 0, Math.PI * 2);
      ctx.fill();
    } else if (p < 0.28) {
      // Phase 1 (0.12–0.28): Tight vermilion/tangerine 3-lobe puff + fragmented shock outline
      const t = (p - 0.12) / 0.16;
      const puffR = R * (0.34 + t * 0.2);
      drawShockRingSegments(ctx, x, y, R * (0.5 + t * 0.18), pal.mid, 2.5, seed + 2, 6);

      ctx.fillStyle = pal.ink;
      drawLobeCloud(ctx, x, y, puffR + 3, 4, puffR * 0.48 + 3, seed, t);
      ctx.fill();

      ctx.fillStyle = pal.outer;
      drawLobeCloud(ctx, x, y, puffR, 4, puffR * 0.46, seed, t);
      ctx.fill();

      ctx.fillStyle = pal.mid;
      drawLobeCloud(ctx, x, y, puffR * 0.72, 4, puffR * 0.34, seed + 4, t);
      ctx.fill();

      ctx.fillStyle = pal.inner;
      ctx.beginPath();
      ctx.arc(x, y, puffR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (p < 0.48) {
      // Phase 2 (0.28–0.48): Billowing 8-lobe cel-shaded cloud (red -> tangerine -> yellow)
      const t = (p - 0.28) / 0.2;
      const billowR = R * (0.56 + t * 0.24);
      drawShockRingSegments(ctx, x, y, R * (0.76 + t * 0.24), pal.outer, 2.0 * (1 - t * 0.5), seed + 5, 7);

      ctx.fillStyle = pal.ink;
      drawLobeCloud(ctx, x, y, billowR + 3.5, 8, billowR * 0.4 + 3.5, seed, t);
      ctx.fill();

      ctx.fillStyle = pal.outer;
      drawLobeCloud(ctx, x, y, billowR, 8, billowR * 0.39, seed, t);
      ctx.fill();

      ctx.fillStyle = pal.mid;
      drawLobeCloud(ctx, x, y, billowR * 0.8, 7, billowR * 0.33, seed + 11, t);
      ctx.fill();

      ctx.fillStyle = pal.inner;
      drawLobeCloud(ctx, x, y, billowR * 0.52, 5, billowR * 0.26, seed + 19, t);
      ctx.fill();
    } else if (p < 0.68) {
      // Phase 3 (0.48–0.68): Dramatic 4-way diagonal X-slash flame bursts erupting through cloud!
      const t = (p - 0.48) / 0.2;
      const billowR = R * (0.78 + t * 0.14);
      const slashReach = R * (0.92 + Math.sin(t * Math.PI) * 0.28);

      // Soft additive heat halo behind the comic blast
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.arc(x, y, R * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = pal.ink;
      drawLobeCloud(ctx, x, y, billowR + 4, 8, billowR * 0.4 + 4, seed, 1 + t);
      ctx.fill();

      ctx.fillStyle = pal.outer;
      drawLobeCloud(ctx, x, y, billowR, 8, billowR * 0.38, seed, 1 + t);
      ctx.fill();

      ctx.fillStyle = pal.mid;
      drawLobeCloud(ctx, x, y, billowR * 0.84, 8, billowR * 0.32, seed + 11, 1 + t);
      ctx.fill();

      //signature diagonal X-slash flame burst!
      drawDiagonalXBursts(ctx, x, y, slashReach, R * (0.2 + t * 0.08), rotBase, pal);

      // Blazing center flash
      ctx.fillStyle = pal.core;
      drawFourPointSpark(ctx, x, y, R * 0.32, R * 0.14, rotBase + Math.PI / 4);
      ctx.fill();
    } else if (p < 0.86) {
      // Phase 4 (0.68–0.86): Colossal rounded-square mega-billow filling full blast radius!
      const t = (p - 0.68) / 0.18;
      const megaR = R * (0.96 + t * 0.12);
      const cornerOffsets: ReadonlyArray<readonly [number, number]> = [
        [-0.58, -0.58],
        [0.58, -0.58],
        [0.58, 0.58],
        [-0.58, 0.58],
        [0, -0.68],
        [0.68, 0],
        [0, 0.68],
        [-0.68, 0],
      ];

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.22 * (1 - t * 0.5);
      ctx.fillStyle = pal.inner;
      ctx.beginPath();
      ctx.arc(x, y, megaR * 1.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const drawSquareBillow = (scale: number, rMul: number, fill: string) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(x, y, megaR * scale * 0.72, 0, Math.PI * 2);
        for (let k = 0; k < cornerOffsets.length; k++) {
          const [ox, oy] = cornerOffsets[k];
          const lr = megaR * rMul * (0.88 + seeded(seed, k + 40) * 0.22);
          ctx.moveTo(x + ox * megaR * scale + lr, y + oy * megaR * scale);
          ctx.arc(x + ox * megaR * scale, y + oy * megaR * scale, lr, 0, Math.PI * 2);
        }
        ctx.fill();
      };

      drawSquareBillow(1.04, 0.44, pal.ink);
      drawSquareBillow(1.0, 0.41, pal.outer);
      drawSquareBillow(0.9, 0.37, pal.mid);
      drawSquareBillow(0.76, 0.33, pal.inner);

      // Hot core ring fading outward
      ctx.fillStyle = pal.core;
      ctx.beginPath();
      ctx.arc(x, y, megaR * 0.36 * (1 - t * 0.35), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Phase 5 (0.86–1.00): Dissipating stylized smoke puffs & flying glowing embers
      const t = (p - 0.86) / 0.14;
      const fade = Math.max(0, 1 - t);
      ctx.globalAlpha = fade;

      const puffCount = 6;
      for (let k = 0; k < puffCount; k++) {
        const ang = (k * Math.PI * 2) / puffCount + seeded(seed, k + 60) * 0.4;
        const dist = R * (0.42 + t * 0.36);
        const px = x + Math.cos(ang) * dist;
        const py = y + Math.sin(ang) * dist - t * 14;
        const pr = R * (0.28 + seeded(seed, k + 71) * 0.12) * (1 - t * 0.45);
        ctx.fillStyle = pal.smoke;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2, pr), 0, Math.PI * 2);
        ctx.fill();
        if (k % 2 === 0 && t < 0.7) {
          ctx.fillStyle = pal.mid;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1, pr * 0.42), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Crisp drifting pixel embers
      for (let e = 0; e < 8; e++) {
        const ang = (e * Math.PI * 2) / 8 + seeded(seed, e + 90) * 0.6;
        const dist = R * (0.35 + t * 0.75 + seeded(seed, e + 95) * 0.25);
        const exX = Math.round(x + Math.cos(ang) * dist);
        const exY = Math.round(y + Math.sin(ang) * dist - t * 20);
        const es = e % 2 === 0 ? 5 : 4;
        ctx.fillStyle = e % 2 === 0 ? pal.inner : pal.outer;
        ctx.fillRect(exX, exY, es, es);
      }
    }

    ctx.restore();
  }

  ctx.restore();
}
