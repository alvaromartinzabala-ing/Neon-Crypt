import {
  DarkZone,
  Direction,
  DungeonFloor,
  EliteModifier,
  EnemyKind,
  EnemySpawnSpec,
  FloorHazard,
  FloorNumber,
  FloorTheme,
  Obstacle,
  ObstacleKind,
  Pedestal,
  RoomData,
  RoomPortal,
  RoomType,
  UpgradeId,
  Vec2,
  OffhandRelicId,
  WORLD,
} from './types';
import { getAvailableUpgradeIds, UPGRADE_CATALOG } from './upgrades';
import {
  getOffhandRelicCost,
  OFFHAND_RELIC_CATALOG,
  rollOffhandRelicId,
} from './offhand';
import {
  circleIntersectsRect,
  getEntryPositionForDoor,
  getOppositeDirection,
  rectIntersectsRect,
} from './physics';

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  if (state === 0) state = 0x6d2b79f5;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roomKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

const DIR_OFFSETS: ReadonlyArray<{ dir: Direction; opp: Direction; dx: number; dy: number }> = [
  { dir: 'north', opp: 'south', dx: 0, dy: -1 },
  { dir: 'south', opp: 'north', dx: 0, dy: 1 },
  { dir: 'east', opp: 'west', dx: 1, dy: 0 },
  { dir: 'west', opp: 'east', dx: -1, dy: 0 },
];

type LayoutObstacleTuple = readonly [number, number, number, number, ObstacleKind];

interface CombatLayoutDefinition {
  id: string;
  obstacles: ReadonlyArray<LayoutObstacleTuple>;
}

/**
 * Fourteen hand-authored combat silhouettes. Coordinates are offsets from the
 * room center; every room receives one of them before obstacles are placed.
 */
