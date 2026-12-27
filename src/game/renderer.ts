import {
  BeamEffect,
  COLORS,
  CombatZoneEffect,
  DarkZone,
  Direction,
  EnemyEntity,
  FloorExitPortal,
  FloorHazard,
  FloorNumber,
  FloorTheme,
  FloatingText,
  Obstacle,
  Particle,
  Pedestal,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  RoomData,
  RoomDecal,
  RoomPortal,
  WeaponId,
  WORLD,
} from './types';
import {
  DEFAULT_KEYBINDS,
  formatKeyCode,
  KeyBinds,
  Language,
  ParticleIntensity,
  RETICLE_COLORS,
  ReticleColorId,
  ReticleShape,
  VisualQuality,
} from './settings';
import { getLocalizedRelic, getLocalizedUpgrade, getStrings } from './i18n';
import { dist, getDoorRect } from './physics';
import { OFFHAND_RELIC_CATALOG } from './offhand';
import { WEAPON_CATALOG } from './weapons';
import { drawExplosions, ExplosionEffect, getExplosionLightMeta } from './explosions';
import { getMonsterSkinDef, getPlayerSkinDef, MonsterSkinId, PlayerSkinId } from './cosmetics';
import { clearLightSpriteCache, getLightQualityConfig, LightBuffer } from './lighting';
import {
  clearTilesetCache,
  drawAmbientBiomeAtmosphere,
  drawBiomeObstacle,
  drawContactShadow,
  drawWallLightFixturesGlow,
  getOrBakeRoomTileset,
  getRoomWallLights,
} from './tilesets';
import {
  clearPowerFxCaches,
  computeShieldGlowIntensity,
  drawAegisCoreShader,
  drawCarriedRelicOrbit,
  drawDashSlipstreamShader,
  drawElectricBeamShader,
  drawEmpWaveShader,
  drawEnergyShieldShader,
  drawProjectilePowerShader,
  drawTotemReviveShader,
  getProjectileLightMeta,
} from './powerFx';
import {
  clearRetroFxCaches,
  computeLightPulse,
  computePopBounceScale,
  computePolychromeHue,
  computeTextTilt,
  drawBalatroTitleBackdrop,
  drawRetroScreenOverlay,
} from './retroFx';
import {
  clearSpriteCache,
  drawSpriteAsset,
  getAnimationFrameIndex,
  getFilteredSpriteFrameAsset,
  getSpriteFrameAsset,
  getSpriteSpec,
  shouldFlipSpriteX,
} from './sprites';

export interface RenderState {
  room: RoomData;
  doorsLocked: boolean;
  player: PlayerEntity;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  beams: BeamEffect[];
  explosions?: ExplosionEffect[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  playerSkin?: PlayerSkinId;
  monsterSkin?: MonsterSkinId;
  mouseWorldX: number;
  mouseWorldY: number;
  showReticle: boolean;
  shakeOffsetX: number;
  shakeOffsetY: number;
  time: number;
  roomTransitionAlpha: number;
  lowHpPulse: number;
  floorSeed?: number;
  floorNumber?: FloorNumber;
  floorTheme?: FloorTheme;
  reticleShape?: ReticleShape;
  reticleColor?: ReticleColorId;
  reticleSpread?: number;
  language?: Language;
  keybinds?: KeyBinds;
  visualQuality?: VisualQuality;
  particleIntensity?: ParticleIntensity;
  retroEffects?: boolean;
  trauma?: number;
}

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

const DIRECTIONS: readonly Direction[] = ['north', 'south', 'east', 'west'];

// Module-level cached CanvasGradients & offscreen stamps to avoid per-frame allocations
let cachedLowHpGrad: CanvasGradient | null = null;
let cachedLowHpW = 0;
let cachedLowHpH = 0;
let cachedScorchStamp: HTMLCanvasElement | null = null;
let cachedShopLanternStamp: HTMLCanvasElement | null = null;
const TEXT_WIDTH_CACHE = new Map<string, number>();

function getCachedTextWidth(ctx: CanvasRenderingContext2D, text: string, font: string): number {
  const key = `${font}|${text}`;
  const hit = TEXT_WIDTH_CACHE.get(key);
  if (hit !== undefined) return hit;
  const w = ctx.measureText(text).width;
  if (TEXT_WIDTH_CACHE.size >= 256) {
    const firstKey = TEXT_WIDTH_CACHE.keys().next().value;
    if (firstKey !== undefined) TEXT_WIDTH_CACHE.delete(firstKey);
  }
  TEXT_WIDTH_CACHE.set(key, w);
  return w;
}

function getScorchStamp(): HTMLCanvasElement | null {
  if (cachedScorchStamp) return cachedScorchStamp;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const sctx = c.getContext('2d');
  if (!sctx) return null;
  const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(6, 8, 12, 0.82)');
  grad.addColorStop(0.55, 'rgba(30, 16, 12, 0.45)');
  grad.addColorStop(1, 'rgba(18, 18, 22, 0)');
  sctx.fillStyle = grad;
  sctx.beginPath();
  sctx.arc(64, 64, 64, 0, Math.PI * 2);
  sctx.fill();
  cachedScorchStamp = c;
  return c;
}

function getShopLanternStamp(): HTMLCanvasElement | null {
  if (cachedShopLanternStamp) return cachedShopLanternStamp;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const sctx = c.getContext('2d');
  if (!sctx) return null;
  const grad = sctx.createRadialGradient(48, 48, 2, 48, 48, 46);
  grad.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  sctx.fillStyle = grad;
  sctx.beginPath();
  sctx.arc(48, 48, 46, 0, Math.PI * 2);
  sctx.fill();
  cachedShopLanternStamp = c;
  return c;
}

function getSortedGapsFast(gaps: number[]): number[] {
  for (let i = 1; i < gaps.length; i++) {
    if (gaps[i] < gaps[i - 1]) {
      return gaps.slice().sort((a, b) => a - b);
    }
  }
  return gaps;
}

// Reusable offscreen mask for void darkness (1080x660, no per-frame allocation).
let voidMaskCanvas: HTMLCanvasElement | null = null;
let voidMaskContext: CanvasRenderingContext2D | null = null;

const lightBuffer = new LightBuffer();

export function clearRenderCaches(): void {
  clearTilesetCache();
}

export function clearAllRenderResources(): void {
  clearTilesetCache();
  clearLightSpriteCache();
  clearSpriteCache();
  clearRetroFxCaches();
  clearPowerFxCaches();
  cachedLowHpGrad = null;
  cachedLowHpW = 0;
  cachedLowHpH = 0;
  cachedScorchStamp = null;
  cachedShopLanternStamp = null;
  TEXT_WIDTH_CACHE.clear();
  voidMaskCanvas = null;
  voidMaskContext = null;
}

export function getStaticRoomCanvas(
  room: RoomData,
  floorSeed: number,
  floorNumber: FloorNumber,
  theme: FloorTheme,
  language: Language,
  keybinds: KeyBinds = DEFAULT_KEYBINDS,
  visualQuality: VisualQuality = 'high'
): HTMLCanvasElement | null {
  const kbKey =
    room.type === 'start'
      ? `${keybinds.moveUp},${keybinds.moveLeft},${keybinds.moveDown},${keybinds.moveRight},${keybinds.dash}`
      : room.type === 'shop'
        ? keybinds.interact
        : '';
  return getOrBakeRoomTileset(
    room,
    floorSeed,
    floorNumber,
    theme,
    visualQuality,
    language,
    kbKey,
    (d) => {
      if (room.type === 'start') {
        drawStartRoomFloorGuide(d, language, keybinds);
      } else if (room.type === 'shop') {
        drawShopFloorEmblem(d, language, keybinds);
      }
    }
  );
}

function ensureVoidMaskContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!voidMaskCanvas) {
    voidMaskCanvas = document.createElement('canvas');
    voidMaskCanvas.width = WORLD.ROOM_WIDTH; // 1080
    voidMaskCanvas.height = WORLD.ROOM_HEIGHT; // 660
    voidMaskContext = voidMaskCanvas.getContext('2d');
  }
  return voidMaskContext;
}

function drawPortals(ctx: CanvasRenderingContext2D, portals: RoomPortal[], time: number): void {
  if (portals.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < portals.length; i++) {
    const p = portals[i];
    const color = p.color ?? '#c084fc';
    const cx = p.x;
    const cy = p.y;
    const r = Math.max(4, p.radius);
    const spin = time * 0.8;
    const onCooldown = p.cooldown > 0;
    const alpha = onCooldown ? 0.4 : 1;

    ctx.save();
    ctx.translate(cx, cy);

    // Double spinning vortex in the portal color
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r, spin, spin + Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, spin + Math.PI, spin + Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.6, -spin, -spin + Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.6, -spin + Math.PI, -spin + Math.PI * 2);
    ctx.stroke();

    // Bright cyan core
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (onCooldown) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = 0.35 + Math.sin(time * 5) * 0.15;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
      ctx.stroke();
      const sweep = (Math.sin(time * 2.5) * 0.3 + 0.55) * Math.PI * 2;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.25, -Math.PI / 2, -Math.PI / 2 + sweep);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawVoidDarkness(ctx: CanvasRenderingContext2D, room: RoomData, player: PlayerEntity, enemies: EnemyEntity[], time: number): void {
  const maskCtx = ensureVoidMaskContext();
  if (!maskCtx || room.darkZones.length === 0) return;
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;

  maskCtx.clearRect(0, 0, W, H);

  // Rest of the room slightly darkened
  maskCtx.fillStyle = 'rgba(5, 3, 14, 0.3)';
  maskCtx.fillRect(0, 0, W, H);

  // Dark zones heavily darkened (soft radial falloff, no hard disk edge)
  for (let i = 0; i < room.darkZones.length; i++) {
    const zone: DarkZone = room.darkZones[i];
    const zoneGrad = maskCtx.createRadialGradient(
      zone.x,
      zone.y,
      0,
      zone.x,
      zone.y,
      zone.radius,
    );
    zoneGrad.addColorStop(0, 'rgba(4, 2, 12, 0.82)');
    zoneGrad.addColorStop(0.55, 'rgba(4, 2, 12, 0.56)');
    zoneGrad.addColorStop(1, 'rgba(4, 2, 12, 0)');
    maskCtx.fillStyle = zoneGrad;
    maskCtx.beginPath();
    maskCtx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
    maskCtx.fill();
  }

  // Cut vision halos with destination-out so player, portals and warnings stay visible
  maskCtx.globalCompositeOperation = 'destination-out';
  const playerRadius = 240 + Math.sin(time * 2) * 12;
  const playerGrad = maskCtx.createRadialGradient(player.x, player.y, 0, player.x, player.y, playerRadius);
  playerGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
  playerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  maskCtx.fillStyle = playerGrad;
  maskCtx.beginPath();
  maskCtx.arc(player.x, player.y, playerRadius, 0, Math.PI * 2);
  maskCtx.fill();

  const smallHalo = (x: number, y: number, radius: number): CanvasGradient => {
    const g = maskCtx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, 'rgba(0, 0, 0, 1)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 1)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    return g;
  };

  for (let i = 0; i < room.portals.length; i++) {
    const p = room.portals[i];
    maskCtx.fillStyle = smallHalo(p.x, p.y, 72);
    maskCtx.beginPath();
    maskCtx.arc(p.x, p.y, 72, 0, Math.PI * 2);
    maskCtx.fill();
  }

  if (room.floorExitPortal) {
    const fp = room.floorExitPortal;
    maskCtx.fillStyle = smallHalo(fp.x, fp.y, 115);
    maskCtx.beginPath();
    maskCtx.arc(fp.x, fp.y, 115, 0, Math.PI * 2);
    maskCtx.fill();
  }

  const zones = room.combatZones ?? [];
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (z.kind === 'void_shrink') continue;
    const hr = Math.max(68, z.radius + 36);
    maskCtx.fillStyle = smallHalo(z.x, z.y, hr);
    maskCtx.beginPath();
    maskCtx.arc(z.x, z.y, hr, 0, Math.PI * 2);
    maskCtx.fill();
  }

  for (let i = 0; i < room.hazards.length; i++) {
    const h = room.hazards[i];
    if (h.phase === 'warning' || h.phase === 'active') {
      const radius = Math.max(72, Math.min(h.w, h.h) * 0.65 + 42);
      if (h.w >= h.h) {
        const startX = h.x + Math.min(20, h.w / 2);
        const endX = h.x + h.w - Math.min(20, h.w / 2);
        const y = h.y + h.h / 2;
        const step = 42;
        const dist = endX - startX;
        const count = Math.max(1, Math.ceil(dist / step));
        for (let s = 0; s <= count; s++) {
          const curX = startX + (dist * s) / count;
          maskCtx.fillStyle = smallHalo(curX, y, radius);
          maskCtx.beginPath();
          maskCtx.arc(curX, y, radius, 0, Math.PI * 2);
          maskCtx.fill();
        }
        // Always include start, center, end explicitly if not covered
        maskCtx.fillStyle = smallHalo(startX, y, radius);
        maskCtx.beginPath(); maskCtx.arc(startX, y, radius, 0, Math.PI * 2); maskCtx.fill();
        maskCtx.fillStyle = smallHalo(h.x + h.w / 2, y, radius);
        maskCtx.beginPath(); maskCtx.arc(h.x + h.w / 2, y, radius, 0, Math.PI * 2); maskCtx.fill();
        maskCtx.fillStyle = smallHalo(endX, y, radius);
        maskCtx.beginPath(); maskCtx.arc(endX, y, radius, 0, Math.PI * 2); maskCtx.fill();
      } else {
        const startY = h.y + Math.min(20, h.h / 2);
        const endY = h.y + h.h - Math.min(20, h.h / 2);
        const x = h.x + h.w / 2;
        const step = 42;
        const dist = endY - startY;
        const count = Math.max(1, Math.ceil(dist / step));
        for (let s = 0; s <= count; s++) {
          const curY = startY + (dist * s) / count;
          maskCtx.fillStyle = smallHalo(x, curY, radius);
          maskCtx.beginPath();
          maskCtx.arc(x, curY, radius, 0, Math.PI * 2);
          maskCtx.fill();
        }
        maskCtx.fillStyle = smallHalo(x, startY, radius);
        maskCtx.beginPath(); maskCtx.arc(x, startY, radius, 0, Math.PI * 2); maskCtx.fill();
        maskCtx.fillStyle = smallHalo(x, h.y + h.h / 2, radius);
        maskCtx.beginPath(); maskCtx.arc(x, h.y + h.h / 2, radius, 0, Math.PI * 2); maskCtx.fill();
        maskCtx.fillStyle = smallHalo(x, endY, radius);
        maskCtx.beginPath(); maskCtx.arc(x, endY, radius, 0, Math.PI * 2); maskCtx.fill();
      }
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.dying && e.bossClones && e.bossClones.length > 0) {
      for (let c = 0; c < e.bossClones.length; c++) {
        const clone = e.bossClones[c];
        maskCtx.fillStyle = smallHalo(clone.x, clone.y, clone.radius + 54);
        maskCtx.beginPath();
        maskCtx.arc(clone.x, clone.y, clone.radius + 54, 0, Math.PI * 2);
        maskCtx.fill();
      }
    }
    if (!e.dying && e.telegraphTargetX !== undefined && e.telegraphTargetY !== undefined) {
      maskCtx.fillStyle = smallHalo(e.telegraphTargetX, e.telegraphTargetY, 76);
      maskCtx.beginPath();
      maskCtx.arc(e.telegraphTargetX, e.telegraphTargetY, 76, 0, Math.PI * 2);
      maskCtx.fill();
    }
    if (!e.dying && e.telegraphTimer > 0) {
      const r = e.radius + 72;
      maskCtx.fillStyle = smallHalo(e.x, e.y, r);
      maskCtx.beginPath();
      maskCtx.arc(e.x, e.y, r, 0, Math.PI * 2);
      maskCtx.fill();

      if (e.kind === 'sniper' || e.kind === 'predictor' || (e.kind === 'boss' && (e.bossPattern === 'charge' || e.bossPattern === 'fan_sweep'))) {
        let maxLen = 420;
        if (e.kind === 'sniper') maxLen = 1100;
        else if (e.kind === 'boss') maxLen = 950;
        else if (e.kind === 'predictor') maxLen = 420;

        const angle = e.aimAngle ?? 0;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        let dist = 64;
        while (dist <= maxLen) {
          const cx = e.x + cos * dist;
          const cy = e.y + sin * dist;
          if (cx < 0 || cx > W || cy < 0 || cy > H) break;
          maskCtx.fillStyle = smallHalo(cx, cy, 54);
          maskCtx.beginPath();
          maskCtx.arc(cx, cy, 54, 0, Math.PI * 2);
          maskCtx.fill();
          dist += 64;
        }
      }
    }
  }

  maskCtx.globalCompositeOperation = 'source-over';
  maskCtx.globalAlpha = 1;

  // Apply the reusable mask over the rendered room
  ctx.save();
  ctx.drawImage(voidMaskCanvas!, 0, 0);
  ctx.restore();
}

function stringHash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) - h + text.charCodeAt(i)) | 0;
  }
  return h;
}

