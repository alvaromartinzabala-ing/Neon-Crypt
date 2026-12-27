import { VisualQuality } from './settings';
import { FloorTheme, WORLD } from './types';

export interface LightQualityConfig {
  enabled: boolean;
  scale: number;
  maxDynamicLights: number;
  maxProjectileLights: number;
  maxShafts: number;
  ambientAlpha: number;
  bloomAlpha: number;
  vignetteAlpha: number;
  shaftAlpha: number;
  enableEmissiveBloom: boolean;
}

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
  angle?: number;
  spread?: number;
}

export interface LightShaft {
  x: number;
  y: number;
  angle: number;
  length: number;
  widthNear: number;
  widthFar: number;
  color: string;
  intensity: number;
}

const BIOME_AMBIENT_RGB: Record<FloorTheme, readonly [number, number, number]> = {
  crypt: [22, 12, 26],
  reactor: [6, 18, 28],
  void: [14, 8, 28],
  foundry: [24, 10, 8],
  cryo: [8, 20, 34],
};

export function getLightQualityConfig(
  quality: VisualQuality,
  theme: FloorTheme
): LightQualityConfig {
  if (quality === 'low') {
    return {
      enabled: false,
      scale: 0.5,
      maxDynamicLights: 0,
      maxProjectileLights: 0,
      maxShafts: 0,
      ambientAlpha: 0,
      bloomAlpha: 0,
      vignetteAlpha: 0,
      shaftAlpha: 0,
      enableEmissiveBloom: false,
    };
  }
  if (quality === 'medium') {
    return {
      enabled: true,
      scale: 0.35,
      maxDynamicLights: 26,
      maxProjectileLights: 8,
      maxShafts: 4,
      ambientAlpha:
        theme === 'void'
          ? 0.28
          : theme === 'reactor'
            ? 0.26
            : theme === 'foundry'
              ? 0.26
              : theme === 'cryo'
                ? 0.22
                : 0.27,
      bloomAlpha: 0.14,
      vignetteAlpha: 0.2,
      shaftAlpha: 0.1,
      enableEmissiveBloom: true,
    };
  }
  return {
    enabled: true,
    scale: 0.5,
    maxDynamicLights: 56,
    maxProjectileLights: 18,
    maxShafts: 8,
    ambientAlpha:
      theme === 'void'
        ? 0.36
        : theme === 'reactor'
          ? 0.34
          : theme === 'foundry'
            ? 0.33
            : theme === 'cryo'
              ? 0.28
              : 0.35,
    bloomAlpha: 0.21,
    vignetteAlpha: 0.28,
    shaftAlpha: 0.16,
    enableEmissiveBloom: true,
  };
}

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function normalizeColorHex(color: string): string {
  const c = color.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) {
    return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  }
  return '#38bdf8';
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeColorHex(hex);
  const r = Number.parseInt(clean.slice(1, 3), 16);
  const g = Number.parseInt(clean.slice(3, 5), 16);
  const b = Number.parseInt(clean.slice(5, 7), 16);
  return [r, g, b];
}

// Offscreen radial & directional light sprite caches so zero createRadialGradient / createLinearGradient allocations happen per frame.
const LIGHT_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
const CONE_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
const LIGHT_SPRITE_SIZE = 128;
const CONE_SPRITE_W = 128;
const CONE_SPRITE_H = 96;

function getLightSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = normalizeColorHex(color);
  const cached = LIGHT_SPRITE_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = LIGHT_SPRITE_SIZE;
  canvas.height = LIGHT_SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = LIGHT_SPRITE_SIZE / 2;
  const [r, g, b] = hexToRgb(key);

  // Dual-lobe falloff: broad soft exponential ambient pool + bright incandescent core
  const outer = ctx.createRadialGradient(half, half, 0, half, half, half);
  outer.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.92)`);
  outer.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.68)`);
  outer.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, 0.3)`);
  outer.addColorStop(0.72, `rgba(${r}, ${g}, ${b}, 0.09)`);
  outer.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, LIGHT_SPRITE_SIZE, LIGHT_SPRITE_SIZE);

  // Subtle hot center highlight shifted slightly toward white for juicy lamps/muzzles
  const hr = Math.min(255, Math.round(r + (255 - r) * 0.45));
  const hg = Math.min(255, Math.round(g + (255 - g) * 0.45));
  const hb = Math.min(255, Math.round(b + (255 - b) * 0.45));
  const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.34);
  core.addColorStop(0, `rgba(${hr}, ${hg}, ${hb}, 0.48)`);
  core.addColorStop(1, `rgba(${hr}, ${hg}, ${hb}, 0)`);
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, LIGHT_SPRITE_SIZE, LIGHT_SPRITE_SIZE);

  if (LIGHT_SPRITE_CACHE.size > 64) {
    const firstKey = LIGHT_SPRITE_CACHE.keys().next().value;
    if (firstKey !== undefined) LIGHT_SPRITE_CACHE.delete(firstKey);
  }
  LIGHT_SPRITE_CACHE.set(key, canvas);
  return canvas;
}

function getConeSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = normalizeColorHex(color);
  const cached = CONE_SPRITE_CACHE.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = CONE_SPRITE_W;
  canvas.height = CONE_SPRITE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const [r, g, b] = hexToRgb(key);
  const cy = CONE_SPRITE_H * 0.5;
  const lg = ctx.createLinearGradient(0, cy, CONE_SPRITE_W, cy);
  lg.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.9)`);
  lg.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.52)`);
  lg.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.16)`);
  lg.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(0, cy - 6);
  ctx.lineTo(CONE_SPRITE_W, 0);
  ctx.lineTo(CONE_SPRITE_W, CONE_SPRITE_H);
  ctx.lineTo(0, cy + 6);
  ctx.closePath();
  ctx.fill();

  // Soft vertical edge feather mask so directional cones never show hard scissor edges
  ctx.globalCompositeOperation = 'destination-in';
  const vg = ctx.createLinearGradient(0, 0, 0, CONE_SPRITE_H);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.24, 'rgba(0,0,0,1)');
  vg.addColorStop(0.76, 'rgba(0,0,0,1)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, CONE_SPRITE_W, CONE_SPRITE_H);
  ctx.globalCompositeOperation = 'source-over';

  if (CONE_SPRITE_CACHE.size > 32) {
    const firstKey = CONE_SPRITE_CACHE.keys().next().value;
    if (firstKey !== undefined) CONE_SPRITE_CACHE.delete(firstKey);
  }
  CONE_SPRITE_CACHE.set(key, canvas);
  return canvas;
}

export class LightBuffer {
  private lights: LightSource[] = [];
  private shafts: LightShaft[] = [];
  private projectileLightsUsed = 0;
  private flashColor = '#ffffff';
  private flashIntensity = 0;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private currentScale = 0;
  private cachedVignette: CanvasGradient | null = null;
  private vignetteTheme: FloorTheme | null = null;

  public clear(): void {
    this.lights.length = 0;
    this.shafts.length = 0;
    this.projectileLightsUsed = 0;
    this.flashIntensity = 0;
  }

  public getLights(): readonly LightSource[] {
    return this.lights;
  }

  public getShafts(): readonly LightShaft[] {
    return this.shafts;
  }

  public setAmbientFlash(color: string, intensity: number): void {
    const safe = clampFinite(intensity, 0, 0.65, 0);
    if (safe > this.flashIntensity) {
      this.flashColor = normalizeColorHex(color);
      this.flashIntensity = safe;
    }
  }

  public addShaft(
    x: number,
    y: number,
    angle: number,
    length: number,
    widthNear: number,
    widthFar: number,
    color: string,
    intensity: number,
    qualityConfig: LightQualityConfig
  ): boolean {
    if (!qualityConfig.enabled || qualityConfig.maxShafts <= 0) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(angle)) return false;
    if (this.shafts.length >= qualityConfig.maxShafts) return false;

    const safeLen = clampFinite(length, 24, 520, 0);
    const safeNear = clampFinite(widthNear, 4, 160, 12);
    const safeFar = clampFinite(widthFar, 12, 320, 48);
    const safeIntensity = clampFinite(intensity, 0, 1, 0);
    if (safeLen <= 0 || safeIntensity <= 0.005) return false;