export const COMBAT_LAYOUTS: ReadonlyArray<CombatLayoutDefinition> = [
  {
    id: 'pillars_quad',
    obstacles: [
      [-230, -130, 64, 64, 'pillar'],
      [166, -130, 64, 64, 'pillar'],
      [-230, 66, 64, 64, 'pillar'],
      [166, 66, 64, 64, 'pillar'],
      [-60, 0, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'diagonal_bastions',
    obstacles: [
      [-230, -120, 72, 56, 'pillar'],
      [158, 64, 72, 56, 'pillar'],
      [-140, -120, 48, 56, 'crate'],
      [92, 64, 48, 56, 'crate'],
      [-190, 90, 34, 34, 'urn'],
      [156, -120, 34, 34, 'urn'],
      [40, -16, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'central_monolith',
    obstacles: [
      [-44, -44, 88, 88, 'pillar'],
      [-28, -175, 56, 48, 'crate'],
      [-28, 127, 56, 48, 'crate'],
      [-250, -20, 34, 34, 'urn'],
      [216, -20, 34, 34, 'urn'],
      [-250, 110, 48, 56, 'crate'],
      [202, 110, 48, 56, 'crate'],
    ],
  },
  {
    id: 'corridor_cross',
    obstacles: [
      [-22, -160, 44, 110, 'low_cover'],
      [-22, 50, 44, 110, 'low_cover'],
      [-230, -22, 110, 44, 'low_cover'],
      [120, -22, 110, 44, 'low_cover'],
      [-300, -140, 56, 56, 'crate'],
      [244, 84, 56, 56, 'crate'],
      [-300, 84, 56, 56, 'crate'],
      [244, -140, 56, 56, 'crate'],
    ],
  },
  {
    id: 'twin_corridors',
    obstacles: [
      [-250, -150, 48, 120, 'pillar'],
      [-250, 30, 48, 120, 'pillar'],
      [202, -150, 48, 120, 'pillar'],
      [202, 30, 48, 120, 'pillar'],
      [-70, -160, 40, 90, 'low_cover'],
      [-70, 70, 40, 90, 'low_cover'],
      [30, -160, 40, 90, 'low_cover'],
      [30, 70, 40, 90, 'low_cover'],
      [-200, -22, 40, 44, 'barrel'],
    ],
  },
  {
    id: 'islands_quartet',
    obstacles: [
      [-300, -160, 64, 64, 'pillar'],
      [-214, -155, 44, 44, 'crate'],
      [236, -160, 64, 64, 'pillar'],
      [150, -155, 44, 44, 'crate'],
      [-300, 96, 64, 64, 'pillar'],
      [-214, 101, 44, 44, 'crate'],
      [236, 96, 64, 64, 'pillar'],
      [150, 101, 44, 44, 'crate'],
    ],
  },
  {
    id: 'outer_ring',
    obstacles: [
      [-310, -190, 60, 56, 'pillar'],
      [250, -190, 60, 56, 'pillar'],
      [-310, 134, 60, 56, 'pillar'],
      [250, 134, 60, 56, 'pillar'],
      [-150, -190, 48, 46, 'crate'],
      [102, -190, 48, 46, 'crate'],
      [-150, 144, 48, 46, 'crate'],
      [102, 144, 48, 46, 'crate'],
      [0, -190, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'inner_ring',
    obstacles: [
      [-32, -190, 64, 56, 'pillar'],
      [134, -120, 56, 64, 'pillar'],
      [134, 56, 56, 64, 'pillar'],
      [-32, 134, 64, 56, 'pillar'],
      [-190, -120, 56, 64, 'pillar'],
      [-190, 56, 56, 64, 'pillar'],
      [-120, -60, 44, 44, 'crate'],
      [76, -60, 44, 44, 'crate'],
      [76, 16, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'asymmetric_sweep',
    obstacles: [
      [-280, -170, 70, 60, 'pillar'],
      [-140, -80, 48, 48, 'crate'],
      [10, -10, 44, 44, 'barrel'],
      [130, 80, 56, 48, 'crate'],
      [250, 150, 64, 56, 'pillar'],
      [-40, 120, 40, 80, 'low_cover'],
      [170, -150, 40, 80, 'low_cover'],
    ],
  },
  {
    id: 'zigzag_chicanes',
    obstacles: [
      [-300, -170, 120, 34, 'low_cover'],
      [-40, -120, 120, 34, 'low_cover'],
      [180, -70, 120, 34, 'low_cover'],
      [-290, 40, 120, 34, 'low_cover'],
      [-60, 90, 120, 34, 'low_cover'],
      [170, 140, 120, 34, 'low_cover'],
      [-230, -20, 44, 44, 'barrel'],
      [120, 20, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'bunker_corners',
    obstacles: [
      [-330, -200, 74, 70, 'pillar'],
      [-236, -200, 54, 70, 'crate'],
      [252, -200, 74, 70, 'pillar'],
      [162, -200, 54, 70, 'crate'],
      [-330, 130, 74, 70, 'pillar'],
      [-236, 130, 54, 70, 'crate'],
      [252, 130, 74, 70, 'pillar'],
      [162, 130, 54, 70, 'crate'],
      [-40, -22, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'split_bridge',
    obstacles: [
      [-330, -170, 70, 340, 'low_cover'],
      [260, -170, 70, 340, 'low_cover'],
      [-150, -160, 70, 60, 'pillar'],
      [80, -160, 70, 60, 'pillar'],
      [-150, 100, 70, 60, 'pillar'],
      [80, 100, 70, 60, 'pillar'],
      [0, -10, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'spiral_alcoves',
    obstacles: [
      [-280, -180, 60, 60, 'pillar'],
      [-160, -180, 60, 60, 'pillar'],
      [-40, -180, 60, 60, 'pillar'],
      [140, -120, 60, 60, 'pillar'],
      [140, -20, 60, 60, 'pillar'],
      [140, 80, 60, 60, 'pillar'],
      [-40, 140, 60, 60, 'pillar'],
      [-160, 140, 60, 60, 'pillar'],
      [-280, 140, 60, 60, 'pillar'],
      [-40, 40, 44, 44, 'barrel'],
      [40, 40, 44, 44, 'barrel'],
    ],
  },
  {
    id: 'gauntlet_lane',
    obstacles: [
      [-330, -140, 60, 120, 'pillar'],
      [-330, 60, 60, 120, 'pillar'],
      [-120, -140, 48, 100, 'crate'],
      [-120, 60, 48, 100, 'crate'],
      [100, -140, 48, 100, 'crate'],
      [100, 60, 48, 100, 'crate'],
      [280, -140, 60, 120, 'pillar'],
      [280, 60, 60, 120, 'pillar'],
      [-200, -22, 44, 44, 'barrel'],
      [0, -22, 44, 44, 'barrel'],
      [200, -22, 44, 44, 'barrel'],
    ],
  },
];

const COMBAT_LAYOUT_IDS: ReadonlyArray<string> = COMBAT_LAYOUTS.map((layout) => layout.id);

const NAV_STEP = 16;

function createEmptyRoom(gx: number, gy: number): RoomData {
  return {
    gx,
    gy,
    key: roomKey(gx, gy),
    type: 'combat',
    distance: 0,
    doors: { north: false, south: false, east: false, west: false },
    discovered: false,
    visited: false,
    cleared: false,
    obstacles: [],
    hazards: [],
    decals: [],
    spawns: [],
    pedestals: [],
    pickups: [],
    rewardSpawned: false,
    rerollCount: 0,
    layoutId: 'open',
    portals: [],
    darkZones: [],
    floorExitPortal: null,
    combatZones: [],
  };
}

function createObstacle(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: ObstacleKind
): Obstacle {
  let hp: number;
  let destructible: boolean;
  switch (kind) {
    case 'barrel':
      hp = 24;
      destructible = true;
      break;
    case 'urn':
      hp = 18;
      destructible = true;
      break;
    case 'crate':
      hp = 46;
      destructible = true;
      break;
    case 'low_cover':
      hp = 76;
      destructible = true;
      break;
    case 'bookshelf':
      hp = 58;
      destructible = true;
      break;
    case 'table':
      hp = 48;
      destructible = true;
      break;
    case 'bench':
      hp = 36;
      destructible = true;
      break;
    case 'brazier':
      hp = 42;
      destructible = true;
      break;
    case 'chest':
      hp = 32;
      destructible = true;
      break;
    case 'pillar':
      hp = 9999;
      destructible = false;
      break;
  }
  return {
    id,
    kind,
    x,
    y,
    w,
    h,
    destructible,
    hp,
    maxHp: hp,
    hitFlash: 0,
  };
}

export function isObstacleClearOfDoors(
  x: number,
  y: number,
  w: number,
  h: number,
  doors: Record<Direction, boolean>,
  margin = 105
): boolean {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const hw = WORLD.DOOR_WIDTH / 2 + margin;
  const wt = WORLD.WALL_THICKNESS;

  if (doors.north) {
    const doorRect = { x: cx - hw, y: wt - margin, w: hw * 2, h: margin * 2 };
    if (x < doorRect.x + doorRect.w && x + w > doorRect.x && y < doorRect.y + doorRect.h && y + h > doorRect.y) {
      return false;
    }
  }
  if (doors.south) {
    const doorRect = { x: cx - hw, y: WORLD.ROOM_HEIGHT - wt - margin, w: hw * 2, h: margin * 2 };
    if (x < doorRect.x + doorRect.w && x + w > doorRect.x && y < doorRect.y + doorRect.h && y + h > doorRect.y) {
      return false;
    }
  }
  if (doors.west) {
    const doorRect = { x: wt - margin, y: cy - hw, w: margin * 2, h: hw * 2 };
    if (x < doorRect.x + doorRect.w && x + w > doorRect.x && y < doorRect.y + doorRect.h && y + h > doorRect.y) {
      return false;
    }
  }
  if (doors.east) {
    const doorRect = { x: WORLD.ROOM_WIDTH - wt - margin, y: cy - hw, w: margin * 2, h: hw * 2 };
    if (x < doorRect.x + doorRect.w && x + w > doorRect.x && y < doorRect.y + doorRect.h && y + h > doorRect.y) {
      return false;
    }
  }
  return true;
}

export function isFloorPointClear(
  x: number,
  y: number,
  obstacles: Obstacle[],
  clearance = 38,
  doors?: Record<Direction, boolean>
): boolean {
  const wt = WORLD.WALL_THICKNESS + clearance;
  if (
    x < wt ||
    x > WORLD.ROOM_WIDTH - wt ||
    y < wt ||
    y > WORLD.ROOM_HEIGHT - wt
  ) {
    return false;
  }
  if (doors) {
    const cx = WORLD.ROOM_WIDTH / 2;
    const cy = WORLD.ROOM_HEIGHT / 2;
    const halfWall = WORLD.WALL_THICKNESS / 2;
    const doorCenters: Record<Direction, Vec2> = {
      north: { x: cx, y: halfWall },
      south: { x: cx, y: WORLD.ROOM_HEIGHT - halfWall },
      west: { x: halfWall, y: cy },
      east: { x: WORLD.ROOM_WIDTH - halfWall, y: cy },
    };
    const directions: Direction[] = ['north', 'south', 'east', 'west'];
    for (let i = 0; i < directions.length; i++) {
      const dir = directions[i];
      if (!doors[dir]) continue;
      const center = doorCenters[dir];
      if (Math.hypot(x - center.x, y - center.y) < 105) return false;
    }
  }
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (
      x > o.x - clearance &&
      x < o.x + o.w + clearance &&
      y > o.y - clearance &&
      y < o.y + o.h + clearance
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Finds the nearest unobstructed floor position around (preferX, preferY),
 * preventing reward chests or relocated spawns from appearing inside pillars.
 */
export function findClearFloorPoint(
  preferX: number,
  preferY: number,
  obstacles: Obstacle[],
  clearance = 38,
  doors?: Record<Direction, boolean>
): Vec2 {
  if (isFloorPointClear(preferX, preferY, obstacles, clearance, doors)) {
    return { x: preferX, y: preferY };
  }

  const offsets: ReadonlyArray<[number, number]> = [
    [0, 105],
    [0, -105],
    [-130, 0],
    [130, 0],
    [-130, -105],
    [130, -105],
    [-130, 105],
    [130, 105],
    [0, 165],
    [0, -165],
  ];

  for (let i = 0; i < offsets.length; i++) {
    const cx = preferX + offsets[i][0];
    const cy = preferY + offsets[i][1];
    if (isFloorPointClear(cx, cy, obstacles, clearance, doors)) {
      return { x: cx, y: cy };
    }
  }

  for (let r = 80; r <= 240; r += 40) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const cx = preferX + Math.cos(ang) * r;
      const cy = preferY + Math.sin(ang) * r;
      if (isFloorPointClear(cx, cy, obstacles, clearance, doors)) {
        return { x: cx, y: cy };
      }
    }
  }

  return { x: WORLD.ROOM_WIDTH / 2, y: WORLD.ROOM_HEIGHT / 2 };
}

export function createShopPedestals(
  roomKeyStr: string,
  rerollCount: number,
  rng: () => number = Math.random,
  excludeUpgradeId?: UpgradeId,
  excludeRelicId?: OffhandRelicId,
  floorNumber: FloorNumber = 1
): Pedestal[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;

  const availableUpgrades = getAvailableUpgradeIds(floorNumber);
  const upgradePool = excludeUpgradeId
    ? availableUpgrades.filter((id) => id !== excludeUpgradeId)
    : availableUpgrades;
  const upgradeId: UpgradeId =
    upgradePool[Math.floor(rng() * upgradePool.length)] ?? 'overclock';
  const upgradeDef = UPGRADE_CATALOG[upgradeId];
  const relicId = rollOffhandRelicId(excludeRelicId, rng, floorNumber);
  const relicCost = getOffhandRelicCost(relicId, floorNumber);

  let healCost = 10;
  let shieldCost = 14;
  let upgradeCost = 18;
  let rerollCost = 8 + rerollCount * 4;

  if (floorNumber === 2) {
    healCost = 14;
    shieldCost = 19;
    upgradeCost = 24;
    rerollCost = Math.round(11 + rerollCount * 6);
  } else if (floorNumber === 3) {
    healCost = 18;
    shieldCost = 25;
    upgradeCost = 32;
    rerollCost = Math.round(14 + rerollCount * 8);
  } else if (floorNumber === 4) {
    healCost = 22;
    shieldCost = 30;
    upgradeCost = 38;
    rerollCost = Math.round(17 + rerollCount * 10);
  } else if (floorNumber === 5) {
    healCost = 26;
    shieldCost = 36;
    upgradeCost = 45;
    rerollCost = Math.round(20 + rerollCount * 12);
  }

  return [
    {
      id: `${roomKeyStr}-shop-heal-${rerollCount}`,
      kind: 'shop_heal',
      x: cx - 255,
      y: cy - 42,
      radius: 26,
      collected: false,
      label: 'CURAR +1♥',
      sublabel: '+1 Corazón',
      cost: healCost,
      pulse: 0,
      chargeProgress: 0,
    },
    {
      id: `${roomKeyStr}-shop-shield-${rerollCount}`,
      kind: 'shop_shield',
      x: cx - 85,
      y: cy - 42,
      radius: 26,
      collected: false,
      label: 'ESCUDO',
      sublabel: 'Bloquea 1 golpe',
      cost: shieldCost,
      pulse: 1.2,
      chargeProgress: 0,
    },
    {
      id: `${roomKeyStr}-shop-upg-${rerollCount}`,
      kind: 'shop_upgrade',
      x: cx + 85,
      y: cy - 42,
      radius: 26,
      collected: false,
      label: upgradeDef.shortLabel.toUpperCase(),
      sublabel: upgradeDef.name,
      cost: upgradeCost,
      upgradeId,
      pulse: 2.4,
      chargeProgress: 0,
    },
    {
      id: `${roomKeyStr}-shop-relic-${rerollCount}`,
      kind: 'shop_relic',
      x: cx + 255,
      y: cy - 42,
      radius: 26,
      collected: false,
      label: relicId.toUpperCase(),
      sublabel: OFFHAND_RELIC_CATALOG[relicId].mode === 'passive_auto' ? 'Auto' : 'Segunda mano',
      cost: relicCost,
      relicId,
      pulse: 3.1,
      chargeProgress: 0,
    },
    {
      id: `${roomKeyStr}-shop-reroll-${rerollCount}`,
      kind: 'shop_reroll',
      x: cx,
      y: cy + 128,
      radius: 24,
      collected: false,
      label: 'REROLL',
      sublabel: 'Nuevo stock',
      cost: rerollCost,
      pulse: 0.7,
      chargeProgress: 0,
    },
  ];
}

/**
 * Door entry points are the interior positions where an actor appears after
 * entering through each open door.
 */
export function getDoorEntryPoints(doors: Record<Direction, boolean>): Vec2[] {
  const points: Vec2[] = [];
  const directions: ReadonlyArray<Direction> = ['north', 'south', 'east', 'west'];
  for (let i = 0; i < directions.length; i++) {
    const dir = directions[i];
    if (!doors[dir]) continue;
    points.push(getEntryPositionForDoor(getOppositeDirection(dir)));
  }
  return points;
}

function isNavigablePoint(x: number, y: number, obstacles: Obstacle[], clearance: number): boolean {
  const margin = WORLD.WALL_THICKNESS + 1;
  if (
    x < margin ||
    x > WORLD.ROOM_WIDTH - margin ||
    y < margin ||
    y > WORLD.ROOM_HEIGHT - margin
  ) {
    return false;
  }
  for (let i = 0; i < obstacles.length; i++) {
    if (circleIntersectsRect(x, y, clearance, obstacles[i])) return false;
  }
  return true;
}

/**
 * Flood-fills a 16px navigation lattice inside the room. Every active door
 * entry and every supplied point must belong to the same walkable component.
 */
export function areRoomPointsReachable(
  obstacles: Obstacle[],
  doors: Record<Direction, boolean>,
  points: ReadonlyArray<Vec2>,
  clearance = 17
): boolean {
  const doorPoints = getDoorEntryPoints(doors);
  if (doorPoints.length === 0 && points.length === 0) return true;

  const minX = WORLD.WALL_THICKNESS + 1;
  const minY = WORLD.WALL_THICKNESS + 1;
  const maxX = WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS - 1;
  const maxY = WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS - 1;
  const cols = Math.floor((maxX - minX) / NAV_STEP) + 1;
  const rows = Math.floor((maxY - minY) / NAV_STEP) + 1;
  const total = cols * rows;
  const walkable = new Uint8Array(total);

  for (let row = 0; row < rows; row++) {
    const y = minY + row * NAV_STEP;
    for (let col = 0; col < cols; col++) {
      const x = minX + col * NAV_STEP;
      let clear = true;
      for (let i = 0; i < obstacles.length; i++) {
        if (circleIntersectsRect(x, y, clearance, obstacles[i])) {
          clear = false;
          break;
        }
      }
      walkable[row * cols + col] = clear ? 1 : 0;
    }
  }

  const nearestNode = (px: number, py: number): number => {
    const baseCol = Math.round((px - minX) / NAV_STEP);
    const baseRow = Math.round((py - minY) / NAV_STEP);
    let best = -1;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (let dr = -6; dr <= 6; dr++) {
      const row = baseRow + dr;
      if (row < 0 || row >= rows) continue;
      for (let dc = -6; dc <= 6; dc++) {
        const col = baseCol + dc;
        if (col < 0 || col >= cols) continue;
        const idx = row * cols + col;
        if (walkable[idx] === 0) continue;
        const dx = minX + col * NAV_STEP - px;
        const dy = minY + row * NAV_STEP - py;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          best = idx;
        }
      }
    }
    return best;
  };

  const targets: Vec2[] = [];
  for (let i = 0; i < doorPoints.length; i++) targets.push(doorPoints[i]);
  for (let i = 0; i < points.length; i++) targets.push(points[i]);

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (!isNavigablePoint(target.x, target.y, obstacles, clearance)) return false;
  }

  const startPoint = doorPoints[0] ?? { x: WORLD.ROOM_WIDTH / 2, y: WORLD.ROOM_HEIGHT / 2 };
  const startIdx = nearestNode(startPoint.x, startPoint.y);
  if (startIdx < 0) return false;

  const visited = new Uint8Array(total);
  const queue: number[] = [startIdx];
  visited[startIdx] = 1;
  let head = 0;

  while (head < queue.length) {
    const idx = queue[head++];
    const col = idx % cols;
    const row = (idx - col) / cols;

    if (col > 0) {
      const next = idx - 1;
      if (walkable[next] === 1 && visited[next] === 0) {
        visited[next] = 1;
        queue.push(next);
      }
    }
    if (col + 1 < cols) {
      const next = idx + 1;
      if (walkable[next] === 1 && visited[next] === 0) {
        visited[next] = 1;
        queue.push(next);
      }
    }
    if (row > 0) {
      const next = idx - cols;
      if (walkable[next] === 1 && visited[next] === 0) {
        visited[next] = 1;
        queue.push(next);
      }
    }
    if (row + 1 < rows) {
      const next = idx + cols;
      if (walkable[next] === 1 && visited[next] === 0) {
        visited[next] = 1;
        queue.push(next);
      }
    }
  }

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    const idx = nearestNode(target.x, target.y);
    if (idx < 0 || visited[idx] === 0) return false;
  }

  return true;
}

export function isRoomNavigable(room: RoomData): boolean {
  const points: Vec2[] = [];
  for (let i = 0; i < room.spawns.length; i++) {
    points.push({ x: room.spawns[i].x, y: room.spawns[i].y });
  }
  for (let i = 0; i < room.pedestals.length; i++) {
    points.push({ x: room.pedestals[i].x, y: room.pedestals[i].y });
  }
  const portals = room.portals ?? [];
  for (let i = 0; i < portals.length; i++) {
    points.push({ x: portals[i].x, y: portals[i].y });
  }
  return areRoomPointsReachable(room.obstacles, room.doors, points, 17);
}

function repairRoomReachability(obstacles: Obstacle[], doors: Record<Direction, boolean>): void {
  const doorPoints = getDoorEntryPoints(doors);
  let guard = obstacles.length + 24;
  while (guard-- > 0 && !areRoomPointsReachable(obstacles, doors, doorPoints, 17)) {
    if (obstacles.length === 0) break;
    let removeIdx = -1;
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].kind !== 'barrel') {
        removeIdx = i;
        break;
      }
    }
    if (removeIdx < 0) removeIdx = obstacles.length - 1;
    obstacles.splice(removeIdx, 1);
  }
}

function generateCombatObstacles(
  roomKeyStr: string,
  rng: () => number,
  doors: Record<Direction, boolean>,
  layoutId: string,
  floorNumber: FloorNumber,
  theme: FloorTheme
): Obstacle[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const layout = COMBAT_LAYOUTS.find((entry) => entry.id === layoutId) ?? COMBAT_LAYOUTS[0];
  const obstacles: Obstacle[] = [];
  let obstacleIndex = 0;

  const canPlace = (x: number, y: number, w: number, h: number): boolean => {
    if (!isObstacleClearOfDoors(x, y, w, h, doors)) return false;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (x < o.x + o.w + 16 && x + w > o.x - 16 && y < o.y + o.h + 16 && y + h > o.y - 16) {
        return false;
      }
    }
    return true;
  };

  const tryPlace = (
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    kind: ObstacleKind
  ): boolean => {
    if (!canPlace(x, y, w, h)) return false;
    obstacles.push(createObstacle(`${roomKeyStr}-${id}-${obstacleIndex++}`, x, y, w, h, kind));
    return true;
  };

  for (let i = 0; i < layout.obstacles.length; i++) {
    const spec = layout.obstacles[i];
    tryPlace(layout.id, cx + spec[0], cy + spec[1], spec[2], spec[3], spec[4]);
  }

  repairRoomReachability(obstacles, doors);

  const cryptDensity = floorNumber === 1 || theme === 'crypt';
  if (cryptDensity) {
    const extraCount = 3 + Math.floor(rng() * 3);
    const margin = WORLD.WALL_THICKNESS + 42;
    let placed = 0;
    let attempts = 0;
    while (placed < extraCount && attempts < 140) {
      attempts++;
      const u = (rng() + attempts * 0.6180339887498949) % 1;
      const v = (rng() + attempts * 0.4142135623730951) % 1;
      const w = 36 + Math.floor(rng() * 20);
      const h = 36 + Math.floor(rng() * 20);
      const spanX = WORLD.ROOM_WIDTH - margin * 2 - w;
      const spanY = WORLD.ROOM_HEIGHT - margin * 2 - h;
      if (spanX <= 0 || spanY <= 0) continue;
      const x = margin + u * spanX;
      const y = margin + v * spanY;
      const kind: ObstacleKind = rng() < 0.5 ? 'crate' : 'urn';
      if (tryPlace('extra', x, y, w, h, kind)) placed++;
    }
    repairRoomReachability(obstacles, doors);
  }

  // Castle interior destructible furnishings (bookshelves, banquet tables, benches, braziers) & loot chests!
  {
    const furniturePool: readonly { kind: ObstacleKind; w: number; h: number }[] = [
      { kind: 'bookshelf', w: 68, h: 48 },
      { kind: 'table', w: 72, h: 44 },
      { kind: 'bench', w: 54, h: 28 },
      { kind: 'brazier', w: 32, h: 32 },
    ];
    const desiredFurniture = cryptDensity ? 5 : 4;
    const fMargin = WORLD.WALL_THICKNESS + 24;
    let fPlaced = 0;
    let fAttempts = 0;
    while (fPlaced < desiredFurniture && fAttempts < 150) {
      fAttempts++;
      const pick = furniturePool[Math.floor(rng() * furniturePool.length)] ?? furniturePool[0];
      const u = (rng() + fAttempts * 0.6180339887498949) % 1;
      const v = (rng() + fAttempts * 0.4142135623730951) % 1;
      const fx = fMargin + u * Math.max(20, WORLD.ROOM_WIDTH - fMargin * 2 - pick.w);
      // Bias bookshelves slightly toward upper wall edge so they read like ornate library/castle walls
      const fy =
        pick.kind === 'bookshelf'
          ? WORLD.WALL_THICKNESS + 8 + rng() * 68
          : fMargin + v * Math.max(20, WORLD.ROOM_HEIGHT - fMargin * 2 - pick.h);
      if (tryPlace('furn', Math.round(fx), Math.round(fy), pick.w, pick.h, pick.kind)) {
        fPlaced++;
      }
    }

    // Loot chest in ~75% of combat rooms (placed cleanly away from doors/pillars)
    if (rng() < 0.75) {
      const cMargin = WORLD.WALL_THICKNESS + 52;
      for (let cTry = 0; cTry < 60; cTry++) {
        const cxPos = Math.round(cMargin + rng() * (WORLD.ROOM_WIDTH - cMargin * 2 - 42));
        const cyPos = Math.round(cMargin + rng() * (WORLD.ROOM_HEIGHT - cMargin * 2 - 34));
        if (tryPlace('chest', cxPos, cyPos, 42, 34, 'chest')) break;
      }
    }
    repairRoomReachability(obstacles, doors);
  }

  const targetBarrels = cryptDensity ? 2 : 1;
  const barrelPositions: Vec2[] = [];
  const barrelInset = WORLD.WALL_THICKNESS + 58;
  for (let y = barrelInset; y <= WORLD.ROOM_HEIGHT - barrelInset - 44; y += 44) {
    for (let x = barrelInset; x <= WORLD.ROOM_WIDTH - barrelInset - 44; x += 44) {
      barrelPositions.push({ x, y });
    }
  }
  for (let i = barrelPositions.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = barrelPositions[i];
    barrelPositions[i] = barrelPositions[j];
    barrelPositions[j] = tmp;
  }

  const countBarrels = (): number =>
    obstacles.reduce((count, obstacle) => count + (obstacle.kind === 'barrel' ? 1 : 0), 0);

  const scanForBarrels = (): number => {
    let added = 0;
    const doorPoints = getDoorEntryPoints(doors);
    for (let i = 0; i < barrelPositions.length; i++) {
      if (countBarrels() >= targetBarrels) break;
      const pos = barrelPositions[i];
      if (!canPlace(pos.x, pos.y, 44, 44)) continue;
      const candidate = createObstacle(`${roomKeyStr}-barrel-${obstacleIndex++}`, pos.x, pos.y, 44, 44, 'barrel');
      const next = obstacles.concat(candidate);
      if (!areRoomPointsReachable(next, doors, doorPoints, 17)) continue;
      obstacles.push(candidate);
      added++;
    }
    return added;
  };

  let barrelAdded = scanForBarrels();
  let fallbackGuard = Math.min(obstacles.length, 8);
  while (barrelAdded === 0 && countBarrels() === 0 && fallbackGuard-- > 0) {
    let removeIdx = -1;
    for (let i = obstacles.length - 1; i >= 0; i--) {
      if (obstacles[i].kind !== 'barrel') {
        removeIdx = i;
        break;
      }
    }
    if (removeIdx < 0) break;
    obstacles.splice(removeIdx, 1);
    barrelAdded = scanForBarrels();
  }

  return obstacles;
}

function generateBossObstacles(
  roomKeyStr: string,
  doors: Record<Direction, boolean>,
  floorNumber: FloorNumber = 1
): Obstacle[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const obstacles: Obstacle[] = [];

  const tryPlace = (id: string, x: number, y: number, w: number, h: number, kind: ObstacleKind): boolean => {
    if (!isObstacleClearOfDoors(x, y, w, h, doors)) return false;
    for (const o of obstacles) {
      if (x < o.x + o.w + 16 && x + w > o.x - 16 && y < o.y + o.h + 16 && y + h > o.y - 16) {
        return false;
      }
    }
    obstacles.push(createObstacle(`${roomKeyStr}-${id}`, x, y, w, h, kind));
    return true;
  };

  tryPlace('bp0', cx - 290, cy - 160, 56, 56, 'pillar');
  tryPlace('bp1', cx + 234, cy - 160, 56, 56, 'pillar');
  tryPlace('bp2', cx - 290, cy + 104, 56, 56, 'pillar');
  tryPlace('bp3', cx + 234, cy + 104, 56, 56, 'pillar');
  if (floorNumber !== 2 && floorNumber !== 4 && floorNumber !== 5) {
    tryPlace('bb0', cx - 22, cy + 150, 44, 44, 'barrel');
  }

  tryPlace('bu0', cx - 370, cy - 17, 34, 34, 'urn');
  tryPlace('bu1', cx + 322, cy - 17, 34, 34, 'urn');
  tryPlace('bc0', cx - 330, WORLD.WALL_THICKNESS + 40, 48, 56, 'crate');
  tryPlace('bc1', cx + 282, WORLD.WALL_THICKNESS + 40, 48, 56, 'crate');

  return obstacles;
}

function buildEnemyPool(floorNumber: FloorNumber, distance: number): EnemyKind[] {
  if (floorNumber === 5) {
    const pool: EnemyKind[] = [
      'prisma',
      'prisma',
      'glaciar',
      'glaciar',
      'serafin',
      'serafin',
      'forjador',
      'piroclasto',
      'sombra',
      'devorador',
      'eco',
    ];
    if (distance >= 4) pool.push('prisma', 'glaciar', 'serafin');
    return pool;
  }
  if (floorNumber === 4) {
    const pool: EnemyKind[] = [
      'forjador',
      'forjador',
      'piroclasto',
      'piroclasto',
      'brasa',
      'brasa',
      'blindado',
      'artillero',
      'sombra',
      'devorador',
      'eco',
    ];
    if (distance >= 4) pool.push('forjador', 'piroclasto', 'brasa');
    return pool;
  }
  if (floorNumber === 3) {
    const pool: EnemyKind[] = [
      'chispa',
      'artillero',
      'blindado',
      'sombra',
      'sombra',
      'devorador',
      'eco',
      'eco',
    ];
    if (distance >= 4) pool.push('sombra', 'devorador', 'eco');
    return pool;
  }
  if (floorNumber === 2) {
    const pool: EnemyKind[] = [
      'chispa',
      'chispa',
      'artillero',
      'artillero',
      'blindado',
      'blindado',
    ];
    if (distance >= 4) pool.push('predictor', 'chispa');
    return pool;
  }
  const pool: EnemyKind[] = ['rusher', 'rusher', 'sniper', 'shotgunner'];
  if (distance >= 2) pool.push('orbiter', 'shieldbearer');
  if (distance >= 3) pool.push('predictor');
  if (distance >= 5) pool.push('hex_caster');
  return pool;
}

export function generateCombatSpawns(
  distance: number,
  obstacles: Obstacle[],
  rng: () => number,
  hazards: FloorHazard[] = [],
  doors?: Record<Direction, boolean>,
  floorNumber: FloorNumber = 1,
  portals: RoomPortal[] = []
): EnemySpawnSpec[] {
  const resolvedDoors: Record<Direction, boolean> = doors ?? {
    north: false,
    south: false,
    east: false,
    west: false,
  };
  const count =
    floorNumber === 2
      ? 4 + Math.floor(rng() * 4)
      : floorNumber === 3
        ? 5 + Math.floor(rng() * 4)
        : floorNumber === 4
          ? 6 + Math.floor(rng() * 4)
          : floorNumber === 5
            ? 6 + Math.floor(rng() * 5)
            : 3 + Math.floor(rng() * 4);
  const pool = buildEnemyPool(floorNumber, distance);

  const isValidSpawn = (sx: number, sy: number): boolean => {
    if (!isFloorPointClear(sx, sy, obstacles, 34, resolvedDoors)) return false;
    for (let i = 0; i < hazards.length; i++) {
      if (circleIntersectsRect(sx, sy, 34, hazards[i])) return false;
    }
    for (let i = 0; i < portals.length; i++) {
      if (Math.hypot(sx - portals[i].x, sy - portals[i].y) < portals[i].radius + 30) {
        return false;
      }
    }
    return areRoomPointsReachable(obstacles, resolvedDoors, [{ x: sx, y: sy }], 17);
  };

  const anchors: Array<[number, number]> = [
    [230, 175],
    [850, 175],
    [230, 485],
    [850, 485],
    [540, 210],
    [540, 450],
    [350, 330],
    [730, 330],
    [370, 185],
    [710, 475],
    [710, 185],
    [370, 475],
    [300, 300],
    [780, 300],
    [300, 360],
    [780, 360],
    [420, 150],
    [660, 150],
    [420, 510],
    [660, 510],
    [180, 250],
    [900, 250],
    [180, 410],
    [900, 410],
    [540, 120],
    [540, 540],
  ];

  for (let i = anchors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = anchors[i];
    anchors[i] = anchors[j];
    anchors[j] = tmp;
  }

  const spawns: EnemySpawnSpec[] = [];
  let eliteCount = 0;
  const maxElites = floorNumber >= 5 ? 3 : floorNumber >= 3 ? 2 : 1;
  const eliteChance =
    floorNumber === 5 ? 0.28 : floorNumber === 4 ? 0.24 : floorNumber === 3 ? 0.22 : 0.16;
  const addSpawn = (sx: number, sy: number): void => {
    for (let i = 0; i < spawns.length; i++) {
      if (Math.hypot(spawns[i].x - sx, spawns[i].y - sy) < 34) return;
    }
    const kind = pool[Math.floor(rng() * pool.length)] ?? 'rusher';
    if (floorNumber >= 2 && spawns.length > 0 && eliteCount < maxElites && rng() < eliteChance) {
      const mods: readonly EliteModifier[] = ['swift', 'armored', 'explosive'];
      const eliteModifier = mods[Math.floor(rng() * mods.length)] ?? 'swift';
      eliteCount++;
      spawns.push({ kind, x: sx, y: sy, eliteModifier });
    } else {
      spawns.push({ kind, x: sx, y: sy });
    }
  };

  for (let i = 0; i < anchors.length && spawns.length < count; i++) {
    const ax = anchors[i][0];
    const ay = anchors[i][1];
    const sx = ax + (rng() - 0.5) * 40;
    const sy = ay + (rng() - 0.5) * 32;
    if (!isValidSpawn(sx, sy)) continue;
    addSpawn(sx, sy);
  }

  let attempts = 0;
  while (spawns.length < count && attempts < 420) {
    attempts++;
    const u = (rng() + attempts * 0.6180339887498949) % 1;
    const v = (rng() + attempts * 0.4142135623730951) % 1;
    const inset = WORLD.WALL_THICKNESS + 70;
    const sx = inset + u * (WORLD.ROOM_WIDTH - inset * 2);
    const sy = inset + v * (WORLD.ROOM_HEIGHT - inset * 2);
    if (!isValidSpawn(sx, sy)) continue;
    addSpawn(sx, sy);
  }

  if (spawns.length < 2) {
    const fallbackPoints: ReadonlyArray<[number, number]> = [
      [320, 220],
      [760, 440],
      [320, 440],
      [760, 220],
      [540, 220],
      [540, 450],
      [210, 330],
      [870, 330],
    ];
    for (let i = 0; i < fallbackPoints.length && spawns.length < 2; i++) {
      const fx = fallbackPoints[i][0];
      const fy = fallbackPoints[i][1];
      if (!isValidSpawn(fx, fy)) continue;
      addSpawn(fx, fy);
    }
  }

  if (spawns.length < 2) {
    const inset = WORLD.WALL_THICKNESS + 70;
    for (let gy = inset; gy <= WORLD.ROOM_HEIGHT - inset && spawns.length < 2; gy += 64) {
      for (let gx = inset; gx <= WORLD.ROOM_WIDTH - inset && spawns.length < 2; gx += 64) {
        if (isValidSpawn(gx, gy)) addSpawn(gx, gy);
      }
    }
  }

  return spawns;
}

export function generateCombatHazards(
  roomKeyStr: string,
  obstacles: Obstacle[],
  doors: Record<Direction, boolean>,
  rng: () => number,
  theme: FloorTheme = 'crypt',
  floorNumber: FloorNumber = 1
): FloorHazard[] {
  const resolvedTheme: FloorTheme =
    floorNumber === 2
      ? 'reactor'
      : floorNumber === 3
        ? 'void'
        : floorNumber === 4
          ? 'foundry'
          : floorNumber === 5
            ? 'cryo'
            : theme;

  let count: number;
  if (resolvedTheme === 'reactor') {
    count = 2 + Math.floor(rng() * 3);
  } else if (resolvedTheme === 'void') {
    count = 1 + Math.floor(rng() * 3);
  } else if (resolvedTheme === 'foundry' || resolvedTheme === 'cryo') {
    count = 2 + Math.floor(rng() * 3);
  } else {
    count = Math.floor(rng() * 3);
  }
  if (count <= 0) return [];

  const hazards: FloorHazard[] = [];
  const wallMargin = WORLD.WALL_THICKNESS + 8;
  const minX = wallMargin;
  const maxX = WORLD.ROOM_WIDTH - wallMargin;
  const minY = wallMargin;
  const maxY = WORLD.ROOM_HEIGHT - wallMargin;

  const isClear = (x: number, y: number, w: number, h: number): boolean => {
    if (x < minX || y < minY || x + w > maxX || y + h > maxY) return false;
    if (!isObstacleClearOfDoors(x, y, w, h, doors, 125)) return false;

    const rect = { x, y, w, h };
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const padded = { x: o.x - 22, y: o.y - 22, w: o.w + 44, h: o.h + 44 };
      if (rectIntersectsRect(rect, padded)) return false;
    }
    for (let i = 0; i < hazards.length; i++) {
      const other = hazards[i];
      if (
        rectIntersectsRect(rect, {
          x: other.x - 12,
          y: other.y - 12,
          w: other.w + 24,
          h: other.h + 24,
        })
      ) {
        return false;
      }
    }
    return true;
  };

  const chooseKind = (index: number): FloorHazard['kind'] => {
    if (resolvedTheme === 'reactor') {
      if (index === 0) return 'electric_floor';
      if (index === 1) return 'laser_emitter';
      return rng() < 0.55 ? 'electric_floor' : 'laser_emitter';
    }
    if (resolvedTheme === 'void') {
      if (index === 0) return 'laser_emitter';
      if (index === 1) return 'spikes';
      return rng() < 0.5 ? 'laser_emitter' : 'spikes';
    }
    if (resolvedTheme === 'foundry' || resolvedTheme === 'cryo') {
      if (index === 0) return 'laser_emitter';
      if (index === 1) return 'spikes';
      return rng() < 0.5 ? 'laser_emitter' : 'spikes';
    }
    return rng() < 0.5 ? 'spikes' : 'laser_emitter';
  };

  let attempts = 0;
  while (hazards.length < count && attempts < 360) {
    attempts++;
    const kind = chooseKind(hazards.length);
    let w: number;
    let h: number;
    let orientation: FloorHazard['orientation'];
    let idleDuration = 2.1;
    let warningDuration = resolvedTheme === 'crypt' ? 0.85 : 0.9;
    let activeDuration = 1.1;

    if (kind === 'electric_floor') {
      w = 84 + rng() * 30;
      h = 64 + rng() * 22;
      orientation = undefined;
      idleDuration = 2.0;
      warningDuration = 0.9;
      activeDuration = 1.05;
    } else if (kind === 'laser_emitter') {
      const vertical = rng() < 0.5;
      w = vertical ? 18 : 160;
      h = vertical ? 160 : 18;
      orientation = vertical ? 'vertical' : 'horizontal';
      warningDuration = resolvedTheme === 'crypt' ? 0.85 : 0.9;
    } else {
      w = 58;
      h = 58;
      orientation = undefined;
    }

    const u = (rng() + attempts * 0.6180339887498949) % 1;
    const v = (rng() + attempts * 0.4142135623730951) % 1;
    const spanX = Math.max(0, maxX - minX - w);
    const spanY = Math.max(0, maxY - minY - h);
    const x = minX + u * spanX;
    const y = minY + v * spanY;
    if (!isClear(x, y, w, h)) continue;

    const idx = hazards.length;
    hazards.push({
      id: `${roomKeyStr}-hz-${idx}`,
      kind,
      x,
      y,
      w,
      h,
      orientation,
      phase: 'idle',
      timer: 0.35 + idx * 0.55 + rng() * 0.35,
      idleDuration,
      warningDuration,
      activeDuration,
      hitEnemyIds: [],
      playerHitCooldown: 0,
    });
  }

  return hazards;
}

function generateVoidPortals(
  roomKeyStr: string,
  obstacles: Obstacle[],
  hazards: FloorHazard[],
  doors: Record<Direction, boolean>,
  rng: () => number
): RoomPortal[] {
  const positions: Vec2[] = [];
  const margin = WORLD.WALL_THICKNESS + 58;

  const isCandidateClear = (x: number, y: number): boolean => {
    if (!isFloorPointClear(x, y, obstacles, 30, doors)) return false;
    for (let i = 0; i < hazards.length; i++) {
      if (circleIntersectsRect(x, y, 26, hazards[i])) return false;
    }
    for (let i = 0; i < positions.length; i++) {
      if (Math.hypot(x - positions[i].x, y - positions[i].y) < 150) return false;
    }
    return areRoomPointsReachable(
      obstacles,
      doors,
      positions.concat([{ x, y }]),
      17
    );
  };

  let attempts = 0;
  while (positions.length < 2 && attempts < 900) {
    attempts++;
    const u = (rng() + attempts * 0.6180339887498949) % 1;
    const v = (rng() + attempts * 0.4142135623730951) % 1;
    const x = margin + u * (WORLD.ROOM_WIDTH - margin * 2);
    const y = margin + v * (WORLD.ROOM_HEIGHT - margin * 2);
    if (!isCandidateClear(x, y)) continue;
    positions.push({ x, y });
  }

  if (positions.length < 2) return [];

  const pairId = `${roomKeyStr}-portal-pair`;
  return [
    {
      id: `${roomKeyStr}-portal-a`,
      pairId,
      x: positions[0].x,
      y: positions[0].y,
      targetX: positions[1].x,
      targetY: positions[1].y,
      radius: 22,
      color: '#c084fc',
      cooldown: 0,
    },
    {
      id: `${roomKeyStr}-portal-b`,
      pairId,
      x: positions[1].x,
      y: positions[1].y,
      targetX: positions[0].x,
      targetY: positions[0].y,
      radius: 22,
      color: '#c084fc',
      cooldown: 0,
    },
  ];
}

function generateVoidDarkZones(roomKeyStr: string, rng: () => number): DarkZone[] {
  const count = 2 + (rng() < 0.5 ? 0 : 1);
  const baseXs = count === 2 ? [0.3, 0.7] : [0.25, 0.5, 0.75];
  const zones: DarkZone[] = [];
  for (let i = 0; i < count; i++) {
    const radius = 130 + rng() * 45;
    const rawX = WORLD.ROOM_WIDTH * (baseXs[i] + (rng() - 0.5) * 0.12);
    const rawY = WORLD.ROOM_HEIGHT * (0.45 + (rng() - 0.5) * 0.3);
    const x = Math.max(
      WORLD.WALL_THICKNESS + radius * 0.3,
      Math.min(WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS - radius * 0.3, rawX)
    );
    const y = Math.max(
      WORLD.WALL_THICKNESS + radius * 0.3,
      Math.min(WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS - radius * 0.3, rawY)
    );
    zones.push({ id: `${roomKeyStr}-dark-${i}`, x, y, radius });
  }
  return zones;
}

export function generateDungeonFloor(
  seed: number = Math.floor(Math.random() * 1_000_000),
  floorNumber: FloorNumber = 1
): DungeonFloor {
  const theme: FloorTheme =
    floorNumber === 2
      ? 'reactor'
      : floorNumber === 3
        ? 'void'
        : floorNumber === 4
          ? 'foundry'
          : floorNumber === 5
            ? 'cryo'
            : 'crypt';
  const rng = createSeededRng(seed);
  const gridSize = WORLD.GRID_SIZE;
  const center = Math.floor(gridSize / 2);
  const targetRooms =
    floorNumber >= 3 ? 11 + Math.floor(rng() * 4) : 16 + Math.floor(rng() * 5);

  const rooms = new Map<string, RoomData>();
  const startKey = roomKey(center, center);
  const startRoom = createEmptyRoom(center, center);
  startRoom.type = 'start';
  startRoom.discovered = true;
  startRoom.visited = true;
  startRoom.cleared = true;
  rooms.set(startKey, startRoom);

  const frontier: RoomData[] = [startRoom];
  let safety = 0;

  while (rooms.size < targetRooms && safety < 4000) {
    safety++;
    if (frontier.length === 0) {
      const allRooms = Array.from(rooms.values());
      frontier.push(allRooms[Math.floor(rng() * allRooms.length)] ?? startRoom);
    }
    const pickIdx =
      rng() < 0.65 ? frontier.length - 1 : Math.floor(rng() * frontier.length);
    const current = frontier[pickIdx] ?? startRoom;

    const candidates = DIR_OFFSETS.filter(({ dx, dy }) => {
      const nx = current.gx + dx;
      const ny = current.gy + dy;
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) return false;
      const nk = roomKey(nx, ny);
      if (rooms.has(nk)) return false;

      let adjacentCount = 0;
      for (const adj of DIR_OFFSETS) {
        if (rooms.has(roomKey(nx + adj.dx, ny + adj.dy))) {
          adjacentCount++;
        }
      }
      return adjacentCount <= 1 || rng() < 0.15;
    });

    if (candidates.length === 0) {
      frontier.splice(pickIdx, 1);
      continue;
    }

    const chosen = candidates[Math.floor(rng() * candidates.length)] ?? candidates[0];
    const nextRoom = createEmptyRoom(current.gx + chosen.dx, current.gy + chosen.dy);
    rooms.set(nextRoom.key, nextRoom);
    frontier.push(nextRoom);
  }

  let fillSafety = 0;
  while (rooms.size < targetRooms && fillSafety < targetRooms * 12) {
    fillSafety++;
    const allRooms = Array.from(rooms.values());
    const current = allRooms[Math.floor(rng() * allRooms.length)] ?? startRoom;
    const candidates = DIR_OFFSETS.filter(({ dx, dy }) => {
      const nx = current.gx + dx;
      const ny = current.gy + dy;
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) return false;
      return !rooms.has(roomKey(nx, ny));
    });
    if (candidates.length === 0) continue;
    const chosen = candidates[Math.floor(rng() * candidates.length)] ?? candidates[0];
    const nextRoom = createEmptyRoom(current.gx + chosen.dx, current.gy + chosen.dy);
    rooms.set(nextRoom.key, nextRoom);
  }

  for (const room of rooms.values()) {
    for (const { dir, opp, dx, dy } of DIR_OFFSETS) {
      const neighbor = rooms.get(roomKey(room.gx + dx, room.gy + dy));
      if (neighbor) {
        room.doors[dir] = true;
        neighbor.doors[opp] = true;
      }
    }
  }

  const queue: RoomData[] = [startRoom];
  const visitedBfs = new Set<string>([startKey]);
  startRoom.distance = 0;

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const { dir, dx, dy } of DIR_OFFSETS) {
      if (!curr.doors[dir]) continue;
      const nk = roomKey(curr.gx + dx, curr.gy + dy);
      const next = rooms.get(nk);
      if (next && !visitedBfs.has(nk)) {
        visitedBfs.add(nk);
        next.distance = curr.distance + 1;
        queue.push(next);
      }
    }
  }

  const getDegree = (r: RoomData): number =>
    (r.doors.north ? 1 : 0) +
    (r.doors.south ? 1 : 0) +
    (r.doors.east ? 1 : 0) +
    (r.doors.west ? 1 : 0);

  const nonStartRooms = Array.from(rooms.values()).filter((r) => r.key !== startKey);

  // 1. Boss room: farthest room from start (maximum BFS distance).
  nonStartRooms.sort((a, b) => {
    if (b.distance !== a.distance) return b.distance - a.distance;
    return getDegree(a) - getDegree(b);
  });
  const bossRoom = nonStartRooms[0] ?? startRoom;
  bossRoom.type = 'boss';
  const bossKey = bossRoom.key;

  // 2. Guaranteed shop room.
  const shopCandidates = nonStartRooms
    .filter((r) => r.key !== bossKey)
    .sort((a, b) => {
      const degDiff = getDegree(a) - getDegree(b);
      if (degDiff !== 0) return degDiff;
      return Math.abs(a.distance - 2) - Math.abs(b.distance - 2);
    });
  const shopRoom = shopCandidates[0] ?? startRoom;
  shopRoom.type = 'shop';
  shopRoom.cleared = true;
  shopRoom.pedestals = createShopPedestals(shopRoom.key, 0, rng, undefined, undefined, floorNumber);
  const shopKey = shopRoom.key;

  // 3. Two treasure rooms when the floor is large enough (including compact 11-room floors).
  const desiredTreasures = rooms.size >= 11 ? 2 : 1;
  const treasureCandidates = nonStartRooms
    .filter((r) => r.key !== bossKey && r.key !== shopKey && r.type !== 'treasure')
    .sort((a, b) => {
      const degDiff = getDegree(a) - getDegree(b);
      if (degDiff !== 0) return degDiff;
      return b.distance - a.distance;
    });

  const treasureKeys: string[] = [];
  for (let i = 0; i < desiredTreasures && i < treasureCandidates.length; i++) {
    const tr = treasureCandidates[i];
    if (tr.type !== 'combat') continue;
    tr.type = 'treasure';
    tr.cleared = true;
    const relicId = rollOffhandRelicId(undefined, rng, floorNumber);

    tr.pedestals = [
      {
        id: `${tr.key}-tr-upg`,
        kind: 'upgrade_choice',
        x: WORLD.ROOM_WIDTH / 2 - 115,
        y: WORLD.ROOM_HEIGHT / 2,
        radius: 26,
        collected: false,
        label: 'MEJORA',
        sublabel: 'Elige 1 de 3',
        cost: 0,
        pulse: 0,
        chargeProgress: 0,
      },
      {
        id: `${tr.key}-tr-relic`,
        kind: 'relic_free',
        x: WORLD.ROOM_WIDTH / 2 + 115,
        y: WORLD.ROOM_HEIGHT / 2,
        radius: 26,
        collected: false,
        label: relicId.toUpperCase(),
        sublabel: 'Segunda mano',
        cost: 0,
        relicId,
        pulse: 1.5,
        chargeProgress: 0,
      },
    ];
    treasureKeys.push(tr.key);
  }

  // 3b. Optional Challenge Room (Floors 2-5 ONLY; Floor 1 stays 100% untouched!).
  // Repurposes one remaining dead-end/low-degree combat room so room-count bounds hold cleanly.
  if (floorNumber >= 2) {
    const treasureSet = new Set(treasureKeys);
    const challengeCandidates = nonStartRooms
      .filter(
        (r) =>
          r.type === 'combat' &&
          r.key !== bossKey &&
          r.key !== shopKey &&
          !treasureSet.has(r.key)
      )
      .sort((a, b) => {
        const degDiff = getDegree(a) - getDegree(b);
        if (degDiff !== 0) return degDiff;
        return b.distance - a.distance;
      });
    const challengeRoom = challengeCandidates[0];
    if (challengeRoom) {
      challengeRoom.type = 'challenge';
    }
  }

  // 4. Assign layouts, excluding already-assigned orthogonal combat neighbors.
  const layoutUsage = new Map<string, number>();
  for (let i = 0; i < COMBAT_LAYOUT_IDS.length; i++) {
    layoutUsage.set(COMBAT_LAYOUT_IDS[i], 0);
  }

  for (const room of rooms.values()) {
    if (room.type !== 'combat' && room.type !== 'challenge') continue;
    const forbidden = new Set<string>();
    for (const { dx, dy } of DIR_OFFSETS) {
      const neighbor = rooms.get(roomKey(room.gx + dx, room.gy + dy));
      if (neighbor && (neighbor.type === 'combat' || neighbor.type === 'challenge') && neighbor.layoutId !== 'open') {
        forbidden.add(neighbor.layoutId);
      }
    }
    const available = COMBAT_LAYOUT_IDS.filter((id) => !forbidden.has(id));
    const pool = available.length > 0 ? available : COMBAT_LAYOUT_IDS;
    let minUsage = Number.POSITIVE_INFINITY;
    for (let i = 0; i < pool.length; i++) {
      minUsage = Math.min(minUsage, layoutUsage.get(pool[i]) ?? 0);
    }
    const leastUsed = pool.filter((id) => (layoutUsage.get(id) ?? 0) === minUsage);
    const chosen = leastUsed[Math.floor(rng() * leastUsed.length)] ?? pool[0] ?? 'open';
    room.layoutId = chosen;
    layoutUsage.set(chosen, (layoutUsage.get(chosen) ?? 0) + 1);
  }

  // 5. Populate combat, challenge & boss rooms.
  for (const room of rooms.values()) {
    if (room.type === 'combat' || room.type === 'challenge') {
      room.obstacles = generateCombatObstacles(
        room.key,
        rng,
        room.doors,
        room.layoutId,
        floorNumber,
        theme
      );
      room.hazards = generateCombatHazards(
        room.key,
        room.obstacles,
        room.doors,
        rng,
        theme,
        floorNumber
      );
      if (floorNumber === 3) {
        room.portals = generateVoidPortals(room.key, room.obstacles, room.hazards, room.doors, rng);
        room.darkZones = generateVoidDarkZones(room.key, rng);
      }
      const spawnDist = room.type === 'challenge' ? room.distance + 2 : room.distance;
      room.spawns = generateCombatSpawns(
        spawnDist,
        room.obstacles,
        rng,
        room.hazards,
        room.doors,
        floorNumber,
        room.portals
      );
      // Challenge rooms elevate one common enemy into an elite if fewer than 2 elites exist
      if (room.type === 'challenge' && room.spawns.length > 0) {
        const hasElite = room.spawns.some((s) => s.eliteModifier !== undefined);
        if (!hasElite) {
          const mods: readonly EliteModifier[] = ['swift', 'armored', 'explosive'];
          room.spawns[0].eliteModifier = mods[Math.floor(rng() * mods.length)] ?? 'swift';
        }
      }
    } else if (room.type === 'boss') {
      room.obstacles = generateBossObstacles(room.key, room.doors, floorNumber);
      if (floorNumber === 2 || floorNumber === 4 || floorNumber === 5) {
        room.hazards = [];
      }
      room.spawns = [
        {
          kind: 'boss',
          x: WORLD.ROOM_WIDTH / 2,
          y: WORLD.ROOM_HEIGHT / 2 - 40,
        },
      ];
    } else if (room.type === 'start' || room.type === 'treasure' || room.type === 'shop') {
      // Safe castle interior corner furnishings so the very first room feels rich and alive!
      const wt = WORLD.WALL_THICKNESS;
      const W = WORLD.ROOM_WIDTH;
      const H = WORLD.ROOM_HEIGHT;
      const cornerProps: ReadonlyArray<readonly [string, number, number, number, number, ObstacleKind]> = [
        ['bk-nw', wt + 18, wt + 16, 74, 42, 'bookshelf'],
        ['bk-ne', W - wt - 92, wt + 16, 74, 42, 'bookshelf'],
        ['br-sw', wt + 24, H - wt - 56, 32, 32, 'brazier'],
        ['br-se', W - wt - 56, H - wt - 56, 32, 32, 'brazier'],
        ...(room.type === 'treasure'
          ? ([['tr-chest', W / 2 - 21, H - wt - 64, 42, 34, 'chest']] as const)
          : room.type === 'start'
            ? ([
                ['st-tbl', wt + 24, H - wt - 118, 66, 38, 'table'],
                ['st-bn', W - wt - 92, H - wt - 110, 56, 28, 'bench'],
                ['st-chest', W - wt - 116, wt + 22, 42, 34, 'chest'],
              ] as const)
            : ([['sh-tbl', W - wt - 94, H - wt - 62, 66, 38, 'table']] as const)),
      ];
      for (const [id, x, y, w, h, kind] of cornerProps) {
        if (!isObstacleClearOfDoors(x, y, w, h, room.doors, 64)) continue;
        if (room.obstacles.some((o) => rectIntersectsRect({ x, y, w, h }, o))) continue;
        if (
          room.pedestals.some(
            (p) => x < p.x + 50 && x + w > p.x - 50 && y < p.y + 50 && y + h > p.y - 50
          )
        ) {
          continue;
        }
        room.obstacles.push(createObstacle(`${room.key}-${id}`, x, y, w, h, kind));
      }
    }
  }

  for (const { dir, dx, dy } of DIR_OFFSETS) {
    if (startRoom.doors[dir]) {
      const adj = rooms.get(roomKey(startRoom.gx + dx, startRoom.gy + dy));
      if (adj) adj.discovered = true;
    }
  }

  return {
    seed,
    gridSize,
    rooms,
    startKey,
    bossKey,
    shopKey,
    treasureKeys,
    totalRooms: rooms.size,
    floorNumber,
    theme,
  };
}

export function getNeighborRoom(
  floor: DungeonFloor,
  room: RoomData,
  dir: Direction
): RoomData | null {
  if (!room.doors[dir]) return null;
  const match = DIR_OFFSETS.find((d) => d.dir === dir);
  if (!match) return null;
  return floor.rooms.get(roomKey(room.gx + match.dx, room.gy + match.dy)) ?? null;
}

export function markRoomAndNeighborsDiscovered(floor: DungeonFloor, room: RoomData): void {
  room.discovered = true;
  room.visited = true;
  for (const { dir, dx, dy } of DIR_OFFSETS) {
    if (room.doors[dir]) {
      const adj = floor.rooms.get(roomKey(room.gx + dx, room.gy + dy));
      if (adj) adj.discovered = true;
    }
  }
}

export function getRoomTypeLabel(type: RoomType): string {
  switch (type) {
    case 'start':
      return 'Inicio';
    case 'combat':
      return 'Combate';
    case 'treasure':
      return 'Tesoro';
    case 'shop':
      return 'Tienda';
    case 'challenge':
      return 'Desafío';
    case 'boss':
      return 'Jefe';
  }
}
