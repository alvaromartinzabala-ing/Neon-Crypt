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
    floorBase: '#0d121d',
    floorAlt: '#111827',
    floorShade: '#080c14',
    seamColor: 'rgba(148, 163, 184, 0.14)',
    wallTop: '#070a10',
    wallFront: '#1b2435',
    wallFrontDeep: '#0f1623',
    wallHighlight: 'rgba(56, 189, 248, 0.34)',
    wallBevel: '#2a374f',
    pillarTop: '#243047',
    pillarFront: '#131b2b',
    pillarEdge: '#3d5170',
    accent: '#38bdf8',
    accentAlt: '#f59e0b',
    torchColor: '#fbbf24',
    moteColor: '#7dd3fc',
    moteAltColor: '#fcd34d',
    moteSpeed: 11,
    wallLightKind: 'torch',
  },
  reactor: {
    theme: 'reactor',
    floorBase: '#0b141c',
    floorAlt: '#0f1d28',
    floorShade: '#060c12',
    seamColor: 'rgba(45, 212, 191, 0.16)',
    wallTop: '#060b10',
    wallFront: '#172936',
    wallFrontDeep: '#0c1821',
    wallHighlight: 'rgba(34, 211, 238, 0.42)',
    wallBevel: '#244052',
    pillarTop: '#1f3947',
    pillarFront: '#10212b',
    pillarEdge: '#38bdf8',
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
    floorBase: '#110c1f',
    floorAlt: '#171029',
    floorShade: '#090612',
    seamColor: 'rgba(192, 132, 252, 0.18)',
    wallTop: '#07040e',
    wallFront: '#22163b',
    wallFrontDeep: '#120b24',
    wallHighlight: 'rgba(192, 132, 252, 0.44)',
    wallBevel: '#362359',
    pillarTop: '#2c1e4a',
    pillarFront: '#160d2a',
    pillarEdge: '#a855f7',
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
    floorBase: '#150d0a',
    floorAlt: '#1c110d',
    floorShade: '#0d0806',
    seamColor: 'rgba(249, 115, 22, 0.2)',
    wallTop: '#090605',
    wallFront: '#291813',
    wallFrontDeep: '#140b09',
    wallHighlight: 'rgba(251, 146, 60, 0.44)',
    wallBevel: '#44261c',
    pillarTop: '#382018',
    pillarFront: '#1a0f0c',
    pillarEdge: '#f97316',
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
    floorBase: '#07131e',
    floorAlt: '#0c1f2e',
    floorShade: '#040c14',
    seamColor: 'rgba(125, 211, 252, 0.18)',
    wallTop: '#03080e',
    wallFront: '#132a3d',
    wallFrontDeep: '#091724',
    wallHighlight: 'rgba(186, 230, 253, 0.48)',
    wallBevel: '#224763',
    pillarTop: '#1c3e59',
    pillarFront: '#0d2030',
    pillarEdge: '#7dd3fc',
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
        // Obsidian stone flagstones with subtle tone variation and bevelled edges
        ctx.fillStyle = roll < 0.38 ? spec.floorAlt : roll < 0.5 ? spec.floorShade : spec.floorBase;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.strokeStyle = spec.seamColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);

        // Inner highlight bevel along top/left lip
        ctx.fillStyle = 'rgba(203, 213, 225, 0.035)';
        ctx.fillRect(tx + 2, ty + 2, tw - 4, 2);
        ctx.fillRect(tx + 2, ty + 2, 2, th - 4);

        // Occasional chipped corner or rune inlay
        if (roll > 0.87 && quality !== 'low') {
          ctx.strokeStyle = hexRgba(rng() < 0.65 ? spec.accent : spec.accentAlt, 0.16);
          ctx.lineWidth = 1.2;
          ctx.strokeRect(tx + 11, ty + 11, tw - 22, th - 22);
          ctx.fillStyle = hexRgba(spec.accent, 0.08);
          ctx.beginPath();
          ctx.arc(tx + tw / 2, ty + th / 2, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (roll < 0.14) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx + 8 + rng() * 14, ty + 6);
          ctx.lineTo(tx + tw * 0.55, ty + th * 0.48);
          ctx.lineTo(tx + tw - 8 - rng() * 10, ty + th - 6);
          ctx.stroke();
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
  const faceH = 22;
  const frameAccent = getRoomFrameAccent(room.type, spec);

  // Outer wall top cap
  ctx.fillStyle = spec.wallTop;
  ctx.fillRect(0, 0, W, wt);
  ctx.fillRect(0, H - wt, W, wt);
  ctx.fillRect(0, 0, wt, H);
  ctx.fillRect(W - wt, 0, wt, H);

  // Subtle stone/metal masonry lines on upper cap
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let x = wt; x < W - wt; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, wt - faceH);
    ctx.moveTo(x, H - wt + 10);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // 2.5D vertical front face on the North wall
  const northGrad = ctx.createLinearGradient(0, wt - faceH, 0, wt);
  northGrad.addColorStop(0, spec.wallFront);
  northGrad.addColorStop(1, spec.wallFrontDeep);
  ctx.fillStyle = northGrad;
  ctx.fillRect(wt, wt - faceH, W - wt * 2, faceH);

  // Architectural wall ribs/courses on North front face
  for (let x = wt; x < W - wt; x += 48) {
    ctx.fillStyle = 'rgba(2, 6, 12, 0.28)';
    ctx.fillRect(x, wt - faceH, 2, faceH);
    if (spec.theme === 'crypt') {
      ctx.fillRect(x + 2, wt - faceH * 0.5, 46, 1.5);
    } else if (spec.theme === 'reactor') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fillRect(x + 12, wt - faceH + 7, 24, 3);
    } else if (spec.theme === 'void') {
      ctx.fillStyle = 'rgba(192, 132, 252, 0.14)';
      ctx.fillRect(x + 20, wt - faceH + 3, 2, faceH - 6);
    } else if (spec.theme === 'foundry') {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.24)';
      ctx.fillRect(x + 10, wt - faceH + 6, 28, 3);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.fillRect(x + 10, wt - faceH + 11, 28, 1.5);
    } else if (spec.theme === 'cryo') {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.fillRect(x + 22, wt - faceH + 3, 2, faceH - 6);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.18)';
      ctx.fillRect(x + 18, wt - faceH + 8, 10, 1.5);
    }
  }

  // Top bevel rim highlight separating cap from vertical facade
  ctx.fillStyle = spec.wallBevel;
  ctx.fillRect(wt - 4, wt - faceH - 3, W - wt * 2 + 8, 3);
  ctx.fillStyle = spec.wallHighlight;
  ctx.fillRect(wt, wt - faceH - 1, W - wt * 2, 1.2);

  // Side walls bevel strips (East/West 2.5D rim)
  ctx.fillStyle = spec.wallFront;
  ctx.fillRect(wt - 10, wt - faceH, 10, H - wt * 2 + faceH);
  ctx.fillRect(W - wt, wt - faceH, 10, H - wt * 2 + faceH);
  ctx.fillStyle = spec.wallFrontDeep;
  ctx.fillRect(wt - 4, wt, 4, H - wt * 2);
  ctx.fillRect(W - wt, wt, 4, H - wt * 2);

  // South wall inner bevel cap
  ctx.fillStyle = spec.wallBevel;
  ctx.fillRect(wt - 10, H - wt, W - wt * 2 + 20, 6);
  ctx.fillStyle = spec.wallFrontDeep;
  ctx.fillRect(wt - 10, H - wt + 6, W - wt * 2 + 20, 8);

  // Projected ambient occlusion shadows cast onto adjacent floor
  const nShadow = ctx.createLinearGradient(0, wt, 0, wt + 28);
  nShadow.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  nShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = nShadow;
  ctx.fillRect(wt, wt, W - wt * 2, 28);

  const wShadow = ctx.createLinearGradient(wt, 0, wt + 20, 0);
  wShadow.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
  wShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = wShadow;
  ctx.fillRect(wt, wt, 20, H - wt * 2);

  const eShadow = ctx.createLinearGradient(W - wt, 0, W - wt - 20, 0);
  eShadow.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
  eShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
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

/** Renders animated flickering glow cores over static mounted wall sconces. */
export function drawWallLightFixturesGlow(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  theme: FloorTheme,
  time: number
): void {
  const lights = getRoomWallLights(room, theme);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < lights.length; i++) {
    const wl = lights[i];
    const flicker = 0.72 + Math.sin(time * 7.5 + wl.phase) * 0.22 + Math.cos(time * 13 + wl.phase) * 0.08;
    ctx.fillStyle = wl.color;
    ctx.globalAlpha = 0.26 * flicker;
    ctx.beginPath();
    ctx.arc(wl.x, wl.y, 12 + flicker * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.55 * flicker;
    ctx.beginPath();
    ctx.arc(wl.x, wl.y, 3, 0, Math.PI * 2);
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

    ctx.strokeStyle = flash ? '#ffffff' : '#64748b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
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

  ctx.strokeStyle = spec.pillarEdge;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
  ctx.restore();
}
