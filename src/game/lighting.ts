import { VisualQuality } from './settings';
import { FloorTheme, WORLD } from './types';

export interface LightQualityConfig {
  enabled: boolean;
  scale: number;
  maxDynamicLights: number;
  maxProjectileLights: number;
  ambientAlpha: number;
  bloomAlpha: number;
  vignetteAlpha: number;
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

const BIOME_AMBIENT_RGB: Record<FloorTheme, readonly [number, number, number]> = {
  crypt: [10, 16, 28],
  reactor: [8, 22, 28],
  void: [16, 10, 28],
  foundry: [24, 12, 8],
  cryo: [8, 18, 30],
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
      ambientAlpha: 0,
      bloomAlpha: 0,
      vignetteAlpha: 0,
    };
  }
  if (quality === 'medium') {
    return {
      enabled: true,
      scale: 0.35,
      maxDynamicLights: 18,
      maxProjectileLights: 6,
      ambientAlpha:
        theme === 'void'
          ? 0.16
          : theme === 'reactor'
            ? 0.18
            : theme === 'cryo'
              ? 0.14
              : 0.17,
      bloomAlpha: 0.08,
      vignetteAlpha: 0.14,
    };
  }
  return {
    enabled: true,
    scale: 0.5,
    maxDynamicLights: 40,
    maxProjectileLights: 16,
    ambientAlpha:
      theme === 'void'
        ? 0.18
        : theme === 'reactor'
          ? 0.24
          : theme === 'foundry'
            ? 0.21
            : theme === 'cryo'
              ? 0.17
              : 0.22,
    bloomAlpha: 0.13,
    vignetteAlpha: 0.22,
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

// Offscreen radial sprite cache so zero createRadialGradient allocations happen per frame.
const LIGHT_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();
const LIGHT_SPRITE_SIZE = 128;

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
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  grad.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, 0.58)`);
  grad.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, 0.16)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LIGHT_SPRITE_SIZE, LIGHT_SPRITE_SIZE);

  if (LIGHT_SPRITE_CACHE.size > 48) {
    const firstKey = LIGHT_SPRITE_CACHE.keys().next().value;
    if (firstKey !== undefined) LIGHT_SPRITE_CACHE.delete(firstKey);
  }
  LIGHT_SPRITE_CACHE.set(key, canvas);
  return canvas;
}

export class LightBuffer {
  private lights: LightSource[] = [];
  private projectileLightsUsed = 0;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private currentScale = 0;
  private cachedVignette: CanvasGradient | null = null;
  private vignetteTheme: FloorTheme | null = null;

  public clear(): void {
    this.lights.length = 0;
    this.projectileLightsUsed = 0;
  }

  public getLights(): readonly LightSource[] {
    return this.lights;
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

    // 1) Base ambient brightness map (bright neutral tinted slightly by biome so projectiles remain crisp)
    const baseLift = Math.round(255 * (1 - cfg.ambientAlpha));
    const baseR = Math.min(255, baseLift + Math.round(ar * cfg.ambientAlpha * 2.2));
    const baseG = Math.min(255, baseLift + Math.round(ag * cfg.ambientAlpha * 2.2));
    const baseB = Math.min(255, baseLift + Math.round(ab * cfg.ambientAlpha * 2.4));

    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
    lctx.fillRect(0, 0, lw, lh);

    // 2) Additive light pass onto offscreen lightmap
    lctx.globalCompositeOperation = 'lighter';
    lctx.scale(cfg.scale, cfg.scale);
    for (let i = 0; i < this.lights.length; i++) {
      const light = this.lights[i];
      if (light.angle !== undefined && light.spread !== undefined) {
        const [lr, lg, lb] = hexToRgb(light.color);
        const startA = light.angle - light.spread * 0.5;
        const endA = light.angle + light.spread * 0.5;
        const ex = light.x + Math.cos(light.angle) * light.radius;
        const ey = light.y + Math.sin(light.angle) * light.radius;
        const grad = lctx.createLinearGradient(light.x, light.y, ex, ey);
        grad.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${light.intensity * 0.85})`);
        grad.addColorStop(0.55, `rgba(${lr}, ${lg}, ${lb}, ${light.intensity * 0.35})`);
        grad.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
        lctx.globalAlpha = 1;
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.moveTo(light.x, light.y);
        lctx.arc(light.x, light.y, light.radius, startA, endA);
        lctx.closePath();
        lctx.fill();
        continue;
      }

      const sprite = getLightSprite(light.color);
      if (!sprite) continue;
      lctx.globalAlpha = light.intensity;
      const d = light.radius * 2;
      lctx.drawImage(sprite, light.x - light.radius, light.y - light.radius, d, d);
    }
    lctx.restore();

    // 3) Multiply lightmap over the world so lit zones stay crystal-clear and unlit edges gain depth
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'multiply';
    targetCtx.globalAlpha = 1;
    targetCtx.drawImage(this.canvas, 0, 0, WORLD.ROOM_WIDTH, WORLD.ROOM_HEIGHT);

    // 4) Subtle additive colored bloom veil for torches, portals, player lantern & explosions
    if (cfg.bloomAlpha > 0) {
      targetCtx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.lights.length; i++) {
        const light = this.lights[i];
        if (light.angle !== undefined) continue;
        const sprite = getLightSprite(light.color);
        if (!sprite) continue;
        targetCtx.globalAlpha = light.intensity * cfg.bloomAlpha;
        const r = light.radius * 0.82;
        targetCtx.drawImage(sprite, light.x - r, light.y - r, r * 2, r * 2);
      }
    }

    // 5) Subtle biome vignette framing the arena without darkening center readability
    if (cfg.vignetteAlpha > 0) {
      targetCtx.globalCompositeOperation = 'source-over';
      if (!this.cachedVignette || this.vignetteTheme !== theme) {
        this.vignetteTheme = theme;
        const vg = targetCtx.createRadialGradient(
          WORLD.ROOM_WIDTH / 2,
          WORLD.ROOM_HEIGHT / 2,
          WORLD.ROOM_HEIGHT * 0.42,
          WORLD.ROOM_WIDTH / 2,
          WORLD.ROOM_HEIGHT / 2,
          WORLD.ROOM_WIDTH * 0.62
        );
        vg.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0)`);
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
}
