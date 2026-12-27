import { createSeededRng } from './dungeon';
import { getDoorRect } from './physics';
import { ParticleIntensity, VisualQuality } from './settings';
import { COLORS, FloorNumber, FloorTheme, Obstacle, RoomData, RoomType, WORLD } from './types';

export interface BiomeWallLight {
  x: number;
  y: number;
  color: string;
  radius: number;
  intensity: number;
  kind: 'torch' | 'conduit' | 'crystal' | 'vent' | 'prism';
  phase: number;
}

export interface BiomeTilesetSpec {
  theme: FloorTheme;
  floorBase: string;
  floorAlt: string;
  floorShade: string;
  seamColor: string;
  wallTop: string;
  wallFront: string;
  wallFrontDeep: string;
  wallHighlight: string;
  wallBevel: string;
  pillarTop: string;
  pillarFront: string;
  pillarEdge: string;
  accent: string;
  accentAlt: string;
  torchColor: string;
  moteColor: string;
  moteAltColor: string;
  moteSpeed: number;
  wallLightKind: 'torch' | 'conduit' | 'crystal' | 'vent' | 'prism';
}

const BIOME_SPECS: Record<FloorTheme, BiomeTilesetSpec> = {
  crypt: {
    theme: 'crypt',
    floorBase: '#3a2b36',
    floorAlt: '#44333f',
    floorShade: '#2d212b',
    seamColor: 'rgba(18, 10, 24, 0.56)',
    wallTop: '#161021',
    wallFront: '#4e415e',
    wallFrontDeep: '#2e243b',
    wallHighlight: 'rgba(245, 224, 210, 0.34)',
    wallBevel: '#635375',
    pillarTop: '#564768',
    pillarFront: '#2e243b',
    pillarEdge: '#0b0514',
    accent: '#f43f5e',
    accentAlt: '#fbbf24',
    torchColor: '#fbbf24',
    moteColor: '#fde68a',
    moteAltColor: '#fda4af',
    moteSpeed: 10,
    wallLightKind: 'torch',
  },
  reactor: {
    theme: 'reactor',
    floorBase: '#1b2c38',
    floorAlt: '#223645',
    floorShade: '#13202a',
    seamColor: 'rgba(8, 14, 22, 0.56)',
    wallTop: '#0d151d',
    wallFront: '#2c4658',
    wallFrontDeep: '#182b38',
    wallHighlight: 'rgba(103, 232, 249, 0.36)',
    wallBevel: '#3e627a',
    pillarTop: '#36566c',
    pillarFront: '#1a2d3a',
    pillarEdge: '#070e14',
    accent: '#22d3ee',
    accentAlt: '#fbbf24',
    torchColor: '#22d3ee',
    moteColor: '#67e8f9',
    moteAltColor: '#fdba74',
    moteSpeed: 19,
    wallLightKind: 'conduit',
  },
  void: {
    theme: 'void',
    floorBase: '#221536',
    floorAlt: '#2a1a42',
    floorShade: '#180f28',
    seamColor: 'rgba(10, 4, 18, 0.6)',
    wallTop: '#0d0718',
    wallFront: '#3a245e',
    wallFrontDeep: '#201338',
    wallHighlight: 'rgba(216, 180, 254, 0.42)',
    wallBevel: '#51347f',
    pillarTop: '#452b6d',
    pillarFront: '#211338',
    pillarEdge: '#090312',
    accent: '#c084fc',
    accentAlt: '#f472b6',
    torchColor: '#d946ef',
    moteColor: '#d8b4fe',
    moteAltColor: '#f472b6',
    moteSpeed: 14,
    wallLightKind: 'crystal',
  },
  foundry: {
    theme: 'foundry',
    floorBase: '#2b1b15',
    floorAlt: '#362119',
    floorShade: '#1e120e',
    seamColor: 'rgba(12, 6, 4, 0.62)',
    wallTop: '#120a07',
    wallFront: '#4a2c20',
    wallFrontDeep: '#291610',
    wallHighlight: 'rgba(251, 146, 60, 0.42)',
    wallBevel: '#673d2b',
    pillarTop: '#563325',
    pillarFront: '#2a1610',
    pillarEdge: '#0c0503',
    accent: '#f97316',
    accentAlt: '#fbbf24',
    torchColor: '#fb923c',
    moteColor: '#fbbf24',
    moteAltColor: '#f97316',
    moteSpeed: 20,
    wallLightKind: 'vent',
  },
  cryo: {
    theme: 'cryo',
    floorBase: '#132a3c',
    floorAlt: '#1a374d',
    floorShade: '#0d1e2b',
    seamColor: 'rgba(6, 14, 24, 0.54)',
    wallTop: '#07121c',
    wallFront: '#244b69',
    wallFrontDeep: '#132b3e',
    wallHighlight: 'rgba(224, 242, 254, 0.46)',
    wallBevel: '#36688e',
    pillarTop: '#2e5d80',
    pillarFront: '#152e42',
    pillarEdge: '#050c14',
    accent: '#7dd3fc',
    accentAlt: '#fde68a',
    torchColor: '#e0f2fe',
    moteColor: '#e0f2fe',
    moteAltColor: '#fde68a',
    moteSpeed: 10,
    wallLightKind: 'prism',
  },
};

export function getBiomeTilesetSpec(input: FloorNumber | FloorTheme): BiomeTilesetSpec {
  if (input === 1 || input === 'crypt') return BIOME_SPECS.crypt;
  if (input === 2 || input === 'reactor') return BIOME_SPECS.reactor;
  if (input === 4 || input === 'foundry') return BIOME_SPECS.foundry;
  if (input === 5 || input === 'cryo') return BIOME_SPECS.cryo;
  return BIOME_SPECS.void;
}

export function getThemeForFloor(floorNumber: FloorNumber): FloorTheme {
  if (floorNumber === 2) return 'reactor';
  if (floorNumber === 3) return 'void';
  if (floorNumber === 4) return 'foundry';
  if (floorNumber === 5) return 'cryo';
  return 'crypt';
}

