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
  FLOOR_THEME_PALETTES,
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
  RoomType,
  WeaponId,
  WORLD,
} from './types';
import {
  DEFAULT_KEYBINDS,
  formatKeyCode,
  KeyBinds,
  Language,
  RETICLE_COLORS,
  ReticleColorId,
  ReticleShape,
} from './settings';
import { getLocalizedUpgrade, getLocalizedWeapon, getStrings } from './i18n';
import { createSeededRng } from './dungeon';
import { dist, getDoorRect } from './physics';
import { WEAPON_CATALOG } from './weapons';

export interface RenderState {
  room: RoomData;
  doorsLocked: boolean;
  player: PlayerEntity;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  beams: BeamEffect[];
  particles: Particle[];
  floatingTexts: FloatingText[];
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
  brightness?: number;
  keybinds?: KeyBinds;
}

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

const DIRECTIONS: readonly Direction[] = ['north', 'south', 'east', 'west'];

const FLOOR_CORNERS: ReadonlyArray<readonly [number, number, number, number]> = [
  [WORLD.WALL_THICKNESS + 12, WORLD.WALL_THICKNESS + 12, 1, 1],
  [WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS - 12, WORLD.WALL_THICKNESS + 12, -1, 1],
  [WORLD.WALL_THICKNESS + 12, WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS - 12, 1, -1],
  [WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS - 12, WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS - 12, -1, -1],
];

const TITLE_SATELLITES = [
  { offset: 0, dist: 196, color: COLORS.ORBITER, sides: 8, r: 9 },
  { offset: 2.1, dist: 196, color: COLORS.SNIPER, sides: 3, r: 9 },
  { offset: 4.2, dist: 196, color: COLORS.SHOTGUNNER, sides: 6, r: 9 },
] as const;

interface TitleParticleSpec {
  xFrac: number;
  yFrac: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: string;
}

const TITLE_PARTICLE_PALETTE = ['#38bdf8', '#2dd4bf', '#a855f7', '#fbbf24', '#f43f5e'] as const;

const TITLE_PARTICLES: readonly TitleParticleSpec[] = Array.from({ length: 42 }, (_, i) => ({
  xFrac: ((i * 73 + 19) % 100) / 100,
  yFrac: ((i * 41 + 7) % 100) / 100,
  vx: (((i % 5) - 2) * 7) + (i % 2 === 0 ? 4 : -4),
  vy: -14 - (i % 6) * 5,
  size: 1.4 + (i % 4) * 0.75,
  phase: i * 0.65,
  color: TITLE_PARTICLE_PALETTE[i % TITLE_PARTICLE_PALETTE.length],
}));

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

const AMBIENT_MOTES: readonly AmbientMote[] = Array.from({ length: 18 }, (_, i) => ({
  x: ((i * 193) % (WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS * 2)) + WORLD.WALL_THICKNESS,
  y: ((i * 137) % (WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS * 2)) + WORLD.WALL_THICKNESS,
  vx: ((i % 3) - 1) * 10 + 6,
  vy: -8 - (i % 4) * 3,
  size: 1.5 + (i % 3) * 0.7,
  phase: i * 0.9,
}));

// Module-level cached Path2D & CanvasGradients to avoid per-frame allocations
let cachedGridPath: Path2D | null = null;
let cachedLowHpGrad: CanvasGradient | null = null;
let cachedLowHpW = 0;
let cachedLowHpH = 0;
let cachedTitleScrim: CanvasGradient | null = null;
let cachedTitleScrimW = 0;
let cachedTitleScrimH = 0;

// Offscreen deterministic static-room decoration cache (one canvas per room).
// LRU eviction keeps at most STATIC_CACHE_MAX rooms. Guarded so module load is
// safe outside of a DOM environment.
const STATIC_ROOM_CACHE = new Map<string, HTMLCanvasElement>();
const STATIC_CACHE_KEYS: string[] = [];
const STATIC_CACHE_MAX = 24;

// Reusable offscreen mask for void darkness (1080x660, no per-frame allocation).
let voidMaskCanvas: HTMLCanvasElement | null = null;
let voidMaskContext: CanvasRenderingContext2D | null = null;

function touchStaticCacheKey(key: string): void {
  const idx = STATIC_CACHE_KEYS.indexOf(key);
  if (idx > 0) {
    STATIC_CACHE_KEYS.splice(idx, 1);
    STATIC_CACHE_KEYS.push(key);
  }
}