export function computeViewportTransform(
  canvasWidth: number,
  canvasHeight: number
): ViewportTransform {
  const safeW = Math.max(1, canvasWidth);
  const safeH = Math.max(1, canvasHeight);
  const padX = Math.min(20, Math.max(6, Math.round(safeW * 0.02)));
  const padTop =
    safeH < 460
      ? Math.max(32, Math.round(safeH * 0.14))
      : safeH <= 640
        ? Math.max(66, Math.round(safeH * 0.125))
        : Math.min(114, Math.max(88, Math.round(safeH * 0.13)));
  const padBottom =
    safeH < 460
      ? Math.max(20, Math.round(safeH * 0.09))
      : safeH <= 640
        ? Math.max(38, Math.round(safeH * 0.072))
        : Math.min(68, Math.max(52, Math.round(safeH * 0.08)));
  const availW = Math.max(1, safeW - padX * 2);
  const availH = Math.max(1, safeH - padTop - padBottom);
  const scale = Math.max(0.05, Math.min(availW / WORLD.ROOM_WIDTH, availH / WORLD.ROOM_HEIGHT));
  const offsetX = (safeW - WORLD.ROOM_WIDTH * scale) / 2;
  const offsetY = padTop + (availH - WORLD.ROOM_HEIGHT * scale) / 2;
  return { scale, offsetX, offsetY, width: safeW, height: safeH };
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const ang = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(ang) * radius;
    const py = y + Math.sin(ang) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFloorAndWalls(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  doorsLocked: boolean,
  time: number,
  floorSeed?: number,
  floorNumber?: FloorNumber,
  floorTheme?: FloorTheme,
  language: Language = 'es',
  keybinds: KeyBinds = DEFAULT_KEYBINDS,
  visualQuality: VisualQuality = 'high',
  particleIntensity: ParticleIntensity = 'high'
): void {
  const theme = floorTheme ?? 'crypt';

  // 2.5D biome tileset & architecture cached offscreen per room + quality.
  const cached = getStaticRoomCanvas(
    room,
    floorSeed ?? 0,
    floorNumber ?? 1,
    theme,
    language,
    keybinds,
    visualQuality
  );
  if (cached) {
    ctx.drawImage(cached, 0, 0);
  }

  // Animated flickering wall sconces (torches / reactor conduits / void crystals) + wall wash & embers
  drawWallLightFixturesGlow(ctx, room, theme, time, visualQuality);

  // Biome ambient atmosphere scaled by visualQuality & particleIntensity
  drawAmbientBiomeAtmosphere(ctx, theme, time, visualQuality, particleIntensity);

  if (room.type === 'boss') {
    drawBossFloorEmblem(ctx, time);
  } else if (room.type === 'challenge') {
    drawChallengeFloorEmblem(ctx, time);
  } else if (room.type === 'treasure') {
    drawTreasureFloorEmblem(ctx, time);
  } else if (room.type === 'shop') {
    drawAmbientShopkeeper(ctx, time, language);
  }

  for (let i = 0; i < DIRECTIONS.length; i++) {
    const dir = DIRECTIONS[i];
    if (!room.doors[dir]) continue;
    const rect = getDoorRect(dir);
    const horizontal = dir === 'north' || dir === 'south';

    ctx.fillStyle = doorsLocked ? '#1f0b15' : '#061a24';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    // 2.5D bevelled metal/stone lintel & jamb frames
    ctx.fillStyle = '#0f172a';
    if (horizontal) {
      ctx.fillRect(rect.x - 10, rect.y - 2, 12, rect.h + 4);
      ctx.fillRect(rect.x + rect.w - 2, rect.y - 2, 12, rect.h + 4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(rect.x - 8, rect.y, 4, rect.h);
      ctx.fillRect(rect.x + rect.w + 4, rect.y, 4, rect.h);
    } else {
      ctx.fillRect(rect.x - 2, rect.y - 10, rect.w + 4, 12);
      ctx.fillRect(rect.x - 2, rect.y + rect.h - 2, rect.w + 4, 12);
      ctx.fillStyle = '#334155';
      ctx.fillRect(rect.x, rect.y - 8, rect.w, 4);
      ctx.fillRect(rect.x, rect.y + rect.h + 4, rect.w, 4);
    }

    if (doorsLocked) {
      const pulse = 0.72 + Math.sin(time * 9) * 0.25;
      ctx.strokeStyle = COLORS.DOOR_LOCKED;
      ctx.beginPath();
      if (horizontal) {
        const y1 = rect.y + rect.h * 0.35;
        const y2 = rect.y + rect.h * 0.72;
        ctx.moveTo(rect.x + 2, y1);
        ctx.lineTo(rect.x + rect.w - 2, y1);
        ctx.moveTo(rect.x + 2, y2);
        ctx.lineTo(rect.x + rect.w - 2, y2);
      } else {
        const x1 = rect.x + rect.w * 0.35;
        const x2 = rect.x + rect.w * 0.72;
        ctx.moveTo(x1, rect.y + 2);
        ctx.lineTo(x1, rect.y + rect.h - 2);
        ctx.moveTo(x2, rect.y + 2);
        ctx.lineTo(x2, rect.y + rect.h - 2);
      }
      ctx.globalAlpha = pulse * 0.34;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = COLORS.DOOR_OPEN;
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      const drift = Math.sin(time * 4) * 3;

      ctx.beginPath();
      if (dir === 'north') {
        ctx.moveTo(cx - 12, cy + 6 + drift);
        ctx.lineTo(cx, cy - 6 + drift);
        ctx.lineTo(cx + 12, cy + 6 + drift);
      } else if (dir === 'south') {
        ctx.moveTo(cx - 12, cy - 6 - drift);
        ctx.lineTo(cx, cy + 6 - drift);
        ctx.lineTo(cx + 12, cy - 6 - drift);
      } else if (dir === 'west') {
        ctx.moveTo(cx + 6 + drift, cy - 12);
        ctx.lineTo(cx - 6 + drift, cy);
        ctx.lineTo(cx + 6 + drift, cy + 12);
      } else {
        ctx.moveTo(cx - 6 - drift, cy - 12);
        ctx.lineTo(cx + 6 - drift, cy);
        ctx.lineTo(cx - 6 - drift, cy + 12);
      }
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }
}

function drawKeycap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  w = 30
): void {
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.fillStyle = 'rgba(18, 22, 34, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 14, w, 28, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(203, 213, 225, 0.48)';
  ctx.font = '700 11px "Pixelify Sans", monospace';
  ctx.fillText(label, x, y + 1);
}

function drawStartRoomFloorGuide(
  ctx: CanvasRenderingContext2D,
  lang: Language,
  keybinds: KeyBinds = DEFAULT_KEYBINDS
): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();

  // Compact diegetic keycap clusters (no verbose floor paragraphs)
  const wx = cx - 220;
  const wy = cy;
  drawKeycap(ctx, wx, wy - 18, formatKeyCode(keybinds.moveUp, lang).slice(0, 4));
  drawKeycap(ctx, wx - 34, wy + 16, formatKeyCode(keybinds.moveLeft, lang).slice(0, 4));
  drawKeycap(ctx, wx, wy + 16, formatKeyCode(keybinds.moveDown, lang).slice(0, 4));
  drawKeycap(ctx, wx + 34, wy + 16, formatKeyCode(keybinds.moveRight, lang).slice(0, 4));
  ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.font = '600 10px "Pixelify Sans", monospace';
  ctx.fillText(lang === 'es' ? 'MOVER' : 'MOVE', wx, wy + 46);

  const rx = cx + 220;
  const ry = cy;
  drawKeycap(ctx, rx, ry - 20, 'LMB', 52);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.fillText(lang === 'es' ? 'DISPARO' : 'FIRE', rx, ry + 5);

  const dashLabel = formatKeyCode(keybinds.dash, lang);
  drawKeycap(ctx, rx, ry + 34, dashLabel, Math.max(44, dashLabel.length * 10 + 14));
  ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.fillText('DASH', rx, ry + 59);

  ctx.restore();
}

function drawAmbientShopkeeper(
  ctx: CanvasRenderingContext2D,
  time: number,
  language: Language
): void {
  // Full pixel-art TIENDA stall backdrop matching Board 1 middle panel (100% decorative, zero hitbox/balance change)
  const cx = WORLD.ROOM_WIDTH * 0.5;
  const cy = WORLD.WALL_THICKNESS + 66;
  const bob = Math.sin(time * 2.6) * 2;
  ctx.save();

  // Wide royal crimson merchant carpet anchoring the shop pedestals
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(cx - 210, cy + 28, 420, 26);
  ctx.fillStyle = '#5c142a';
  ctx.fillRect(cx - 206, cy + 32, 412, 18);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(cx - 202, cy + 34, 404, 3);
  ctx.fillRect(cx - 202, cy + 45, 404, 3);

  // Carved timber & plum stall counter behind merchant
  drawContactShadow(ctx, cx, cy + 22, 118, 12, 0.55);
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(cx - 114, cy - 8, 228, 36);
  ctx.fillStyle = '#3d243b';
  ctx.fillRect(cx - 110, cy - 4, 220, 28);
  ctx.fillStyle = '#5b3954';
  ctx.fillRect(cx - 110, cy - 4, 220, 6);
  // Gold rivet trim
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(cx - 102, cy + 16, 6, 4);
  ctx.fillRect(cx + 96, cy + 16, 6, 4);
  ctx.fillRect(cx - 3, cy + 16, 6, 4);

  // Warm hanging lantern glow either side of merchant stall (cached offscreen stamp)
  const flick = 0.8 + Math.sin(time * 6.5) * 0.2;
  const lanternStamp = getShopLanternStamp();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const lx = cx + side * 96;
    const ly = cy - 28;
    if (lanternStamp) {
      ctx.globalAlpha = flick;
      ctx.drawImage(lanternStamp, lx - 38, ly - 38, 76, 76);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(lx - 4, ly - 5, 8, 10);
  }
  ctx.restore();

  // Big chunky hooded pixel-art merchant holding a glowing relic chest
  ctx.save();
  ctx.translate(cx - 18, cy - 24 + bob);
  // Outer ink silhouette
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(-26, -28, 52, 46);
  // Deep indigo cloak body & shoulders
  ctx.fillStyle = '#242b47';
  ctx.fillRect(-22, -16, 44, 30);
  ctx.fillStyle = '#384369';
  ctx.fillRect(-20, -24, 40, 14);
  ctx.fillRect(-16, -28, 32, 6);
  // Cyan-rimmed hood opening
  ctx.fillStyle = '#5c729c';
  ctx.fillRect(-18, -22, 36, 4);
  // Deep dark shadow face
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(-13, -15, 26, 16);
  // Glowing amber merchant eyes
  ctx.fillStyle = '#f97316';
  ctx.fillRect(-9, -10, 6, 5);
  ctx.fillRect(3, -10, 6, 5);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-7, -9, 3, 3);
  ctx.fillRect(5, -9, 3, 3);
  // Carved glowing wooden chest held on counter
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(-16, 4, 32, 20);
  ctx.fillStyle = '#785a4c';
  ctx.fillRect(-13, 7, 26, 14);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(-4, 11, 8, 6);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-2, 13, 4, 2);
  ctx.restore();

  // Giant neon-crimson TIENDA / SHOP marquee signboard mounted on top-left of stall (Board 1!)
  const signText = getStrings(language).feedback.shopSign;
  const signFont = '700 13px "Pixelify Sans", monospace';
  ctx.font = signFont;
  const signW = Math.max(92, getCachedTextWidth(ctx, signText, signFont) + 24);
  const sx = cx - 114;
  const sy = cy - 72;
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(sx + 3, sy + 3, signW, 24);
  ctx.fillStyle = '#2d0c1a';
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.fillRect(sx, sy, signW, 24);
  ctx.strokeRect(sx, sy, signW, 24);
  ctx.fillStyle = '#ffe4e6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(signText, sx + signW / 2, sy + 12);

  // Cream pixel speech bubble on right side of merchant
  const msg = getStrings(language).feedback.shopGreeting;
  const msgFont = '700 11px "Pixelify Sans", monospace';
  ctx.font = msgFont;
  const tw = Math.max(128, getCachedTextWidth(ctx, msg, msgFont) + 22);
  const bx = cx + 18;
  const by = cy - 58;
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(bx + 3, by + 3, tw, 26);
  ctx.fillStyle = '#ede5d8';
  ctx.strokeStyle = '#0a0514';
  ctx.lineWidth = 2.5;
  ctx.fillRect(bx, by, tw, 26);
  ctx.strokeRect(bx, by, tw, 26);
  ctx.fillStyle = '#1a1228';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(msg, bx + tw / 2, by + 13);
  ctx.restore();
}

function drawChallengeFloorEmblem(ctx: CanvasRenderingContext2D, time: number): void {
  const cx = WORLD.ROOM_WIDTH * 0.5;
  const cy = WORLD.ROOM_HEIGHT * 0.5;
  const pulse = 0.24 + Math.sin(time * 4.5) * 0.08;
  ctx.save();
  ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
  ctx.lineWidth = 3;
  drawPolygon(ctx, cx, cy, 86, 8, time * 0.25);
  ctx.stroke();
  ctx.strokeStyle = `rgba(244, 63, 94, ${pulse * 1.1})`;
  ctx.lineWidth = 2.5;
  drawPolygon(ctx, cx, cy, 62, 4, -time * 0.3);
  ctx.stroke();
  ctx.restore();
}

function drawBossFloorEmblem(ctx: CanvasRenderingContext2D, time: number): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.18)';
  ctx.lineWidth = 2;
  drawPolygon(ctx, cx, cy, 130, 8, time * 0.12);
  ctx.stroke();
  drawPolygon(ctx, cx, cy, 92, 8, -time * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawTreasureFloorEmblem(ctx: CanvasRenderingContext2D, time: number): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.2)';
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, cx, cy, 96, 6, time * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawShopFloorEmblem(
  ctx: CanvasRenderingContext2D,
  lang: Language,
  keybinds: KeyBinds = DEFAULT_KEYBINDS
): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  const top = WORLD.ROOM_HEIGHT / 2 - 110;
  const interactKey = formatKeyCode(keybinds.interact, lang);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16, 185, 129, 0.26)';
  ctx.font = '700 11px "Pixelify Sans", monospace';
  ctx.fillText(lang === 'es' ? `MERCADO · [${interactKey}]` : `MARKET · [${interactKey}]`, cx, top - 14);

  ctx.strokeStyle = 'rgba(16, 185, 129, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 330, top, 660, 145);
  ctx.restore();
}