    this.shafts.push({
      x,
      y,
      angle,
      length: safeLen,
      widthNear: safeNear,
      widthFar: safeFar,
      color: normalizeColorHex(color),
      intensity: safeIntensity,
    });
    return true;
  }

  public addLight(
    x: number,
    y: number,
    radius: number,
    color: string,
    intensity: number,
    qualityConfig: LightQualityConfig,
    isProjectile = false
  ): boolean {
    if (!qualityConfig.enabled) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (this.lights.length >= qualityConfig.maxDynamicLights) return false;
    if (isProjectile && this.projectileLightsUsed >= qualityConfig.maxProjectileLights) return false;

    const safeRadius = clampFinite(radius, 8, 520, 0);
    const safeIntensity = clampFinite(intensity, 0, 1, 0);
    if (safeRadius <= 0 || safeIntensity <= 0.005) return false;

    this.lights.push({
      x,
      y,
      radius: safeRadius,
      color: normalizeColorHex(color),
      intensity: safeIntensity,
    });
    if (isProjectile) this.projectileLightsUsed++;
    return true;
  }

  public addDirectionalLight(
    x: number,
    y: number,
    radius: number,
    angle: number,
    spread: number,
    color: string,
    intensity: number,
    qualityConfig: LightQualityConfig
  ): boolean {
    if (!qualityConfig.enabled) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(angle)) return false;
    if (this.lights.length >= qualityConfig.maxDynamicLights) return false;

    const safeRadius = clampFinite(radius, 16, 520, 0);
    const safeSpread = clampFinite(spread, 0.1, Math.PI, 0.6);
    const safeIntensity = clampFinite(intensity, 0, 1, 0);
    if (safeRadius <= 0 || safeIntensity <= 0.005) return false;

    this.lights.push({
      x,
      y,
      radius: safeRadius,
      color: normalizeColorHex(color),
      intensity: safeIntensity,
      angle,
      spread: safeSpread,
    });
    return true;
  }

  private ensureSurface(scale: number): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined') return null;
    const w = Math.max(64, Math.round(WORLD.ROOM_WIDTH * scale));
    const h = Math.max(40, Math.round(WORLD.ROOM_HEIGHT * scale));
    if (!this.canvas || !this.ctx || this.currentScale !== scale) {
      this.canvas = this.canvas ?? document.createElement('canvas');
      this.canvas.width = w;
      this.canvas.height = h;
      this.ctx = this.canvas.getContext('2d');
      this.currentScale = scale;
    }
    return this.ctx;
  }

  public renderTo(
    targetCtx: CanvasRenderingContext2D,
    quality: VisualQuality,
    theme: FloorTheme
  ): void {
    const cfg = getLightQualityConfig(quality, theme);
    if (!cfg.enabled) return;

    const lctx = this.ensureSurface(cfg.scale);
    if (!lctx || !this.canvas) return;

    const lw = this.canvas.width;
    const lh = this.canvas.height;
    const [ar, ag, ab] = BIOME_AMBIENT_RGB[theme];

    // 1) Rich moody biome ambient darkness map (foreground projectiles/beams draw after this so they stay razor sharp)
    const baseLift = Math.round(255 * (1 - cfg.ambientAlpha));
    const baseR = Math.min(255, baseLift + Math.round(ar * cfg.ambientAlpha * 2.0));
    const baseG = Math.min(255, baseLift + Math.round(ag * cfg.ambientAlpha * 2.0));
    const baseB = Math.min(255, baseLift + Math.round(ab * cfg.ambientAlpha * 2.5));

    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    lctx.fillRect(0, 0, lw, lh);

    // 2) Additive light pass onto offscreen lightmap using cached radial & cone sprites
    lctx.globalCompositeOperation = 'lighter';
    lctx.scale(cfg.scale, cfg.scale);
    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i];
      if (light.angle !== undefined && light.spread !== undefined) {
        const cone = getConeSprite(light.color);
        if (!cone) continue;
        const coneH = Math.max(24, Math.tan(Math.min(1.25, light.spread * 0.55)) * light.radius * 2);
        lctx.save();
        lctx.translate(light.x, light.y);
        lctx.rotate(light.angle);
        lctx.globalAlpha = light.intensity;
        lctx.drawImage(cone, 0, -coneH * 0.5, light.radius, coneH);
        lctx.restore();
        continue;
      }

      const sprite = getLightSprite(light.color);
      if (!sprite) continue;
      lctx.globalAlpha = light.intensity;
      const d = light.radius * 2;
      lctx.drawImage(sprite, light.x - light.radius, light.y - light.radius, d, d);
    }
    lctx.restore();

    // 3) Multiply lightmap over the world for juicy warm-vs-cool contrast pools
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'multiply';
    targetCtx.globalAlpha = 1;
    targetCtx.drawImage(this.canvas, 0, 0, WORLD.ROOM_WIDTH, WORLD.ROOM_HEIGHT);

    // 4) Volumetric light shafts (god rays) streaming from sconces, shrines, bosses & portals
    if (cfg.shaftAlpha > 0 && this.shafts.length > 0) {
      targetCtx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.shafts.length; i++) {
        const sh = this.shafts[i];
        const cone = getConeSprite(sh.color);
        if (!cone) continue;
        targetCtx.save();
        targetCtx.translate(sh.x, sh.y);
        targetCtx.rotate(sh.angle);
        targetCtx.globalAlpha = sh.intensity * cfg.shaftAlpha;
        targetCtx.drawImage(cone, -sh.widthNear * 0.25, -sh.widthFar * 0.5, sh.length, sh.widthFar);
        targetCtx.restore();
      }
    }

    // 5) Lush additive colored bloom veil around lamps, portals, bosses, explosions & player flashlight
    if (cfg.bloomAlpha > 0) {
      targetCtx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.lights.length; i++) {
        const light = this.lights[i];
        if (light.angle !== undefined && light.spread !== undefined) {
          const cone = getConeSprite(light.color);
          if (!cone) continue;
          const coneH = Math.max(20, Math.tan(Math.min(1.2, light.spread * 0.5)) * light.radius * 1.65);
          targetCtx.save();
          targetCtx.translate(light.x, light.y);
          targetCtx.rotate(light.angle);
          targetCtx.globalAlpha = light.intensity * cfg.bloomAlpha * 0.42;
          targetCtx.drawImage(cone, 0, -coneH * 0.5, light.radius * 0.85, coneH);
          targetCtx.restore();
          continue;
        }
        const sprite = getLightSprite(light.color);
        if (!sprite) continue;
        targetCtx.globalAlpha = light.intensity * cfg.bloomAlpha;
        const r = light.radius * 0.88;
        targetCtx.drawImage(sprite, light.x - r, light.y - r, r * 2, r * 2);
      }
    }

    // 6) Full-room tinted illumination pulse (EMP, Totem revive, boss enrage, explosions)
    if (this.flashIntensity > 0.005) {
      targetCtx.globalCompositeOperation = 'lighter';
      targetCtx.globalAlpha = this.flashIntensity * 0.42;
      targetCtx.fillStyle = this.flashColor;
      targetCtx.fillRect(0, 0, WORLD.ROOM_WIDTH, WORLD.ROOM_HEIGHT);
    }

    // 7) Biome vignette framing the arena cleanly
    if (cfg.vignetteAlpha > 0) {
      targetCtx.globalCompositeOperation = 'source-over';
      if (!this.cachedVignette || this.vignetteTheme !== theme) {
        this.vignetteTheme = theme;
        const vg = targetCtx.createRadialGradient(
          WORLD.ROOM_WIDTH / 2,
          WORLD.ROOM_HEIGHT / 2,
          WORLD.ROOM_HEIGHT * 0.38,
          WORLD.ROOM_WIDTH / 2,
          WORLD.ROOM_HEIGHT / 2,
          WORLD.ROOM_WIDTH * 0.62
        );
        vg.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0)`);
        vg.addColorStop(0.7, `rgba(${ar}, ${ag}, ${ab}, 0.38)`);
        vg.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 1)`);
        this.cachedVignette = vg;
      }
      targetCtx.globalAlpha = cfg.vignetteAlpha;
      targetCtx.fillStyle = this.cachedVignette;
      targetCtx.fillRect(0, 0, WORLD.ROOM_WIDTH, WORLD.ROOM_HEIGHT);
    }

    targetCtx.restore();
  }
}

export function clearLightSpriteCache(): void {
  LIGHT_SPRITE_CACHE.clear();
  CONE_SPRITE_CACHE.clear();
}
