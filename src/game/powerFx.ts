import { VisualQuality } from './settings';
import { BeamEffect, OffhandRelicId, PlayerEntity, ProjectileEntity } from './types';
import { computeLightPulse, computePolychromeHue } from './retroFx';

// Pre-baked offscreen holographic hex-shield dome texture (zero per-frame gradient/path tessellation)
let cachedHexDomeCanvas: HTMLCanvasElement | null = null;
let cachedAegisDomeCanvas: HTMLCanvasElement | null = null;
let cachedGlowSpriteHex: Map<string, HTMLCanvasElement> = new Map();

export function clearPowerFxCaches(): void {
  cachedHexDomeCanvas = null;
  cachedAegisDomeCanvas = null;
  cachedGlowSpriteHex.clear();
}

function getFastGlowSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = cachedGlowSpriteHex.get(color);
  if (cached) return cached;

  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  if (cachedGlowSpriteHex.size > 32) {
    const first = cachedGlowSpriteHex.keys().next().value;
    if (first !== undefined) cachedGlowSpriteHex.delete(first);
  }
  cachedGlowSpriteHex.set(color, c);
  return c;
}

function buildHexDomeSprite(size: number, primary: string, edgeColor: string, fillAlpha: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.41;

  // Clip interior to circular dome
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Fresnel radial base: hollow readable center, luminous glowing rim
  const fresnel = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
  fresnel.addColorStop(0, 'rgba(255,255,255,0)');
  fresnel.addColorStop(0.55, `rgba(56, 189, 248, ${fillAlpha * 0.35})`);
  fresnel.addColorStop(0.84, `rgba(56, 189, 248, ${fillAlpha * 1.15})`);
  fresnel.addColorStop(1, edgeColor);
  ctx.fillStyle = fresnel;
  ctx.fillRect(0, 0, size, size);

  // Crisp hexagonal honeycomb lattice lines
  ctx.strokeStyle = primary;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 1.4;
  const hexR = size * 0.088;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);
  for (let row = -5; row <= 5; row++) {
    for (let col = -5; col <= 5; col++) {
      const hx = cx + col * dx;
      const hy = cy + row * dy + (Math.abs(col) % 2 === 1 ? dy * 0.5 : 0);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = hx + Math.cos(a) * hexR;
        const py = hy + Math.sin(a) * hexR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  // Mask out center slightly so the hunter silhouette stays 100% sharp
  ctx.globalCompositeOperation = 'destination-out';
  const centerMask = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r * 0.68);
  centerMask.addColorStop(0, 'rgba(0,0,0,0.78)');
  centerMask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = centerMask;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer incandescent crisp Fresnel ring
  ctx.save();
  ctx.strokeStyle = edgeColor;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return c;
}

function getHexShieldDome(): HTMLCanvasElement | null {
  if (!cachedHexDomeCanvas) {
    cachedHexDomeCanvas = buildHexDomeSprite(128, '#22d3ee', '#bae6fd', 0.22);
  }
  return cachedHexDomeCanvas;
}

function getAegisDome(): HTMLCanvasElement | null {
  if (!cachedAegisDomeCanvas) {
    cachedAegisDomeCanvas = buildHexDomeSprite(160, '#38bdf8', '#e0f2fe', 0.36);
  }
  return cachedAegisDomeCanvas;
}

function tracePoly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i * Math.PI * 2) / sides;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

const PRISM_LIGHT_COLORS = ['#67e8f9', '#e879f9', '#fde047', '#fb7185'] as const;