function drawDecals(ctx: CanvasRenderingContext2D, decals: RoomDecal[]): void {
  if (decals.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    const fadeWindow = Math.min(3, Math.max(0.01, d.maxLife));
    const lifeRatio = Math.min(1, Math.max(0, d.life / fadeWindow));
    const a = d.alpha * lifeRatio;
    if (a <= 0) continue;

    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.globalAlpha = a;

    if (d.kind === 'casing') {
      ctx.fillStyle = d.color || '#f59e0b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-d.size, -d.size * 0.4, d.size * 2, d.size * 0.8);
      ctx.strokeRect(-d.size, -d.size * 0.4, d.size * 2, d.size * 0.8);
    } else if (d.kind === 'debris') {
      ctx.fillStyle = d.color || '#64748b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size);
      ctx.strokeRect(-d.size / 2, -d.size / 2, d.size, d.size);
    } else if (d.kind === 'scorch') {
      const stamp = getScorchStamp();
      if (stamp) {
        ctx.drawImage(stamp, -d.size, -d.size, d.size * 2, d.size * 2);
      } else {
        ctx.fillStyle = 'rgba(12, 10, 14, 0.65)';
        ctx.beginPath();
        ctx.arc(0, 0, d.size * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = d.color || '#941c28';
      ctx.globalAlpha = a * 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, d.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.3;
      ctx.beginPath();
      ctx.arc(d.size * 0.35, -d.size * 0.2, d.size * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
  ctx.restore();
}

function drawHazards(ctx: CanvasRenderingContext2D, hazards: FloorHazard[], time: number): void {
  if (hazards.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    const active = h.phase === 'active';
    const warning = h.phase === 'warning';
    const idle = h.phase === 'idle';
    const pulse = 0.55 + Math.sin(time * (active ? 14 : 7)) * 0.35;

    ctx.save();
    ctx.translate(h.x, h.y);

    if (h.kind === 'spikes') {
      // Recessed pad matching hitbox [0..h.w, 0..h.h]
      ctx.fillStyle = active ? 'rgba(127, 29, 29, 0.36)' : warning ? 'rgba(245, 158, 11, 0.16)' : 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(0, 0, h.w, h.h);
      ctx.strokeStyle = active ? '#f43f5e' : warning ? '#fbbf24' : '#334155';
      ctx.lineWidth = active || warning ? 2 : 1.4;
      ctx.globalAlpha = active ? 0.9 : warning ? 0.45 + pulse * 0.45 : 0.65;
      ctx.strokeRect(2, 2, h.w - 4, h.h - 4);

      const cols = 3;
      const rows = 3;
      const cellW = (h.w - 12) / cols;
      const cellH = (h.h - 12) / rows;
      const tipSize = active ? 7 : warning ? 4 : 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = 6 + cellW * (c + 0.5);
          const sy = 6 + cellH * (r + 0.5);
          ctx.fillStyle = '#090b10';
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = active ? '#fb7185' : warning ? '#fbbf24' : '#64748b';
          ctx.strokeStyle = active ? '#fff1f2' : '#cbd5e1';
          ctx.lineWidth = 1;
          ctx.globalAlpha = active ? 0.95 : warning ? 0.55 + pulse * 0.35 : 0.45;
          ctx.beginPath();
          ctx.moveTo(sx, sy - tipSize);
          ctx.lineTo(sx - tipSize * 0.68, sy + tipSize * 0.65);
          ctx.lineTo(sx + tipSize * 0.68, sy + tipSize * 0.65);
          ctx.closePath();
          ctx.fill();
          if (active) ctx.stroke();
        }
      }
    } else if (h.kind === 'laser_emitter') {
      const vertical = h.orientation === 'vertical' || h.h > h.w;
      const x1 = vertical ? h.w / 2 : 6;
      const y1 = vertical ? 6 : h.h / 2;
      const x2 = vertical ? h.w / 2 : h.w - 6;
      const y2 = vertical ? h.h - 6 : h.h / 2;

      if (active || warning) {
        ctx.strokeStyle = active ? '#f43f5e' : '#fbbf24';
        ctx.lineWidth = active ? 9 : 4;
        ctx.globalAlpha = active ? 0.32 : 0.16 + pulse * 0.16;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = active ? '#fff1f2' : '#fde68a';
        ctx.lineWidth = active ? 3 : 1.6;
        ctx.globalAlpha = active ? 0.95 : 0.4 + pulse * 0.45;
        ctx.setLineDash(active ? [] : [7, 7]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const nodes: ReadonlyArray<readonly [number, number]> = [
        [x1, y1],
        [x2, y2],
      ];
      for (let n = 0; n < nodes.length; n++) {
        const [nx, ny] = nodes[n];
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = active ? '#f43f5e' : warning ? '#fbbf24' : '#64748b';
        ctx.lineWidth = 1.8;
        ctx.fillRect(nx - 6, ny - 6, 12, 12);
        ctx.strokeRect(nx - 6, ny - 6, 12, 12);
        ctx.fillStyle = active ? '#fff1f2' : warning ? '#fbbf24' : '#475569';
        ctx.beginPath();
        ctx.arc(nx, ny, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // electric_floor: placa conductora (idle) -> aviso ámbar (warning) ->
      // descarga de rayos cian/blanco (active). Siempre avisa antes de activarse.
      const cx = h.w / 2;
      const cy = h.h / 2;
      const ePulse = 0.5 + Math.sin(time * (active ? 20 : 10)) * 0.5;

      ctx.fillStyle = active ? 'rgba(6, 8, 12, 0.94)' : 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(0, 0, h.w, h.h);

      if (idle) {
        // Placa conductora en reposo
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(1, 1, h.w - 2, h.h - 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.beginPath();
        ctx.arc(7, 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(h.w - 7, 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(7, h.h - 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(h.w - 7, h.h - 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.beginPath();
        ctx.moveTo(9, 9);
        ctx.lineTo(h.w - 9, h.h - 9);
        ctx.moveTo(h.w - 9, 9);
        ctx.lineTo(9, h.h - 9);
        ctx.stroke();
      } else if (warning) {
        // Marco ámbar pulsante + arcos de advertencia amarillos
        const a = 0.4 + ePulse * 0.5;
        ctx.strokeStyle = `rgba(245, 158, 11, ${a})`;
        ctx.lineWidth = 3 + ePulse * 3;
        ctx.strokeRect(1, 1, h.w - 2, h.h - 2);
        ctx.lineWidth = 1.8;
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
        for (let rad = 10; rad < Math.min(h.w, h.h) / 2 - 4; rad += 18) {
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy, 7 + ePulse * 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Descarga de rayos cian/blanco brillante
        ctx.strokeStyle = `rgba(34, 211, 238, ${0.5 + ePulse * 0.4})`;
        ctx.lineWidth = 2.5 + ePulse * 2.5;
        const idOff = stringHash(h.id) % 97;
        for (let a = 0; a < 6; a++) {
          const t = (time * 18 + a * 1.1 + idOff * 0.3) % 100;
          const jx = Math.sin(t) * 22;
          const jy = Math.cos(t * 0.9) * 18;
          ctx.beginPath();
          ctx.moveTo(8 + ((a % 3) * (h.w - 16)) / 2, 7);
          ctx.quadraticCurveTo(cx + jx, cy + jy, h.w - 8 - ((a % 3) * (h.w - 16)) / 2, h.h - 7);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.4 + ePulse * 0.5})`;
        ctx.lineWidth = 1.2;
        for (let a = 0; a < 4; a++) {
          const t = time * 14 + a * 1.3;
          ctx.beginPath();
          ctx.moveTo(cx + Math.sin(t) * 24, 8);
          ctx.lineTo(cx - Math.cos(t) * 24, h.h - 8);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(224, 242, 254, 0.6)';
        ctx.beginPath();
        ctx.arc(cx, cy, 9 + ePulse * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        for (const terminal of [
          [7, 7],
          [h.w - 7, 7],
          [7, h.h - 7],
          [h.w - 7, h.h - 7],
        ] as const) {
          const [tx, ty] = terminal;
          ctx.beginPath();
          ctx.arc(tx, ty, 4 + ePulse * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }
  ctx.restore();
}

function drawObstacles(
  ctx: CanvasRenderingContext2D,
  obstacles: Obstacle[],
  time: number,
  theme: FloorTheme = 'crypt'
): void {
  for (let i = 0; i < obstacles.length; i++) {
    drawBiomeObstacle(ctx, obstacles[i], time, theme);
  }
}

function getPedestalAccent(ped: Pedestal): string {
  switch (ped.kind) {
    case 'shop_heal':
      return '#ff2a5f';
    case 'shop_shield':
      return COLORS.PLAYER_SHIELD;
    case 'shop_reroll':
      return COLORS.SHOP;
    case 'relic_free':
    case 'shop_relic':
      return ped.relicId ? OFFHAND_RELIC_CATALOG[ped.relicId].accent : '#fbbf24';
    case 'weapon_drop':
      return ped.weaponId ? WEAPON_CATALOG[ped.weaponId].accent : '#fbbf24';
    default:
      return COLORS.TREASURE;
  }
}

interface WeaponDrawMetric {
  scale: number;
  gripX: number;
  tipCanvasX: number;
  discCanvasX?: number;
}

const WEAPON_DRAW_METRICS: Record<WeaponId, WeaponDrawMetric> = {
  pulse: { scale: 0.62, gripX: 18, tipCanvasX: 52 },
  smg: { scale: 0.62, gripX: 17, tipCanvasX: 50 },
  shotgun: { scale: 0.66, gripX: 20, tipCanvasX: 58 },
  rail: { scale: 0.68, gripX: 20, tipCanvasX: 62 },
  plasma_blaster: { scale: 0.66, gripX: 20, tipCanvasX: 56 },
};

function drawPlayerHeldWeapon(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity,
  weaponId: WeaponId,
  weaponAccent: string,
  empoweredShots: number,
  flipWeaponY: boolean,
  time: number
): void {
  const metric = WEAPON_DRAW_METRICS[weaponId];
  const spec = getSpriteSpec(`weapon:${weaponId}`);
  const weaponSprite = getSpriteFrameAsset(`weapon:${weaponId}`, 0);
  const drawW = spec.width * metric.scale;
  const drawH = spec.height * metric.scale;
  const recoil = player.recoilOffset;
  const gripWorldX = 6 - recoil;
  const spriteCenterX = gripWorldX + (spec.width / 2 - metric.gripX) * metric.scale;
  const tipX = gripWorldX + (metric.tipCanvasX - metric.gripX) * metric.scale;

  ctx.save();
  ctx.rotate(player.aimAngle);
  if (player.dashTimer > 0) {
    ctx.scale(1.12, 0.9);
  }

  if (weaponSprite) {
    drawSpriteAsset(ctx, weaponSprite, spriteCenterX, 0, drawW, drawH, {
      flipY: flipWeaponY,
      flash: player.hitFlash > 0,
    });
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = player.hitFlash > 0 ? '#ffffff' : weaponAccent;
    ctx.lineWidth = 2;
    ctx.fillRect(gripWorldX, -4, Math.max(12, tipX - gripWorldX), 8);
    ctx.strokeRect(gripWorldX, -4, Math.max(12, tipX - gripWorldX), 8);
  }

  // Empowered weapon golden rim glow along held weapon barrel
  if (empoweredShots > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#fbbf24';
    ctx.globalAlpha = 0.36 + Math.sin(time * 12) * 0.16;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gripWorldX + 4, 0);
    ctx.lineTo(tipX, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp muzzle flash anchored at sprite barrel tip
  if (player.muzzleFlash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = weaponAccent;
    ctx.globalAlpha = 0.48;
    ctx.beginPath();
    ctx.moveTo(tipX, -9);
    ctx.lineTo(tipX + 16, 0);
    ctx.lineTo(tipX, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = weaponAccent;
    ctx.beginPath();
    ctx.moveTo(tipX, -7);
    ctx.lineTo(tipX + 12, 0);
    ctx.lineTo(tipX, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX + 3, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPedestals(
  ctx: CanvasRenderingContext2D,
  pedestals: Pedestal[],
  player: PlayerEntity,
  time: number,
  lang: Language = 'es',
  interactCode: string = DEFAULT_KEYBINDS.interact
): void {
  const strings = getStrings(lang);
  for (let i = 0; i < pedestals.length; i++) {
    const ped = pedestals[i];
    const { x, y, collected } = ped;
    const accent = getPedestalAccent(ped);
    const canAfford = ped.cost === 0 || player.shards >= ped.cost;
    const near = !collected && dist(player.x, player.y, x, y) <= ped.radius + player.radius + 14;

    ctx.save();

    // 2.5D stepped pedestal base & contact shadow
    drawContactShadow(ctx, x + 2, y + 11, 31, 14, 0.46);
    ctx.fillStyle = '#0c111c';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.6;
    drawPolygon(ctx, x, y + 5, 30, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#182132';
    ctx.strokeStyle = collected ? '#334155' : accent;
    ctx.lineWidth = near ? 2.6 : 2;
    drawPolygon(ctx, x, y, 26, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();

    if (!collected) {
      const bob = Math.sin(time * 4 + ped.pulse) * 3.5;

      // Holographic rotating base ring
      ctx.strokeStyle = accent;
      ctx.globalAlpha = near ? 0.55 : 0.28;
      ctx.lineWidth = 1.2;
      drawPolygon(ctx, x, y, 32 + Math.sin(time * 3 + ped.pulse) * 1.5, 4, time * 0.7 + ped.pulse);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = accent;
      ctx.globalAlpha = near ? 0.18 : 0.1;
      ctx.beginPath();
      ctx.arc(x, y, 39, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (ped.chargeProgress > 0.01) {
        ctx.strokeStyle = canAfford ? '#34d399' : '#fb7185';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(
          x,
          y,
          35,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * ped.chargeProgress
        );
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(x, y - 5 + bob);
      ctx.strokeStyle = accent;
      ctx.fillStyle = '#090b10';
      ctx.lineWidth = 2;

      if (ped.kind === 'shop_heal') {
        ctx.fillStyle = accent;
        ctx.fillRect(-3.5, -10, 7, 20);
        ctx.fillRect(-10, -3.5, 20, 7);
      } else if (ped.kind === 'shop_shield') {
        drawPolygon(ctx, 0, 0, 12, 6, Math.PI / 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accent;
        drawPolygon(ctx, 0, 0, 5.5, 6, Math.PI / 6);
        ctx.fill();
      } else if (ped.kind === 'shop_reroll') {
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0.3, Math.PI * 1.75);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(10, -5);
        ctx.lineTo(14, 2);
        ctx.lineTo(6, 2);
        ctx.closePath();
        ctx.fill();
      } else if ((ped.kind === 'relic_free' || ped.kind === 'shop_relic') && ped.relicId) {
        const relicSprite = getSpriteFrameAsset(`relic:${ped.relicId}`, 0);
        if (relicSprite) {
          drawSpriteAsset(ctx, relicSprite, 0, 0, 34, 34);
        } else {
          ctx.fillStyle = accent;
          drawPolygon(ctx, 0, 0, 11, 6, Math.PI / 6);
          ctx.fill();
          ctx.stroke();
        }
      } else if (ped.kind === 'weapon_drop' && ped.weaponId) {
        const wSprite = getSpriteFrameAsset(`weapon:${ped.weaponId}`, 0);
        if (wSprite) {
          drawSpriteAsset(ctx, wSprite, 0, 0, 44, 24);
        } else {
          ctx.fillStyle = accent;
          ctx.fillRect(-12, -5, 24, 10);
        }
      } else {
        ctx.fillStyle = '#fef08a';
        drawPolygon(ctx, 0, 0, 12, 4, time * 1.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      let resolvedLabel = ped.label;
      let resolvedSub = ped.sublabel;
      if (ped.kind === 'shop_heal') {
        resolvedLabel = strings.feedback.healLabel;
        resolvedSub = strings.feedback.healSub;
      } else if (ped.kind === 'shop_shield') {
        resolvedLabel = strings.feedback.shieldLabel;
        resolvedSub = strings.feedback.shieldSub;
      } else if (ped.kind === 'shop_reroll') {
        resolvedLabel = strings.feedback.rerollLabel;
        resolvedSub = strings.feedback.rerollSub;
      } else if (ped.kind === 'shop_upgrade') {
        resolvedLabel = ped.upgradeId
          ? getLocalizedUpgrade(ped.upgradeId, lang).name
          : strings.feedback.upgradeLabel;
        resolvedSub = strings.feedback.upgradeSub;
      } else if (ped.kind === 'upgrade_choice') {
        resolvedLabel = strings.feedback.pedestalUpgrade;
        resolvedSub = strings.feedback.pedestalUpgradeSub;
      } else if ((ped.kind === 'shop_relic' || ped.kind === 'relic_free') && ped.relicId) {
        resolvedLabel = getLocalizedRelic(ped.relicId, lang).name;
        resolvedSub =
          OFFHAND_RELIC_CATALOG[ped.relicId].mode === 'passive_auto'
            ? strings.feedback.relicAutoSub
            : strings.feedback.relicActiveSub;
      }

      ctx.textAlign = 'center';
      ctx.font = '700 11px "Pixelify Sans", monospace';
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(resolvedLabel, x, y + 43);

      if (ped.cost > 0) {
      ctx.font = '700 12px "Pixelify Sans", monospace';
        ctx.fillStyle = canAfford ? COLORS.SHARD : '#fb7185';
        ctx.fillText(`${ped.cost} ◆`, x, y + 58);

        if (near && canAfford) {
          ctx.font = '700 10px "Pixelify Sans", monospace';
          ctx.fillStyle = '#cbd5e1';
          ctx.fillText(`[${formatKeyCode(interactCode, lang)}]`, x, y - 38);
        }
      } else if (resolvedSub && near) {
      ctx.font = '600 11px "Pixelify Sans", monospace';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(resolvedSub, x, y + 58);
        if (ped.kind === 'relic_free' && player.offhandRelic !== null) {
          ctx.font = '700 10px "Pixelify Sans", monospace';
          ctx.fillStyle = player.offhandRelic === 'immortality_totem' ? '#fde047' : '#cbd5e1';
          ctx.fillText(`[${formatKeyCode(interactCode, lang)}]`, x, y - 38);
        }
      }
    } else {
      ctx.textAlign = 'center';
      ctx.font = '600 10px "Pixelify Sans", monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText('—', x, y + 42);
    }

    ctx.restore();
  }
}

function drawPickups(
  ctx: CanvasRenderingContext2D,
  pickups: PickupEntity[],
  time: number,
  player?: PlayerEntity,
  interactCode: string = DEFAULT_KEYBINDS.interact,
  lang: Language = 'es'
): void {
  ctx.save();
  for (let i = 0; i < pickups.length; i++) {
    const item = pickups[i];
    const px = item.x;
    const py = item.y + Math.sin(time * 6 + item.id) * 2.5;
    drawContactShadow(ctx, item.x, item.y + 8.5, 7.5, 3.2, 0.36);

    if (item.kind === 'shard') {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fill();

      const tilt = Math.sin(time * 4 + item.id) * 0.25;
      const cos = Math.cos(tilt);
      const sin = Math.sin(tilt);
      ctx.fillStyle = '#a7f3d0';
      ctx.strokeStyle = COLORS.SHARD;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px + sin * 8, py - cos * 8);
      ctx.lineTo(px + cos * 5.5, py + sin * 5.5);
      ctx.lineTo(px - sin * 8, py + cos * 8);
      ctx.lineTo(px - cos * 5.5, py - sin * 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (item.kind === 'relic' && item.relicId) {
      const def = OFFHAND_RELIC_CATALOG[item.relicId];
      ctx.fillStyle = `${def.accent}36`;
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();
      const relicSprite = getSpriteFrameAsset(`relic:${item.relicId}`, 0);
      if (relicSprite) {
        drawSpriteAsset(ctx, relicSprite, px, py, 26, 26);
      } else {
        ctx.fillStyle = def.accent;
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      if (
        player &&
        player.offhandRelic !== null &&
        player.offhandRelic !== item.relicId &&
        dist(player.x, player.y, item.x, item.y) <= player.radius + 20
      ) {
        ctx.textAlign = 'center';
        ctx.font = '700 10px "Pixelify Sans", monospace';
        ctx.fillStyle = player.offhandRelic === 'immortality_totem' ? '#fde047' : '#cbd5e1';
        ctx.fillText(`[${formatKeyCode(interactCode, lang)}]`, px, py - 22);
      }
    } else {
      ctx.fillStyle = 'rgba(255, 42, 95, 0.24)';
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff2a5f';
      ctx.strokeStyle = '#fecdd3';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, py + 7);
      ctx.lineTo(px - 7, py);
      ctx.arc(px - 3.5, py - 2.5, 3.8, Math.PI, 0, false);
      ctx.arc(px + 3.5, py - 2.5, 3.8, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function traceBeamPath(ctx: CanvasRenderingContext2D, b: BeamEffect): void {
  ctx.beginPath();
  if (b.points && b.points.length >= 2) {
    ctx.moveTo(b.points[0].x, b.points[0].y);
    for (let p = 1; p < b.points.length; p++) {
      ctx.lineTo(b.points[p].x, b.points[p].y);
    }
  } else {
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
  }
  ctx.stroke();
}

function drawBeams(ctx: CanvasRenderingContext2D, beams: BeamEffect[], time: number): void {
  if (beams.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < beams.length; i++) {
    const b = beams[i];
    const alpha = Math.max(0, b.life / b.maxLife);
    if (!b.points || b.points.length < 2) {
      drawElectricBeamShader(ctx, b, time, alpha);
      continue;
    }

    // Multi-point beam fallback with additive glow
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = alpha * 0.34;
    ctx.lineWidth = b.width * 3.4 * alpha;
    traceBeamPath(ctx, b);

    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = alpha * 0.88;
    ctx.lineWidth = b.width * alpha;
    traceBeamPath(ctx, b);

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.5, b.width * 0.42 * alpha);
    traceBeamPath(ctx, b);
  }
  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity,
  mouseWorldX: number,
  mouseWorldY: number,
  showReticle: boolean,
  time: number,
  language: Language = 'es',
  visualQuality: VisualQuality = 'high',
  playerSkin: PlayerSkinId = 'classic'
): void {
  const playerSpec = getSpriteSpec('player');
  const isMoving = Math.hypot(player.vx, player.vy) > 12;
  const walkFrame = isMoving
    ? getAnimationFrameIndex(player.walkPhase * 0.65, playerSpec.fps * 0.45, playerSpec.frameCount)
    : 0;
  const playerSprite = getSpriteFrameAsset('player', walkFrame);
  const flipPlayerX = shouldFlipSpriteX(player.aimAngle);
  const playerDrawSize = player.radius * 3.6;

  for (let i = 0; i < player.afterimages.length; i++) {
    const img = player.afterimages[i];
    const ghostAsset = getSpriteFrameAsset('player', i % playerSpec.frameCount);
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.45;
    if (ghostAsset) {
      if (player.dashTimer > 0 && visualQuality !== 'low') {
        // Chromatic RGB split echo on dash afterimages
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = img.alpha * 0.28;
        ctx.drawImage(
          ghostAsset.emissive,
          img.x - playerDrawSize * 0.5 - 3,
          img.y - playerDrawSize * 0.5 - 2,
          playerDrawSize,
          playerDrawSize
        );
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = img.alpha * 0.45;
      ctx.drawImage(
        ghostAsset.emissive,
        img.x - playerDrawSize * 0.5,
        img.y - playerDrawSize * 0.5 - 2,
        playerDrawSize,
        playerDrawSize
      );
      ctx.globalAlpha = img.alpha * 0.24;
      drawSpriteAsset(ctx, ghostAsset, img.x, img.y - 2, playerDrawSize, playerDrawSize, {
        flipX: shouldFlipSpriteX(img.angle),
        flash: true,
      });
    } else {
      ctx.translate(img.x, img.y);
      ctx.rotate(img.angle);
      ctx.fillStyle = '#38bdf8';
      drawPolygon(ctx, 0, 0, player.radius, 6, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  const isDashing = player.dashTimer > 0;
  const activeW = player.weapons[player.activeWeaponIndex] ?? player.weapons[0];
  const weaponAccent = WEAPON_CATALOG[activeW.id].accent;

  drawContactShadow(
    ctx,
    player.x + 2,
    player.y + player.radius * 0.85,
    player.radius * 0.98,
    player.radius * 0.44,
    isDashing ? 0.2 : 0.48
  );

  // Luminous dash ribbon trail across afterimages
  if (isDashing && player.afterimages.length > 0) {
    ctx.save();
    ctx.strokeStyle = COLORS.PLAYER_SHIELD;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(player.afterimages[0].x, player.afterimages[0].y);
    for (let i = 1; i < player.afterimages.length; i++) {
      ctx.lineTo(player.afterimages[i].x, player.afterimages[i].y);
    }
    ctx.lineTo(player.x, player.y);
    ctx.stroke();
    ctx.restore();
  }

  // Faint aim laser guide from barrel toward reticle while playing
  if (showReticle && !isDashing) {
    const startX = player.x + Math.cos(player.aimAngle) * (player.radius + 16);
    const startY = player.y + Math.sin(player.aimAngle) * (player.radius + 16);
    ctx.save();
    ctx.strokeStyle = weaponAccent;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(mouseWorldX, mouseWorldY);
    ctx.stroke();
    ctx.restore();
  }

  const blinkSkip = !isDashing && player.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Subtle floor aura & dash cooldown arc
  ctx.fillStyle = isDashing ? 'rgba(125, 211, 252, 0.24)' : 'rgba(56, 189, 248, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, player.radius + (isDashing ? 11 : 6), 0, Math.PI * 2);
  ctx.fill();

  const readyRatio =
    player.dashCooldown <= 0 ? 1 : 1 - player.dashCooldown / player.dashMaxCooldown;
  if (readyRatio < 1) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * readyRatio);
    ctx.stroke();
  }

  // Empowered weapon golden Balatro-foil halo & orbiting diamond sparkles behind hunter
  if (activeW.empoweredShots > 0) {
    const glow = 0.28 + Math.sin(time * 11) * 0.14;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#fbbf24';
    ctx.globalAlpha = glow;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 14 + Math.sin(time * 7) * 2.5, 0, Math.PI * 2);
    ctx.fill();
    for (let s = 0; s < 4; s++) {
      const ang = time * 4.2 + (s * Math.PI) / 2;
      const sx = Math.cos(ang) * (player.radius + 16);
      const sy = Math.sin(ang) * (player.radius + 12);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = s % 2 === 0 ? '#fef08a' : computePolychromeHue(time, s);
      drawPolygon(ctx, sx, sy, 4.2, 4, ang * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (!blinkSkip) {
    const weaponBehind = Math.sin(player.aimAngle) < -0.55;
    if (weaponBehind) {
      drawPlayerHeldWeapon(
        ctx,
        player,
        activeW.id,
        weaponAccent,
        activeW.empoweredShots,
        flipPlayerX,
        time
      );
    }

    // Upright pixel-crisp Hunter sprite with lively Isaac-style squash & stretch
    const idleBob = isMoving
      ? -Math.abs(Math.sin(player.walkPhase * 1.15)) * 3.8
      : Math.sin(time * 4.5) * 1.6;
    const walkSquash = isMoving ? Math.sin(player.walkPhase * 2.3) * 0.08 : Math.sin(time * 4.5) * 0.035;
    const recoilSquash = player.muzzleFlash > 0 ? 0.09 : 0;
    const hitJolt = player.hitFlash > 0 ? 0.14 : 0;
    ctx.save();
    if (isDashing) {
      const lean = player.dashDirX >= 0 ? 0.24 : -0.24;
      ctx.rotate(lean);
      ctx.scale(1.22, 0.82);
    } else {
      ctx.scale(
        1 + walkSquash + recoilSquash + hitJolt,
        1 - walkSquash - recoilSquash * 0.85 - hitJolt * 0.7
      );
    }
    if (playerSprite) {
      const pSkin = getPlayerSkinDef(playerSkin);
      const renderedSprite =
        playerSkin !== 'classic' && player.hitFlash <= 0
          ? getFilteredSpriteFrameAsset('player', walkFrame, pSkin.bodyFilter) ?? playerSprite
          : playerSprite;
      drawSpriteAsset(ctx, renderedSprite, 0, idleBob - 3, playerDrawSize, playerDrawSize, {
        flipX: flipPlayerX,
        flash: player.hitFlash > 0,
      });
      if (player.hitFlash <= 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = activeW.empoweredShots > 0 ? 0.44 : 0.24;
        const eSize = playerDrawSize * 1.06;
        if (flipPlayerX) ctx.scale(-1, 1);
        ctx.drawImage(renderedSprite.emissive, -eSize * 0.5, idleBob - 3 - eSize * 0.5, eSize, eSize);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#0c4a6e';
      ctx.strokeStyle = player.hitFlash > 0 ? '#ffffff' : COLORS.PLAYER;
      ctx.lineWidth = 2.4;
      drawPolygon(ctx, 0, 0, player.radius, 6, 0);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    if (!weaponBehind) {
      drawPlayerHeldWeapon(
        ctx,
        player,
        activeW.id,
        weaponAccent,
        activeW.empoweredShots,
        flipPlayerX,
        time
      );
    }
  }

  // Subtle orbiting diegetic relic sigil carried by the hunter
  drawCarriedRelicOrbit(ctx, player.offhandRelic, player.radius, time);

  // Dash kinetic bow-shock & slipstream chevrons
  drawDashSlipstreamShader(ctx, player);

  // Upgraded holographic hexagonal Fresnel energy shield shader
  drawEnergyShieldShader(ctx, player, time, visualQuality);

  // Upgraded Aegis Core active invulnerability dome shader
  drawAegisCoreShader(ctx, player, time, visualQuality);

  // Golden Immortality Totem solar pillar & octagonal seal shader
  drawTotemReviveShader(ctx, player, time);

  // Violet room-wide jagged electromagnetic EMP pulse shader
  drawEmpWaveShader(ctx, player, time);

  ctx.restore();

  // Subtle horizontal reload progress bar over the player with active-reload sweet-spot window
  if (player.reloadDuration > 0 && player.reloadTimer > 0) {
    const progress = Math.max(0, Math.min(1, 1 - player.reloadTimer / Math.max(0.01, player.reloadDuration)));
    const barW = 42;
    const barH = 5;
    const bx = player.x - barW / 2;
    const by = player.y - player.radius - 22;
    const ws = Math.max(0, Math.min(1, player.reloadWindowStart));
    const we = Math.max(ws, Math.min(1, player.reloadWindowEnd));

    ctx.save();
    ctx.fillStyle = 'rgba(9, 11, 16, 0.86)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);

    // Active reload sweet-spot window highlight
    if (!player.activeReloadLocked) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.fillRect(bx + ws * barW, by, (we - ws) * barW, barH);
    }

    ctx.fillStyle = weaponAccent;
    ctx.fillRect(bx, by, progress * barW, barH);

    // Moving cursor needle
    const needleX = bx + progress * barW;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(needleX - 1, by - 2, 2, barH + 4);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = player.activeReloadLocked ? '#fb7185' : '#fde68a';
    ctx.font = '700 10px "Pixelify Sans", monospace';
    ctx.fillText(
      player.activeReloadLocked ? getStrings(language).hud.reloadLabel : '[R]',
      player.x,
      by - 2
    );
    ctx.restore();
  }
}

function drawCombatZones(
  ctx: CanvasRenderingContext2D,
  zones: CombatZoneEffect[],
  time: number
): void {
  if (zones.length === 0) return;
  ctx.save();

  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];

    if (z.kind === 'void_shrink') {
      const w = z.w ?? 0;
      const h = z.h ?? 0;
      if (w <= 0 || h <= 0) continue;
      if (z.armDelay > 0) {
        const pulse = 0.25 + Math.abs(Math.sin(time * 9)) * 0.35;
        ctx.fillStyle = `rgba(232, 121, 249, ${pulse * 0.35})`;
        ctx.fillRect(z.x, z.y, w, h);
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(z.x + 1, z.y + 1, w - 2, h - 2);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(30, 8, 56, 0.72)';
        ctx.fillRect(z.x, z.y, w, h);
        ctx.strokeStyle = '#e879f9';
        ctx.globalAlpha = 0.8 + Math.sin(time * 6) * 0.2;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(z.x + 1, z.y + 1, w - 2, h - 2);
        ctx.globalAlpha = 1;
      }
      continue;
    }

    if (z.kind === 'water_wave') {
      const w = z.w ?? 34;
      const h = z.h ?? 34;
      const gaps = z.gapCenters ?? [];
      const halfGap = (z.gapWidth ?? 116) * 0.5;
      const segments: Array<{ x: number; y: number; w: number; h: number }> = [];

      if (z.orientation === 'vertical') {
        const sortedGaps = getSortedGapsFast(gaps);
        let cursor = z.y;
        const end = z.y + h;
        for (let g = 0; g < sortedGaps.length; g++) {
          const gStart = Math.max(z.y, sortedGaps[g] - halfGap);
          const gEnd = Math.min(end, sortedGaps[g] + halfGap);
          if (gStart > cursor) {
            segments.push({ x: z.x, y: cursor, w, h: gStart - cursor });
          }
          cursor = Math.max(cursor, gEnd);
        }
        if (end > cursor) {
          segments.push({ x: z.x, y: cursor, w, h: end - cursor });
        }
      } else {
        const sortedGaps = getSortedGapsFast(gaps);
        let cursor = z.x;
        const end = z.x + w;
        for (let g = 0; g < sortedGaps.length; g++) {
          const gStart = Math.max(z.x, sortedGaps[g] - halfGap);
          const gEnd = Math.min(end, sortedGaps[g] + halfGap);
          if (gStart > cursor) {
            segments.push({ x: cursor, y: z.y, w: gStart - cursor, h });
          }
          cursor = Math.max(cursor, gEnd);
        }
        if (end > cursor) {
          segments.push({ x: cursor, y: z.y, w: end - cursor, h });
        }
      }

      if (z.armDelay > 0) {
        const warnAlpha = 0.28 + Math.abs(Math.sin(time * 12)) * 0.42;
        for (let s = 0; s < segments.length; s++) {
          const seg = segments[s];
          ctx.fillStyle = `rgba(6, 182, 212, ${warnAlpha * 0.38})`;
          ctx.fillRect(seg.x, seg.y, seg.w, seg.h);
          ctx.strokeStyle = '#67e8f9';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(seg.x, seg.y, seg.w, seg.h);
          ctx.setLineDash([]);
        }
      } else {
        for (let s = 0; s < segments.length; s++) {
          const seg = segments[s];
          ctx.fillStyle = 'rgba(6, 182, 212, 0.36)';
          ctx.fillRect(seg.x - 4, seg.y - 4, seg.w + 8, seg.h + 8);
          ctx.fillStyle = 'rgba(34, 211, 238, 0.72)';
          ctx.fillRect(seg.x, seg.y, seg.w, seg.h);
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.strokeRect(seg.x, seg.y, seg.w, seg.h);
        }
      }
      continue;
    }

    if (z.kind === 'electric_trail') {
      const fade = Math.min(1, z.timer / Math.max(0.01, z.maxTimer));
      ctx.globalAlpha = fade * (z.armDelay > 0 ? 0.35 : 0.75);
      ctx.fillStyle = z.armDelay > 0 ? 'rgba(34, 211, 238, 0.16)' : 'rgba(6, 182, 212, 0.34)';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius * (0.68 + Math.sin(time * 16 + z.x) * 0.14), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }

    if (z.kind === 'mortar_strike' || z.kind === 'explosive_elite' || z.kind === 'ember_nova') {
      if (z.armDelay > 0) {
        const totalArm = Math.max(0.1, z.maxTimer - 0.2);
        const progress = Math.min(1, Math.max(0, 1 - z.armDelay / totalArm));
        ctx.fillStyle =
          z.kind === 'ember_nova'
            ? 'rgba(251, 191, 36, 0.2)'
            : z.kind === 'explosive_elite'
              ? 'rgba(249, 115, 22, 0.18)'
              : 'rgba(251, 146, 60, 0.18)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = z.color;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle =
          z.kind === 'ember_nova'
            ? 'rgba(249, 115, 22, 0.36)'
            : z.kind === 'explosive_elite'
              ? 'rgba(249, 115, 22, 0.32)'
              : 'rgba(251, 146, 60, 0.3)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * progress, 0, Math.PI * 2);
        ctx.fill();

        if (z.kind === 'mortar_strike' && z.w !== undefined && z.h !== undefined) {
          const shellX = z.w + (z.x - z.w) * progress;
          const shellY = z.h + (z.y - z.h) * progress - Math.sin(progress * Math.PI) * 110;
          ctx.fillStyle = '#fff7ed';
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(shellX, shellY, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        const alpha = Math.max(0, z.timer / 0.25);
        ctx.fillStyle = `rgba(251, 146, 60, ${alpha * 0.55})`;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      continue;
    }

    if (z.kind === 'vortex_pull') {
      const spin = time * 4.5;
      ctx.strokeStyle = COLORS.DEVORADOR;
      for (let r = 0; r < 3; r++) {
        const phase = ((time * 1.8 + r / 3) % 1);
        const rad = z.radius * (1 - phase * 0.72);
        ctx.globalAlpha = 0.45 * (1 - Math.abs(phase - 0.5));
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(z.x, z.y, rad, spin + r, spin + r + Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      continue;
    }

    if (z.kind === 'magma_pool') {
      if (z.armDelay > 0) {
        const progress = Math.min(1, Math.max(0, 1 - z.armDelay / 0.85));
        ctx.fillStyle = 'rgba(234, 88, 12, 0.16)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * progress, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const fade = Math.min(1, z.timer / 0.5);
        const pulse = 0.85 + Math.sin(time * 9 + z.x) * 0.15;
        ctx.globalAlpha = fade;
        ctx.fillStyle = 'rgba(154, 52, 18, 0.65)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * 0.72 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      continue;
    }

    if (z.kind === 'magma_lane') {
      const w = z.w ?? 0;
      const h = z.h ?? 0;
      if (w <= 0 || h <= 0) continue;
      if (z.armDelay > 0) {
        const pulse = 0.25 + Math.abs(Math.sin(time * 11)) * 0.4;
        ctx.fillStyle = `rgba(249, 115, 22, ${pulse * 0.34})`;
        ctx.fillRect(z.x, z.y, w, h);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([10, 7]);
        ctx.strokeRect(z.x + 1, z.y + 1, w - 2, h - 2);
        ctx.setLineDash([]);
      } else {
        const fade = Math.min(1, z.timer / 0.45);
        ctx.globalAlpha = fade;
        ctx.fillStyle = 'rgba(154, 52, 18, 0.62)';
        ctx.fillRect(z.x, z.y, w, h);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.56)';
        ctx.fillRect(z.x + 6, z.y + 6, Math.max(0, w - 12), Math.max(0, h - 12));
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.strokeRect(z.x + 1, z.y + 1, w - 2, h - 2);
        ctx.globalAlpha = 1;
      }
      continue;
    }

    if (z.kind === 'seismic_ring') {
      const band = z.h ?? 38;
      if (z.armDelay > 0) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.save();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.48)';
        ctx.lineWidth = band;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      continue;
    }

    if (z.kind === 'frost_zone') {
      const fade = z.armDelay > 0 ? 1 : Math.min(1, z.timer / 0.5);
      ctx.save();
      ctx.globalAlpha = fade;
      if (z.armDelay > 0) {
        const progress = Math.min(1, Math.max(0, 1 - z.armDelay / 0.8));
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.2)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius * progress, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(14, 116, 144, 0.28)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        // Hexagonal frost crystal lattice
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.36)';
        ctx.lineWidth = 1.4;
        for (let k = 0; k < 3; k++) {
          const ang = time * 0.18 + (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(z.x - Math.cos(ang) * (z.radius * 0.65), z.y - Math.sin(ang) * (z.radius * 0.65));
          ctx.lineTo(z.x + Math.cos(ang) * (z.radius * 0.65), z.y + Math.sin(ang) * (z.radius * 0.65));
          ctx.stroke();
        }
      }
      ctx.restore();
      continue;
    }

    if (z.kind === 'star_fall') {
      ctx.save();
      if (z.armDelay > 0) {
        const progress = Math.min(1, Math.max(0, 1 - z.armDelay / 0.95));
        ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.8;
        drawPolygon(ctx, z.x, z.y, 12 + progress * (z.radius - 16), 4, time * 2);
        ctx.stroke();
      } else {
        const alpha = Math.max(0, z.timer / 0.3);
        ctx.fillStyle = `rgba(224, 242, 254, ${alpha * 0.55})`;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

    if (z.kind === 'prism_beam') {
      const ang = z.vx ?? 0;
      const len = z.w ?? 540;
      const halfW = z.h ?? 10;
      const ex = z.x + Math.cos(ang) * len;
      const ey = z.y + Math.sin(ang) * len;
      ctx.save();
      if (z.armDelay > 0) {
        const pulse = 0.35 + Math.abs(Math.sin(time * 12)) * 0.45;
        ctx.strokeStyle = '#fde68a';
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const fade = Math.min(1, z.timer / 0.35);
        ctx.globalAlpha = fade;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = halfW * 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = halfW * 0.9;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.strokeStyle = '#fef9c3';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }

    if (z.kind === 'boss_portal_rift') {
      const spin = time * 2.4;
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.globalAlpha = z.armDelay > 0 ? 0.45 : 0.9;
      ctx.strokeStyle = COLORS.NAMELESS;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, spin, spin + Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * 0.62, -spin, -spin + Math.PI * 1.4);
      ctx.stroke();
      ctx.fillStyle = 'rgba(232, 121, 249, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawFloorExitPortal(
  ctx: CanvasRenderingContext2D,
  portal: FloorExitPortal | null,
  player: PlayerEntity,
  time: number,
  lang: Language,
  interactCode: string = DEFAULT_KEYBINDS.interact
): void {
  if (!portal) return;
  const { x, y, radius, active, targetFloor } = portal;
  const strings = getStrings(lang);

  ctx.save();
  ctx.translate(x, y);

  if (!active) {
    const prog = Math.max(0, 1 - portal.spawnDelay / 0.75);
    ctx.strokeStyle = '#38bdf8';
    ctx.globalAlpha = 0.35 + prog * 0.55;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.4 + prog * 0.65), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const pulse = 1 + Math.sin(time * 4.5 + portal.pulse) * 0.08;
  drawContactShadow(ctx, 0, 8, radius * 1.25, radius * 0.62, 0.5);

  // Outer dimensional halo
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.55 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Multi-layer spinning vortex & orbiting rune pips
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 3;
  drawPolygon(ctx, 0, 0, radius * 1.08, 8, time * 0.9);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  drawPolygon(ctx, 0, 0, radius * 0.76, 4, -time * 1.6);
  ctx.stroke();

  ctx.strokeStyle = '#e0f2fe';
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, 0, 0, radius * 0.52, 6, time * 2.4);
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (let r = 0; r < 4; r++) {
    const a = time * 1.8 + (r * Math.PI) / 2;
    const rx = Math.cos(a) * radius * 1.24;
    const ry = Math.sin(a) * radius * 1.24;
    ctx.fillStyle = r % 2 === 0 ? '#67e8f9' : '#fde047';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(14, 165, 233, 0.5)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
  ctx.fill();

  const near = dist(player.x, player.y, x, y) <= radius + player.radius + 22;
  const keyLabel = formatKeyCode(interactCode, lang);
  ctx.textAlign = 'center';
  const portalFont = '700 11px "Pixelify Sans", monospace';
  ctx.font = portalFont;
  const label = near
    ? strings.feedback.floorPortalPrompt
        .replace('{key}', keyLabel)
        .replace('{floor}', String(targetFloor))
    : `[${keyLabel}]`;
  const tw = getCachedTextWidth(ctx, label, portalFont);
  ctx.fillStyle = 'rgba(9, 11, 16, 0.88)';
  ctx.fillRect(-tw / 2 - 8, radius + 12, tw + 16, 20);
  ctx.strokeStyle = near ? '#fbbf24' : '#38bdf8';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-tw / 2 - 8, radius + 12, tw + 16, 20);
  ctx.fillStyle = near ? '#fde68a' : '#e0f2fe';
  ctx.fillText(label, 0, radius + 26);

  ctx.restore();
}

function drawEnemies(
  ctx: CanvasRenderingContext2D,
  enemies: EnemyEntity[],
  time: number,
  lang: Language = 'es',
  monsterSkin: MonsterSkinId = 'classic'
): void {
  const strings = getStrings(lang);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    ctx.save();

    if (!e.dying && e.bossClones && e.bossClones.length > 0) {
      const namelessSpec = getSpriteSpec('nameless');
      const cloneFrame = getAnimationFrameIndex(time + 0.3, namelessSpec.fps, namelessSpec.frameCount);
      const cloneSprite = getSpriteFrameAsset('nameless', cloneFrame);
      for (let c = 0; c < e.bossClones.length; c++) {
        const clone = e.bossClones[c];
        const glitchJitter = Math.sin(time * 28 + c * 4.1) > 0.72 ? (c % 2 === 0 ? 4 : -4) : 0;
        const cloneDraw = clone.radius * 2.55;
        ctx.save();
        ctx.translate(clone.x, clone.y);
        ctx.globalAlpha = 0.54 + Math.sin(time * 12 + c) * 0.14;
        if (cloneSprite) {
          drawSpriteAsset(ctx, cloneSprite, glitchJitter, 0, cloneDraw, cloneDraw, {
            flipX: shouldFlipSpriteX(clone.angle),
            flash: clone.hitFlash > 0,
          });
          // Holographic magenta glitch scan-bars across fake Nameless clones
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = '#e879f9';
          ctx.globalAlpha = 0.28;
          ctx.fillRect(-clone.radius * 0.9, -clone.radius * 0.35 + (time * 40 + c * 17) % (clone.radius * 0.9), clone.radius * 1.8, 3);
          ctx.strokeStyle = COLORS.NAMELESS;
          ctx.lineWidth = 1.6;
          drawPolygon(ctx, 0, 0, clone.radius + 6, 4, -time * 1.9 + c);
          ctx.stroke();
        } else {
          ctx.fillStyle = clone.hitFlash > 0 ? '#ffffff' : 'rgba(59, 7, 100, 0.65)';
          ctx.strokeStyle = clone.hitFlash > 0 ? '#ffffff' : COLORS.NAMELESS;
          ctx.lineWidth = 2.4;
          drawPolygon(ctx, 0, 0, clone.radius, 6, clone.angle);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (!e.dying && e.telegraphTimer > 0) {
      const progress = 1 - e.telegraphTimer / Math.max(0.01, e.telegraphDuration);
      if (e.kind === 'sniper') {
        const len = 1100;
        ctx.save();
        ctx.strokeStyle = progress > 0.72 ? '#f8fafc' : COLORS.SNIPER;
        ctx.globalAlpha = 0.35 + progress * 0.6;
        ctx.lineWidth = 1.5 + progress * 2.2;
        ctx.setLineDash(progress > 0.72 ? [] : [8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.aimAngle) * len, e.y + Math.sin(e.aimAngle) * len);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'shotgunner') {
        ctx.save();
        ctx.strokeStyle = COLORS.SHOTGUNNER;
        ctx.globalAlpha = 0.28 + progress * 0.45;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        for (let s = -1; s <= 1; s++) {
          const ang = e.aimAngle + s * 0.28;
          ctx.moveTo(e.x + Math.cos(ang) * e.radius, e.y + Math.sin(ang) * e.radius);
          ctx.lineTo(e.x + Math.cos(ang) * 140, e.y + Math.sin(ang) * 140);
        }
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'orbiter') {
        ctx.save();
        ctx.strokeStyle = COLORS.ORBITER;
        ctx.globalAlpha = 0.25 + progress * 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 10 + (1 - progress) * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'boss' && e.bossPattern === 'charge') {
        if (e.bossId === 'crucible') {
          ctx.save();
          ctx.strokeStyle = COLORS.CRUCIBLE;
          ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
          ctx.globalAlpha = 0.45 + progress * 0.5;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + 26 + progress * 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (e.bossId === 'cryo_seraph') {
          ctx.save();
          ctx.strokeStyle = COLORS.SERAFIN;
          ctx.globalAlpha = 0.4 + progress * 0.5;
          ctx.lineWidth = 2.6;
          drawPolygon(ctx, e.x, e.y, e.radius + 22 + progress * 18, 6, -time * 1.4);
          ctx.stroke();
          ctx.restore();
        } else {
          const len = 950;
          ctx.save();
          ctx.strokeStyle = COLORS.BOSS_ACCENT;
          ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
          ctx.translate(e.x, e.y);
          ctx.rotate(e.aimAngle);
          ctx.fillRect(0, -e.radius * 0.72, len, e.radius * 1.44);
          ctx.globalAlpha = 0.45 + progress * 0.5;
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(0, -e.radius * 0.72);
          ctx.lineTo(len, -e.radius * 0.72);
          ctx.moveTo(0, e.radius * 0.72);
          ctx.lineTo(len, e.radius * 0.72);
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.kind === 'boss' && e.bossPattern === 'summon') {
        ctx.save();
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.4 + progress * 0.5;
        if (e.bossId === 'ibera_lord') {
          const wt = WORLD.WALL_THICKNESS;
          const sy = Math.max(wt + 24, Math.min(WORLD.ROOM_HEIGHT - wt - 24, e.y + 40));
          ctx.strokeStyle = COLORS.CHISPA;
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          const sides = [-1, 1];
          for (let s = 0; s < sides.length; s++) {
            const sx = Math.max(wt + 24, Math.min(WORLD.ROOM_WIDTH - wt - 24, e.x + sides[s] * 95));
            ctx.beginPath();
            ctx.arc(sx, sy, 22 * (1 - progress * 0.36), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(sx - 10, sy);
            ctx.lineTo(sx + 10, sy);
            ctx.moveTo(sx, sy - 10);
            ctx.lineTo(sx, sy + 10);
            ctx.stroke();
          }
        } else if (e.bossId === 'nameless') {
          const phase = e.bossPhase ?? 1;
          const targetClones = phase >= 4 ? 3 : phase >= 3 ? 2 : 1;
          const existing = e.bossClones ? e.bossClones.length : 0;
          ctx.strokeStyle = COLORS.NAMELESS;
          ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
          if (existing < targetClones) {
            for (let idx = existing + 1; idx <= targetClones; idx++) {
              const ang = (idx / (targetClones + 1)) * Math.PI * 2 + e.angle;
              const sx = WORLD.ROOM_WIDTH * 0.5 + Math.cos(ang) * 190;
              const sy = WORLD.ROOM_HEIGHT * 0.5 + Math.sin(ang) * 125;
              ctx.setLineDash([7, 6]);
              ctx.beginPath();
              ctx.moveTo(e.x, e.y);
              ctx.lineTo(sx, sy);
              ctx.stroke();
              ctx.setLineDash([]);
              const rad = 32 * (1 - progress * 0.34);
              ctx.beginPath();
              ctx.arc(sx, sy, rad, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          } else {
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.radius + 14 + (1 - progress) * 20, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (e.bossId === 'crucible') {
          ctx.strokeStyle = COLORS.BRASA;
          ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
          for (const side of [-1, 1]) {
            const sx = Math.max(70, Math.min(WORLD.ROOM_WIDTH - 70, e.x + side * 110));
            const sy = Math.max(70, Math.min(WORLD.ROOM_HEIGHT - 70, e.y + 44));
            ctx.beginPath();
            ctx.arc(sx, sy, 22 * (1 - progress * 0.35), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (e.bossId === 'cryo_seraph') {
          ctx.strokeStyle = COLORS.PRISMA;
          ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
          for (const side of [-1, 1]) {
            const sx = Math.max(70, Math.min(WORLD.ROOM_WIDTH - 70, e.x + side * 120));
            const sy = Math.max(70, Math.min(WORLD.ROOM_HEIGHT - 70, e.y + 52));
            drawPolygon(ctx, sx, sy, 22 * (1 - progress * 0.35), 4, time * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else {
          ctx.strokeStyle = COLORS.RUSHER;
          ctx.beginPath();
          ctx.arc(e.x - 82, e.y + 42, 24 * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.arc(e.x + 82, e.y + 42, 24 * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === 'boss' && e.bossPattern === 'fan_sweep') {
        if (e.bossId === 'crucible') {
          ctx.save();
          ctx.strokeStyle = COLORS.FORJADOR;
          ctx.globalAlpha = 0.4 + progress * 0.5;
          ctx.lineWidth = 2.6;
          ctx.setLineDash([9, 6]);
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + 16 + progress * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        } else if (e.bossId === 'cryo_seraph') {
          ctx.save();
          ctx.strokeStyle = COLORS.PRISMA;
          ctx.globalAlpha = 0.45 + progress * 0.5;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([10, 6]);
          const bCount = (e.bossPhase ?? 1) >= 5 ? 4 : (e.bossPhase ?? 1) >= 3 ? 3 : 2;
          for (let b = 0; b < bCount; b++) {
            const ang = e.aimAngle + (b * Math.PI * 2) / bCount;
            ctx.beginPath();
            ctx.moveTo(e.x, e.y);
            ctx.lineTo(e.x + Math.cos(ang) * 280, e.y + Math.sin(ang) * 280);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          ctx.restore();
        } else if (e.bossId === 'nameless') {
          const tx = e.telegraphTargetX ?? e.x;
          const ty = e.telegraphTargetY ?? e.y;
          ctx.save();
          ctx.strokeStyle = '#e879f9';
          ctx.globalAlpha = 0.4 + progress * 0.5;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([9, 7]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
          ctx.strokeStyle = COLORS.NAMELESS;
          ctx.beginPath();
          ctx.arc(tx, ty, 38 * (1 - progress * 0.35), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(tx, ty, 12 + progress * 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          const sweep = 1.3;
          const len = 900;
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(e.aimAngle);
          ctx.fillStyle = 'rgba(244, 63, 94, 0.1)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(-sweep / 2) * len, Math.sin(-sweep / 2) * len);
          ctx.arc(0, 0, len, -sweep / 2, sweep / 2);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = COLORS.BOSS_ACCENT;
          ctx.globalAlpha = 0.35 + progress * 0.45;
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.moveTo(Math.cos(-sweep / 2) * len, Math.sin(-sweep / 2) * len);
          ctx.arc(0, 0, len, -sweep / 2, sweep / 2);
          ctx.moveTo(Math.cos(sweep / 2) * len, Math.sin(sweep / 2) * len);
          ctx.lineTo(0, 0);
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.kind === 'predictor') {
        const len = 420;
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.aimAngle);
        ctx.strokeStyle = COLORS.PREDICTOR;
        ctx.globalAlpha = 0.25 + progress * 0.45;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.7 + progress * 0.3;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(len - 12, 0);
        ctx.lineTo(len + 12, 0);
        ctx.moveTo(len, -12);
        ctx.lineTo(len, 12);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'chispa') {
        ctx.save();
        ctx.strokeStyle = COLORS.CHISPA;
        ctx.globalAlpha = 0.4 + progress * 0.55;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.aimAngle) * 210, e.y + Math.sin(e.aimAngle) * 210);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'artillero' && e.telegraphTargetX !== undefined && e.telegraphTargetY !== undefined) {
        ctx.save();
        ctx.strokeStyle = COLORS.ARTILLERO;
        ctx.globalAlpha = 0.38 + progress * 0.5;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.telegraphTargetX, e.telegraphTargetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(e.telegraphTargetX, e.telegraphTargetY, 28 * (1 - progress * 0.35), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'blindado') {
        ctx.save();
        ctx.strokeStyle = '#fbbf24';
        ctx.globalAlpha = 0.4 + progress * 0.5;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 14, e.aimAngle - 0.55, e.aimAngle + 0.55);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'sombra' && e.telegraphTargetX !== undefined && e.telegraphTargetY !== undefined) {
        ctx.save();
        ctx.strokeStyle = COLORS.SOMBRA;
        ctx.globalAlpha = 0.45 + progress * 0.5;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.telegraphTargetX, e.telegraphTargetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(e.telegraphTargetX, e.telegraphTargetY, e.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'devorador') {
        ctx.save();
        ctx.strokeStyle = COLORS.DEVORADOR;
        ctx.globalAlpha = 0.4 + progress * 0.5;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 16 + (1 - progress) * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (
        e.kind === 'forjador' &&
        e.telegraphTargetX !== undefined &&
        e.telegraphTargetY !== undefined
      ) {
        ctx.save();
        ctx.strokeStyle = COLORS.FORJADOR;
        ctx.fillStyle = 'rgba(234, 88, 12, 0.16)';
        ctx.globalAlpha = 0.4 + progress * 0.5;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(e.telegraphTargetX, e.telegraphTargetY, 68 * (0.45 + progress * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'piroclasto') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(e.aimAngle);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
        ctx.strokeStyle = COLORS.PIROCLASTO;
        ctx.globalAlpha = 0.35 + progress * 0.55;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 185, -0.31, 0.31);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'glaciar') {
        ctx.save();
        ctx.strokeStyle = COLORS.GLACIAR;
        ctx.globalAlpha = 0.4 + progress * 0.5;
        ctx.lineWidth = 2;
        if (e.bossPatternStep % 2 === 1) {
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.aimAngle) * 380, e.y + Math.sin(e.aimAngle) * 380);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + 10 + progress * 12, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === 'prisma' || e.kind === 'serafin') {
        ctx.save();
        ctx.strokeStyle = e.kind === 'prisma' ? COLORS.PRISMA : COLORS.SERAFIN;
        ctx.globalAlpha = 0.35 + progress * 0.5;
        ctx.lineWidth = 2;
        drawPolygon(ctx, e.x, e.y, e.radius + 10, 4, time * 2.2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'eco') {
        ctx.save();
        ctx.strokeStyle = COLORS.ECO;
        ctx.globalAlpha = 0.35 + progress * 0.5;
        ctx.lineWidth = 2;
        drawPolygon(ctx, e.x, e.y, e.radius + 10, 3, e.aimAngle);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'hex_caster') {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.strokeStyle = COLORS.HEX_CASTER;
        ctx.globalAlpha = 0.2 + progress * 0.5;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        for (let l = 0; l < 3; l++) {
          const rad = e.radius + 12 + l * 22 + Math.sin(time * 6 + l) * 3;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.save();
        ctx.rotate(time * 2);
        for (let s = 0; s < 6; s++) {
          const ang = (s / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (e.radius + 6), Math.sin(ang) * (e.radius + 6));
          ctx.lineTo(Math.cos(ang) * (e.radius + 24), Math.sin(ang) * (e.radius + 24));
          ctx.stroke();
        }
        ctx.restore();
        ctx.restore();
      }
    }

    if (e.dying) {
      const t = Math.min(1, e.deathTimer / e.deathDuration);
      ctx.globalAlpha = 1 - t;
      ctx.translate(e.x, e.y);
      ctx.scale(1 + t * 0.35, 1 + t * 0.35);
      ctx.translate(-e.x, -e.y);
    }

    const flash = e.hitFlash > 0;
    if (!e.dying) {
      drawContactShadow(
        ctx,
        e.x + 2,
        e.y + e.radius * 0.74,
        e.radius * 0.96,
        e.radius * 0.46,
        e.kind === 'boss' ? 0.54 : 0.42
      );
    }
    drawEnemyBody(ctx, e, time, flash, monsterSkin);
    ctx.restore();

    if (!e.dying && e.kind !== 'boss' && (e.cryoSlowTimer ?? 0) > 0) {
      ctx.save();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.62 + Math.sin(time * 9 + e.id) * 0.16;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (!e.dying && e.eliteModifier) {
      const modColor =
        e.eliteModifier === 'swift'
          ? '#22d3ee'
          : e.eliteModifier === 'armored'
            ? '#94a3b8'
            : '#f97316';
      ctx.save();
      ctx.strokeStyle = modColor;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55 + Math.sin(time * 7) * 0.22;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();

      const modLabel = strings.elites[e.eliteModifier];
      const modFont = '700 10px "Pixelify Sans", monospace';
      ctx.font = modFont;
      ctx.textAlign = 'center';
      const tw = getCachedTextWidth(ctx, modLabel, modFont);
      const ly = e.y - e.radius - 20;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = 'rgba(9, 11, 16, 0.9)';
      ctx.fillRect(e.x - tw / 2 - 4, ly - 9, tw + 8, 12);
      ctx.fillStyle = modColor;
      ctx.fillText(modLabel, e.x, ly);
      ctx.restore();
    }

    if (!e.dying && e.kind !== 'boss' && e.hp < e.maxHp) {
      const bw = Math.max(28, e.radius * 1.9);
      const bh = 4;
      const bx = e.x - bw / 2;
      const by = e.y - e.radius - 12;
      const ratio = Math.max(0, e.hp / e.maxHp);

      ctx.fillStyle = 'rgba(9, 11, 16, 0.85)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#ff2a5f';
      ctx.fillRect(bx, by, bw * ratio, bh);
    }
  }
}

function drawEnemyBody(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  monsterSkin: MonsterSkinId = 'classic'
): void {
  const mSkin = getMonsterSkinDef(monsterSkin);
  if (e.kind !== 'boss') {
    const spec = getSpriteSpec(e.kind);
    const frame = getAnimationFrameIndex(time + e.id * 0.19, spec.fps, spec.frameCount);
    const asset = getSpriteFrameAsset(e.kind, frame);
    const directionalDrone = e.kind === 'rusher' || e.kind === 'chispa';
    const faceAngle = e.kind === 'shieldbearer' || e.kind === 'blindado' ? e.aimAngle : e.angle;
    const flipX = shouldFlipSpriteX(faceAngle);

    let drawScaleMult = 3.15;
    switch (e.kind) {
      case 'orbiter':
        drawScaleMult = 2.85;
        break;
      case 'shieldbearer':
      case 'hex_caster':
      case 'artillero':
      case 'eco':
      case 'chispa':
        drawScaleMult = 3.2;
        break;
      case 'sombra':
        drawScaleMult = 3.0;
        break;
      case 'forjador':
        drawScaleMult = 3.25;
        break;
      case 'piroclasto':
        drawScaleMult = 3.15;
        break;
      case 'brasa':
        drawScaleMult = 3.2;
        break;
      case 'prisma':
        drawScaleMult = 3.1;
        break;
      case 'glaciar':
        drawScaleMult = 3.2;
        break;
      case 'serafin':
        drawScaleMult = 3.3;
        break;
      default:
        drawScaleMult = 3.1;
        break;
    }
    const drawSize = e.radius * drawScaleMult;
    const hoverBob =
      e.kind === 'orbiter' || e.kind === 'hex_caster' || e.kind === 'sombra' || e.kind === 'eco'
        ? Math.sin(time * 4.5 + e.id) * 2.1
        : e.kind === 'rusher' || e.kind === 'chispa'
          ? 0
          : Math.sin(time * 3.8 + e.id) * 0.8;

    ctx.translate(e.x, e.y);

    // Subtle telegraph charge pulse aura behind enemy sprite
    if (e.telegraphTimer > 0 || (e.vortexTimer ?? 0) > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle =
        e.kind === 'sniper' || e.kind === 'hex_caster' || e.kind === 'sombra'
          ? '#e879f9'
          : e.kind === 'devorador'
            ? '#f472b6'
            : e.kind === 'chispa'
              ? '#67e8f9'
              : '#fbbf24';
      ctx.globalAlpha = 0.34 + Math.sin(time * 18) * 0.16;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (e.kind === 'orbiter') {
      ctx.save();
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.65;
      drawPolygon(ctx, 0, hoverBob, e.radius + 3, 4, time * 2.4 + e.id);
      ctx.stroke();
      ctx.restore();
    } else if (e.kind === 'devorador' && (e.vortexTimer ?? 0) > 0) {
      ctx.save();
      ctx.strokeStyle = '#f472b6';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (asset) {
      // Lively Isaac-style breathing, telegraph puff-up, and hit-squash animation
      const breatheSq = Math.sin(time * (4.2 + (e.id % 3) * 0.6) + e.id) * 0.055;
      const puffSq = e.telegraphTimer > 0 ? 0.11 + Math.sin(time * 24) * 0.05 : 0;
      const hitSq = flash ? 0.14 : 0;
      ctx.save();
      ctx.scale(1 + breatheSq + puffSq + hitSq, 1 - breatheSq + puffSq * 0.8 - hitSq * 0.8);
      if (monsterSkin !== 'classic' && !flash) {
        ctx.save();
        ctx.fillStyle = mSkin.auraColor;
        ctx.beginPath();
        ctx.arc(0, hoverBob, e.radius + 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const renderedEnemy =
        monsterSkin !== 'classic' && !flash
          ? getFilteredSpriteFrameAsset(e.kind, frame, mSkin.bodyFilter) ?? asset
          : asset;
      if (directionalDrone) {
        ctx.rotate(e.angle);
        drawSpriteAsset(ctx, renderedEnemy, 0, 0, drawSize, drawSize, {
          flipY: flipX,
          flash,
        });
        if (!flash) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = e.telegraphTimer > 0 ? 0.46 : 0.2;
          const bSize = drawSize * 1.06;
          ctx.scale(1, flipX ? -1 : 1);
          ctx.drawImage(renderedEnemy.emissive, -bSize * 0.5, -bSize * 0.5, bSize, bSize);
          ctx.restore();
        }
      } else {
        drawSpriteAsset(ctx, renderedEnemy, 0, hoverBob, drawSize, drawSize, {
          flipX,
          flash,
        });
        if (!flash) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = e.telegraphTimer > 0 ? 0.46 : e.eliteModifier ? 0.34 : 0.18;
          const bSize = drawSize * 1.06;
          ctx.scale(flipX ? -1 : 1, 1);
          ctx.drawImage(renderedEnemy.emissive, -bSize * 0.5, hoverBob - bSize * 0.5, bSize, bSize);
          ctx.restore();
        }
      }
      ctx.restore();
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8';
      ctx.lineWidth = 2.2;
      drawPolygon(ctx, 0, 0, e.radius, 6, e.angle);
      ctx.fill();
      ctx.stroke();
    }

    // Articulated directional shields & rear flanking weak-point indicator
    if ((e.kind === 'shieldbearer' || e.kind === 'blindado') && e.shieldArc > 0) {
      if (e.kind === 'blindado') {
        const rearAngle = e.aimAngle + Math.PI;
        const wx = Math.cos(rearAngle) * (e.radius * 0.72);
        const wy = Math.sin(rearAngle) * (e.radius * 0.72);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = flash ? '#ffffff' : '#34d399';
        ctx.globalAlpha = 0.45 + Math.sin(time * 9) * 0.2;
        ctx.beginPath();
        ctx.arc(wx, wy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#d1fae5';
        ctx.beginPath();
        ctx.arc(wx, wy, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const start = e.aimAngle - e.shieldArc;
      const end = e.aimAngle + e.shieldArc;
      const shieldRadius = e.kind === 'blindado' ? e.radius + 10 : e.radius + 9;
      ctx.save();
      ctx.strokeStyle = e.kind === 'blindado' ? '#38bdf8' : COLORS.SHIELDBEARER;
      ctx.lineWidth = e.kind === 'blindado' ? 7 : 6;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.68 + Math.sin(time * 8.5) * 0.2;
      ctx.beginPath();
      ctx.arc(0, 0, shieldRadius, start, end);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(0, 0, shieldRadius, start, end);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // Boss sprites combined with phase-driven articulated moving parts
  const bossKey =
    e.bossId === 'ibera_lord' ||
    e.bossId === 'nameless' ||
    e.bossId === 'crucible' ||
    e.bossId === 'cryo_seraph'
      ? e.bossId
      : 'warden';
  const bossSpec = getSpriteSpec(bossKey);
  const bossFrame = getAnimationFrameIndex(time, bossSpec.fps, bossSpec.frameCount);
  const bossSprite = getSpriteFrameAsset(bossKey, bossFrame);
  const bossFlipX = shouldFlipSpriteX(e.aimAngle);
  const phase = e.bossPhase ?? 1;

  ctx.translate(e.x, e.y);

  if (bossKey === 'ibera_lord') {
    const primary = phase >= 3 ? '#fbbf24' : COLORS.IBERA_LORD;
    const secondary = phase >= 2 ? '#67e8f9' : '#2dd4bf';
    const pulse = 1 + Math.sin(time * (4 + phase * 2)) * 0.03;
    const drawSize = e.radius * 2.75;
    const scaleRatio = drawSize / bossSpec.width;
    ctx.scale(pulse, pulse);

    // Voltaic fins flaring around Ibera Lord intensify across phases 1-3
    ctx.save();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.2 + phase * 0.4;
    ctx.globalAlpha = 0.52 + phase * 0.13;
    for (let f = 0; f < 3 + (phase >= 3 ? 3 : 0); f++) {
      const ang = time * (0.9 + phase * 0.35) + (f * Math.PI * 2) / (3 + (phase >= 3 ? 3 : 0));
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * (e.radius * 0.72), Math.sin(ang) * (e.radius * 0.72));
      ctx.lineTo(Math.cos(ang) * (e.radius + 12 + phase * 2), Math.sin(ang) * (e.radius + 12 + phase * 2));
      ctx.stroke();
    }
    ctx.restore();

    if (bossSprite) {
      drawSpriteAsset(ctx, bossSprite, 0, 0, drawSize, drawSize, {
        flipX: bossFlipX,
        flash,
      });
      if (!flash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + Math.sin(time * (4 + phase)) * 0.08;
        const bSize = drawSize * 1.06;
        if (bossFlipX) ctx.scale(-1, 1);
        ctx.drawImage(bossSprite.emissive, -bSize * 0.5, -bSize * 0.5, bSize, bSize);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#042c38';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.6;
      drawPolygon(ctx, 0, 0, e.radius, 6, e.angle);
      ctx.fill();
      ctx.stroke();
    }

    // Articulated spinning hydrothermal turbine blades locked to housing coordinates (±42, +2)
    for (const side of [-1, 1]) {
      const tx = side * 42 * scaleRatio;
      const ty = 2 * scaleRatio;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(time * (4.5 + phase * 2.2) * side);
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 2.6;
      for (let b = 0; b < 3; b++) {
        const ba = (b * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ba) * 10 * scaleRatio, Math.sin(ba) * 10 * scaleRatio);
        ctx.stroke();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (bossKey === 'nameless') {
    const primary = phase >= 4 ? '#f472b6' : COLORS.NAMELESS;
    const secondary = '#c084fc';
    const pulse = 1 + Math.sin(time * (4.5 + phase * 1.4)) * 0.035;
    const drawSize = e.radius * 2.65;
    ctx.scale(pulse, pulse);

    // Phase aura behind monolith
    ctx.save();
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.28 + phase * 0.08;
    ctx.lineWidth = 3;
    drawPolygon(ctx, 0, 0, e.radius + 10, 6, -time * 0.5);
    ctx.stroke();
    ctx.restore();

    if (bossSprite) {
      drawSpriteAsset(ctx, bossSprite, 0, 0, drawSize, drawSize, {
        flipX: bossFlipX,
        flash,
      });
      if (!flash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + Math.sin(time * (4 + phase)) * 0.08;
        const bSize = drawSize * 1.06;
        if (bossFlipX) ctx.scale(-1, 1);
        ctx.drawImage(bossSprite.emissive, -bSize * 0.5, -bSize * 0.5, bSize, bSize);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#18052e';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.8;
      drawPolygon(ctx, 0, 0, e.radius, 3, e.angle);
      ctx.fill();
      ctx.stroke();
    }

    // Tracking void iris inside dimensional eye fissure
    const irisX = Math.cos(e.aimAngle) * 3.2;
    const irisY = Math.sin(e.aimAngle) * 5.2 - 2;
    ctx.fillStyle = flash ? '#ffffff' : primary;
    ctx.beginPath();
    ctx.arc(irisX, irisY, 3.8 + phase * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdf4ff';
    ctx.beginPath();
    ctx.arc(irisX, irisY, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Articulated orbiting diamond runes scaling in count/speed with phase
    const runeCount = phase >= 4 ? 6 : 4;
    for (let s = 0; s < runeCount; s++) {
      const orbAng = time * (1.5 + phase * 0.25) + (s * Math.PI * 2) / runeCount;
      const ox = Math.cos(orbAng) * (e.radius + 14);
      const oy = Math.sin(orbAng) * (e.radius + 14);
      ctx.fillStyle = s % 2 === 0 ? secondary : primary;
      ctx.strokeStyle = '#fdf4ff';
      ctx.lineWidth = 1;
      drawPolygon(ctx, ox, oy, 6.2, 4, orbAng * 1.4);
      ctx.fill();
      ctx.stroke();
    }
  } else if (bossKey === 'crucible') {
    const primary = phase >= 4 ? '#ef4444' : COLORS.CRUCIBLE;
    const secondary = '#fb923c';
    const pulse = 1 + Math.sin(time * (4.2 + phase * 1.4)) * 0.03;
    const drawSize = e.radius * 2.7;
    const plateSlide = Math.min(14, (phase - 1) * 4.5);
    ctx.scale(pulse, pulse);

    // Furnace heat ring behind boss scaling with phase
    ctx.save();
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.28 + phase * 0.08;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (bossSprite) {
      drawSpriteAsset(ctx, bossSprite, 0, 0, drawSize, drawSize, {
        flipX: bossFlipX,
        flash,
      });
      if (!flash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + Math.sin(time * (4 + phase)) * 0.08;
        const bSize = drawSize * 1.06;
        if (bossFlipX) ctx.scale(-1, 1);
        ctx.drawImage(bossSprite.emissive, -bSize * 0.5, -bSize * 0.5, bSize, bSize);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#3b1d14';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.8;
      drawPolygon(ctx, 0, 0, e.radius, 8, e.angle);
      ctx.fill();
      ctx.stroke();
    }

    // Articulated blast-gate shoulder plates sliding open as phase rises
    for (const side of [-1, 1]) {
      const ox = side * (e.radius * 0.72 + plateSlide);
      ctx.fillStyle = flash ? '#ffffff' : '#334155';
      ctx.strokeStyle = flash ? '#ffffff' : secondary;
      ctx.lineWidth = 2;
      ctx.fillRect(ox - 8, -18, 16, 36);
      ctx.strokeRect(ox - 8, -18, 16, 36);
      ctx.fillStyle = phase >= 3 ? '#fef08a' : '#fb923c';
      ctx.fillRect(ox - 4, -10, 8, 20);
    }

    // Orbiting slag embers
    const emberCount = phase >= 3 ? 4 : 2;
    for (let s = 0; s < emberCount; s++) {
      const ang = time * (1.6 + phase * 0.25) + (s * Math.PI * 2) / emberCount;
      const ex = Math.cos(ang) * (e.radius + 18);
      const ey = Math.sin(ang) * (e.radius + 18);
      ctx.fillStyle = s % 2 === 0 ? '#fef08a' : secondary;
      ctx.beginPath();
      ctx.arc(ex, ey, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (bossKey === 'cryo_seraph') {
    const primary = phase >= 4 ? '#fde68a' : COLORS.CRYO_SERAPH;
    const secondary = COLORS.PRISMA;
    const pulse = 1 + Math.sin(time * (3.8 + phase * 1.1)) * 0.032;
    const drawSize = e.radius * 2.75;
    ctx.scale(pulse, pulse);

    // Outer & inner counter-rotating prismatic astrolabe rings accelerating per phase
    const speedMult = 0.8 + phase * 0.35;
    ctx.save();
    ctx.strokeStyle = secondary;
    ctx.globalAlpha = 0.36 + phase * 0.09;
    ctx.lineWidth = 2.4;
    drawPolygon(ctx, 0, 0, e.radius + 14 + (phase - 1) * 2.5, 6, time * speedMult);
    ctx.stroke();
    ctx.strokeStyle = '#fde68a';
    ctx.globalAlpha = 0.3 + phase * 0.08;
    ctx.lineWidth = 2;
    drawPolygon(ctx, 0, 0, e.radius + 24 + (phase - 1) * 3, 4, -time * speedMult * 1.25);
    ctx.stroke();
    ctx.restore();

    if (bossSprite) {
      drawSpriteAsset(ctx, bossSprite, 0, 0, drawSize, drawSize, {
        flipX: bossFlipX,
        flash,
      });
      if (!flash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + Math.sin(time * (4 + phase)) * 0.08;
        const bSize = drawSize * 1.06;
        if (bossFlipX) ctx.scale(-1, 1);
        ctx.drawImage(bossSprite.emissive, -bSize * 0.5, -bSize * 0.5, bSize, bSize);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#0c4a6e';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.8;
      drawPolygon(ctx, 0, 0, e.radius, 6, e.angle);
      ctx.fill();
      ctx.stroke();
    }

    // Orbiting prismatic crystal nodes (scaling 4 -> 6 with phase)
    const nodeCount = phase >= 4 ? 6 : 4;
    for (let s = 0; s < nodeCount; s++) {
      const ang = time * (1.2 + phase * 0.25) + (s * Math.PI * 2) / nodeCount;
      const nx = Math.cos(ang) * (e.radius + 18);
      const ny = Math.sin(ang) * (e.radius + 18);
      ctx.fillStyle = s % 2 === 0 ? '#e0f2fe' : '#fde68a';
      drawPolygon(ctx, nx, ny, 5.2, 4, ang * 1.5);
      ctx.fill();
    }
  } else {
    // Warden: obsidian citadel guardian with articulated side cannon pods & enraged plates
    const primary = e.bossEnraged ? '#fbbf24' : COLORS.BOSS;
    const secondary = e.bossEnraged ? '#f43f5e' : '#fbbf24';
    const pulse = 1 + Math.sin(time * (e.bossEnraged ? 10 : 4.5)) * 0.03;
    const drawSize = e.radius * 2.9;
    ctx.scale(pulse, pulse);

    // Enraged glowing armor ring behind sprite so chassis detail stays sharp
    if (e.bossEnraged) {
      const aura = 1 + Math.sin(time * 12) * 0.08;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.globalAlpha = 0.32 + Math.sin(time * 10) * 0.16;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, (e.radius + 22) * aura, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = secondary;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.6;
      drawPolygon(ctx, 0, 0, e.radius + 13, 8, time * 1.1);
      ctx.stroke();
      ctx.restore();
    }

    // Articulated side cannon pods mounted outside shoulder pauldrons, flaring wider when enraged
    const podSpread = e.bossEnraged ? e.radius + 19 : e.radius + 12;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * podSpread, Math.sin(time * 3 + side) * 2.2);
      ctx.rotate(e.bossEnraged ? e.aimAngle : side * 0.1);
      ctx.fillStyle = '#1c1917';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 2.4;
      ctx.fillRect(-8, -7, 19, 14);
      ctx.strokeRect(-8, -7, 19, 14);
      ctx.fillStyle = '#44403c';
      ctx.fillRect(9, -4.5, 6, 9);
      ctx.strokeRect(9, -4.5, 6, 9);
      ctx.fillStyle = flash ? '#ffffff' : secondary;
      ctx.fillRect(11, -2.5, 5, 5);
      ctx.restore();
    }

    if (bossSprite) {
      drawSpriteAsset(ctx, bossSprite, 0, 0, drawSize, drawSize, {
        flipX: bossFlipX,
        flash,
      });
      if (!flash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.28 + Math.sin(time * (4 + phase)) * 0.08;
        const bSize = drawSize * 1.06;
        if (bossFlipX) ctx.scale(-1, 1);
        ctx.drawImage(bossSprite.emissive, -bSize * 0.5, -bSize * 0.5, bSize, bSize);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#260814';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.5;
      drawPolygon(ctx, 0, 0, e.radius, 8, e.angle);
      ctx.fill();
      ctx.stroke();
    }
  }

  if ((e.bossInvulnTimer ?? 0) > 0) {
    ctx.strokeStyle = '#67e8f9';
    ctx.globalAlpha = 0.65 + Math.sin(time * 14) * 0.25;
    ctx.lineWidth = 3.2;
    drawPolygon(ctx, 0, 0, e.radius + 16, 8, -time * 1.8);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/**
 * Renders a centered, auto-scaled animated preview of a single enemy or boss entity for Bestiary cards.
 */
export function renderEnemyPreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  enemy: EnemyEntity,
  time: number,
  accentHex: string
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.5;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(width, height) * 0.48);
  grad.addColorStop(0, `${accentHex}29`);
  grad.addColorStop(1, 'rgba(9, 11, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const extent =
    enemy.kind === 'boss'
      ? enemy.radius + 28
      : enemy.shieldArc > 0
        ? enemy.radius + 15
        : enemy.radius + 10;
  const fitScale = (Math.min(width, height) * 0.42) / Math.max(12, extent);

  ctx.translate(cx, cy);
  ctx.scale(fitScale, fitScale);
  drawEnemyBody(ctx, enemy, time, false);
  ctx.restore();
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: ProjectileEntity[],
  time: number,
  visualQuality: VisualQuality = 'high'
): void {
  if (projectiles.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle ground shadow beneath airborne projectiles
  ctx.fillStyle = 'rgba(2, 4, 10, 0.26)';
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i];
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 7, Math.max(2.2, p.radius * 0.75), Math.max(1.2, p.radius * 0.34), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Per-shot / per-upgrade custom shader halo, floor-bounce illumination & animated overlays
  for (let i = 0; i < projectiles.length; i++) {
    drawProjectilePowerShader(ctx, projectiles[i], time, visualQuality);
  }

  // Additive wake trails
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i];
    const speed = Math.hypot(p.vx, p.vy) || 1;
    const reach = Math.max(6, Math.min(54, speed * 0.062));
    const tx = p.x - (p.vx / speed) * reach;
    const ty = p.y - (p.vy / speed) * reach;
    ctx.strokeStyle = p.isPrismSynergy ? computePolychromeHue(time, p.id * 0.4) : p.color;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = Math.max(1.5, p.radius * 1.65);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i];
    const speed = Math.hypot(p.vx, p.vy) || 1;

    if (p.isDisc) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(time * 4 + speed * 0.02);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-p.radius * 1.9, 0);
      ctx.lineTo(p.radius * 1.9, 0);
      ctx.stroke();
      ctx.fillStyle = p.fromPlayer ? '#e0f2fe' : '#fff1f2';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (p.isWave) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.4, -0.9, 0.9);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.35, -0.75, 0.75);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = Math.max(2, p.radius * 1.15);
    ctx.beginPath();
    ctx.moveTo(p.trailX, p.trailY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    if (p.isPrismSynergy) {
      const polyHue = computePolychromeHue(time, p.x * 0.02 + p.y * 0.02);
      ctx.strokeStyle = polyHue;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(2.2, p.radius * 0.9);
      ctx.beginPath();
      ctx.moveTo(p.trailX, p.trailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = computePolychromeHue(time, p.x * 0.02 + 2.1);
      ctx.globalAlpha = 0.65;
      drawPolygon(ctx, p.x, p.y, p.radius + 3.6, 4, time * 9);
      ctx.fill();
    }

    ctx.globalAlpha = 0.34;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    if (p.isPlasmaSynergy) {
      const plasmaHue = Math.sin(time * 22 + p.x * 0.05) > 0 ? '#fde047' : '#fb923c';
      ctx.strokeStyle = plasmaHue;
      ctx.lineWidth = 2.8;
      drawPolygon(ctx, p.x, p.y, p.radius + 4.2, 4, time * 7.5);
      ctx.stroke();
    }
    if (p.isStormSynergy && (p.bounceBonus ?? 0) > 0) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.4;
      drawPolygon(ctx, p.x, p.y, p.radius + 5.2, 6, -time * 12);
      ctx.stroke();
    }
    if (p.isClusterSynergy && !p.clusterShard) {
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 3.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (
      !p.fromPlayer &&
      (p.color === COLORS.CRYO_SERAPH || p.color === '#e0f2fe' || p.color === '#bae6fd')
    ) {
      // Subtle dark slate outer ring keeps bright Zero Chamber orbs readable over white prism beams
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Crisp dark ink outer rim + bright core for maximum retro bullet-hell readability
    ctx.fillStyle = '#0a0514';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.fromPlayer ? '#f0f9ff' : '#fff1f2';
    ctx.strokeStyle = p.isPrismSynergy ? computePolychromeHue(time, p.y * 0.03) : p.color;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  ctx.save();
  ctx.lineWidth = 2;

  // Additive glow pass for neon / explosion particles
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.alpha * 0.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 1.75, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    ctx.globalAlpha = p.alpha;

    if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }

    const cos = Math.cos(p.rotation);
    const sin = Math.sin(p.rotation);
    ctx.fillStyle = p.color;

    if (p.shape === 'diamond') {
      const rx = p.size * 0.72;
      const ry = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x + sin * ry, p.y - cos * ry);
      ctx.lineTo(p.x + cos * rx, p.y + sin * rx);
      ctx.lineTo(p.x - sin * ry, p.y + cos * ry);
      ctx.lineTo(p.x - cos * rx, p.y - sin * rx);
      ctx.closePath();
      ctx.fill();
    } else {
      const hw = p.shape === 'spark' ? p.size * 1.4 : p.size * 0.5;
      const hh = p.shape === 'spark' ? 1.5 : p.size * 0.5;
      const dx1 = cos * hw - sin * hh;
      const dy1 = sin * hw + cos * hh;
      const dx2 = cos * hw + sin * hh;
      const dy2 = sin * hw - cos * hh;
      ctx.beginPath();
      ctx.moveTo(p.x - dx2, p.y - dy2);
      ctx.lineTo(p.x + dx1, p.y + dy1);
      ctx.lineTo(p.x + dx2, p.y + dy2);
      ctx.lineTo(p.x - dx1, p.y - dy1);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  if (texts.length === 0) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    const popScale = computePopBounceScale(t.life, t.maxLife);
    const tilt = computeTextTilt(t.maxLife * 100 + t.text.length * 17 + i * 3.7);
    const fontSize = Math.round(14 * t.scale * popScale);
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(tilt);
    ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.85);
    ctx.font = `700 ${fontSize}px "Pixelify Sans", monospace`;
    // Hard chunky retro offset shadow
    ctx.fillStyle = '#070312';
    ctx.fillText(t.text, 2, 3);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#0a0514';
    ctx.strokeText(t.text, 0, 0);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  shape: ReticleShape = 'crosshair',
  colorId: ReticleColorId = 'cyan',
  spread: number = 0
): void {
  ctx.save();
  ctx.translate(x, y);

  const hexColor = RETICLE_COLORS[colorId] ?? RETICLE_COLORS['cyan'];
  ctx.strokeStyle = hexColor;
  ctx.lineWidth = 1.8;

  const clampedSpread = Math.max(0, Math.min(1, spread));

  if (shape === 'crosshair') {
    const gap = 5 + clampedSpread * 14;
    const len = gap + 10;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(-gap, 0);
    ctx.moveTo(gap, 0);
    ctx.lineTo(len, 0);
    ctx.moveTo(0, -len);
    ctx.lineTo(0, -gap);
    ctx.moveTo(0, gap);
    ctx.lineTo(0, len);
    ctx.stroke();

    ctx.fillStyle = hexColor;
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'ring') {
    const ringRadius = 11 + clampedSpread * 18;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    const notchLen = 4;
    ctx.beginPath();
    ctx.moveTo(0, -ringRadius - notchLen);
    ctx.lineTo(0, -ringRadius);
    ctx.moveTo(0, ringRadius);
    ctx.lineTo(0, ringRadius + notchLen);
    ctx.moveTo(-ringRadius - notchLen, 0);
    ctx.lineTo(-ringRadius, 0);
    ctx.moveTo(ringRadius, 0);
    ctx.lineTo(ringRadius + notchLen, 0);
    ctx.stroke();

    ctx.fillStyle = hexColor;
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'dot') {
    ctx.fillStyle = hexColor;
    ctx.beginPath();
    ctx.arc(0, 0, 3 + clampedSpread * 2, 0, Math.PI * 2);
    ctx.fill();

    const pulseRadius = 10 + Math.sin(time * 12) * 2 + clampedSpread * 8;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  state: RenderState
): void {
  ctx.save();
  ctx.fillStyle = COLORS.BG;
  ctx.fillRect(0, 0, vp.width, vp.height);

  ctx.translate(
    vp.offsetX + state.shakeOffsetX * vp.scale,
    vp.offsetY + state.shakeOffsetY * vp.scale
  );
  ctx.scale(vp.scale, vp.scale);

  const theme = state.floorTheme ?? 'crypt';
  const floorNumber = state.floorNumber ?? 1;
  const lang = state.language ?? 'es';
  const keybinds = state.keybinds ?? DEFAULT_KEYBINDS;
  const visualQuality: VisualQuality = state.visualQuality ?? 'high';
  const particleIntensity: ParticleIntensity = state.particleIntensity ?? 'high';

  drawFloorAndWalls(
    ctx,
    state.room,
    state.doorsLocked,
    state.time,
    state.floorSeed,
    floorNumber,
    theme,
    lang,
    keybinds,
    visualQuality,
    particleIntensity
  );
  drawObstacles(ctx, state.room.obstacles, state.time, theme);
  drawDecals(ctx, state.room.decals);
  drawHazards(ctx, state.room.hazards, state.time);
  drawCombatZones(ctx, state.room.combatZones ?? [], state.time);
  if (state.room.portals.length > 0) {
    drawPortals(ctx, state.room.portals, state.time);
  }
  if (state.room.floorExitPortal) {
    drawFloorExitPortal(
      ctx,
      state.room.floorExitPortal,
      state.player,
      state.time,
      lang,
      keybinds.interact
    );
  }
  if (state.room.pedestals.length > 0) {
    drawPedestals(ctx, state.room.pedestals, state.player, state.time, lang, keybinds.interact);
  }
  if (state.room.pickups.length > 0) {
    drawPickups(ctx, state.room.pickups, state.time, state.player, keybinds.interact, lang);
  }
  drawParticles(ctx, state.particles);
  drawEnemies(ctx, state.enemies, state.time, state.language ?? 'es', state.monsterSkin ?? 'classic');
  drawPlayer(
    ctx,
    state.player,
    state.mouseWorldX,
    state.mouseWorldY,
    state.showReticle,
    state.time,
    state.language ?? 'es',
    visualQuality,
    state.playerSkin ?? 'classic'
  );

  // Dynamic 2D offscreen lightmap + volumetric light shafts + room illumination flashes
  // (applied before unshaded projectiles, beams & reticle so gameplay legibility stays 100%)
  const lightCfg = getLightQualityConfig(visualQuality, theme);
  if (lightCfg.enabled) {
    lightBuffer.clear();
    const aimAngle = state.player.aimAngle;
    const activeW = state.player.weapons[state.player.activeWeaponIndex] ?? state.player.weapons[0];

    // 1) Player lantern, shield/Aegis barrier radiance, dash wake, directional flashlight & muzzle flare
    const shieldPower = computeShieldGlowIntensity(state.player.shield, state.player.aegisTimer, state.time);
    const playerCol =
      state.player.aegisTimer > 0
        ? state.player.aegisHitCooldown > 0.08 ? '#e0f2fe' : '#38bdf8'
        : activeW.empoweredShots > 0
          ? '#fbbf24'
          : state.player.shield > 0
            ? '#22d3ee'
            : '#7dd3fc';
    lightBuffer.addLight(
      state.player.x,
      state.player.y,
      state.player.aegisTimer > 0 ? 310 : activeW.empoweredShots > 0 ? 265 : state.player.shield > 0 ? 255 : 230,
      playerCol,
      Math.max(0.76, shieldPower > 0 ? Math.min(1, 0.56 + shieldPower * 0.44) : 0.76),
      lightCfg
    );
    if (state.player.aegisTimer > 0 && lightCfg.maxShafts > 0) {
      // Rotating sapphire god rays emanating from the Aegis Core dome
      for (let r = 0; r < 2; r++) {
        lightBuffer.addShaft(
          state.player.x,
          state.player.y,
          state.time * 2.2 + r * Math.PI,
          190,
          18,
          92,
          '#38bdf8',
          0.55,
          lightCfg
        );
      }
      if (state.player.aegisHitCooldown > 0.08) {
        lightBuffer.setAmbientFlash('#7dd3fc', 0.22);
      }
    }
    if (state.player.dashTimer > 0) {
      const dashBack = Math.atan2(-state.player.dashDirY, -state.player.dashDirX);
      lightBuffer.addDirectionalLight(
        state.player.x,
        state.player.y,
        215,
        dashBack,
        0.92,
        '#22d3ee',
        0.72,
        lightCfg
      );
    }
    if (state.player.offhandRelic) {
      const rCol = OFFHAND_RELIC_CATALOG[state.player.offhandRelic].accent;
      const rAng = state.time * 1.9 - Math.PI * 0.6;
      lightBuffer.addLight(
        state.player.x + Math.cos(rAng) * (state.player.radius + 20),
        state.player.y + Math.sin(rAng) * (state.player.radius + 14),
        64,
        rCol,
        0.38,
        lightCfg
      );
    }
    lightBuffer.addDirectionalLight(
      state.player.x,
      state.player.y,
      365,
      aimAngle,
      0.78,
      activeW.empoweredShots > 0 ? '#fde68a' : '#bae6fd',
      activeW.empoweredShots > 0 ? 0.85 : 0.72,
      lightCfg
    );
    if (state.player.muzzleFlash > 0) {
      const fx = state.player.x + Math.cos(aimAngle) * (state.player.radius + 14);
      const fy = state.player.y + Math.sin(aimAngle) * (state.player.radius + 14);
      lightBuffer.addLight(fx, fy, 165, activeW.empoweredShots > 0 ? '#fde047' : '#fef08a', 0.96, lightCfg);
      lightBuffer.addDirectionalLight(fx, fy, 230, aimAngle, 0.95, '#fde68a', 0.62, lightCfg);
    }

    // Room-wide illumination washes + rotating shafts for EMP pulse & Totem revive
    if (state.player.empWaveTimer > 0) {
      const empRatio = state.player.empWaveTimer / 0.55;
      lightBuffer.setAmbientFlash('#e879f9', empRatio * 0.44);
      lightBuffer.addLight(
        state.player.x,
        state.player.y,
        Math.min(520, 120 + (1 - empRatio) * 440),
        '#e879f9',
        empRatio * 0.85,
        lightCfg
      );
    }
    if (state.player.totemFlashTimer > 0) {
      const tRatio = state.player.totemFlashTimer / 0.75;
      lightBuffer.setAmbientFlash('#fde047', tRatio * 0.52);
      lightBuffer.addLight(state.player.x, state.player.y, 420, '#fde047', tRatio * 0.95, lightCfg);
      if (lightCfg.maxShafts > 0) {
        for (let r = 0; r < 2; r++) {
          lightBuffer.addShaft(
            state.player.x,
            state.player.y,
            -Math.PI * 0.5 + (r === 0 ? -0.3 : 0.3),
            340,
            28,
            150,
            '#fef08a',
            tRatio * 0.85,
            lightCfg
          );
        }
      }
    }

    // 2) Wall sconces with multi-harmonic organic flicker + downward volumetric shafts
    const wallLights = getRoomWallLights(state.room, theme);
    for (let i = 0; i < wallLights.length; i++) {
      const wl = wallLights[i];
      const flicker = computeLightPulse(state.time, wl.phase, 7.5);
      lightBuffer.addLight(wl.x, wl.y, wl.radius * 1.12, wl.color, Math.min(1, wl.intensity * 1.18 * flicker), lightCfg);
      if (wl.y < WORLD.WALL_THICKNESS + 6 && lightCfg.maxShafts > 0) {
        const sway = Math.sin(state.time * 0.55 + wl.phase) * 0.06;
        lightBuffer.addShaft(
          wl.x,
          wl.y + 4,
          Math.PI * 0.5 + sway,
          175,
          16,
          104,
          wl.color,
          0.55 * flicker,
          lightCfg
        );
      }
    }

    // Shop hanging lantern lights matching drawAmbientShopkeeper coordinates
    if (state.room.type === 'shop') {
      const scx = WORLD.ROOM_WIDTH * 0.5;
      const scy = WORLD.WALL_THICKNESS + 38;
      const sf = computeLightPulse(state.time, 1.3, 6.2);
      lightBuffer.addLight(scx - 96, scy, 138, '#fbbf24', 0.72 * sf, lightCfg);
      lightBuffer.addLight(scx + 96, scy, 138, '#fbbf24', 0.72 * sf, lightCfg);
      lightBuffer.addLight(scx - 68, scy - 26, 92, '#f43f5e', 0.48, lightCfg);
    }

    // 3) Bosses, elites, charging telegraphs & special room landmarks
    if (state.room.floorExitPortal) {
      const fp = state.room.floorExitPortal;
      lightBuffer.addLight(
        fp.x,
        fp.y,
        fp.active ? 225 : 125,
        '#38bdf8',
        fp.active ? 0.92 : 0.48,
        lightCfg
      );
      if (fp.active) {
        lightBuffer.addShaft(fp.x, fp.y, -Math.PI * 0.5, 220, 26, 130, '#38bdf8', 0.65, lightCfg);
      }
    }

    for (let i = 0; i < state.room.pedestals.length; i++) {
      const ped = state.room.pedestals[i];
      if (!ped.collected) {
        const pCol = getPedestalAccent(ped);
        lightBuffer.addLight(ped.x, ped.y, 128, pCol, 0.58, lightCfg);
        if (ped.kind === 'relic_free' || ped.kind === 'upgrade_choice') {
          lightBuffer.addShaft(ped.x, ped.y, -Math.PI * 0.5, 165, 18, 96, pCol, 0.52, lightCfg);
        }
      }
    }

    for (let i = 0; i < state.room.portals.length; i++) {
      const portal = state.room.portals[i];
      lightBuffer.addLight(portal.x, portal.y, 128, portal.color, 0.6, lightCfg);
    }

    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.dying) continue;
      if (e.kind === 'boss') {
        const bCol =
          e.bossId === 'ibera_lord'
            ? '#22d3ee'
            : e.bossId === 'nameless'
              ? '#d946ef'
              : e.bossId === 'crucible'
                ? '#fb923c'
                : e.bossId === 'cryo_seraph'
                  ? '#bae6fd'
                  : '#fb7185';
        const bp = computeLightPulse(state.time, e.id, e.bossEnraged ? 9 : 4.5);
        lightBuffer.addLight(
          e.x,
          e.y,
          e.bossId === 'crucible' || e.bossId === 'cryo_seraph' ? 230 : 210,
          bCol,
          Math.min(1, 0.72 * bp),
          lightCfg
        );
        if (e.bossEnraged) {
          lightBuffer.addShaft(e.x, e.y, state.time * 0.9, 260, 22, 120, bCol, 0.45, lightCfg);
        }
      } else if (e.telegraphTimer > 0 || e.eliteModifier) {
        const eCol = e.eliteModifier === 'swift'
          ? '#22d3ee'
          : e.eliteModifier === 'armored'
            ? '#94a3b8'
            : e.kind === 'sniper' || e.kind === 'hex_caster'
              ? '#e879f9'
              : '#fbbf24';
        lightBuffer.addLight(e.x, e.y, 76, eCol, e.telegraphTimer > 0 ? 0.52 : 0.34, lightCfg);
      }
    }

    // 4) Dynamic hazards & combat zones casting real colored pools onto walls and floor
    for (let i = 0; i < state.room.hazards.length; i++) {
      const hz = state.room.hazards[i];
      if (hz.kind === 'laser_emitter' && (hz.phase === 'active' || hz.phase === 'warning')) {
        lightBuffer.addLight(
          hz.x + hz.w / 2,
          hz.y + hz.h / 2,
          hz.phase === 'active' ? 155 : 95,
          hz.phase === 'active' ? '#fb7185' : '#fbbf24',
          hz.phase === 'active' ? 0.68 : 0.34,
          lightCfg
        );
      } else if (hz.kind === 'electric_floor' && (hz.phase === 'active' || hz.phase === 'warning')) {
        lightBuffer.addLight(
          hz.x + hz.w / 2,
          hz.y + hz.h / 2,
          hz.phase === 'active' ? 140 : 96,
          hz.phase === 'active' ? '#22d3ee' : '#fbbf24',
          hz.phase === 'active' ? 0.62 : 0.32,
          lightCfg
        );
      }
    }

    const zones = state.room.combatZones ?? [];
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (z.kind === 'magma_pool' || z.kind === 'ember_nova' || z.kind === 'mortar_strike' || z.kind === 'seismic_ring') {
        lightBuffer.addLight(
          z.x,
          z.y,
          Math.max(85, z.radius * 1.6),
          z.armDelay > 0 ? '#fbbf24' : '#f97316',
          z.armDelay > 0 ? 0.34 : 0.68,
          lightCfg
        );
      } else if (z.kind === 'frost_zone' || z.kind === 'star_fall' || z.kind === 'prism_beam') {
        lightBuffer.addLight(
          z.x,
          z.y,
          Math.max(85, z.radius * 1.5),
          z.kind === 'star_fall' ? '#fde68a' : '#7dd3fc',
          z.armDelay > 0 ? 0.32 : 0.56,
          lightCfg
        );
      } else if (z.kind === 'boss_portal_rift' || z.kind === 'vortex_pull') {
        lightBuffer.addLight(z.x, z.y, Math.max(90, z.radius * 1.5), '#d946ef', 0.52, lightCfg);
      }
    }

    for (let i = 0; i < state.room.obstacles.length; i++) {
      const o = state.room.obstacles[i];
      if (o.kind === 'barrel') {
        lightBuffer.addLight(o.x + o.w / 2, o.y + o.h / 2, 76, '#fb923c', 0.36, lightCfg);
      } else if (o.kind === 'brazier') {
        const bf = computeLightPulse(state.time, o.x * 0.05 + o.y * 0.03, 9.2);
        const bCol = theme === 'cryo' ? '#7dd3fc' : theme === 'void' ? '#d946ef' : '#fb923c';
        lightBuffer.addLight(o.x + o.w / 2, o.y + o.h / 2, 148, bCol, Math.min(1, 0.72 * bf), lightCfg);
      } else if (o.kind === 'chest') {
        const cg = computeLightPulse(state.time, o.x * 0.07, 4.8);
        lightBuffer.addLight(o.x + o.w / 2, o.y + o.h / 2, 108, '#fbbf24', Math.min(1, 0.56 * cg), lightCfg);
      } else if (o.kind === 'table') {
        const tf = computeLightPulse(state.time, o.x * 0.04, 8.2);
        lightBuffer.addLight(o.x + 14, o.y + 8, 72, '#fde047', Math.min(1, 0.34 * tf), lightCfg);
      }
    }

    // 5) Glowing pickups on the floor (shards, hearts, dropped relics)
    for (let i = 0; i < state.room.pickups.length; i++) {
      const item = state.room.pickups[i];
      const pCol =
        item.kind === 'shard'
          ? '#34d399'
          : item.kind === 'relic' && item.relicId
            ? OFFHAND_RELIC_CATALOG[item.relicId].accent
            : '#ff2a5f';
      lightBuffer.addLight(item.x, item.y, item.kind === 'relic' ? 76 : 52, pCol, 0.36, lightCfg);
    }

    for (let i = 0; i < state.beams.length; i++) {
      const b = state.beams[i];
      const alpha = Math.max(0, b.life / Math.max(0.01, b.maxLife));
      lightBuffer.addLight(b.x1, b.y1, 110, b.color, 0.55 * alpha, lightCfg);
      lightBuffer.addLight((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 165, b.color, 0.72 * alpha, lightCfg);
      lightBuffer.addLight(b.x2, b.y2, 120, b.color, 0.65 * alpha, lightCfg);
    }

    // Prioritize player, empowered, and synergy projectiles so boss barrages never starve shot lights
    for (let i = 0; i < state.projectiles.length; i++) {
      const p = state.projectiles[i];
      if (!p.fromPlayer) continue;
      const meta = getProjectileLightMeta(p, state.time);
      const added = lightBuffer.addLight(
        p.x,
        p.y,
        meta.radius,
        meta.color,
        meta.intensity,
        lightCfg,
        true
      );
      if (!added) break;
    }
    for (let i = 0; i < state.projectiles.length; i++) {
      const p = state.projectiles[i];
      if (p.fromPlayer) continue;
      const meta = getProjectileLightMeta(p, state.time);
      const added = lightBuffer.addLight(
        p.x,
        p.y,
        meta.radius,
        meta.color,
        meta.intensity,
        lightCfg,
        true
      );
      if (!added) break;
    }

    // Inject blazing comic/arcade explosion lights + ambient illumination spikes
    const activeExplosions = state.explosions ?? [];
    for (let i = 0; i < activeExplosions.length; i++) {
      const ex = activeExplosions[i];
      const em = getExplosionLightMeta(ex);
      lightBuffer.addLight(ex.x, ex.y, em.radius, em.color, em.intensity, lightCfg);
      if (em.flash > 0.01) {
        lightBuffer.setAmbientFlash(em.color, em.flash);
      }
    }

    lightBuffer.renderTo(ctx, visualQuality, theme);
  }

  if (theme === 'void') {
    drawVoidDarkness(ctx, state.room, state.player, state.enemies, state.time);
  }
  drawBeams(ctx, state.beams, state.time);
  drawProjectiles(ctx, state.projectiles, state.time, visualQuality);
  if (state.explosions && state.explosions.length > 0) {
    drawExplosions(ctx, state.explosions);
  }
  drawFloatingTexts(ctx, state.floatingTexts);

  if (state.showReticle) {
    drawReticle(
      ctx,
      state.mouseWorldX,
      state.mouseWorldY,
      state.time,
      state.reticleShape ?? 'crosshair',
      state.reticleColor ?? 'cyan',
      state.reticleSpread ?? 0
    );
  }

  if (state.roomTransitionAlpha > 0.01) {
    ctx.fillStyle = `rgba(9, 11, 16, ${state.roomTransitionAlpha})`;
    ctx.fillRect(0, 0, WORLD.ROOM_WIDTH, WORLD.ROOM_HEIGHT);
  }

  ctx.restore();

  if (state.lowHpPulse > 0.01) {
    if (!cachedLowHpGrad || cachedLowHpW !== vp.width || cachedLowHpH !== vp.height) {
      cachedLowHpW = vp.width;
      cachedLowHpH = vp.height;
      cachedLowHpGrad = ctx.createRadialGradient(
        vp.width / 2,
        vp.height / 2,
        Math.min(vp.width, vp.height) * 0.34,
        vp.width / 2,
        vp.height / 2,
        Math.max(vp.width, vp.height) * 0.68
      );
      cachedLowHpGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
      cachedLowHpGrad.addColorStop(1, 'rgba(244, 63, 94, 1)');
    }
    ctx.save();
    ctx.globalAlpha = state.lowHpPulse * 0.28;
    ctx.fillStyle = cachedLowHpGrad;
    ctx.fillRect(0, 0, vp.width, vp.height);
    ctx.restore();
  }

  // Balatro-inspired CRT scanlines, analog micro-grain, glass sheen, halation & dynamic chromatic aberration
  const empBoost = state.player.empWaveTimer > 0 ? state.player.empWaveTimer / 0.55 : 0;
  const totemBoost = state.player.totemFlashTimer > 0 ? state.player.totemFlashTimer / 0.75 : 0;
  const burstBoost = Math.max(empBoost, totemBoost);
  const flashColor =
    totemBoost >= empBoost && totemBoost > 0
      ? '#fde047'
      : empBoost > 0
        ? '#e879f9'
        : undefined;
  drawRetroScreenOverlay(ctx, {
    width: vp.width,
    height: vp.height,
    time: state.time,
    theme,
    trauma: state.trauma ?? 0,
    lowHpPulse: state.lowHpPulse,
    burstBoost,
    flashColor,
    enabled: state.retroEffects ?? true,
    visualQuality,
  });
}

export function renderTitleBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  pointerNormX: number,
  pointerNormY: number,
  retroEffects = true
): void {
  drawBalatroTitleBackdrop(ctx, width, height, time, pointerNormX, pointerNormY, retroEffects);
}