export function getStaticRoomCanvas(
  room: RoomData,
  floorSeed: number,
  floorNumber: FloorNumber,
  theme: FloorTheme,
  language: Language,
  keybinds: KeyBinds = DEFAULT_KEYBINDS
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const kbKey =
    room.type === 'start'
      ? `${keybinds.moveUp},${keybinds.moveLeft},${keybinds.moveDown},${keybinds.moveRight},${keybinds.dash}`
      : room.type === 'shop'
        ? keybinds.interact
        : '';
  const key = `${room.key}|${floorSeed}|${floorNumber}|${theme}|${language}|${kbKey}`;
  const existing = STATIC_ROOM_CACHE.get(key);
  if (existing) {
    touchStaticCacheKey(key);
    return existing;
  }

  const off = document.createElement('canvas');
  off.width = WORLD.ROOM_WIDTH;
  off.height = WORLD.ROOM_HEIGHT;
  const d = off.getContext('2d');
  if (!d) return null;

  drawStaticRoomDecoration(d, room, floorSeed, theme, language, keybinds);

  STATIC_ROOM_CACHE.set(key, off);
  STATIC_CACHE_KEYS.push(key);
  if (STATIC_CACHE_KEYS.length > STATIC_CACHE_MAX) {
    const evict = STATIC_CACHE_KEYS.shift();
    if (evict !== undefined) STATIC_ROOM_CACHE.delete(evict);
  }
  return off;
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

function hexRgba(hex: string, alpha: number): string {
  const h = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = Number.parseInt(h.slice(0, 2), 16);
  const g = Number.parseInt(h.slice(2, 4), 16);
  const b = Number.parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawStaticRoomDecoration(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  floorSeed: number,
  theme: FloorTheme,
  language: Language,
  keybinds: KeyBinds = DEFAULT_KEYBINDS
): void {
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const wt = WORLD.WALL_THICKNESS;
  const palette = FLOOR_THEME_PALETTES[theme];

  ctx.fillStyle = palette.wallFill;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = palette.floor;
  ctx.fillRect(wt, wt, W - wt * 2, H - wt * 2);

  const seed = createSeededRng((floorSeed * 1000003) ^ stringHash(room.key));
  const rng = seed;
  const innerW = W - wt * 2;
  const innerH = H - wt * 2;

  if (theme === 'crypt') {
    // Subsurface cracks
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    const crackCount = 2 + Math.floor(rng() * 3);
    for (let c = 0; c < crackCount; c++) {
      let cx = wt + rng() * innerW;
      let cy = wt + rng() * innerH;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const dirX = rng() * 2 - 1;
      const dirY = rng() * 2 - 1;
      const segs = 3 + Math.floor(rng() * 3);
      const len = 36 + rng() * 110;
      for (let s = 0; s < segs; s++) {
        cx += (dirX + (rng() * 2 - 1) * 0.8) * (len / segs);
        cy += (dirY + (rng() * 2 - 1) * 0.8) * (len / segs);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Broken / lifted tiles
    ctx.fillStyle = 'rgba(148, 163, 184, 0.11)';
    const tileBreakCount = 2 + Math.floor(rng() * 4);
    for (let t = 0; t < tileBreakCount; t++) {
      const tx =
        Math.floor(rng() * (innerW / WORLD.TILE_SIZE)) * WORLD.TILE_SIZE + wt + WORLD.TILE_SIZE * 0.3;
      const ty =
        Math.floor(rng() * (innerH / WORLD.TILE_SIZE)) * WORLD.TILE_SIZE + wt + WORLD.TILE_SIZE * 0.3;
      const tw = 7 + rng() * 10;
      const th = 7 + rng() * 10;
      ctx.fillRect(tx, ty, tw, th);
      ctx.fillRect(tx + WORLD.TILE_SIZE * 0.45, ty + WORLD.TILE_SIZE * 0.45, tw, th);
    }

    // Faint neon runes
    ctx.fillStyle = hexRgba(palette.accent, 0.05);
    const runeCount = 2 + Math.floor(rng() * 3);
    for (let r = 0; r < runeCount; r++) {
      const rx = wt + rng() * innerW;
      const ry = wt + rng() * innerH;
      const rSize = 6 + rng() * 10;
      ctx.beginPath();
      ctx.arc(rx, ry, rSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx, ry, rSize * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.07)';
      ctx.fill();
      ctx.fillStyle = hexRgba(palette.accent, 0.05);
    }

    // Floor cables / conduits
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.32)';
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    const cableCount = 2 + Math.floor(rng() * 3);
    for (let c = 0; c < cableCount; c++) {
      const x1 = wt + rng() * innerW;
      const y1 = wt + rng() * innerH;
      const x2 = x1 + (rng() * 2 - 1) * 110;
      const y2 = y1 + (rng() * 2 - 1) * 110;
      const cx = (x1 + x2) / 2 + (rng() * 2 - 1) * 36;
      const cy = (y1 + y2) / 2 + (rng() * 2 - 1) * 36;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
    }

    // Subtle combat stains
    const stainCount = 1 + Math.floor(rng() * 2);
    for (let s = 0; s < stainCount; s++) {
      const sx = wt + rng() * innerW;
      const sy = wt + rng() * innerH;
      const sr = 14 + rng() * 26;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.1)');
      grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'reactor') {
    // Industrial grilles
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.5)';
    ctx.lineWidth = 1;
    ctx.lineCap = 'butt';
    for (let x = wt + 30; x < W - wt; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, wt);
      ctx.lineTo(x, H - wt);
      ctx.stroke();
    }
    for (let y = wt + 30; y < H - wt; y += 30) {
      ctx.beginPath();
      ctx.moveTo(wt, y);
      ctx.lineTo(W - wt, y);
      ctx.stroke();
    }

    // Copper / cyan conduits
    const conduitCount = 3 + Math.floor(rng() * 3);
    for (let c = 0; c < conduitCount; c++) {
      const x1 = wt + rng() * innerW;
      const y1 = wt + rng() * innerH;
      const x2 = x1 + (rng() * 2 - 1) * 140;
      const y2 = y1 + (rng() * 2 - 1) * 140;
      const cx = (x1 + x2) / 2 + (rng() * 2 - 1) * 50;
      const cy = (y1 + y2) / 2 + (rng() * 2 - 1) * 50;
      ctx.strokeStyle = c % 2 === 0 ? '#b45309' : '#22d3ee';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Wall vents
    ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
    const ventCount = 2 + Math.floor(rng() * 2);
    for (let v = 0; v < ventCount; v++) {
      const vx = wt + rng() * innerW;
      const vy = wt + rng() * innerH;
      const side = Math.floor(rng() * 4);
      let rx = vx;
      let ry = vy;
      if (side === 0) {
        rx = wt + 8;
        ry = vy;
      } else if (side === 1) {
        rx = W - wt - 8 - 34;
        ry = vy;
      } else if (side === 2) {
        rx = vx;
        ry = wt + 8;
      } else {
        rx = vx;
        ry = H - wt - 8 - 10;
      }
      ctx.fillRect(rx, ry, 34, 10);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1;
      for (let s = 0; s < 5; s++) {
        ctx.beginPath();
        ctx.moveTo(rx + 6 + s * 5, ry);
        ctx.lineTo(rx + 6 + s * 5, ry + 10);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
    }

    // Caution stripes
    ctx.fillStyle = '#fbbf24';
    const stripeX = wt + 60;
    for (let s = 0; s < 6; s++) {
      ctx.beginPath();
      ctx.moveTo(stripeX + s * 22, H - wt - 10);
      ctx.lineTo(stripeX + s * 22 + 14, H - wt - 10);
      ctx.lineTo(stripeX + s * 22 + 8, H - wt + 2);
      ctx.lineTo(stripeX + s * 22 - 6, H - wt + 2);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // void: arcane rifts, monolith shards, violet sigils
    ctx.strokeStyle = hexRgba('#c084fc', 0.4);
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    const riftCount = 3 + Math.floor(rng() * 3);
    for (let r = 0; r < riftCount; r++) {
      let cx = wt + rng() * innerW;
      let cy = wt + rng() * innerH;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const dirX = rng() * 2 - 1;
      const dirY = rng() * 2 - 1;
      const segs = 4 + Math.floor(rng() * 4);
      const len = 60 + rng() * 140;
      for (let s = 0; s < segs; s++) {
        cx += (dirX + (rng() * 2 - 1)) * (len / segs);
        cy += (dirY + (rng() * 2 - 1)) * (len / segs);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Monolith shards
    const shardCount = 2 + Math.floor(rng() * 2);
    for (let s = 0; s < shardCount; s++) {
      const sx = wt + rng() * innerW;
      const sy = wt + rng() * innerH;
      const sr = 10 + rng() * 24;
      ctx.fillStyle = hexRgba('#a855f7', 0.2);
      ctx.strokeStyle = hexRgba('#c084fc', 0.55);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + rng() * 0.8;
        const px = sx + Math.cos(ang) * (sr * (0.5 + rng()));
        const py = sy + Math.sin(ang) * (sr * (0.5 + rng()));
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Violet sigils
    ctx.strokeStyle = hexRgba('#a855f7', 0.45);
    ctx.lineWidth = 1.2;
    const sigilCount = 3 + Math.floor(rng() * 2);
    for (let s = 0; s < sigilCount; s++) {
      const sx = wt + rng() * innerW;
      const sy = wt + rng() * innerH;
      const sr = 8 + rng() * 16;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Subtle floor spotlight & perimeter depth (theme tinted)
  const grad = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.54);
  grad.addColorStop(0, hexRgba(palette.accent, 0.05));
  grad.addColorStop(0.65, 'rgba(9, 11, 16, 0)');
  grad.addColorStop(1, 'rgba(4, 6, 10, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(wt, wt, W - wt * 2, H - wt * 2);

  // Geometric theme grid
  ctx.strokeStyle = palette.grid;
  ctx.lineWidth = 1;
  const gridPath = getGridPath();
  if (gridPath) {
    ctx.stroke(gridPath);
  }

  // Floor corner brackets
  ctx.strokeStyle = hexRgba(getRoomAccent(room.type), 0.24);
  ctx.lineWidth = 2;
  const bLen = 28;
  ctx.beginPath();
  for (let i = 0; i < FLOOR_CORNERS.length; i++) {
    const [cx, cy, sx, sy] = FLOOR_CORNERS[i];
    ctx.moveTo(cx + sx * bLen, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * bLen);
  }
  ctx.stroke();

  // Fixed guides: start room keys and shop market frame
  if (room.type === 'start') {
    drawStartRoomFloorGuide(ctx, language, keybinds);
  } else if (room.type === 'shop') {
    drawShopFloorEmblem(ctx, language, keybinds);
  }

  // Inner neon border (theme color)
  ctx.strokeStyle = palette.wallEdge;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 8;
  ctx.strokeRect(wt, wt, W - wt * 2, H - wt * 2);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(wt, wt, W - wt * 2, H - wt * 2);

  // Outer hairline frame
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  // Static door frames (fill & arrow glyphs are animated each frame)
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < DIRECTIONS.length; i++) {
    const dir = DIRECTIONS[i];
    if (!room.doors[dir]) continue;
    const rect = getDoorRect(dir);
    const horizontal = dir === 'north' || dir === 'south';
    if (horizontal) {
      ctx.fillRect(rect.x - 6, rect.y, 8, rect.h);
      ctx.fillRect(rect.x + rect.w - 2, rect.y, 8, rect.h);
    } else {
      ctx.fillRect(rect.x, rect.y - 6, rect.w, 8);
      ctx.fillRect(rect.x, rect.y + rect.h - 2, rect.w, 8);
    }
  }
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

function getGridPath(): Path2D | null {
  if (cachedGridPath || typeof Path2D === 'undefined') return cachedGridPath;
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const wt = WORLD.WALL_THICKNESS;
  const path = new Path2D();
  for (let x = wt; x <= W - wt; x += WORLD.TILE_SIZE) {
    path.moveTo(x, wt);
    path.lineTo(x, H - wt);
  }
  for (let y = wt; y <= H - wt; y += WORLD.TILE_SIZE) {
    path.moveTo(wt, y);
    path.lineTo(W - wt, y);
  }
  cachedGridPath = path;
  return cachedGridPath;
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
      : Math.min(118, Math.max(92, Math.round(safeH * 0.135)));
  const padBottom =
    safeH < 460
      ? Math.max(20, Math.round(safeH * 0.09))
      : Math.min(72, Math.max(58, Math.round(safeH * 0.085)));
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

function getRoomAccent(type: RoomType): string {
  if (type === 'boss') return COLORS.WALL_EDGE_BOSS;
  if (type === 'treasure') return COLORS.WALL_EDGE_TREASURE;
  if (type === 'shop') return COLORS.WALL_EDGE_SHOP;
  return COLORS.WALL_EDGE;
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
  keybinds: KeyBinds = DEFAULT_KEYBINDS
): void {
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const wt = WORLD.WALL_THICKNESS;
  const theme = floorTheme ?? 'crypt';
  const palette = FLOOR_THEME_PALETTES[theme];

  // Decoración fija de la sala pintada una sola vez en un canvas aparte.
  const cached = getStaticRoomCanvas(room, floorSeed ?? 0, floorNumber ?? 1, theme, language, keybinds);
  if (cached) {
    ctx.drawImage(cached, 0, 0);
  }

  // Elementos dinámicos: motes ambientales (color del tema), emblemas
  // rotatorios de boss/treasure y puertas animadas abiertas/bloqueadas.
  const innerW = W - wt * 2;
  const innerH = H - wt * 2;
  ctx.fillStyle = palette.accent;
  for (let i = 0; i < AMBIENT_MOTES.length; i++) {
    const m = AMBIENT_MOTES[i];
    const mx = wt + ((((m.x - wt + time * m.vx) % innerW) + innerW) % innerW);
    const my = wt + ((((m.y - wt + time * m.vy) % innerH) + innerH) % innerH);
    ctx.globalAlpha = 0.08 + 0.08 * Math.sin(time * 2 + m.phase);
    ctx.fillRect(mx, my, m.size, m.size);
  }
  ctx.globalAlpha = 1;

  if (room.type === 'boss') {
    drawBossFloorEmblem(ctx, time);
  } else if (room.type === 'treasure') {
    drawTreasureFloorEmblem(ctx, time);
  }

  for (let i = 0; i < DIRECTIONS.length; i++) {
    const dir = DIRECTIONS[i];
    if (!room.doors[dir]) continue;
    const rect = getDoorRect(dir);
    const horizontal = dir === 'north' || dir === 'south';

    ctx.fillStyle = doorsLocked ? '#1c0d16' : '#0a1820';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    ctx.fillStyle = '#1e293b';
    if (horizontal) {
      ctx.fillRect(rect.x - 6, rect.y, 8, rect.h);
      ctx.fillRect(rect.x + rect.w - 2, rect.y, 8, rect.h);
    } else {
      ctx.fillRect(rect.x, rect.y - 6, rect.w, 8);
      ctx.fillRect(rect.x, rect.y + rect.h - 2, rect.w, 8);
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
      ctx.globalAlpha = pulse * 0.3;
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
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.2;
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
  ctx.font = '600 11px "JetBrains Mono", monospace';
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
  ctx.font = '600 10px "JetBrains Mono", monospace';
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
  ctx.font = '700 11px "JetBrains Mono", monospace';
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
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, d.size);
      grad.addColorStop(0, 'rgba(6, 8, 12, 0.82)');
      grad.addColorStop(0.55, 'rgba(30, 16, 12, 0.45)');
      grad.addColorStop(1, 'rgba(18, 18, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, d.size, 0, Math.PI * 2);
      ctx.fill();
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
  const palette = FLOOR_THEME_PALETTES[theme];
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.kind === 'barrel') {
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2;
      const r = Math.min(o.w, o.h) / 2;
      const pulse = 0.65 + Math.sin(time * 7) * 0.35;

      ctx.fillStyle = `rgba(249, 115, 22, ${0.1 * pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = o.hitFlash > 0 ? '#fef3c7' : '#2a130b';
      ctx.strokeStyle = o.hitFlash > 0 ? '#ffffff' : COLORS.BARREL;
      ctx.lineWidth = 2.4;
      drawPolygon(ctx, cx, cy, r, 8, Math.PI / 8);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = COLORS.BARREL_CORE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = o.hitFlash > 0 ? '#ffffff' : `rgba(239, 68, 68, ${0.7 + pulse * 0.3})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === 'crate') {
      ctx.fillStyle = o.hitFlash > 0 ? '#94a3b8' : '#1e293b';
      ctx.strokeStyle = o.hitFlash > 0 ? '#f8fafc' : '#64748b';
      ctx.lineWidth = 2;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(o.x + 7, o.y + 7);
      ctx.lineTo(o.x + o.w - 7, o.y + o.h - 7);
      ctx.moveTo(o.x + o.w - 7, o.y + 7);
      ctx.lineTo(o.x + 7, o.y + o.h - 7);
      ctx.stroke();

      if (o.hp / o.maxHp < 0.7) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(o.x + o.w * 0.3, o.y + 4);
        ctx.lineTo(o.x + o.w * 0.55, o.y + o.h * 0.45);
        ctx.lineTo(o.x + o.w * 0.4, o.y + o.h - 4);
        ctx.stroke();
      }
    } else if (o.kind === 'urn') {
      const cx = o.x + o.w / 2;
      const rw = o.w / 2;
      const damage = 1 - o.hp / o.maxHp;
      const flash = o.hitFlash > 0;
      const bodyColor = flash ? '#fef3c7' : '#d97706';
      const edgeColor = flash ? '#ffffff' : '#b45309';

      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(o.x + rw * 0.35, o.y + o.h - 6);
      ctx.lineTo(o.x + rw * 0.35, o.y + o.h * 0.62);
      ctx.lineTo(o.x + rw * 0.16, o.y + o.h * 0.52);
      ctx.lineTo(o.x + rw * 0.22, o.y + 8);
      ctx.arc(cx, o.y + 8, rw * 0.34, Math.PI, 0, true);
      ctx.lineTo(o.x + rw * 0.78, o.y + 8);
      ctx.lineTo(o.x + rw * 0.84, o.y + o.h * 0.52);
      ctx.lineTo(o.x + rw * 0.65, o.y + o.h * 0.62);
      ctx.lineTo(o.x + rw * 0.65, o.y + o.h - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, o.y + 8, rw * 0.34, 3, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (damage > 0.05) {
        const crackCount = Math.floor(damage * 3) + 1;
        const nid = stringHash(o.id);
        ctx.strokeStyle = flash ? '#ffffff' : 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = 1.4;
        for (let c = 0; c < crackCount; c++) {
          const r = ((nid + c * 7) % 100) / 100;
          const ang = r * Math.PI * 2;
          const sx = cx + Math.cos(ang) * (rw * 0.28 + r * 18);
          const sy = o.y + 8 + Math.sin(ang) * 2;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + Math.cos(ang + 0.6) * (8 + r * 12), sy + Math.sin(ang + 0.6) * (8 + r * 12));
          ctx.stroke();
        }
      }
    } else if (o.kind === 'low_cover') {
      const damage = 1 - o.hp / o.maxHp;
      const flash = o.hitFlash > 0;

      ctx.fillStyle = flash ? '#fef3c7' : '#475569';
      ctx.strokeStyle = flash ? '#ffffff' : '#64748b';
      ctx.lineWidth = 2;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

      // Hazard trim along the top edge
      ctx.fillStyle = flash ? '#ffffff' : '#f43f5e';
      for (let s = 0; s < o.w; s += 14) {
        ctx.fillRect(o.x + s, o.y, Math.min(8, o.w - s), 6);
      }

      // Side retention straps
      ctx.strokeStyle = flash ? '#ffffff' : '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(o.x + 6, o.y + o.h / 2);
      ctx.lineTo(o.x + 6, o.y + o.h - 7);
      ctx.moveTo(o.x + o.w - 6, o.y + o.h / 2);
      ctx.lineTo(o.x + o.w - 6, o.y + o.h - 7);
      ctx.stroke();

      if (damage > 0.05) {
        const crackCount = Math.floor(damage * 3) + 1;
        const nid = stringHash(o.id) * 17;
        ctx.strokeStyle = flash ? '#ffffff' : 'rgba(245, 158, 11, 0.65)';
        ctx.lineWidth = 1.4;
        for (let c = 0; c < crackCount; c++) {
          const r = ((nid + c * 13) % 100) / 100;
          const ang = r * Math.PI;
          ctx.beginPath();
          ctx.moveTo(o.x + r * o.w, o.y + o.h);
          ctx.lineTo(
            o.x + r * o.w + Math.cos(ang) * (10 + r * 14),
            o.y + o.h - Math.sin(ang) * (10 + r * 14)
          );
          ctx.stroke();
        }
      }
    } else {
      ctx.fillStyle = palette.pillar;
      ctx.strokeStyle = palette.pillarEdge;
      ctx.lineWidth = 2;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

      ctx.fillStyle = hexRgba(palette.accent, 0.14);
      ctx.fillRect(o.x + 10, o.y + 10, o.w - 20, o.h - 20);
      ctx.strokeStyle = hexRgba(palette.accent, 0.35);
      ctx.lineWidth = 1;
      ctx.strokeRect(o.x + 10, o.y + 10, o.w - 20, o.h - 20);
    }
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
    case 'weapon_free':
    case 'shop_weapon':
      return ped.weaponId ? WEAPON_CATALOG[ped.weaponId].accent : '#38bdf8';
    default:
      return COLORS.TREASURE;
  }
}

function barrelLength(weaponId: WeaponId): number {
  switch (weaponId) {
    case 'railgun':
      return 22;
    case 'scatter_blaster':
      return 11;
    case 'plasma_launcher':
      return 16;
    case 'ricochet_disc':
      return 12;
    case 'arc_cannon':
      return 15;
    case 'sonic_wave':
      return 14;
    case 'plasma_smg':
      return 13;
    default:
      return 17;
  }
}

function drawWeaponBarrel(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  recoil: number,
  flash: boolean,
  accent: string
): void {
  const x0 = 6 - recoil;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = flash ? '#ffffff' : accent;
  ctx.lineWidth = 2;

  switch (weaponId) {
    case 'pulse':
      ctx.fillRect(x0, -4, 17, 8);
      ctx.strokeRect(x0, -4, 17, 8);
      break;
    case 'scatter_blaster':
      for (const off of [-6, 0, 6]) {
        ctx.fillRect(x0 - 2, off - 2, 11, 4);
        ctx.strokeRect(x0 - 2, off - 2, 11, 4);
      }
      break;
    case 'railgun':
      ctx.fillRect(x0, -4, 22, 8);
      ctx.strokeRect(x0, -4, 22, 8);
      ctx.beginPath();
      ctx.moveTo(x0 + 22, -4);
      ctx.lineTo(x0 + 27, 0);
      ctx.lineTo(x0 + 22, 4);
      ctx.closePath();
      ctx.fill();
      break;
    case 'plasma_smg':
      ctx.fillRect(x0, -5.5, 13, 11);
      ctx.strokeRect(x0, -5.5, 13, 11);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x0 + 4, -3);
      ctx.lineTo(x0 + 4, 3);
      ctx.moveTo(x0 + 8, -3);
      ctx.lineTo(x0 + 8, 3);
      ctx.moveTo(x0 + 12, -3);
      ctx.lineTo(x0 + 12, 3);
      ctx.stroke();
      break;
    case 'plasma_launcher':
      ctx.fillRect(x0, -5.5, 16, 11);
      ctx.strokeRect(x0, -5.5, 16, 11);
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.arc(x0 + 16, 0, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'ricochet_disc':
      ctx.fillRect(x0, -3, 12, 6);
      ctx.strokeRect(x0, -3, 12, 6);
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.arc(x0 + 12, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'arc_cannon':
      ctx.fillRect(x0, -4, 15, 8);
      ctx.strokeRect(x0, -4, 15, 8);
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.moveTo(x0 + 15, -4);
      ctx.lineTo(x0 + 19, -8);
      ctx.moveTo(x0 + 15, 4);
      ctx.lineTo(x0 + 19, 8);
      ctx.stroke();
      break;
    case 'sonic_wave':
      ctx.fillRect(x0, -4.5, 14, 9);
      ctx.strokeRect(x0, -4.5, 14, 9);
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.arc(x0 + 14, 0, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    default:
      ctx.fillRect(x0, -4.5, 17, 9);
      ctx.strokeRect(x0, -4.5, 17, 9);
      break;
  }
}

function drawWeaponPedestalGlyph(
  ctx: CanvasRenderingContext2D,
  weaponId: Pedestal['weaponId'],
  accent: string
): void {
  if (weaponId === 'railgun') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -3);
    ctx.lineTo(13, -3);
    ctx.moveTo(-14, 3);
    ctx.lineTo(9, 3);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(8, -5, 6, 6);
  } else if (weaponId === 'plasma_launcher') {
    ctx.fillStyle = '#090b10';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.fillRect(-13, -5, 17, 10);
    ctx.strokeRect(-13, -5, 17, 10);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(10, 0, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (weaponId === 'pulse') {
    ctx.fillStyle = accent;
    ctx.fillRect(-11, -3, 12, 5);
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(9, -6);
    ctx.moveTo(2, 4);
    ctx.lineTo(9, 6);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(8, -2, 3, 3);
  } else if (weaponId === 'scatter_blaster') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    for (const off of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(-5, off - 2.5);
      ctx.lineTo(8, off - 2.5);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(9, -7);
    ctx.lineTo(13, -2);
    ctx.lineTo(9, 3);
    ctx.stroke();
  } else if (weaponId === 'plasma_smg') {
    ctx.fillStyle = accent;
    ctx.fillRect(-12, -4, 14, 7);
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-4, 2);
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 2);
    ctx.moveTo(4, -2);
    ctx.lineTo(4, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(12, -8);
    ctx.stroke();
  } else if (weaponId === 'ricochet_disc') {
    ctx.fillStyle = '#090b10';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
  } else if (weaponId === 'arc_cannon') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(4, -3);
    ctx.moveTo(-6, 3);
    ctx.lineTo(4, 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.lineTo(8, -7);
    ctx.moveTo(4, 3);
    ctx.lineTo(8, 7);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(8, -7, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(8, 7, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (weaponId === 'sonic_wave') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-2, 0, 8, -0.85, 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, 0, 5, -0.65, 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, -3);
    ctx.lineTo(11, 0);
    ctx.lineTo(5, 3);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(2, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(-13, -4, 15, 7);
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(13, -8);
    ctx.moveTo(4, 0);
    ctx.lineTo(14, 0);
    ctx.moveTo(4, 5);
    ctx.lineTo(13, 8);
    ctx.stroke();
  }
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

    ctx.fillStyle = '#141926';
    ctx.strokeStyle = collected ? '#334155' : accent;
    ctx.lineWidth = near ? 2.6 : 2;
    drawPolygon(ctx, x, y, 27, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();

    if (!collected) {
      const bob = Math.sin(time * 4 + ped.pulse) * 3.5;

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
      } else if (ped.kind === 'shop_ammo') {
        ctx.fillStyle = '#090b10';
        ctx.fillRect(-6, -5, 12, 10);
        ctx.strokeRect(-6, -5, 12, 10);
        ctx.fillStyle = accent;
        ctx.fillRect(-2, -9, 4, 4);
        ctx.fillRect(6, -9, 4, 4);
        ctx.strokeStyle = accent;
        ctx.beginPath();
        ctx.moveTo(-4, 3);
        ctx.lineTo(4, 3);
        ctx.stroke();
      } else if (ped.kind === 'weapon_free' || ped.kind === 'shop_weapon') {
        drawWeaponPedestalGlyph(ctx, ped.weaponId, accent);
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
      } else if (ped.kind === 'shop_ammo') {
        resolvedLabel = strings.feedback.ammoLabel;
        resolvedSub = strings.feedback.ammoSub;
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
      } else if (ped.kind === 'shop_weapon' || ped.kind === 'weapon_free') {
        if (ped.weaponId) resolvedLabel = getLocalizedWeapon(ped.weaponId, lang).name;
        resolvedSub = strings.feedback.specialWeaponSub;
      }

      ctx.textAlign = 'center';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(resolvedLabel, x, y + 43);

      if (ped.cost > 0) {
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = canAfford ? COLORS.SHARD : '#fb7185';
        ctx.fillText(`${ped.cost} ◆`, x, y + 58);

        if (near && canAfford) {
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillStyle = '#cbd5e1';
          ctx.fillText(`[${formatKeyCode(interactCode, lang)}]`, x, y - 38);
        }
      } else if (resolvedSub && near) {
        ctx.font = '600 10px "DM Sans", sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(resolvedSub, x, y + 58);
      }
    } else {
      ctx.textAlign = 'center';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText('—', x, y + 42);
    }

    ctx.restore();
  }
}

function drawPickups(ctx: CanvasRenderingContext2D, pickups: PickupEntity[], time: number): void {
  ctx.save();
  for (let i = 0; i < pickups.length; i++) {
    const item = pickups[i];
    const px = item.x;
    const py = item.y + Math.sin(time * 6 + item.id) * 2.5;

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
    } else if (item.kind === 'ammo') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.AMMO;
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(px - 7, py - 7, 14, 14, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090b10';
      ctx.fillRect(px - 3, py - 8, 6, 2.5);
      ctx.fillRect(px - 3, py + 5.5, 6, 2.5);

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px + 3, py - 3, 2, 0, Math.PI * 2);
      ctx.fill();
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

function drawBeams(ctx: CanvasRenderingContext2D, beams: BeamEffect[]): void {
  if (beams.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Additive glow pass for neon beams and electric arcs
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < beams.length; i++) {
    const b = beams[i];
    const alpha = Math.max(0, b.life / b.maxLife);
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = alpha * 0.34;
    ctx.lineWidth = b.width * 3.4 * alpha;
    traceBeamPath(ctx, b);
  }

  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < beams.length; i++) {
    const b = beams[i];
    const alpha = Math.max(0, b.life / b.maxLife);

    ctx.strokeStyle = b.color;
    ctx.globalAlpha = alpha * 0.38;
    ctx.lineWidth = b.width * 2.6 * alpha;
    traceBeamPath(ctx, b);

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
  language: Language = 'es'
): void {
  for (let i = 0; i < player.afterimages.length; i++) {
    const img = player.afterimages[i];
    ctx.save();
    ctx.translate(img.x, img.y);
    ctx.rotate(img.angle);
    ctx.globalAlpha = img.alpha * 0.55;
    ctx.fillStyle = '#38bdf8';
    drawPolygon(ctx, 0, 0, player.radius, 6, 0);
    ctx.fill();
    ctx.restore();
  }

  const isDashing = player.dashTimer > 0;
  const activeW = player.weapons[player.activeWeaponIndex] ?? player.weapons[0];
  const weaponAccent = WEAPON_CATALOG[activeW.id].accent;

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
    const startX = player.x + Math.cos(player.aimAngle) * (player.radius + 14);
    const startY = player.y + Math.sin(player.aimAngle) * (player.radius + 14);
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
  if (blinkSkip) return;

  ctx.save();
  ctx.translate(player.x, player.y);

  if (player.shield > 0) {
    ctx.strokeStyle = COLORS.PLAYER_SHIELD;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
    ctx.lineWidth = player.shield >= 2 ? 2.4 : 1.7;
    drawPolygon(ctx, 0, 0, player.radius + 12, 6, time * 1.1);
    ctx.fill();
    ctx.stroke();
  }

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

  ctx.fillStyle = isDashing ? 'rgba(125, 211, 252, 0.22)' : 'rgba(56, 189, 248, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, player.radius + (isDashing ? 10 : 6), 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(player.aimAngle);
  if (isDashing) {
    ctx.scale(1.24, 0.82);
  }

  const recoil = player.recoilOffset;
  const barrelLen = barrelLength(activeW.id);
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = player.hitFlash > 0 ? '#ffffff' : weaponAccent;
  ctx.lineWidth = 2;
  drawWeaponBarrel(ctx, activeW.id, recoil, player.hitFlash > 0, weaponAccent);

  // Railgun charge beam preview
  if (player.chargeTimer > 0 && activeW.id === 'railgun') {
    const charge = Math.min(1, player.chargeTimer / Math.max(0.01, player.chargeDuration));
    ctx.save();
    const tipX = 6 - recoil + barrelLen + 4;
    ctx.strokeStyle = weaponAccent;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.2 + charge * 0.55;
    ctx.lineWidth = 2 + charge * 3;
    ctx.setLineDash(charge >= 1 ? [] : [10, 6]);
    ctx.beginPath();
    ctx.moveTo(tipX, 0);
    ctx.lineTo(tipX + 860, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp muzzle flash on shot (with subtle additive glow)
  if (player.muzzleFlash > 0) {
    const tipX = 6 - recoil + barrelLen + 4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = weaponAccent;
    ctx.globalAlpha = 0.45;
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

  // Empowered weapon glow
  if (activeW.empoweredShots > 0) {
    const glow = 0.3 + Math.sin(time * 11) * 0.15;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = weaponAccent;
    ctx.globalAlpha = glow;
    ctx.beginPath();
    ctx.arc(3, 0, player.radius + 11 + Math.sin(time * 7) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#0c4a6e';
  ctx.strokeStyle = player.hitFlash > 0 ? '#ffffff' : COLORS.PLAYER;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(player.radius + 2, 0);
  ctx.lineTo(3, -player.radius + 1);
  ctx.lineTo(-player.radius, -player.radius * 0.62);
  ctx.lineTo(-player.radius + 4, 0);
  ctx.lineTo(-player.radius, player.radius * 0.62);
  ctx.lineTo(3, player.radius - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.beginPath();
  ctx.arc(2, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.PLAYER_CORE;
  ctx.beginPath();
  ctx.arc(2, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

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
    ctx.font = '700 9px "JetBrains Mono", monospace';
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
        const sortedGaps = [...gaps].sort((a, b) => a - b);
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
        const sortedGaps = [...gaps].sort((a, b) => a - b);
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

    if (z.kind === 'mortar_strike' || z.kind === 'explosive_elite') {
      if (z.armDelay > 0) {
        const totalArm = Math.max(0.1, z.maxTimer - 0.2);
        const progress = Math.min(1, Math.max(0, 1 - z.armDelay / totalArm));
        ctx.fillStyle = z.kind === 'explosive_elite' ? 'rgba(249, 115, 22, 0.18)' : 'rgba(251, 146, 60, 0.18)';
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

        ctx.fillStyle = z.kind === 'explosive_elite' ? 'rgba(249, 115, 22, 0.32)' : 'rgba(251, 146, 60, 0.3)';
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
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.45 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 3;
  drawPolygon(ctx, 0, 0, radius * 1.05, 8, time * 0.9);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  drawPolygon(ctx, 0, 0, radius * 0.72, 4, -time * 1.6);
  ctx.stroke();

  ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
  ctx.fill();

  const near = dist(player.x, player.y, x, y) <= radius + player.radius + 22;
  const keyLabel = formatKeyCode(interactCode, lang);
  ctx.textAlign = 'center';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const label = near
    ? strings.feedback.floorPortalPrompt
        .replace('{key}', keyLabel)
        .replace('{floor}', String(targetFloor))
    : `[${keyLabel}]`;
  const tw = ctx.measureText(label).width;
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
  lang: Language = 'es'
): void {
  const strings = getStrings(lang);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    ctx.save();

    if (!e.dying && e.bossClones && e.bossClones.length > 0) {
      for (let c = 0; c < e.bossClones.length; c++) {
        const clone = e.bossClones[c];
        ctx.save();
        ctx.globalAlpha = 0.62 + Math.sin(time * 12 + c) * 0.12;
        ctx.translate(clone.x, clone.y);
        ctx.fillStyle = clone.hitFlash > 0 ? '#ffffff' : 'rgba(59, 7, 100, 0.65)';
        ctx.strokeStyle = clone.hitFlash > 0 ? '#ffffff' : COLORS.NAMELESS;
        ctx.lineWidth = 2.4;
        drawPolygon(ctx, 0, 0, clone.radius, 6, clone.angle);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.5;
        drawPolygon(ctx, 0, 0, clone.radius * 0.55, 3, -clone.angle * 1.4);
        ctx.stroke();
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
        } else {
          ctx.strokeStyle = COLORS.RUSHER;
          ctx.beginPath();
          ctx.arc(e.x - 82, e.y + 42, 24 * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.arc(e.x + 82, e.y + 42, 24 * (1 - progress * 0.4), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === 'boss' && e.bossPattern === 'fan_sweep') {
        if (e.bossId === 'nameless') {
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
    drawEnemyBody(ctx, e, time, flash);
    ctx.restore();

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
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(modLabel).width;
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
  flash: boolean
): void {
  if (e.kind === 'rusher') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#3b0718';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.RUSHER;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(e.radius + 4, 0);
    ctx.lineTo(0, -e.radius + 2);
    ctx.lineTo(-e.radius, 0);
    ctx.lineTo(0, e.radius - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : COLORS.RUSHER;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'sniper') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#261142';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.SNIPER;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(e.radius + 5, 0);
    ctx.lineTo(-e.radius + 2, -e.radius * 0.88);
    ctx.lineTo(-e.radius + 7, 0);
    ctx.lineTo(-e.radius + 2, e.radius * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : '#d8b4fe';
    ctx.beginPath();
    ctx.arc(3, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'shotgunner') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#3d1906';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.SHOTGUNNER;
    ctx.lineWidth = 2.4;
    drawPolygon(ctx, 0, 0, e.radius, 6, 0);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = e.telegraphTimer > 0 ? '#ffffff' : '#fdba74';
    ctx.lineWidth = 1.6;
    drawPolygon(ctx, 0, 0, e.radius * 0.5, 6, Math.PI / 6);
    ctx.stroke();
  } else if (e.kind === 'orbiter') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#082c38';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.ORBITER;
    ctx.lineWidth = 2.8;
    drawPolygon(ctx, 0, 0, e.radius, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.6;
    drawPolygon(ctx, 0, 0, e.radius * 0.58, 4, -e.angle * 1.5);
    ctx.stroke();

    ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : COLORS.ORBITER;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'shieldbearer') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#111827';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.SHIELDBEARER;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(e.radius + 2, 0);
    ctx.lineTo(0, -e.radius + 2);
    ctx.lineTo(-e.radius, 0);
    ctx.lineTo(0, e.radius - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = flash ? '#ffffff' : '#60a5fa';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : COLORS.PLAYER_CORE;
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    if (e.shieldArc > 0) {
      const start = (e.aimAngle - e.angle) - e.shieldArc;
      const end = (e.aimAngle - e.angle) + e.shieldArc;
      ctx.save();
      ctx.strokeStyle = COLORS.SHIELDBEARER;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.55 + Math.sin(time * 9) * 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 9, start, end);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 9, start, end);
      ctx.stroke();
      ctx.restore();
    }
  } else if (e.kind === 'predictor') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#26110b';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.PREDICTOR;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(e.radius + 5, 0);
    ctx.lineTo(-e.radius + 2, -e.radius * 0.88);
    ctx.lineTo(-e.radius + 7, 0);
    ctx.lineTo(-e.radius + 2, e.radius * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : '#fde047';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'hex_caster') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#1d0f2d';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.HEX_CASTER;
    ctx.lineWidth = 2.6;
    drawPolygon(ctx, 0, 0, e.radius, 6, Math.PI / 6);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#d8b4fe';
    ctx.lineWidth = 1.5;
    drawPolygon(ctx, 0, 0, e.radius * 0.45, 6, time * 2);
    ctx.stroke();

    ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : COLORS.HEX_CASTER;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'chispa') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#082f49';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.CHISPA;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(e.radius + 5, 0);
    ctx.lineTo(-4, -e.radius * 0.92);
    ctx.lineTo(-e.radius * 0.45, 0);
    ctx.lineTo(-4, e.radius * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : '#a5f3fc';
    ctx.beginPath();
    ctx.arc(2, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'artillero') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#431407';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.ARTILLERO;
    ctx.lineWidth = 2.6;
    drawPolygon(ctx, 0, 0, e.radius, 5, 0);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : '#fb923c';
    ctx.fillRect(0, -5, e.radius + 5, 10);
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (e.kind === 'blindado') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.BLINDADO;
    ctx.lineWidth = 2.8;
    drawPolygon(ctx, 0, 0, e.radius, 6, Math.PI / 6);
    ctx.fill();
    ctx.stroke();

    // Glowing weak core exposed toward the rear to signal flanking vulnerability
    ctx.fillStyle = flash ? '#ffffff' : '#34d399';
    ctx.beginPath();
    ctx.arc(-e.radius * 0.56, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();

    if (e.shieldArc > 0) {
      const start = e.aimAngle - e.angle - e.shieldArc;
      const end = e.aimAngle - e.angle + e.shieldArc;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72 + Math.sin(time * 8) * 0.18;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 10, start, end);
      ctx.stroke();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 10, start, end);
      ctx.stroke();
      ctx.restore();
    }
  } else if (e.kind === 'sombra') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#2e1065';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.SOMBRA;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(e.radius + 4, 0);
    ctx.lineTo(0, -e.radius);
    ctx.lineTo(-e.radius * 0.65, -e.radius * 0.5);
    ctx.lineTo(-e.radius * 0.35, 0);
    ctx.lineTo(-e.radius * 0.65, e.radius * 0.5);
    ctx.lineTo(0, e.radius);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : '#e879f9';
    ctx.beginPath();
    ctx.arc(4, -3, 2.3, 0, Math.PI * 2);
    ctx.arc(4, 3, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'devorador') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#500724';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.DEVORADOR;
    ctx.lineWidth = 3;
    drawPolygon(ctx, 0, 0, e.radius, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f9a8d4';
    ctx.lineWidth = 2;
    drawPolygon(ctx, 0, 0, e.radius * 0.62, 4, -time * 2.5);
    ctx.stroke();

    ctx.fillStyle = (e.vortexTimer ?? 0) > 0 ? '#ffffff' : '#f472b6';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'eco') {
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.fillStyle = flash ? '#ffffff' : '#042f2e';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.ECO;
    ctx.lineWidth = e.isEchoSplit ? 2 : 2.6;
    drawPolygon(ctx, 0, 0, e.radius, 3, 0);
    ctx.fill();
    ctx.stroke();

    if (!e.isEchoSplit) {
      ctx.strokeStyle = '#99f6e4';
      ctx.lineWidth = 1.6;
      drawPolygon(ctx, 0, 0, e.radius * 0.62, 3, Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = flash ? '#ffffff' : '#5eead4';
    ctx.beginPath();
    ctx.arc(0, 0, e.isEchoSplit ? 2.5 : 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'boss') {
    if (e.bossId === 'ibera_lord') {
      const phase = e.bossPhase ?? 1;
      const primary = phase >= 3 ? '#fbbf24' : COLORS.IBERA_LORD;
      const secondary = phase >= 2 ? '#67e8f9' : '#2dd4bf';
      const pulse = 1 + Math.sin(time * (4 + phase * 2)) * 0.04;

      ctx.translate(e.x, e.y);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = flash ? '#ffffff' : '#042c38';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.6;
      drawPolygon(ctx, 0, 0, e.radius, 6, e.angle);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = secondary;
      ctx.lineWidth = 2.4;
      for (let f = 0; f < 3; f++) {
        const ang = e.angle + (f * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (e.radius * 0.55), Math.sin(ang) * (e.radius * 0.55));
        ctx.lineTo(Math.cos(ang) * (e.radius + 14), Math.sin(ang) * (e.radius + 14));
        ctx.stroke();
      }
      drawPolygon(ctx, 0, 0, e.radius * 0.58, 3, -e.angle * 1.4);
      ctx.stroke();

      ctx.fillStyle = flash ? '#ffffff' : primary;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.bossId === 'nameless') {
      const phase = e.bossPhase ?? 1;
      const primary = phase >= 4 ? '#f472b6' : COLORS.NAMELESS;
      const secondary = '#c084fc';
      const pulse = 1 + Math.sin(time * (5 + phase * 1.8)) * 0.05;

      ctx.translate(e.x, e.y);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = flash ? '#ffffff' : '#18052e';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.8;
      drawPolygon(ctx, 0, 0, e.radius, 3, e.angle);
      ctx.fill();
      ctx.stroke();
      drawPolygon(ctx, 0, 0, e.radius * 0.92, 3, -e.angle * 0.8 + Math.PI);
      ctx.stroke();

      for (let s = 0; s < 4; s++) {
        const orbAng = time * 1.8 + (s * Math.PI) / 2;
        const ox = Math.cos(orbAng) * (e.radius + 13);
        const oy = Math.sin(orbAng) * (e.radius + 13);
        ctx.fillStyle = secondary;
        drawPolygon(ctx, ox, oy, 6.5, 4, orbAng);
        ctx.fill();
      }

      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#fdf4ff';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const primary = e.bossEnraged ? '#fbbf24' : COLORS.BOSS;
      const secondary = e.bossEnraged ? '#f43f5e' : '#fbbf24';
      const pulse = 1 + Math.sin(time * (e.bossEnraged ? 11 : 5)) * 0.04;

      ctx.translate(e.x, e.y);
      ctx.scale(pulse, pulse);

      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 12;
      drawPolygon(ctx, 0, 0, e.radius, 8, e.angle);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = flash ? '#ffffff' : '#260814';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.5;
      drawPolygon(ctx, 0, 0, e.radius, 8, e.angle);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : secondary;
      ctx.lineWidth = 2.5;
      drawPolygon(ctx, 0, 0, e.radius * 0.68, 4, -e.angle * 1.4);
      ctx.stroke();
      drawPolygon(ctx, 0, 0, e.radius * 0.68, 4, -e.angle * 1.4 + Math.PI / 4);
      ctx.stroke();

      if (e.bossEnraged) {
        const aura = 1 + Math.sin(time * 13) * 0.12;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)';
        ctx.globalAlpha = 0.35 + Math.sin(time * 10) * 0.2;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.8 * aura, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = 'rgba(251, 191, 36, 0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : secondary;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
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
      ? enemy.radius + 18
      : enemy.shieldArc > 0
        ? enemy.radius + 14
        : enemy.radius + 8;
  const fitScale = (Math.min(width, height) * 0.42) / Math.max(12, extent);

  ctx.translate(cx, cy);
  ctx.scale(fitScale, fitScale);
  drawEnemyBody(ctx, enemy, time, false);
  ctx.restore();
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: ProjectileEntity[],
  time: number
): void {
  if (projectiles.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Additive glow pass for neon projectiles and trails
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i];
    const speed = Math.hypot(p.vx, p.vy) || 1;
    const reach = Math.max(6, Math.min(44, speed * 0.05));
    const tx = p.x - (p.vx / speed) * reach;
    const ty = p.y - (p.vy / speed) * reach;
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = Math.max(1.5, p.radius * 1.4);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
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

    ctx.globalAlpha = 0.32;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = p.fromPlayer ? '#e0f2fe' : '#fff1f2';
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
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
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#090b10';
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    ctx.globalAlpha = Math.min(1, (t.life / t.maxLife) * 1.6);
    const fontSize = Math.round(14 * t.scale);
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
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

  drawFloorAndWalls(ctx, state.room, state.doorsLocked, state.time, state.floorSeed, floorNumber, theme, lang, keybinds);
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
    drawPickups(ctx, state.room.pickups, state.time);
  }
  drawParticles(ctx, state.particles);
  drawEnemies(ctx, state.enemies, state.time, state.language ?? 'es');
  drawPlayer(
    ctx,
    state.player,
    state.mouseWorldX,
    state.mouseWorldY,
    state.showReticle,
    state.time,
    state.language ?? 'es'
  );
  if (theme === 'void') {
    drawVoidDarkness(ctx, state.room, state.player, state.enemies, state.time);
  }
  drawBeams(ctx, state.beams);
  drawProjectiles(ctx, state.projectiles, state.time);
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

  applyBrightnessPass(ctx, vp.width, vp.height, state.brightness ?? 1);
}

function applyBrightnessPass(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  brightness: number
): void {
  if (brightness < 0.99) {
    const dimAlpha = Math.max(0, Math.min(0.55, (1 - brightness) * 1.15));
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${dimAlpha})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (brightness > 1.01) {
    const liftAlpha = Math.max(0, Math.min(0.18, (brightness - 1) * 0.45));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(210, 230, 255, ${liftAlpha})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

export function renderTitleBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  pointerNormX: number,
  pointerNormY: number,
  brightness = 1
): void {
  ctx.save();
  ctx.fillStyle = COLORS.BG;
  ctx.fillRect(0, 0, width, height);

  const panX = ((time * 12) % 64) + (pointerNormX - 0.5) * -14;
  const panY = ((time * 8) % 64) + (pointerNormY - 0.5) * -10;

  ctx.strokeStyle = COLORS.GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -64 + panX; x < width + 64; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = -64 + panY; y < height + 64; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const cx = width * 0.5 + (pointerNormX - 0.5) * 18;
  const cy = height * 0.5 + (pointerNormY - 0.5) * 12;
  const scale = Math.min(width, height) / 760;

  // Subtle volumetric light beams converging toward centered crypt sanctum
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamSweep = Math.sin(time * 0.35) * 0.06;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
  ctx.beginPath();
  ctx.moveTo(width * (0.18 + beamSweep), 0);
  ctx.lineTo(width * (0.34 + beamSweep), 0);
  ctx.lineTo(cx + 120 * scale, height);
  ctx.lineTo(cx - 190 * scale, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(45, 212, 191, 0.035)';
  ctx.beginPath();
  ctx.moveTo(width * (0.68 - beamSweep), 0);
  ctx.lineTo(width * (0.84 - beamSweep), 0);
  ctx.lineTo(cx + 210 * scale, height);
  ctx.lineTo(cx - 110 * scale, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Centered pulsing crypt sanctum rune assembly
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const pulse = 0.85 + 0.15 * Math.sin(time * 1.9);
  ctx.fillStyle = 'rgba(45, 212, 191, 0.04)';
  ctx.beginPath();
  ctx.arc(0, 0, 275 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(56, 189, 248, 0.035)';
  ctx.beginPath();
  ctx.arc(0, 0, 215, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(45, 212, 191, ${0.14 + 0.08 * pulse})`;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, 0, 0, 248, 8, time * 0.12);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.2;
  drawPolygon(ctx, 0, 0, 212, 8, -time * 0.16 + Math.PI / 8);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 63, 94, 0.16)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 174, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < TITLE_SATELLITES.length; i++) {
    const sat = TITLE_SATELLITES[i];
    const ang = time * 0.45 + sat.offset;
    const sx = Math.cos(ang) * sat.dist;
    const sy = Math.sin(ang) * sat.dist;
    ctx.fillStyle = 'rgba(13, 17, 26, 0.85)';
    ctx.strokeStyle = sat.color;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.6;
    drawPolygon(ctx, sx, sy, sat.r, sat.sides, ang * 1.8);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, 0, 0, 128, 6, time * 0.24);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.12)';
  ctx.lineWidth = 1.2;
  drawPolygon(ctx, 0, 0, 96, 4, -time * 0.35);
  ctx.stroke();
  ctx.restore();

  // Floating ambient crypt embers/sparks at 60 FPS (zero allocations)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  for (let i = 0; i < TITLE_PARTICLES.length; i++) {
    const p = TITLE_PARTICLES[i];
    const px = (((p.xFrac * safeW + time * p.vx + (pointerNormX - 0.5) * 16) % safeW) + safeW) % safeW;
    const py = (((p.yFrac * safeH + time * p.vy + (pointerNormY - 0.5) * 12) % safeH) + safeH) % safeH;
    ctx.globalAlpha = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(time * 2.4 + p.phase));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Radial darkening vignette for clean contrast behind central UI & corner badges
  if (!cachedTitleScrim || cachedTitleScrimW !== width || cachedTitleScrimH !== height) {
    cachedTitleScrimW = width;
    cachedTitleScrimH = height;
    cachedTitleScrim = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.16,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    cachedTitleScrim.addColorStop(0, 'rgba(9, 11, 16, 0.58)');
    cachedTitleScrim.addColorStop(0.55, 'rgba(9, 11, 16, 0.72)');
    cachedTitleScrim.addColorStop(1, 'rgba(5, 7, 11, 0.94)');
  }
  ctx.fillStyle = cachedTitleScrim;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
  applyBrightnessPass(ctx, width, height, brightness);
}