export function getProjectileLightMeta(
  p: ProjectileEntity,
  time: number
): { color: string; radius: number; intensity: number } {
  const safeT = Number.isFinite(time) ? time : 0;
  if (p.isPrismSynergy) {
    const idx = Math.floor((safeT * 6 + p.id * 0.7) % PRISM_LIGHT_COLORS.length);
    return { color: PRISM_LIGHT_COLORS[(idx + 4) % 4], radius: 108, intensity: 0.62 };
  }
  if (p.isStormSynergy && (p.bounceBonus ?? 0) > 0) {
    const flicker = Math.sin(safeT * 36 + p.id) > 0;
    return { color: flicker ? '#fef08a' : '#22d3ee', radius: 122, intensity: 0.68 };
  }
  if (p.isPlasmaSynergy) {
    return { color: '#fb923c', radius: 126, intensity: 0.68 };
  }
  if (p.isClusterSynergy && !p.clusterShard) {
    return { color: '#f43f5e', radius: 112, intensity: 0.62 };
  }
  if (p.empowered) {
    return { color: '#fde047', radius: 98, intensity: 0.6 };
  }
  if (p.explosiveRadius || (p.explosiveLevel && p.explosiveLevel > 0)) {
    return { color: '#f97316', radius: 114, intensity: 0.58 };
  }
  if (p.chainLightningLevel && p.chainLightningLevel > 0) {
    return { color: '#22d3ee', radius: 94, intensity: 0.56 };
  }
  if (p.cryoLevel && p.cryoLevel > 0) {
    return { color: '#7dd3fc', radius: 84, intensity: 0.5 };
  }
  if (p.homingStrength > 0) {
    return { color: '#f472b6', radius: 82, intensity: 0.52 };
  }
  if (p.pierceLeft > 0) {
    return { color: '#c084fc', radius: 74, intensity: 0.48 };
  }
  if (p.bouncesLeft > 0) {
    return { color: '#2dd4bf', radius: 72, intensity: 0.46 };
  }
  return {
    color: p.color,
    radius: p.radius >= 7 ? 84 : 58,
    intensity: p.fromPlayer ? 0.46 : 0.38,
  };
}

export function computeShieldGlowIntensity(shield: number, aegisTimer: number, time: number): number {
  const safeShield = Math.max(0, Number.isFinite(shield) ? shield : 0);
  const safeAegis = Math.max(0, Number.isFinite(aegisTimer) ? aegisTimer : 0);
  if (safeAegis > 0) {
    const pulse = computeLightPulse(time, 0.2, 9.5);
    return Math.max(0, Math.min(1, Number((0.76 + (pulse - 0.92) * 0.6).toFixed(3))));
  }
  if (safeShield <= 0) return 0;
  const base = Math.min(0.68, 0.34 + safeShield * 0.12);
  return Math.max(0, Math.min(1, Number((base * computeLightPulse(time, 1.1, 4.2)).toFixed(3))));
}

/**
 * Draws the subtle orbiting diegetic relic sigil carried by the player.
 */