function hexRgba(hex: string, alpha: number): string {
  const h = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = Number.parseInt(h.slice(0, 2), 16);
  const g = Number.parseInt(h.slice(2, 4), 16);
  const b = Number.parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function hashStringDeterministic(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getRoomFrameAccent(type: RoomType, spec: BiomeTilesetSpec): string {
  if (type === 'boss') return COLORS.WALL_EDGE_BOSS;
  if (type === 'challenge') return '#fbbf24';
  if (type === 'treasure') return COLORS.WALL_EDGE_TREASURE;
  if (type === 'shop') return COLORS.WALL_EDGE_SHOP;
  return spec.accent;
}

/** Deterministic mounted torches/conduits/crystal sconces positioned clear of doors. */
export function getRoomWallLights(room: RoomData, theme: FloorTheme): BiomeWallLight[] {
  const spec = getBiomeTilesetSpec(theme);
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const wt = WORLD.WALL_THICKNESS;
  const lights: BiomeWallLight[] = [];

  const northPositions = [wt + 150, wt + 355, W - wt - 355, W - wt - 150];
  const southPositions = [wt + 220, W - wt - 220];
  const sidePositions = [wt + 145, H - wt - 145];

  const isClearOfDoor = (x: number, y: number, dir: 'north' | 'south' | 'east' | 'west'): boolean => {
    if (!room.doors[dir]) return true;
    const rect = getDoorRect(dir);
    return x < rect.x - 42 || x > rect.x + rect.w + 42 || y < rect.y - 42 || y > rect.y + rect.h + 42;
  };

  let idx = 0;
  for (const x of northPositions) {
    if (isClearOfDoor(x, wt - 14, 'north')) {
      lights.push({
        x,
        y: wt - 14,
        color: idx % 2 === 0 ? spec.torchColor : spec.accent,
        radius: 145,
        intensity: theme === 'crypt' ? 0.56 : 0.48,
        kind: spec.wallLightKind,
        phase: idx * 1.37,
      });
      idx++;
    }
  }
  for (const x of southPositions) {
    if (isClearOfDoor(x, H - wt + 10, 'south')) {
      lights.push({
        x,
        y: H - wt + 10,
        color: spec.accent,
        radius: 118,
        intensity: 0.34,
        kind: spec.wallLightKind,
        phase: idx * 1.71,
      });
      idx++;
    }
  }
  for (const y of sidePositions) {
    if (isClearOfDoor(wt - 10, y, 'west')) {
      lights.push({
        x: wt - 10,
        y,
        color: spec.torchColor,
        radius: 120,
        intensity: 0.36,
        kind: spec.wallLightKind,
        phase: idx * 1.19,
      });
      idx++;
    }
    if (isClearOfDoor(W - wt + 10, y, 'east')) {
      lights.push({
        x: W - wt + 10,
        y,
        color: spec.torchColor,
        radius: 120,
        intensity: 0.36,
        kind: spec.wallLightKind,
        phase: idx * 1.53,
      });
      idx++;
    }
  }

  return lights;
}

const BIOME_CACHE = new Map<string, HTMLCanvasElement>();
const BIOME_CACHE_KEYS: string[] = [];
const BIOME_CACHE_MAX = 20;

export function clearTilesetCache(): void {
  BIOME_CACHE.clear();
  BIOME_CACHE_KEYS.length = 0;
}

export function getTilesetCacheSize(): number {
  return BIOME_CACHE.size;
}

function touchCacheKey(key: string): void {
  const idx = BIOME_CACHE_KEYS.indexOf(key);
  if (idx >= 0 && idx < BIOME_CACHE_KEYS.length - 1) {
    BIOME_CACHE_KEYS.splice(idx, 1);
    BIOME_CACHE_KEYS.push(key);
  }
}

export function getOrBakeRoomTileset(
  room: RoomData,
  floorSeed: number,
  floorNumber: FloorNumber,
  theme: FloorTheme,
  quality: VisualQuality,
  language: string,
  kbSignature: string,
  drawGuideOverlay: (ctx: CanvasRenderingContext2D) => void
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${room.key}|${floorSeed}|${floorNumber}|${theme}|${quality}|${language}|${kbSignature}`;
  const hit = BIOME_CACHE.get(key);
  if (hit) {
    touchCacheKey(key);
    return hit;
  }

  const canvas = document.createElement('canvas');
  canvas.width = WORLD.ROOM_WIDTH;
  canvas.height = WORLD.ROOM_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  bakeBiomeRoom(ctx, room, floorSeed, theme, quality);
  drawGuideOverlay(ctx);

  BIOME_CACHE.set(key, canvas);
  BIOME_CACHE_KEYS.push(key);
  const maxEntries = quality === 'medium' ? 12 : BIOME_CACHE_MAX;
  while (BIOME_CACHE_KEYS.length > maxEntries) {
    const evict = BIOME_CACHE_KEYS.shift();
    if (evict !== undefined) BIOME_CACHE.delete(evict);
  }
  return canvas;
}

function bakeFloorTiles(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  spec: BiomeTilesetSpec,
  rng: () => number,
  quality: VisualQuality
): void {
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const wt = WORLD.WALL_THICKNESS;
  const tile = WORLD.TILE_SIZE;
  const cols = Math.ceil((W - wt * 2) / tile);
  const rows = Math.ceil((H - wt * 2) / tile);

  ctx.fillStyle = spec.floorBase;
  ctx.fillRect(wt, wt, W - wt * 2, H - wt * 2);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = wt + c * tile;
      const ty = wt + r * tile;
      const tw = Math.min(tile, W - wt - tx);
      const th = Math.min(tile, H - wt - ty);
      const roll = rng();

      if (spec.theme === 'crypt') {
        // Warm dusty plum-brown carved flagstones matching the Neon Crypt visual boards
        ctx.fillStyle = roll < 0.38 ? spec.floorAlt : roll < 0.56 ? spec.floorShade : spec.floorBase;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.strokeStyle = spec.seamColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(tx + 1, ty + 1, tw - 2, th - 2);

        // Warm top/left chunky pixel bevel highlight
        ctx.fillStyle = 'rgba(248, 224, 212, 0.08)';
        ctx.fillRect(tx + 2, ty + 2, tw - 4, 3);
        ctx.fillRect(tx + 2, ty + 2, 3, th - 4);
        // Subtle lower-right recessed shade lip
        ctx.fillStyle = 'rgba(12, 6, 18, 0.24)';
        ctx.fillRect(tx + 2, ty + th - 5, tw - 4, 3);

        // Occasional chipped crack, mossy brick pebble, or ancient floor glyph
        if (roll > 0.88 && quality !== 'low') {
          ctx.strokeStyle = hexRgba(rng() < 0.55 ? spec.accentAlt : spec.accent, 0.22);
          ctx.lineWidth = 2;
          ctx.strokeRect(tx + 12, ty + 12, tw - 24, th - 24);
          ctx.fillStyle = hexRgba(spec.accentAlt, 0.14);
          ctx.fillRect(tx + tw / 2 - 4, ty + th / 2 - 4, 8, 8);
        } else if (roll < 0.16) {
          ctx.strokeStyle = 'rgba(18, 10, 24, 0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx + 10 + rng() * 12, ty + 8);
          ctx.lineTo(tx + tw * 0.52, ty + th * 0.48);
          ctx.lineTo(tx + tw - 10 - rng() * 10, ty + th - 8);
          ctx.stroke();
        } else if (roll > 0.62 && roll < 0.72) {
          ctx.fillStyle = 'rgba(26, 14, 28, 0.35)';
          ctx.fillRect(tx + 12, ty + 18, 6, 4);
          ctx.fillRect(tx + 36, ty + 34, 4, 4);
        }
      } else if (spec.theme === 'reactor') {
        // Bolted steel deck plates and recessed grates
        ctx.fillStyle = (r + c) % 2 === 0 ? spec.floorBase : spec.floorAlt;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);

        // Corner rivets
        if (quality !== 'low' || (r + c) % 2 === 0) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
          ctx.fillRect(tx + 4, ty + 4, 2, 2);
          ctx.fillRect(tx + tw - 6, ty + 4, 2, 2);
          ctx.fillRect(tx + 4, ty + th - 6, 2, 2);
          ctx.fillRect(tx + tw - 6, ty + th - 6, 2, 2);
        }

        // Industrial recessed grates revealing dark coolant ducts
        if ((r === 2 || r === rows - 3) && c >= 2 && c <= cols - 3 && c % 2 === 0) {
          ctx.fillStyle = '#04080d';
          ctx.fillRect(tx + 6, ty + 8, tw - 12, th - 16);
          ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
          ctx.fillRect(tx + 8, ty + th / 2 - 2, tw - 16, 4);
          ctx.fillStyle = '#1b2f3d';
          for (let gx = tx + 10; gx < tx + tw - 8; gx += 8) {
            ctx.fillRect(gx, ty + 8, 3, th - 16);
          }
        }
      } else if (spec.theme === 'foundry') {
        // Dark cracked basalt slabs with molten magma fissures & industrial grates
        ctx.fillStyle = roll < 0.34 ? spec.floorShade : roll < 0.68 ? spec.floorBase : spec.floorAlt;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.strokeStyle = spec.seamColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);

        if ((r === 2 || r === rows - 3) && c >= 2 && c <= cols - 3 && c % 3 === 1) {
          ctx.fillStyle = '#180904';
          ctx.fillRect(tx + 6, ty + 8, tw - 12, th - 16);
          ctx.fillStyle = 'rgba(234, 88, 12, 0.32)';
          ctx.fillRect(tx + 8, ty + 12, tw - 16, th - 24);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
          ctx.fillRect(tx + 8, ty + th / 2 - 2, tw - 16, 4);
          ctx.fillStyle = '#2c1710';
          for (let gx = tx + 10; gx < tx + tw - 8; gx += 9) {
            ctx.fillRect(gx, ty + 8, 3, th - 16);
          }
        } else if (roll > 0.78 && quality !== 'low') {
          ctx.strokeStyle = hexRgba(rng() < 0.6 ? spec.accent : '#ef4444', 0.28);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(tx + 4, ty + th * (0.2 + rng() * 0.6));
          ctx.lineTo(tx + tw * 0.5, ty + th * 0.5);
          ctx.lineTo(tx + tw - 4, ty + th * (0.15 + rng() * 0.7));
          ctx.stroke();
        }
      } else if (spec.theme === 'cryo') {
        // Glacial crystal & astronomical marble slabs with subtle gold/white inlays
        ctx.fillStyle =
          (r + c) % 2 === 0
            ? spec.floorBase
            : roll < 0.45
              ? spec.floorAlt
              : spec.floorShade;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.strokeStyle = spec.seamColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);

        // Ice sheen diagonal highlight
        if ((r + c) % 3 === 0) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.04)';
          ctx.beginPath();
          ctx.moveTo(tx + 2, ty + 2);
          ctx.lineTo(tx + tw * 0.55, ty + 2);
          ctx.lineTo(tx + 2, ty + th * 0.55);
          ctx.closePath();
          ctx.fill();
        }

        if (roll > 0.82 && quality !== 'low') {
          ctx.strokeStyle =
            rng() < 0.45 ? 'rgba(253, 230, 138, 0.24)' : 'rgba(186, 230, 253, 0.24)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(tx + tw * 0.5, ty + 10);
          ctx.lineTo(tx + tw - 10, ty + th * 0.5);
          ctx.lineTo(tx + tw * 0.5, ty + th - 10);
          ctx.lineTo(tx + 10, ty + th * 0.5);
          ctx.closePath();
          ctx.stroke();
        }
      } else {
        // Void fractured basalt slabs with glowing magenta/violet fissures
        ctx.fillStyle = roll < 0.3 ? spec.floorShade : roll < 0.65 ? spec.floorBase : spec.floorAlt;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.strokeStyle = spec.seamColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);

        if (roll > 0.8 && quality !== 'low') {
          ctx.strokeStyle = hexRgba(rng() < 0.65 ? spec.accent : spec.accentAlt, 0.22);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tx + 4, ty + th * (0.2 + rng() * 0.6));
          ctx.lineTo(tx + tw * 0.48, ty + th * 0.5);
          ctx.lineTo(tx + tw - 4, ty + th * (0.15 + rng() * 0.7));
          ctx.stroke();
        }
      }
    }
  }

  // Biome floor conduits / abyss stars / dust patches
  const innerW = W - wt * 2;
  const innerH = H - wt * 2;
  if (spec.theme === 'reactor') {
    // Coolant pipes running symmetrically beneath glass channels
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wt + 48, wt + 44);
    ctx.lineTo(W - wt - 48, wt + 44);
    ctx.moveTo(wt + 48, H - wt - 44);
    ctx.lineTo(W - wt - 48, H - wt - 44);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Floor braided cables
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const y = wt + 80 + rng() * (innerH - 160);
      ctx.beginPath();
      ctx.moveTo(wt + 12, y);
      ctx.quadraticCurveTo(W / 2, y + (rng() - 0.5) * 60, W - wt - 12, y);
      ctx.stroke();
    }
  } else if (spec.theme === 'foundry') {
    // Symmetric recessed magma channels framing the foundry floor (low-glare for projectile clarity)
    const chY1 = wt + 34;
    const chY2 = H - wt - 44;
    for (const cy of [chY1, chY2]) {
      ctx.fillStyle = 'rgba(124, 45, 18, 0.34)';
      ctx.fillRect(wt + 64, cy, W - (wt + 64) * 2, 10);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
      ctx.fillRect(wt + 70, cy + 2, W - (wt + 70) * 2, 6);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
      ctx.fillRect(wt + 76, cy + 4, W - (wt + 76) * 2, 2);
    }
    if (room.type === 'boss') {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 148, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 166, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (spec.theme === 'cryo') {
    // Astronomical astrolabe rings & crisp starlight accents (low-glare for high projectile contrast)
    const cxA = W / 2;
    const cyA = H / 2;
    ctx.strokeStyle = room.type === 'boss' ? 'rgba(125, 211, 252, 0.26)' : 'rgba(125, 211, 252, 0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cxA, cyA, 142, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = room.type === 'boss' ? 'rgba(253, 230, 138, 0.2)' : 'rgba(253, 230, 138, 0.1)';
    ctx.beginPath();
    ctx.arc(cxA, cyA, 162, 0, Math.PI * 2);
    ctx.stroke();
    for (let s = 0; s < 28; s++) {
      ctx.fillStyle = s % 3 === 0 ? 'rgba(253, 230, 138, 0.28)' : 'rgba(224, 242, 254, 0.24)';
      const sx = wt + rng() * innerW;
      const sy = wt + rng() * innerH;
      const sr = 1 + rng() * 1.4;
      ctx.fillRect(sx, sy, sr, sr);
    }
  } else if (spec.theme === 'void') {
    // Subtle concentric runic rings in combat & boss rooms
    if (room.type === 'combat' || room.type === 'boss') {
      const ringAlpha = room.type === 'boss' ? 0.2 : 0.11;
      ctx.strokeStyle = hexRgba(spec.accent, ringAlpha);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 138, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hexRgba(spec.accentAlt, ringAlpha * 0.8);
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 152, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Starlight flecks embedded in abyssal cracks
    for (let s = 0; s < 26; s++) {
      ctx.fillStyle = s % 3 === 0 ? 'rgba(244, 114, 182, 0.26)' : 'rgba(216, 180, 254, 0.22)';
      const sx = wt + rng() * innerW;
      const sy = wt + rng() * innerH;
      const sr = 1 + rng() * 1.4;
      ctx.fillRect(sx, sy, sr, sr);
    }
  } else {
    // Crypt ancient dust near perimeter + cracked rune patches
    const dustPatches = 6;
    for (let d = 0; d < dustPatches; d++) {
      const dx = d % 2 === 0 ? wt + rng() * 90 : W - wt - rng() * 90;
      const dy = wt + rng() * innerH;
      const gr = ctx.createRadialGradient(dx, dy, 0, dx, dy, 38 + rng() * 34);
      gr.addColorStop(0, 'rgba(148, 163, 184, 0.08)');
      gr.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(dx, dy, 72, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle radial arena focus glow keeping center brighter than corners
  const centerGlow = ctx.createRadialGradient(W / 2, H / 2, 70, W / 2, H / 2, W * 0.56);
  centerGlow.addColorStop(0, hexRgba(spec.accent, 0.055));
  centerGlow.addColorStop(0.6, 'rgba(9, 11, 16, 0)');
  centerGlow.addColorStop(1, 'rgba(2, 4, 8, 0.42)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(wt, wt, innerW, innerH);
}

function bake25DWalls(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  spec: BiomeTilesetSpec
): void {
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const wt = WORLD.WALL_THICKNESS;
  const faceH = 26;
  const frameAccent = getRoomFrameAccent(room.type, spec);
  const rng = createSeededRng(hashStringDeterministic(`wall:${room.key}:${spec.theme}`));

  // Deep dark outer ink framing matching the reference boards
  ctx.fillStyle = '#0b0614';
  ctx.fillRect(0, 0, W, wt);
  ctx.fillRect(0, H - wt, W, wt);
  ctx.fillRect(0, 0, wt, H);
  ctx.fillRect(W - wt, 0, wt, H);

  // Helper to paint chunky pixel-art staggered bricks inside any rectangular wall region
  const drawBrickBand = (
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    brickW: number,
    brickH: number,
    lightCol: string,
    midCol: string,
    darkCol: string
  ) => {
    const rows = Math.ceil(rh / brickH);
    for (let r = 0; r < rows; r++) {
      const by = ry + r * brickH;
      const bh = Math.min(brickH, ry + rh - by);
      if (bh < 3) continue;
      const stagger = (r % 2) * Math.floor(brickW * 0.5);
      for (let bx = rx - stagger; bx < rx + rw; bx += brickW) {
        const cx0 = Math.max(rx, bx);
        const cx1 = Math.min(rx + rw, bx + brickW);
        const bw = cx1 - cx0;
        if (bw < 4) continue;
        const tone = rng();
        // Mortar gap in deep ink
        ctx.fillStyle = '#0a0514';
        ctx.fillRect(cx0, by, bw, bh);
        // Inner brick face
        ctx.fillStyle = tone < 0.28 ? darkCol : tone > 0.72 ? lightCol : midCol;
        ctx.fillRect(cx0 + 2, by + 2, Math.max(1, bw - 4), Math.max(1, bh - 4));
        // Crisp top-left pixel bevel highlight
        ctx.fillStyle = 'rgba(248, 232, 224, 0.16)';
        ctx.fillRect(cx0 + 2, by + 2, Math.max(1, bw - 4), 2);
        ctx.fillRect(cx0 + 2, by + 2, 2, Math.max(1, bh - 4));
        // Bottom shade lip
        ctx.fillStyle = 'rgba(8, 3, 14, 0.34)';
        ctx.fillRect(cx0 + 2, by + bh - 4, Math.max(1, bw - 4), 2);
        // Occasional pixel crack chip
        if (tone > 0.88 && bw >= 18 && bh >= 10) {
          ctx.fillStyle = '#0a0514';
          ctx.fillRect(cx0 + Math.floor(bw * 0.45), by + 3, 2, 5);
          ctx.fillRect(cx0 + Math.floor(bw * 0.45) + 2, by + 6, 2, 3);
        }
      }
    }
  };

  // Top parapet cap stones along all 4 outer rims
  drawBrickBand(0, 0, W, wt - faceH, 44, 18, spec.wallBevel, spec.wallFrontDeep, spec.wallTop);
  drawBrickBand(0, H - wt + 10, W, wt - 10, 44, 18, spec.wallBevel, spec.wallFrontDeep, spec.wallTop);
  drawBrickBand(0, 0, wt - 14, H, 32, 22, spec.wallBevel, spec.wallFrontDeep, spec.wallTop);
  drawBrickBand(W - wt + 14, 0, wt - 14, H, 32, 22, spec.wallBevel, spec.wallFrontDeep, spec.wallTop);

  // 2.5D vertical chunky brick facade on North wall
  drawBrickBand(wt, wt - faceH, W - wt * 2, faceH, 36, 13, spec.wallBevel, spec.wallFront, spec.wallFrontDeep);

  // Biome horizontal energy / magma / frost seams embedded in North wall bricks
  if (spec.theme === 'crypt') {
    // Tattered royal castle banners / tapestries hanging along the North stone facade
    const bannerXs = [wt + 92, wt + 250, W - wt - 278, W - wt - 120];
    for (let bi = 0; bi < bannerXs.length; bi++) {
      const bx = bannerXs[bi];
      const by = wt - faceH + 2;
      if (room.doors.north && bx > W / 2 - WORLD.DOOR_WIDTH * 0.72 && bx < W / 2 + WORLD.DOOR_WIDTH * 0.62) continue;
      ctx.fillStyle = '#0a0514';
      ctx.fillRect(bx - 2, by - 2, 24, 30);
      ctx.fillStyle = bi % 2 === 0 ? '#7f1d2f' : '#3e235c';
      ctx.fillRect(bx, by, 20, 24);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(bx - 2, by, 24, 3);
      ctx.fillRect(bx + 8, by + 7, 4, 10);
      ctx.fillRect(bx + 5, by + 10, 10, 3);
      ctx.fillStyle = '#0a0514';
      ctx.fillRect(bx + 6, by + 21, 8, 4);
    }

    // Pixel-art wall bottle shelf, bar counter with brass taps, and upright piano (inspired by Contexto/images.jpeg!)
    const drawHangingBottleShelf = (sx: number, sy: number) => {
      if (room.doors.north && sx + 64 > W / 2 - WORLD.DOOR_WIDTH * 0.75 && sx < W / 2 + WORLD.DOOR_WIDTH * 0.75) return;
      ctx.fillStyle = '#2d1812';
      ctx.fillRect(sx, sy, 62, 24);
      ctx.fillStyle = '#8b5232';
      ctx.fillRect(sx + 1, sy, 60, 3); // top cornice
      ctx.fillRect(sx + 1, sy + 11, 60, 3); // mid shelf
      ctx.fillRect(sx + 1, sy + 21, 60, 3); // bottom shelf
      ctx.fillRect(sx + 1, sy, 4, 24); // left bracket
      ctx.fillRect(sx + 57, sy, 4, 24); // right bracket
      // Green & blue glass bottles sitting neatly on both shelves
      const bottles = [
        [sx + 8, sy + 4, '#15803d', '#4ade80'],
        [sx + 18, sy + 3, '#0284c7', '#7dd3fc'],
        [sx + 30, sy + 4, '#15803d', '#86efac'],
        [sx + 44, sy + 3, '#166534', '#4ade80'],
        [sx + 10, sy + 14, '#166534', '#4ade80'],
        [sx + 22, sy + 14, '#0369a1', '#38bdf8'],
        [sx + 36, sy + 13, '#15803d', '#86efac'],
        [sx + 48, sy + 14, '#0e7490', '#67e8f9'],
      ] as const;
      for (const [bx, by, dark, hi] of bottles) {
        ctx.fillStyle = dark;
        ctx.fillRect(bx, by + 2, 6, 5);
        ctx.fillRect(bx + 2, by, 2, 2);
        ctx.fillStyle = hi;
        ctx.fillRect(bx + 1, by + 3, 2, 3);
      }
    };
    const drawUprightPiano = (px: number, py: number) => {
      if (room.doors.north && px + 58 > W / 2 - WORLD.DOOR_WIDTH * 0.78 && px < W / 2 + WORLD.DOOR_WIDTH * 0.78) return;
      ctx.fillStyle = '#0a0514';
      ctx.fillRect(px - 2, py - 2, 58, 38);
      // Warm walnut upright piano casing
      ctx.fillStyle = '#5c311f';
      ctx.fillRect(px, py, 54, 34);
      ctx.fillStyle = '#9c603d';
      ctx.fillRect(px + 2, py, 50, 3); // sunlit lid bevel
      ctx.fillStyle = '#754128';
      ctx.fillRect(px + 4, py + 4, 46, 13);
      // Sheet music stand
      ctx.fillStyle = '#f8f2e2';
      ctx.fillRect(px + 20, py + 6, 14, 9);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px + 26, py + 6, 1, 9);
      ctx.fillRect(px + 22, py + 9, 3, 1);
      ctx.fillRect(px + 29, py + 11, 3, 1);
      // Crisp white & black keyboard strip
      ctx.fillStyle = '#fff8eb';
      ctx.fillRect(px + 2, py + 18, 50, 5);
      ctx.fillStyle = '#140c1c';
      for (let kx = px + 6; kx < px + 48; kx += 7) {
        ctx.fillRect(kx, py + 18, 2, 3);
      }
      // Foot pedals
      ctx.fillStyle = '#d9a441';
      ctx.fillRect(px + 22, py + 31, 3, 2);
      ctx.fillRect(px + 29, py + 31, 3, 2);
    };
    const drawTavernCounter = (cx: number, cy: number) => {
      if (room.doors.north && cx + 74 > W / 2 - WORLD.DOOR_WIDTH * 0.78 && cx < W / 2 + WORLD.DOOR_WIDTH * 0.78) return;
      ctx.fillStyle = '#0a0514';
      ctx.fillRect(cx - 2, cy - 2, 74, 24);
      ctx.fillStyle = '#5c311f';
      ctx.fillRect(cx, cy + 4, 70, 16);
      // Vertical paneled slats
      ctx.fillStyle = '#8b5232';
      for (let sx = cx + 4; sx < cx + 66; sx += 8) {
        ctx.fillRect(sx, cy + 6, 5, 11);
      }
      ctx.fillStyle = '#b47448';
      ctx.fillRect(cx - 1, cy, 72, 5); // overhanging bar top
      // Twin brass ale taps
      ctx.fillStyle = '#d97706';
      ctx.fillRect(cx + 50, cy - 6, 3, 7);
      ctx.fillRect(cx + 59, cy - 6, 3, 7);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx + 48, cy - 7, 5, 2);
      ctx.fillRect(cx + 57, cy - 7, 5, 2);
      // Mugs on counter
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(cx + 12, cy - 5, 5, 5);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(cx + 22, cy - 6, 5, 6);
    };

    if (room.type === 'start' || room.type === 'shop') {
      drawHangingBottleShelf(wt + 126, wt - faceH - 12);
      drawTavernCounter(wt + 122, wt + 4);
      drawUprightPiano(W - wt - 196, wt - 6);
    } else if (room.type === 'combat' && rng() < 0.65) {
      drawHangingBottleShelf(rng() < 0.5 ? wt + 126 : W - wt - 196, wt - faceH - 12);
      if (rng() < 0.45) drawUprightPiano(W - wt - 196, wt - 6);
    }
  } else if (spec.theme === 'reactor') {
    for (let x = wt + 16; x < W - wt - 24; x += 64) {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.fillRect(x, wt - 14, 28, 3);
      // Wall gauge console panels & pressurized vertical coolant pipes
      if ((x / 64) % 2 === 0 && (!room.doors.north || x < W / 2 - 80 || x > W / 2 + 60)) {
        ctx.fillStyle = '#0c1620';
        ctx.fillRect(x + 32, wt - 22, 22, 18);
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(x + 35, wt - 19, 10, 5);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x + 47, wt - 19, 4, 4);
        ctx.fillStyle = '#334155';
        ctx.fillRect(x + 35, wt - 11, 16, 4);
      }
    }
  } else if (spec.theme === 'foundry') {
    for (let x = wt + 16; x < W - wt - 24; x += 64) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.42)';
      ctx.fillRect(x, wt - 14, 28, 3);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.fillRect(x + 4, wt - 13, 20, 1);
      // Dripping iron forge vents & molten grates on North wall
      if ((x / 64) % 2 === 1 && (!room.doors.north || x < W / 2 - 80 || x > W / 2 + 60)) {
        ctx.fillStyle = '#1c0c08';
        ctx.fillRect(x + 34, wt - 23, 20, 18);
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(x + 37, wt - 20, 14, 12);
        ctx.fillStyle = '#291712';
        ctx.fillRect(x + 40, wt - 20, 3, 12);
        ctx.fillRect(x + 46, wt - 20, 3, 12);
      }
    }
  } else if (spec.theme === 'cryo') {
    for (let x = wt + 22; x < W - wt - 24; x += 72) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
      ctx.fillRect(x, wt - 20, 3, 14);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.28)';
      ctx.fillRect(x - 4, wt - 14, 11, 2);
      // Hanging frost icicles along parapet rim
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(x + 22, wt - faceH + 1, 6, 8);
      ctx.fillRect(x + 24, wt - faceH + 9, 2, 7);
      ctx.fillRect(x + 34, wt - faceH + 1, 4, 6);
    }
  } else if (spec.theme === 'void') {
    for (let x = wt + 22; x < W - wt - 24; x += 72) {
      ctx.fillStyle = 'rgba(217, 70, 239, 0.3)';
      ctx.fillRect(x, wt - 19, 3, 13);
      // Arcane floating amethyst wall sigils
      if (!room.doors.north || x < W / 2 - 80 || x > W / 2 + 60) {
        ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
        ctx.fillRect(x + 28, wt - 20, 10, 10);
        ctx.fillStyle = '#fdf4ff';
        ctx.fillRect(x + 32, wt - 16, 2, 2);
      }
    }
  }

  // Side walls chunky vertical brick rim strips (East & West)
  drawBrickBand(wt - 16, wt - faceH, 16, H - wt * 2 + faceH, 16, 22, spec.wallBevel, spec.wallFront, spec.wallFrontDeep);
  drawBrickBand(W - wt, wt - faceH, 16, H - wt * 2 + faceH, 16, 22, spec.wallBevel, spec.wallFront, spec.wallFrontDeep);

  // South wall inner thick brick cap
  drawBrickBand(wt - 16, H - wt, W - wt * 2 + 32, 14, 40, 14, spec.wallBevel, spec.wallFront, spec.wallFrontDeep);

  // Crisp top inner bevel ledge separating top cap from vertical brick facade
  ctx.fillStyle = '#0a0514';
  ctx.fillRect(wt - 4, wt - faceH - 4, W - wt * 2 + 8, 4);
  ctx.fillStyle = spec.wallBevel;
  ctx.fillRect(wt - 2, wt - faceH - 2, W - wt * 2 + 4, 3);
  ctx.fillStyle = spec.wallHighlight;
  ctx.fillRect(wt, wt - faceH - 1, W - wt * 2, 2);

  // Projected ambient occlusion shadows cast onto adjacent floor
  const nShadow = ctx.createLinearGradient(0, wt, 0, wt + 28);
  nShadow.addColorStop(0, 'rgba(8, 3, 14, 0.62)');
  nShadow.addColorStop(1, 'rgba(8, 3, 14, 0)');
  ctx.fillStyle = nShadow;
  ctx.fillRect(wt, wt, W - wt * 2, 28);

  const wShadow = ctx.createLinearGradient(wt, 0, wt + 20, 0);
  wShadow.addColorStop(0, 'rgba(8, 3, 14, 0.48)');
  wShadow.addColorStop(1, 'rgba(8, 3, 14, 0)');
  ctx.fillStyle = wShadow;
  ctx.fillRect(wt, wt, 20, H - wt * 2);

  const eShadow = ctx.createLinearGradient(W - wt, 0, W - wt - 20, 0);
  eShadow.addColorStop(0, 'rgba(8, 3, 14, 0.48)');
  eShadow.addColorStop(1, 'rgba(8, 3, 14, 0)');
  ctx.fillStyle = eShadow;
  ctx.fillRect(W - wt - 20, wt, 20, H - wt * 2);

  const sShadow = ctx.createLinearGradient(0, H - wt, 0, H - wt - 14);
  sShadow.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
  sShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sShadow;
  ctx.fillRect(wt, H - wt - 14, W - wt * 2, 14);

  // 4 Corner columns / bulkheads / monolith buttresses
  const corners: ReadonlyArray<readonly [number, number]> = [
    [wt - 16, wt - 28],
    [W - wt - 10, wt - 28],
    [wt - 16, H - wt - 6],
    [W - wt - 10, H - wt - 6],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = spec.pillarFront;
    ctx.fillRect(cx, cy, 26, 28);
    ctx.fillStyle = spec.pillarTop;
    ctx.fillRect(cx + 2, cy + 2, 22, 14);
    ctx.strokeStyle = spec.pillarEdge;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(cx + 1, cy + 1, 24, 26);
    ctx.fillStyle = hexRgba(frameAccent, 0.45);
    ctx.fillRect(cx + 8, cy + 6, 10, 4);
  }

  // Hazard chevrons framing doors on Reactor Floor 2 & Foundry Floor 4
  if (spec.theme === 'reactor' || spec.theme === 'foundry') {
    const dirs: ReadonlyArray<'north' | 'south' | 'east' | 'west'> = ['north', 'south', 'east', 'west'];
    for (const dir of dirs) {
      if (!room.doors[dir]) continue;
      const dr = getDoorRect(dir);
      ctx.fillStyle =
        spec.theme === 'foundry' ? 'rgba(249, 115, 22, 0.3)' : 'rgba(251, 191, 36, 0.25)';
      if (dir === 'north') {
        for (let s = 0; s < dr.w; s += 16) ctx.fillRect(dr.x + s, wt + 2, 8, 5);
      } else if (dir === 'south') {
        for (let s = 0; s < dr.w; s += 16) ctx.fillRect(dr.x + s, H - wt - 7, 8, 5);
      } else if (dir === 'west') {
        for (let s = 0; s < dr.h; s += 16) ctx.fillRect(wt + 2, dr.y + s, 5, 8);
      } else {
        for (let s = 0; s < dr.h; s += 16) ctx.fillRect(W - wt - 7, dr.y + s, 5, 8);
      }
    }
  }

  // Inner neon architectural trim
  ctx.strokeStyle = frameAccent;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 6;
  ctx.strokeRect(wt, wt, W - wt * 2, H - wt * 2);
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(wt, wt, W - wt * 2, H - wt * 2);
  ctx.globalAlpha = 1;

  // Mounted torch / conduit / crystal sconces (matches lighting.ts coordinates)
  const wallLights = getRoomWallLights(room, spec.theme);
  for (let i = 0; i < wallLights.length; i++) {
    const wl = wallLights[i];
    ctx.save();
    ctx.translate(wl.x, wl.y);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = spec.pillarEdge;
    ctx.lineWidth = 1.2;
    if (wl.kind === 'torch') {
      ctx.fillRect(-5, -4, 10, 11);
      ctx.strokeRect(-5, -4, 10, 11);
      ctx.fillStyle = wl.color;
      ctx.beginPath();
      ctx.arc(0, -1, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (wl.kind === 'conduit') {
      ctx.fillRect(-10, -4, 20, 8);
      ctx.strokeRect(-10, -4, 20, 8);
      ctx.fillStyle = wl.color;
      ctx.fillRect(-7, -2, 14, 4);
    } else if (wl.kind === 'vent') {
      ctx.fillStyle = '#1c110d';
      ctx.fillRect(-9, -6, 18, 12);
      ctx.strokeStyle = spec.pillarEdge;
      ctx.strokeRect(-9, -6, 18, 12);
      ctx.fillStyle = wl.color;
      ctx.fillRect(-6, -3, 12, 2.2);
      ctx.fillRect(-6, 1, 12, 2.2);
    } else if (wl.kind === 'prism') {
      ctx.fillStyle = hexRgba('#bae6fd', 0.35);
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = hexRgba(wl.color, 0.35);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = wl.color;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function bakeBiomeRoom(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  floorSeed: number,
  theme: FloorTheme,
  quality: VisualQuality
): void {
  const spec = getBiomeTilesetSpec(theme);
  const rng = createSeededRng((floorSeed * 1000003) ^ hashStringDeterministic(room.key));
  bakeFloorTiles(ctx, room, spec, rng, quality);
  // Crisp pixel grain speckles across the floor for warm indie pixel-art depth (baked once per room)
  ctx.save();
  const wt = WORLD.WALL_THICKNESS;
  for (let i = 0; i < 160; i++) {
    const px = wt + 4 + Math.floor(rng() * (WORLD.ROOM_WIDTH - wt * 2 - 8) / 2) * 2;
    const py = wt + 4 + Math.floor(rng() * (WORLD.ROOM_HEIGHT - wt * 2 - 8) / 2) * 2;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(248, 224, 212, 0.055)' : 'rgba(10, 5, 18, 0.2)';
    ctx.fillRect(px, py, i % 5 === 0 ? 4 : 2, i % 7 === 0 ? 4 : 2);
  }
  ctx.restore();
  // Subtle woven royal castle carpet runner anchoring Crypt interiors
  if (spec.theme === 'crypt' && (room.type === 'start' || room.type === 'treasure' || room.type === 'combat' || room.type === 'challenge')) {
    ctx.save();
    const rx = WORLD.ROOM_WIDTH / 2 - 126;
    const ry = WORLD.ROOM_HEIGHT / 2 - 64;
    ctx.fillStyle = 'rgba(72, 18, 36, 0.34)';
    ctx.fillRect(rx, ry, 252, 128);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx + 6, ry + 6, 240, 116);
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(rx + 14, ry + 14, 224, 100);
    ctx.restore();
  }
  bake25DWalls(ctx, room, spec);
}

/** Draws a soft elliptical contact shadow under grounded entities and floating pickups/projectiles. */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.38
): void {
  ctx.save();
  ctx.fillStyle = `rgba(2, 4, 10, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Renders animated flickering glow cores, brick wall-wash cones & tiny rising embers over static wall sconces. */
export function drawWallLightFixturesGlow(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  theme: FloorTheme,
  time: number,
  quality: VisualQuality = 'high'
): void {
  const lights = getRoomWallLights(room, theme);
  const wt = WORLD.WALL_THICKNESS;
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < lights.length; i++) {
    const wl = lights[i];
    const flicker =
      0.78 +
      Math.sin(time * 7.5 + wl.phase) * 0.14 +
      Math.cos(time * 13.7 + wl.phase * 1.9) * 0.08;

    // Wide soft outer halo warming neighboring bricks
    ctx.fillStyle = wl.color;
    ctx.globalAlpha = (quality === 'low' ? 0.18 : 0.34) * flicker;
    ctx.beginPath();
    ctx.arc(wl.x, wl.y, 18 + flicker * 8, 0, Math.PI * 2);
    ctx.fill();

    // Directional brick wall-wash pool cast onto the room interior from each sconce
    if (quality !== 'low') {
      const isNorth = wl.y < wt + 4;
      const isSouth = wl.y > H - wt - 4;
      const isWest = wl.x < wt + 4;
      const isEast = wl.x > W - wt - 4;
      const ox = isWest ? 18 : isEast ? -18 : 0;
      const oy = isNorth ? 22 : isSouth ? -16 : 0;
      ctx.globalAlpha = 0.14 * flicker;
      ctx.beginPath();
      ctx.ellipse(wl.x + ox, wl.y + oy, isNorth || isSouth ? 34 : 24, isNorth || isSouth ? 20 : 30, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flickering organic flame / plasma tongue for torches & foundry vents
    if (wl.kind === 'torch' || wl.kind === 'vent') {
      const sway = Math.sin(time * 9.2 + wl.phase * 2.3) * 2;
      ctx.fillStyle = theme === 'foundry' ? '#fb923c' : '#fde047';
      ctx.globalAlpha = 0.72 * flicker;
      ctx.beginPath();
      ctx.moveTo(wl.x - 4, wl.y + 1);
      ctx.quadraticCurveTo(wl.x + sway, wl.y - 11 - flicker * 4, wl.x + 4, wl.y + 1);
      ctx.closePath();
      ctx.fill();

      // Tiny rising pixel spark embers from each active torch / vent
      if (quality !== 'low') {
        const sparkCount = quality === 'high' ? 2 : 1;
        for (let s = 0; s < sparkCount; s++) {
          const cycle = ((time * (0.9 + s * 0.35) + wl.phase + s * 0.47) % 1);
          const sx = wl.x + Math.sin(cycle * 9 + wl.phase + s) * 6;
          const sy = wl.y - 4 - cycle * 26;
          ctx.fillStyle = s % 2 === 0 ? '#fef08a' : wl.color;
          ctx.globalAlpha = (1 - cycle) * 0.65;
          ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
        }
      }
    }

    // Crisp incandescent white filament core
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.68 * flicker;
    ctx.beginPath();
    ctx.arc(wl.x, wl.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draws lightweight biome ambient particles scaled by visualQuality and particleIntensity. */
export function drawAmbientBiomeAtmosphere(
  ctx: CanvasRenderingContext2D,
  theme: FloorTheme,
  time: number,
  quality: VisualQuality,
  particleIntensity: ParticleIntensity
): void {
  if (quality === 'low' || particleIntensity === 'off') return;
  const spec = getBiomeTilesetSpec(theme);
  const qScale = quality === 'high' ? 1 : 0.5;
  const pScale =
    particleIntensity === 'high' ? 1 : particleIntensity === 'medium' ? 0.65 : 0.35;
  const count = Math.max(4, Math.round(28 * qScale * pScale));

  const wt = WORLD.WALL_THICKNESS;
  const innerW = WORLD.ROOM_WIDTH - wt * 2;
  const innerH = WORLD.ROOM_HEIGHT - wt * 2;

  ctx.save();
  for (let i = 0; i < count; i++) {
    const seedX = (i * 193 + 37) % innerW;
    const seedY = (i * 137 + 61) % innerH;
    const driftX = (((i % 5) - 2) * 8) + (theme === 'reactor' ? 14 : 5);
    const driftY = -spec.moteSpeed - (i % 4) * 4;
    const mx = wt + ((((seedX + time * driftX) % innerW) + innerW) % innerW);
    const my = wt + ((((seedY + time * driftY) % innerH) + innerH) % innerH);
    const pulse = 0.5 + 0.5 * Math.sin(time * (1.8 + (i % 3) * 0.5) + i * 0.9);
    const size = theme === 'reactor' ? 1.8 + (i % 3) * 0.7 : 1.5 + (i % 3) * 0.85;

    ctx.fillStyle = i % 3 === 0 ? spec.moteAltColor : spec.moteColor;
    ctx.globalAlpha = (theme === 'void' ? 0.14 : theme === 'foundry' ? 0.16 : 0.1) + pulse * 0.14;
    if (theme === 'void') {
      ctx.beginPath();
      ctx.moveTo(mx, my - size);
      ctx.lineTo(mx + size * 0.8, my);
      ctx.lineTo(mx, my + size);
      ctx.lineTo(mx - size * 0.8, my);
      ctx.closePath();
      ctx.fill();
    } else if (theme === 'foundry') {
      ctx.fillRect(mx - size * 0.5, my - size * 1.1, size, size * 1.9);
    } else if (theme === 'cryo') {
      ctx.beginPath();
      ctx.moveTo(mx, my - size * 1.3);
      ctx.lineTo(mx + size * 0.45, my - size * 0.45);
      ctx.lineTo(mx + size * 1.3, my);
      ctx.lineTo(mx + size * 0.45, my + size * 0.45);
      ctx.lineTo(mx, my + size * 1.3);
      ctx.lineTo(mx - size * 0.45, my + size * 0.45);
      ctx.lineTo(mx - size * 1.3, my);
      ctx.lineTo(mx - size * 0.45, my - size * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (theme === 'reactor' && i % 4 === 0) {
      ctx.fillRect(mx, my, size * 1.9, size * 0.65);
    } else {
      ctx.beginPath();
      ctx.arc(mx, my, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPolygonPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  sides: number,
  rot: number
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i * Math.PI * 2) / sides;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Draws 2.5D biome-aware obstacles and destructible props with progressive damage states. */
export function drawBiomeObstacle(
  ctx: CanvasRenderingContext2D,
  o: Obstacle,
  time: number,
  theme: FloorTheme
): void {
  const spec = getBiomeTilesetSpec(theme);
  const damageRatio = o.maxHp > 0 ? Math.max(0, Math.min(1, 1 - o.hp / o.maxHp)) : 0;
  const flash = o.hitFlash > 0;
  const stage: 0 | 1 | 2 = damageRatio >= 0.6 ? 2 : damageRatio >= 0.18 ? 1 : 0;
  const nid = hashStringDeterministic(o.id);

  ctx.save();

  if (o.kind === 'barrel') {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    const r = Math.min(o.w, o.h) / 2;
    const pulse = 0.6 + 0.4 * Math.sin(time * (stage === 2 ? 14 : 7));

    // Ground contact shadow + warning glow
    drawContactShadow(ctx, cx + 2, cy + r * 0.48, r * 1.08, r * 0.56, 0.48);
    ctx.fillStyle = `rgba(249, 115, 22, ${(stage === 2 ? 0.22 : 0.12) * pulse})`;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
    ctx.fill();

    // 2.5D cylindrical side body
    ctx.fillStyle = flash ? '#fef3c7' : '#35170e';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.BARREL;
    ctx.lineWidth = 2;
    drawPolygonPath(ctx, cx, cy + 3, r, 10, Math.PI / 10);
    ctx.fill();
    ctx.stroke();

    // Hazard stripe band
    ctx.fillStyle = flash ? '#fde68a' : '#f59e0b';
    ctx.fillRect(cx - r * 0.78, cy + 1, r * 1.56, 5);
    ctx.fillStyle = '#1c1917';
    for (let sx = cx - r * 0.65; sx < cx + r * 0.6; sx += 8) {
      ctx.fillRect(sx, cy + 1, 4, 5);
    }

    // Beveled top lid
    ctx.fillStyle = flash ? '#ffffff' : '#522214';
    ctx.strokeStyle = flash ? '#ffffff' : COLORS.BARREL_CORE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, r * 0.86, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blinking armed core LED
    ctx.fillStyle = flash ? '#ffffff' : `rgba(239, 68, 68, ${0.65 + pulse * 0.35})`;
    ctx.beginPath();
    ctx.arc(cx, cy - 3, stage === 2 ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (stage >= 1) {
      ctx.strokeStyle = stage === 2 ? '#fef08a' : '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.4, cy - 8);
      ctx.lineTo(cx, cy - 1);
      ctx.lineTo(cx + r * 0.45, cy + 6);
      if (stage === 2) {
        ctx.moveTo(cx + r * 0.3, cy - 9);
        ctx.lineTo(cx - r * 0.25, cy + 8);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (o.kind === 'crate') {
    const faceH = Math.min(13, o.h * 0.3);
    drawContactShadow(ctx, o.x + o.w / 2 + 4, o.y + o.h + 1, o.w * 0.56, 8, 0.44);

    // Lower front facade
    ctx.fillStyle = flash ? '#cbd5e1' : '#141d2c';
    ctx.fillRect(o.x, o.y + o.h - faceH, o.w, faceH);

    // Upper beveled lid
    ctx.fillStyle = flash
      ? '#f1f5f9'
      : theme === 'reactor'
        ? '#243a49'
        : theme === 'void'
          ? '#2d2148'
          : theme === 'foundry'
            ? '#3b241b'
            : theme === 'cryo'
              ? '#1e3a52'
              : '#263449';
    ctx.fillRect(o.x, o.y, o.w, o.h - faceH);

    // Cross bracing + corner metal brackets
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(o.x + 6, o.y + 6);
    ctx.lineTo(o.x + o.w - 6, o.y + o.h - faceH - 4);
    ctx.moveTo(o.x + o.w - 6, o.y + 6);
    ctx.lineTo(o.x + 6, o.y + o.h - faceH - 4);
    ctx.stroke();

    ctx.strokeStyle = flash ? '#ffffff' : '#0a0514';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
    ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(o.x + 3, o.y + 3, o.w - 6, o.h - 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(o.x + 2, o.y + 2, 5, 5);
    ctx.fillRect(o.x + o.w - 7, o.y + 2, 5, 5);
    ctx.fillRect(o.x + 2, o.y + o.h - 7, 5, 5);
    ctx.fillRect(o.x + o.w - 7, o.y + o.h - 7, 5, 5);

    if (stage >= 1) {
      ctx.strokeStyle = stage === 2 ? '#fb7185' : '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(o.x + o.w * 0.28, o.y + 4);
      ctx.lineTo(o.x + o.w * 0.56, o.y + o.h * 0.44);
      ctx.lineTo(o.x + o.w * 0.36, o.y + o.h - 4);
      if (stage === 2) {
        ctx.moveTo(o.x + o.w * 0.72, o.y + 6);
        ctx.lineTo(o.x + o.w * 0.52, o.y + o.h * 0.52);
        ctx.lineTo(o.x + o.w * 0.82, o.y + o.h - 5);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (o.kind === 'urn') {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    const rw = o.w / 2;
    drawContactShadow(ctx, cx + 2, o.y + o.h - 2, rw * 0.82, 6, 0.44);

    const glaze = ctx.createRadialGradient(cx - rw * 0.28, cy - 5, 2, cx, cy, rw * 1.1);
    if (flash) {
      glaze.addColorStop(0, '#ffffff');
      glaze.addColorStop(1, '#fef3c7');
    } else if (theme === 'void') {
      glaze.addColorStop(0, '#c084fc');
      glaze.addColorStop(1, '#581c87');
    } else if (theme === 'reactor') {
      glaze.addColorStop(0, '#67e8f9');
      glaze.addColorStop(1, '#155e75');
    } else if (theme === 'foundry') {
      glaze.addColorStop(0, '#fbbf24');
      glaze.addColorStop(0.55, '#ea580c');
      glaze.addColorStop(1, '#7c2d12');
    } else if (theme === 'cryo') {
      glaze.addColorStop(0, '#e0f2fe');
      glaze.addColorStop(0.55, '#38bdf8');
      glaze.addColorStop(1, '#0c4a6e');
    } else {
      glaze.addColorStop(0, '#fbbf24');
      glaze.addColorStop(1, '#92400e');
    }

    ctx.fillStyle = glaze;
    ctx.strokeStyle = flash ? '#ffffff' : theme === 'crypt' ? '#b45309' : spec.pillarEdge;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(o.x + rw * 0.35, o.y + o.h - 5);
    ctx.lineTo(o.x + rw * 0.2, o.y + o.h * 0.58);
    ctx.lineTo(o.x + rw * 0.28, o.y + 8);
    ctx.lineTo(o.x + rw * 1.72, o.y + 8);
    ctx.lineTo(o.x + rw * 1.8, o.y + o.h * 0.58);
    ctx.lineTo(o.x + rw * 1.65, o.y + o.h - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rim cavity
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.ellipse(cx, o.y + 8, rw * 0.44, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Decorative glaze stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(cx - rw * 0.65, cy + 1, rw * 1.3, 2.2);

    if (stage >= 1) {
      const cracks = stage === 2 ? 3 : 2;
      ctx.strokeStyle = stage === 2 ? '#fef08a' : 'rgba(254, 243, 199, 0.8)';
      ctx.lineWidth = 1.4;
      for (let c = 0; c < cracks; c++) {
        const frac = ((nid + c * 17) % 100) / 100;
        const sx = cx + (frac - 0.5) * rw * 0.8;
        ctx.beginPath();
        ctx.moveTo(sx, o.y + 10);
        ctx.lineTo(sx + (c % 2 === 0 ? 5 : -5), o.y + o.h * 0.56);
        ctx.lineTo(sx - 2, o.y + o.h - 6);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (o.kind === 'bookshelf') {
    // Rich ornate bookcase faithfully matching Contexto/pixel-art-bookshelf-for-game-assets-and-development-vector.jpg!
    const bx = Math.round(o.x);
    const by = Math.round(o.y);
    const bw = Math.round(o.w);
    const bh = Math.round(o.h);
    drawContactShadow(ctx, bx + bw / 2 + 4, by + bh + 2, bw * 0.56, 8, 0.52);

    const frameInk = '#2b1520';
    const woodDark =
      theme === 'reactor' ? '#1c2b3a' : theme === 'cryo' ? '#162d42' : theme === 'void' ? '#2c183d' : theme === 'foundry' ? '#3a1b14' : '#7b3c2c';
    const woodMid =
      theme === 'reactor' ? '#314b63' : theme === 'cryo' ? '#29506e' : theme === 'void' ? '#4a2b61' : theme === 'foundry' ? '#633022' : '#c07144';
    const woodHi =
      theme === 'reactor' ? '#67e8f9' : theme === 'cryo' ? '#bae6fd' : theme === 'void' ? '#c084fc' : theme === 'foundry' ? '#fb923c' : '#eab676';
    const recess =
      theme === 'reactor' ? '#091119' : theme === 'cryo' ? '#091a28' : theme === 'void' ? '#12081f' : '#2a161c';
    const spineColors =
      theme === 'reactor'
        ? ['#22d3ee', '#38bdf8', '#fbbf24', '#94a3b8', '#f472b6']
        : theme === 'void'
          ? ['#c084fc', '#f472b6', '#818cf8', '#e2e8f0', '#fb7185']
          : theme === 'cryo'
            ? ['#bae6fd', '#7dd3fc', '#fde68a', '#f8fafc', '#818cf8']
            : ['#df556c', '#5b8de0', '#38b279', '#f0c472', '#b948a8', '#e8dfd5'];

    // Stout wooden foot plinths
    ctx.fillStyle = frameInk;
    ctx.fillRect(bx + 2, by + bh - 4, 8, 5);
    ctx.fillRect(bx + bw - 10, by + bh - 4, 8, 5);
    // Crisp dark plum-brown outline shell
    ctx.fillStyle = flash ? '#ffffff' : frameInk;
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh - 1);
    // Main warm wood body + sunlit top/side bevel highlights
    ctx.fillStyle = flash ? '#fef3c7' : woodMid;
    ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 5);
    ctx.fillStyle = flash ? '#ffffff' : woodDark;
    ctx.fillRect(bx + 1, by + bh - 8, bw - 2, 4); // bottom apron shadow
    ctx.fillStyle = flash ? '#ffffff' : woodHi;
    ctx.fillRect(bx + 2, by + 2, bw - 4, 2); // sunlit top rim
    ctx.fillRect(bx + 2, by + 2, 2, bh - 10); // sunlit left edge

    // 2 upper recessed shelf bays packed with varied vertical, slanted & stacked books + bottom twin drawers!
    const drawerH = 12;
    const innerTop = by + 5;
    const innerBot = by + bh - drawerH - 5;
    const innerH = Math.max(18, innerBot - innerTop);
    const shelfRows = 2;
    const shelfBayH = Math.floor((innerH - 2) / shelfRows);

    for (let sr = 0; sr < shelfRows; sr++) {
      const sy = innerTop + sr * (shelfBayH + 2);
      ctx.fillStyle = flash ? '#e2e8f0' : recess;
      ctx.fillRect(bx + 5, sy, bw - 10, shelfBayH);
      // Warm plank divider underneath
      ctx.fillStyle = flash ? '#fef3c7' : woodMid;
      ctx.fillRect(bx + 4, sy + shelfBayH, bw - 8, 2);
      ctx.fillStyle = woodHi;
      ctx.fillRect(bx + 5, sy + shelfBayH, bw - 10, 1);

      let cursor = bx + 7;
      let bi = 0;
      while (cursor < bx + bw - 11) {
        const col = spineColors[(nid + sr * 5 + bi * 3) % spineColors.length];
        const bookH = Math.max(6, shelfBayH - 1 - ((nid + bi + sr * 2) % 3));
        const mode = (nid + sr * 7 + bi) % 6;
        if (mode === 0 && cursor + 12 < bx + bw - 9) {
          // Horizontally stacked books!
          ctx.fillStyle = flash ? '#ffffff' : col;
          ctx.fillRect(cursor, sy + shelfBayH - 3, 11, 3);
          ctx.fillStyle = flash ? '#ffffff' : spineColors[(nid + bi + 2) % spineColors.length];
          ctx.fillRect(cursor + 1, sy + shelfBayH - 6, 10, 3);
          cursor += 13;
        } else if (mode === 1 && cursor + 7 < bx + bw - 9) {
          // Cute leaning/slanted book!
          ctx.fillStyle = flash ? '#ffffff' : col;
          ctx.fillRect(cursor, sy + shelfBayH - bookH, 3, Math.floor(bookH * 0.5));
          ctx.fillRect(cursor + 2, sy + shelfBayH - Math.floor(bookH * 0.5), 3, Math.floor(bookH * 0.5));
          cursor += 7;
        } else {
          const bwBook = (nid + bi) % 3 === 0 ? 5 : 4;
          ctx.fillStyle = flash ? '#ffffff' : col;
          ctx.fillRect(cursor, sy + shelfBayH - bookH, bwBook, bookH);
          // Pale spine gold/silver band
          ctx.fillStyle = 'rgba(255, 248, 235, 0.72)';
          ctx.fillRect(cursor, sy + shelfBayH - bookH + 2, bwBook, 1);
          cursor += bwBook + 1;
        }
        bi++;
      }
    }

    // Bottom twin drawers with crisp dark borders & bright silver handles!
    const dy = by + bh - drawerH - 3;
    const dw = Math.floor((bw - 14) / 2);
    for (let d = 0; d < 2; d++) {
      const dx = bx + 5 + d * (dw + 4);
      ctx.fillStyle = frameInk;
      ctx.fillRect(dx, dy, dw, drawerH - 2);
      ctx.fillStyle = flash ? '#fef3c7' : woodMid;
      ctx.fillRect(dx + 1, dy + 1, dw - 2, drawerH - 4);
      ctx.fillStyle = woodHi;
      ctx.fillRect(dx + 1, dy + 1, dw - 2, 1);
      // Silver drawer handle
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(dx + Math.floor(dw / 2) - 4, dy + 2, 8, 2);
    }

    if (stage >= 1) {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bx + 12, by + 4);
      ctx.lineTo(bx + bw * 0.55, by + bh - 4);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (o.kind === 'table') {
    // Rich tavern pub table with flanking wooden stools, mugs & green potion bottle (Contexto/images.jpeg!)
    const tx = Math.round(o.x);
    const ty = Math.round(o.y);
    const tw = Math.round(o.w);
    const th = Math.round(o.h);
    const faceH = Math.min(13, th * 0.36);
    drawContactShadow(ctx, tx + tw / 2 + 3, ty + th + 2, tw * 0.62, 7.5, 0.48);

    const woodMain =
      theme === 'reactor' ? '#334b60' : theme === 'cryo' ? '#2c4f6b' : theme === 'void' ? '#4a2b5e' : '#8b5232';
    const woodDark =
      theme === 'reactor' ? '#1c2b3a' : theme === 'cryo' ? '#172d42' : theme === 'void' ? '#2b163b' : '#4a261a';
    const woodHi =
      theme === 'reactor' ? '#67e8f9' : theme === 'cryo' ? '#bae6fd' : theme === 'void' ? '#c084fc' : '#eab676';

    // Flanking wooden stools (decorative silhouette right inside table bounds edges)
    for (const sx of [tx + 1, tx + tw - 11]) {
      ctx.fillStyle = '#0a0514';
      ctx.fillRect(sx - 1, ty + th - 14, 12, 13);
      ctx.fillStyle = woodMain;
      ctx.fillRect(sx, ty + th - 13, 10, 4);
      ctx.fillStyle = woodDark;
      ctx.fillRect(sx + 3, ty + th - 9, 4, 8);
      ctx.fillRect(sx + 1, ty + th - 3, 8, 2);
    }

    // Center trestle table legs
    ctx.fillStyle = '#0a0514';
    ctx.fillRect(tx + 9, ty - 1, tw - 18, th - faceH + 4);
    ctx.fillStyle = woodDark;
    ctx.fillRect(tx + Math.floor(tw / 2) - 4, ty + th - faceH, 8, faceH - 1);
    ctx.fillRect(tx + 15, ty + th - 5, 10, 4);
    ctx.fillRect(tx + tw - 25, ty + th - 5, 10, 4);
    // Warm beveled wooden tabletop
    ctx.fillStyle = flash ? '#fef3c7' : woodMain;
    ctx.fillRect(tx + 8, ty + 1, tw - 16, th - faceH);
    ctx.fillStyle = flash ? '#ffffff' : woodHi;
    ctx.fillRect(tx + 9, ty + 1, tw - 18, 3);
    // Crimson/biome runner cloth
    ctx.fillStyle = flash ? '#fda4af' : theme === 'reactor' ? '#0e7490' : theme === 'cryo' ? '#0284c7' : theme === 'void' ? '#9333ea' : '#9f1239';
    ctx.fillRect(tx + Math.floor(tw / 2) - 8, ty + 2, 16, th - faceH - 1);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(tx + Math.floor(tw / 2) - 8, ty + 2, 2, th - faceH - 1);
    ctx.fillRect(tx + Math.floor(tw / 2) + 6, ty + 2, 2, th - faceH - 1);
    // Blue mugs + green glass bottle sitting on tabletop (matching images.jpeg!)
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(tx + 14, ty + 6, 5, 6);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(tx + 15, ty + 7, 2, 4);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(tx + tw - 22, ty + 4, 6, 8);
    ctx.fillRect(tx + tw - 20, ty + 2, 2, 2);
    ctx.fillStyle = '#86efac';
    ctx.fillRect(tx + tw - 21, ty + 5, 2, 5);
    // Tiny flickering tabletop candle
    const flick = 0.78 + Math.sin(time * 9 + nid) * 0.22;
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(tx + Math.floor(tw / 2) - 2, ty + 7, 4, 6);
    ctx.fillStyle = '#fde047';
    ctx.globalAlpha = flick;
    ctx.fillRect(tx + Math.floor(tw / 2) - 2, ty + 3, 4, 4);
    ctx.globalAlpha = 1;
    ctx.restore();
    return;
  }

  if (o.kind === 'bench') {
    drawContactShadow(ctx, o.x + o.w / 2 + 2, o.y + o.h + 1, o.w * 0.52, 5.5, 0.4);
    ctx.fillStyle = '#0a0514';
    ctx.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
    ctx.fillStyle = flash ? '#fef3c7' : '#593320';
    ctx.fillRect(o.x + 1, o.y + 2, o.w - 2, o.h - 10);
    ctx.fillStyle = flash ? '#ffffff' : '#3a1f13';
    ctx.fillRect(o.x + 4, o.y + o.h - 8, 7, 7);
    ctx.fillRect(o.x + o.w - 11, o.y + o.h - 8, 7, 7);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(o.x + 5, o.y + 4, 3, 3);
    ctx.fillRect(o.x + o.w - 8, o.y + 4, 3, 3);
    ctx.restore();
    return;
  }

  if (o.kind === 'brazier') {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    const r = Math.min(o.w, o.h) / 2;
    const flick = 0.8 + Math.sin(time * 10 + nid) * 0.14 + Math.cos(time * 16 + nid) * 0.06;
    drawContactShadow(ctx, cx + 2, cy + r * 0.65, r * 1.05, r * 0.52, 0.5);
    // Warm fire glow on surrounding stone
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = theme === 'cryo' ? '#7dd3fc' : theme === 'void' ? '#d946ef' : '#fb923c';
    ctx.globalAlpha = 0.25 * flick;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 14 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Ornate wrought-iron cauldron bowl
    ctx.fillStyle = flash ? '#ffffff' : '#18181b';
    ctx.strokeStyle = flash ? '#ffffff' : '#475569';
    ctx.lineWidth = 2;
    drawPolygonPath(ctx, cx, cy + 2, r - 1, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();
    // Live crackling flame core
    const fOuter = theme === 'cryo' ? '#38bdf8' : theme === 'void' ? '#c084fc' : '#f97316';
    const fInner = theme === 'cryo' ? '#e0f2fe' : theme === 'void' ? '#f5d0fe' : '#fef08a';
    const sway = Math.sin(time * 11 + nid) * 2.5;
    ctx.fillStyle = fOuter;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy + 3);
    ctx.quadraticCurveTo(cx + sway, cy - 13 * flick, cx + 7, cy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = fInner;
    ctx.beginPath();
    ctx.moveTo(cx - 3.5, cy + 2);
    ctx.quadraticCurveTo(cx + sway * 0.6, cy - 8 * flick, cx + 3.5, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (o.kind === 'chest') {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    const glint = 0.6 + 0.4 * Math.sin(time * 5.2 + nid);
    drawContactShadow(ctx, cx + 3, o.y + o.h + 2, o.w * 0.56, 7.5, 0.52);
    // Tempting golden treasure aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#fbbf24';
    ctx.globalAlpha = 0.22 * glint;
    ctx.beginPath();
    ctx.arc(cx, cy, o.w * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Outer ink frame + deep mahogany chest body
    ctx.fillStyle = '#0a0514';
    ctx.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
    ctx.fillStyle = flash ? '#ffffff' : '#6b3114';
    ctx.fillRect(o.x + 1, o.y + 2, o.w - 2, o.h - 4);
    // Rounded lid highlight
    ctx.fillStyle = flash ? '#fef3c7' : '#9a471b';
    ctx.fillRect(o.x + 1, o.y + 2, o.w - 2, Math.floor(o.h * 0.42));
    // Heavy gold iron banding
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(o.x + 1, o.y + Math.floor(o.h * 0.44), o.w - 2, 4);
    ctx.fillRect(o.x + 5, o.y + 2, 4, o.h - 4);
    ctx.fillRect(o.x + o.w - 9, o.y + 2, 4, o.h - 4);
    // Ruby gemstone clasp lock
    ctx.fillStyle = '#0a0514';
    ctx.fillRect(cx - 5, cy - 3, 10, 9);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx - 4, cy - 2, 8, 7);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(cx - 2, cy, 4, 3);
    // Twinkling sparkle corner pip
    if (glint > 0.72) {
      ctx.fillStyle = '#fff8eb';
      ctx.fillRect(o.x + 3, o.y - 4, 3, 3);
    }
    ctx.restore();
    return;
  }

  if (o.kind === 'low_cover') {
    const faceH = Math.min(11, o.h * 0.34);
    drawContactShadow(ctx, o.x + o.w / 2 + 3, o.y + o.h + 1, o.w * 0.53, 6.5, 0.4);

    // Front vertical shield face
    ctx.fillStyle = flash ? '#cbd5e1' : '#1e293b';
    ctx.fillRect(o.x, o.y + o.h - faceH, o.w, faceH);

    // Beveled top armor plate
    ctx.fillStyle = flash ? '#fef3c7' : '#475569';
    ctx.fillRect(o.x, o.y, o.w, o.h - faceH);

    // Tactical hazard strip
    ctx.fillStyle = flash
      ? '#ffffff'
      : theme === 'void'
        ? '#d946ef'
        : theme === 'reactor'
          ? '#fbbf24'
          : theme === 'foundry'
            ? '#f97316'
            : theme === 'cryo'
              ? '#7dd3fc'
              : '#f43f5e';
    for (let s = 0; s < o.w; s += 14) {
      ctx.fillRect(o.x + s, o.y, Math.min(8, o.w - s), 5);
    }

    ctx.strokeStyle = flash ? '#ffffff' : '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

    if (stage >= 1) {
      ctx.strokeStyle = stage === 2 ? '#fde047' : 'rgba(245, 158, 11, 0.78)';
      ctx.lineWidth = 1.5;
      const cracks = stage === 2 ? 3 : 1;
      for (let c = 0; c < cracks; c++) {
        const rx = o.x + ((nid + c * 29) % Math.max(8, Math.floor(o.w - 12))) + 6;
        ctx.beginPath();
        ctx.moveTo(rx, o.y + 4);
        ctx.lineTo(rx + (c % 2 === 0 ? 6 : -6), o.y + o.h * 0.6);
        ctx.lineTo(rx + 2, o.y + o.h - 3);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // Non-destructible 2.5D Pillar / Bulkhead / Crystal Monolith
  const faceH = Math.min(18, o.h * 0.34);
  drawContactShadow(ctx, o.x + o.w / 2 + 6, o.y + o.h + 2, o.w * 0.56, 10, 0.48);

  // Vertical extruded front facade
  ctx.fillStyle = spec.pillarFront;
  ctx.fillRect(o.x, o.y + o.h - faceH, o.w, faceH);

  // Upper beveled cap
  ctx.fillStyle = spec.pillarTop;
  ctx.fillRect(o.x, o.y, o.w, o.h - faceH);

  // Top highlight lip separating top cap & vertical face
  ctx.fillStyle = hexRgba(spec.accent, 0.25);
  ctx.fillRect(o.x + 2, o.y + o.h - faceH - 2, o.w - 4, 2);

  // Biome-specific architectural detailing
  ctx.fillStyle = hexRgba(spec.accent, 0.14);
  ctx.fillRect(o.x + 8, o.y + 7, o.w - 16, Math.max(6, o.h - faceH - 14));
  ctx.strokeStyle = hexRgba(spec.accent, 0.4);
  ctx.lineWidth = 1.1;
  ctx.strokeRect(o.x + 8, o.y + 7, o.w - 16, Math.max(6, o.h - faceH - 14));

  if (theme === 'crypt') {
    // Fluted front grooves
    ctx.fillStyle = 'rgba(2, 6, 12, 0.35)';
    for (let gx = o.x + 10; gx < o.x + o.w - 8; gx += 10) {
      ctx.fillRect(gx, o.y + o.h - faceH + 2, 3, faceH - 4);
    }
  } else if (theme === 'reactor') {
    // Industrial front vent LED strip
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(o.x + 8, o.y + o.h - faceH + 6, o.w - 16, 3.5);
  } else if (theme === 'foundry') {
    // Molten furnace slag slit & amber glow
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(o.x + 8, o.y + o.h - faceH + 5, o.w - 16, 5);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(o.x + 10, o.y + o.h - faceH + 6.5, o.w - 20, 2);
  } else if (theme === 'cryo') {
    // Beveled prismatic crystal core with pale gold edge glint
    ctx.fillStyle = '#bae6fd';
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(o.x + o.w / 2, o.y + 8);
    ctx.lineTo(o.x + o.w / 2 + 7, o.y + (o.h - faceH) / 2);
    ctx.lineTo(o.x + o.w / 2, o.y + o.h - faceH - 6);
    ctx.lineTo(o.x + o.w / 2 - 7, o.y + (o.h - faceH) / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(o.x + 10, o.y + o.h - faceH + 6, o.w - 20, 2);
    ctx.globalAlpha = 1;
  } else {
    // Void crystalline fissure core
    ctx.fillStyle = spec.accentAlt;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(o.x + o.w / 2, o.y + 9);
    ctx.lineTo(o.x + o.w / 2 + 5, o.y + (o.h - faceH) / 2);
    ctx.lineTo(o.x + o.w / 2, o.y + o.h - faceH - 6);
    ctx.lineTo(o.x + o.w / 2 - 5, o.y + (o.h - faceH) / 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = '#0a0514';
  ctx.lineWidth = 3;
  ctx.strokeRect(o.x + 0.5, o.y + 0.5, o.w - 1, o.h - 1);
  ctx.strokeStyle = hexRgba(spec.accent, 0.55);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(o.x + 3, o.y + 3, o.w - 6, o.h - 6);
  ctx.restore();
}