export function drawCarriedRelicOrbit(
  ctx: CanvasRenderingContext2D,
  relicId: OffhandRelicId | null,
  playerRadius: number,
  time: number
): void {
  if (!relicId) return;
  const ang = time * 1.9 - Math.PI * 0.6;
  const ox = Math.cos(ang) * (playerRadius + 20);
  const oy = Math.sin(ang) * (playerRadius + 14) - 4;
  const col =
    relicId === 'immortality_totem'
      ? '#fbbf24'
      : relicId === 'aegis_core'
        ? '#38bdf8'
        : relicId === 'emp_pulse'
          ? '#e879f9'
          : '#fb7185';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sprite = getFastGlowSprite(col);
  if (sprite) {
    ctx.globalAlpha = 0.55;
    ctx.drawImage(sprite, ox - 11, oy - 11, 22, 22);
  }
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = col;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  tracePoly(ctx, ox, oy, relicId === 'immortality_totem' ? 4.4 : 3.4, 4, time * 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders the upgraded holographic hexagonal passive energy shield shader wrapping the player.
 */
export function drawEnergyShieldShader(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity,
  time: number,
  quality: VisualQuality
): void {
  if (player.shield <= 0) return;
  const pulse = 1 + Math.sin(time * 5.2) * 0.032;
  const domeSize = (player.radius + 17) * 2.5 * pulse;
  const dome = getHexShieldDome();
  const hitReact = player.hitFlash > 0 ? 0.35 : 0;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft outer cyan halo warming sprites behind barrier
  const halo = getFastGlowSprite('#22d3ee');
  if (halo) {
    ctx.globalAlpha = 0.22 + Math.min(0.2, player.shield * 0.05) + hitReact;
    const hr = (player.radius + 22) * 2.4;
    ctx.drawImage(halo, -hr * 0.5, -hr * 0.5, hr, hr);
  }

  // Pre-baked hexagonal Fresnel dome texture rotating gently
  if (dome) {
    ctx.save();
    ctx.rotate(time * 0.45);
    ctx.globalAlpha = Math.min(1, 0.52 + Math.min(0.3, player.shield * 0.1) + hitReact);
    ctx.drawImage(dome, -domeSize * 0.5, -domeSize * 0.5, domeSize, domeSize);
    ctx.restore();
  }

  // Animated diagonal Fresnel shimmer sweeping smoothly across shield surface
  if (quality !== 'low') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, (player.radius + 15) * pulse, 0, Math.PI * 2);
    ctx.clip();
    const sweepPos = (((time * 1.15) % 2.2) - 1.1) * (player.radius + 26);
    ctx.rotate(-0.65);
    ctx.fillStyle = '#e0f2fe';
    ctx.globalAlpha = 0.22 + hitReact * 0.6;
    ctx.fillRect(sweepPos - 5, -player.radius - 28, 10, (player.radius + 28) * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.globalAlpha = 0.12;
    ctx.fillRect(sweepPos - 14, -player.radius - 28, 28, (player.radius + 28) * 2);
    ctx.restore();
  }

  // Diegetic rotating hexagonal crest & shield-pip nodes
  ctx.strokeStyle = player.hitFlash > 0 ? '#ffffff' : '#67e8f9';
  ctx.lineWidth = player.shield >= 2 ? 2.2 : 1.6;
  ctx.globalAlpha = 0.72 + Math.sin(time * 7) * 0.14;
  tracePoly(ctx, 0, 0, (player.radius + 15) * pulse, 6, time * 1.05);
  ctx.stroke();

  const pipCount = Math.min(4, player.shield);
  for (let i = 0; i < pipCount; i++) {
    const a = -time * 1.8 + (i * Math.PI * 2) / pipCount;
    const px = Math.cos(a) * (player.radius + 17.5) * pulse;
    const py = Math.sin(a) * (player.radius + 17.5) * pulse;
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.2;
    tracePoly(ctx, px, py, 3.6, 4, a);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders the upgraded Aegis Core active invulnerability dome shader.
 */
export function drawAegisCoreShader(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity,
  time: number,
  quality: VisualQuality
): void {
  if (player.aegisTimer <= 0) return;
  const age = Math.max(0, 2.5 - player.aegisTimer);
  const openScale = age < 0.25 ? 0.65 + (age / 0.25) * 0.42 : 1;
  const expiringWarn = player.aegisTimer < 0.65 ? Math.sin(time * 28) * 0.5 + 0.5 : 0;
  const pulse = (1 + Math.sin(time * 13) * 0.045) * openScale;
  const hitFlare = player.aegisHitCooldown > 0.08 ? 0.4 : 0;
  const radius = (player.radius + 21) * pulse;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Wide sapphire bloom pool
  const glow = getFastGlowSprite(hitFlare > 0 ? '#e0f2fe' : '#38bdf8');
  if (glow) {
    ctx.globalAlpha = Math.min(0.95, 0.36 + hitFlare * 0.8 + expiringWarn * 0.14);
    const gs = radius * 3.1;
    ctx.drawImage(glow, -gs * 0.5, -gs * 0.5, gs, gs);
  }

  // Opening shockwave ring during first 0.35s
  if (age < 0.35) {
    const t = age / 0.35;
    ctx.strokeStyle = '#bae6fd';
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.lineWidth = 4.5 * (1 - t * 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 18 + t * 56, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Counter-rotating holographic Aegis hex dome
  const dome = getAegisDome();
  if (dome) {
    ctx.save();
    ctx.rotate(-time * 0.9);
    ctx.globalAlpha = Math.min(1, 0.72 + hitFlare - expiringWarn * 0.22);
    const ds = radius * 2.48;
    ctx.drawImage(dome, -ds * 0.5, -ds * 0.5, ds, ds);
    ctx.restore();
  }

  // Scanline interference bands pulsing vertically inside dome
  if (quality !== 'low') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();
    const bandY = (((time * 72) % (radius * 2.4)) - radius * 1.2);
    ctx.fillStyle = '#e0f2fe';
    ctx.globalAlpha = 0.24 + hitFlare * 0.5;
    ctx.fillRect(-radius, bandY - 3, radius * 2, 6);
    ctx.restore();
  }

  // Outer dual counter-rotating faceted crystal barrier frames
  ctx.strokeStyle = expiringWarn > 0.6 ? '#fde047' : '#38bdf8';
  ctx.lineWidth = 3.2;
  ctx.globalAlpha = Math.min(1, 0.78 + hitFlare);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1.8;
  tracePoly(ctx, 0, 0, radius + 4, 6, -time * 2.6);
  ctx.stroke();

  // 3 orbiting sapphire shield chevron pylons
  for (let i = 0; i < 3; i++) {
    const ang = time * 3.4 + (i * Math.PI * 2) / 3;
    const px = Math.cos(ang) * (radius + 6);
    const py = Math.sin(ang) * (radius + 6);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang + Math.PI * 0.5);
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5.5, 0);
    ctx.lineTo(0, 6.5);
    ctx.lineTo(-5.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders the jagged electromagnetic EMP interference ring & lightning arcs.
 */
export function drawEmpWaveShader(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity,
  time: number
): void {
  if (player.empWaveTimer <= 0) return;
  const progress = Math.max(0, Math.min(1, 1 - player.empWaveTimer / 0.55));
  const fade = Math.max(0, 1 - progress);
  const outerR = player.radius + progress * 760;
  const innerR = player.radius + progress * 520;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Soft purple interference field inside expanding radius
  ctx.strokeStyle = '#a855f7';
  ctx.globalAlpha = fade * 0.3;
  ctx.lineWidth = 28 * fade + 4;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();

  // Chromatic split electric plasma rings (cyan offset + magenta core)
  const drawJaggedRing = (rad: number, col: string, width: number, seedOff: number, alpha: number) => {
    const segs = 40;
    ctx.strokeStyle = col;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const jitter = Math.sin(time * 52 + i * 3.7 + seedOff) * (10 + (1 - progress) * 14);
      const r = rad + jitter;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  };

  drawJaggedRing(outerR + 4, '#22d3ee', 2.8 * fade + 1, 1.4, fade * 0.72);
  drawJaggedRing(outerR, '#e879f9', 5.2 * fade + 1.5, 0, fade * 0.92);
  drawJaggedRing(innerR, '#f5d0fe', 2.4 * fade + 1, 3.1, fade * 0.65);

  // Radial snapping lightning filaments bridging inner & outer rings
  const arcCount = 8;
  for (let i = 0; i < arcCount; i++) {
    const ang = (i / arcCount) * Math.PI * 2 + time * 3.5;
    const midR = (innerR + outerR) * 0.5;
    const sway = Math.sin(time * 40 + i * 2.1) * 0.08;
    ctx.strokeStyle = i % 2 === 0 ? '#f0abfc' : '#67e8f9';
    ctx.globalAlpha = fade * 0.75;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * innerR, Math.sin(ang) * innerR);
    ctx.lineTo(Math.cos(ang + sway) * midR, Math.sin(ang + sway) * midR);
    ctx.lineTo(Math.cos(ang - sway * 0.5) * outerR, Math.sin(ang - sway * 0.5) * outerR);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders the golden solar-pillar ascension shader for Immortality Totem revival.
 */
export function drawTotemReviveShader(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity,
  time: number
): void {
  if (player.totemFlashTimer <= 0) return;
  const progress = Math.max(0, Math.min(1, 1 - player.totemFlashTimer / 0.75));
  const fade = Math.max(0, 1 - progress);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Descending vertical solar light pillar
  const pillarW = (player.radius * 3.2) * (1 - progress * 0.45);
  ctx.fillStyle = '#fef08a';
  ctx.globalAlpha = fade * 0.45;
  ctx.fillRect(-pillarW * 0.5, -540, pillarW, 560);
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = fade * 0.6;
  ctx.fillRect(-pillarW * 0.2, -540, pillarW * 0.4, 560);

  // Rotating octagonal golden sun-seal on floor
  ctx.strokeStyle = '#fbbf24';
  ctx.globalAlpha = fade * 0.85;
  ctx.lineWidth = 3.5;
  tracePoly(ctx, 0, 0, player.radius + progress * 165, 8, time * 2.2);
  ctx.stroke();
  tracePoly(ctx, 0, 0, player.radius + progress * 120, 4, -time * 3.1);
  ctx.stroke();

  // Twin expanding shockwaves
  ctx.strokeStyle = '#fbbf24';
  ctx.globalAlpha = fade * 0.92;
  ctx.lineWidth = 6 * (1 - progress * 0.6);
  ctx.beginPath();
  ctx.arc(0, 0, player.radius + progress * 310, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius + progress * 205, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the slipstream bow-shock cone, speed streaks and kinetic chevrons during player dash.
 */
export function drawDashSlipstreamShader(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity
): void {
  if (player.dashTimer <= 0) return;
  const dashAng = Math.atan2(player.dashDirY, player.dashDirX);
  const progress = Math.max(0, Math.min(1, 1 - player.dashTimer / Math.max(0.01, player.dashDuration)));
  ctx.save();
  ctx.rotate(dashAng);
  ctx.globalCompositeOperation = 'lighter';

  // Soft stretched core warp flare around the hunter
  const coreGlow = getFastGlowSprite('#38bdf8');
  if (coreGlow) {
    ctx.globalAlpha = 0.52 * (1 - progress * 0.35);
    ctx.drawImage(coreGlow, -player.radius * 2.1, -player.radius * 1.4, player.radius * 3.8, player.radius * 2.8);
  }

  // Dual leading bow-shock arcs (chromatic magenta edge + electric cyan-white core)
  ctx.strokeStyle = '#e879f9';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(-8, 0, player.radius + 19, -0.82, 0.82);
  ctx.stroke();

  ctx.strokeStyle = '#e0f2fe';
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(-3, 0, player.radius + 14, -1.0, 1.0);
  ctx.stroke();

  ctx.strokeStyle = '#22d3ee';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(-7, 0, player.radius + 16, -0.78, 0.78);
  ctx.stroke();

  // Parallel hyperspace velocity streaks flanking the slipstream
  ctx.lineWidth = 2;
  for (let s = -2; s <= 2; s++) {
    if (s === 0) continue;
    const ly = s * (player.radius * 0.48);
    const len = 30 + Math.abs(s) * 14;
    ctx.strokeStyle = Math.abs(s) === 1 ? '#bae6fd' : '#c084fc';
    ctx.globalAlpha = Math.abs(s) === 1 ? 0.72 : 0.48;
    ctx.beginPath();
    ctx.moveTo(-player.radius - 4, ly);
    ctx.lineTo(-player.radius - len, ly);
    ctx.stroke();
  }

  // 4 layered trailing kinetic warp chevrons
  for (let c = 0; c < 4; c++) {
    const cx = -player.radius - 8 - c * 14;
    ctx.strokeStyle = c === 0 ? '#f0f9ff' : c % 2 === 1 ? '#22d3ee' : '#e879f9';
    ctx.globalAlpha = Math.max(0.15, 0.82 - c * 0.19);
    ctx.lineWidth = c === 0 ? 3.0 : 2.1;
    ctx.beginPath();
    ctx.moveTo(cx - 8, -13 + c * 2);
    ctx.lineTo(cx + 5, 0);
    ctx.lineTo(cx - 8, 13 - c * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders custom shader-like overlays & animations on projectiles for every upgrade and synergy.
 */
export function drawProjectilePowerShader(
  ctx: CanvasRenderingContext2D,
  p: ProjectileEntity,
  time: number,
  quality: VisualQuality
): void {
  const angle = Math.atan2(p.vy, p.vx);

  // Colored floor bounce pool directly underneath every energy projectile
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const meta = getProjectileLightMeta(p, time);
  const bounceCol = p.isPrismSynergy ? computePolychromeHue(time, p.x * 0.02 + p.y * 0.02) : meta.color;
  ctx.fillStyle = bounceCol;
  ctx.globalAlpha = p.isPlasmaSynergy || p.isPrismSynergy || p.isStormSynergy ? 0.22 : 0.14;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 8, Math.max(9, p.radius * 3.3), Math.max(4.5, p.radius * 1.45), 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle soft radial halo sprite
  const sprite = getFastGlowSprite(meta.color);
  if (sprite) {
    const hs = p.radius * (p.isPlasmaSynergy || p.isStormSynergy ? 6.2 : 4.6);
    ctx.globalAlpha = p.empowered || p.isPrismSynergy ? 0.56 : 0.36;
    ctx.drawImage(sprite, p.x - hs * 0.5, p.y - hs * 0.5, hs, hs);
  }
  ctx.restore();

  if (!p.fromPlayer || quality === 'low') return;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalCompositeOperation = 'lighter';

  // 1) Homing: magenta targeting helix & rotating diamond lock-on
  if (p.homingStrength > 0) {
    ctx.strokeStyle = '#f472b6';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.6;
    tracePoly(ctx, 0, 0, p.radius + 5 + Math.sin(time * 18 + p.id) * 1.2, 4, time * 7 + p.id);
    ctx.stroke();
  }

  // 2) Piercing: violet rail-needle spearhead & kinetic wake ring
  if (p.pierceLeft > 0) {
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = '#e879f9';
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.radius + 9, 0);
    ctx.lineTo(-p.radius + 1, -p.radius * 0.95);
    ctx.moveTo(p.radius + 9, 0);
    ctx.lineTo(-p.radius + 1, p.radius * 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#c084fc';
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-p.radius - 6, 0, 2.2, p.radius * 1.05, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3) Ricochet: teal spinning gyro ring
  if (p.bouncesLeft > 0 && !p.isStormSynergy) {
    ctx.strokeStyle = '#2dd4bf';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 4.2, time * 9 + p.id, time * 9 + p.id + Math.PI * 1.4);
    ctx.stroke();
  }

  // 4) Explosive rounds: unstable solar-orange corona sparks
  if ((p.explosiveLevel ?? 0) > 0 && !p.clusterShard) {
    ctx.strokeStyle = Math.sin(time * 24 + p.id) > 0 ? '#fde047' : '#f97316';
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 2;
    tracePoly(ctx, 0, 0, p.radius + 3.6 + Math.sin(time * 20 + p.id) * 1.5, 5, time * 6);
    ctx.stroke();
  }

  // 5) Cryo rounds: spinning 6-point glacial crystal star
  if ((p.cryoLevel ?? 0) > 0) {
    ctx.strokeStyle = '#bae6fd';
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.5;
    const r = p.radius + 4.8;
    for (let k = 0; k < 3; k++) {
      const a = time * 4.5 + p.id + (k * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * r, -Math.sin(a) * r);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
  }

  // 6) Chain lightning: crackling electric aura arcs around bullet
  if ((p.chainLightningLevel ?? 0) > 0) {
    const spikes = p.isStormSynergy && (p.bounceBonus ?? 0) > 0 ? 5 : 3;
    ctx.strokeStyle = p.isStormSynergy && (p.bounceBonus ?? 0) > 0 ? '#fef08a' : '#22d3ee';
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 1.6;
    for (let s = 0; s < spikes; s++) {
      const a = time * 26 + p.id + (s * Math.PI * 2) / spikes;
      const midR = p.radius + 4;
      const tipR = p.radius + 9 + (Math.sin(time * 48 + s * 2) * 3);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (p.radius - 1), Math.sin(a) * (p.radius - 1));
      ctx.lineTo(Math.cos(a + 0.3) * midR, Math.sin(a + 0.3) * midR);
      ctx.lineTo(Math.cos(a - 0.15) * tipR, Math.sin(a - 0.15) * tipR);
      ctx.stroke();
    }
  }

  // 7) Empowered shot (Active Reload): incandescent golden diamond flare
  if (p.empowered) {
    ctx.strokeStyle = '#fef08a';
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 2.2;
    tracePoly(ctx, 0, 0, p.radius + 5.8, 4, angle + Math.PI * 0.25);
    ctx.stroke();
  }

  // 8) Synergies extra flare halos
  if (p.isPlasmaSynergy) {
    ctx.strokeStyle = '#fde047';
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = 2.2;
    tracePoly(ctx, 0, 0, p.radius + 7, 4, -time * 9);
    ctx.stroke();
  }
  if (p.isPrismSynergy) {
    ctx.strokeStyle = computePolychromeHue(time, p.id * 0.5 + 1.2);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.2;
    tracePoly(ctx, 0, 0, p.radius + 6.5, 4, time * 11);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders animated jagged crackling plasma lightning arcs for beams (chain lightning, storm bounce, etc).
 */
export function drawElectricBeamShader(
  ctx: CanvasRenderingContext2D,
  b: BeamEffect,
  time: number,
  alpha: number
): void {
  const dx = b.x2 - b.x1;
  const dy = b.y2 - b.y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const nx = -dy / len;
  const ny = dx / len;
  const segs = Math.max(4, Math.min(12, Math.floor(len / 24)));
  const amp = 7 + (b.width * 1.4);

  const traceBolt = (jitterSeed: number, scale: number) => {
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    for (let s = 1; s < segs; s++) {
      const t = s / segs;
      const envelope = Math.sin(t * Math.PI);
      const off =
        Math.sin(time * 74 + s * 4.7 + jitterSeed) * amp * scale * envelope +
        Math.cos(time * 43 + s * 9.1 + jitterSeed) * amp * 0.4 * scale * envelope;
      ctx.lineTo(b.x1 + dx * t + nx * off, b.y1 + dy * t + ny * off);
    }
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
  };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Wide outer electric glow arc
  ctx.strokeStyle = b.color;
  ctx.globalAlpha = alpha * 0.42;
  ctx.lineWidth = b.width * 3.8 * alpha;
  traceBolt(0, 1);

  // Secondary forked filament
  ctx.strokeStyle = '#bae6fd';
  ctx.globalAlpha = alpha * 0.6;
  ctx.lineWidth = Math.max(1.2, b.width * 0.75 * alpha);
  traceBolt(3.3, 1.35);

  // Crisp incandescent main white core
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(1.5, b.width * 0.55 * alpha);
  traceBolt(0, 1);

  // Impact spark stars at endpoints
  const glow = getFastGlowSprite(b.color);
  if (glow) {
    ctx.globalAlpha = alpha * 0.85;
    const gs = 26 + b.width * 4;
    ctx.drawImage(glow, b.x1 - gs * 0.5, b.y1 - gs * 0.5, gs, gs);
    ctx.drawImage(glow, b.x2 - gs * 0.5, b.y2 - gs * 0.5, gs, gs);
  }
  ctx.restore();
}
