import {
  Direction,
  DungeonFloor,
  EnemyKind,
  EnemySpawnSpec,
  FloorHazard,
  Obstacle,
  ObstacleKind,
  Pedestal,
  RoomData,
  RoomType,
  UpgradeId,
  Vec2,
  WeaponId,
  WORLD,
} from './types';
import { ALL_UPGRADE_IDS, UPGRADE_CATALOG } from './upgrades';
import { rollSpecialWeaponId, WEAPON_CATALOG } from './weapons';
import { circleIntersectsRect, rectIntersectsRect } from './physics';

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
  excludeWeaponId?: WeaponId
): Pedestal[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;

  const upgradePool = excludeUpgradeId
    ? ALL_UPGRADE_IDS.filter((id) => id !== excludeUpgradeId)
    : ALL_UPGRADE_IDS;
  const upgradeId: UpgradeId =
    upgradePool[Math.floor(rng() * upgradePool.length)] ?? 'overclock';
  const upgradeDef = UPGRADE_CATALOG[upgradeId];
  const weaponId = rollSpecialWeaponId(excludeWeaponId, rng);
  const weaponDef = WEAPON_CATALOG[weaponId];

  const rerollCost = 8 + rerollCount * 4;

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
      cost: 10,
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
      cost: 14,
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
      cost: 18,
      upgradeId,
      pulse: 2.4,
      chargeProgress: 0,
    },
    {
      id: `${roomKeyStr}-shop-wpn-${rerollCount}`,
      kind: 'shop_weapon',
      x: cx + 255,
      y: cy - 42,
      radius: 26,
      collected: false,
      label: weaponDef.name.toUpperCase(),
      sublabel: 'Arma especial',
      cost: 20,
      weaponId,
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
    {
      id: `${roomKeyStr}-shop-ammo-${rerollCount}`,
      kind: 'shop_ammo',
      x: cx - 190,
      y: cy + 128,
      radius: 24,
      collected: false,
      label: 'MUNICIÓN',
      sublabel: 'Recarga armas',
      cost: 9,
      pulse: 4.2,
      chargeProgress: 0,
    },
  ];
}

function generateCombatObstacles(roomKeyStr: string, rng: () => number, doors: Record<Direction, boolean>): Obstacle[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const pattern = Math.floor(rng() * 8);
  const obstacles: Obstacle[] = [];
  let obstacleIndex = 0;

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

  if (pattern === 0) {
    const pillarPositions = [
      [cx - 230, cy - 130, 64, 64],
      [cx + 166, cy - 130, 64, 64],
      [cx - 230, cy + 66, 64, 64],
      [cx + 166, cy + 66, 64, 64],
    ];
    for (const [x, y, w, h] of pillarPositions) {
      tryPlace(`p${obstacleIndex++}`, x, y, w, h, 'pillar');
    }
    tryPlace(`b${obstacleIndex++}`, cx - 86, cy - 22, 44, 44, 'barrel');
    tryPlace(`b${obstacleIndex++}`, cx + 42, cy - 22, 44, 44, 'barrel');
  } else if (pattern === 1) {
    tryPlace(`p${obstacleIndex++}`, cx - 210, cy - 110, 72, 56, 'pillar');
    tryPlace(`p${obstacleIndex++}`, cx + 138, cy + 54, 72, 56, 'pillar');
    tryPlace(`c${obstacleIndex++}`, cx - 130, cy - 110, 48, 56, 'crate');
    tryPlace(`c${obstacleIndex++}`, cx + 82, cy + 54, 48, 56, 'crate');
    tryPlace(`u${obstacleIndex++}`, cx - 180, cy + 100, 34, 34, 'urn');
    tryPlace(`u${obstacleIndex++}`, cx + 160, cy - 140, 34, 34, 'urn');
    tryPlace(`b${obstacleIndex++}`, cx + 155, cy - 132, 44, 44, 'barrel');
    tryPlace(`b${obstacleIndex++}`, cx - 199, cy + 88, 44, 44, 'barrel');
  } else if (pattern === 2) {
    tryPlace(`p${obstacleIndex++}`, cx - 44, cy - 44, 88, 88, 'pillar');
    tryPlace(`c${obstacleIndex++}`, cx - 28, cy - 175, 56, 48, 'crate');
    tryPlace(`c${obstacleIndex++}`, cx - 28, cy + 127, 56, 48, 'crate');
    tryPlace(`u${obstacleIndex++}`, cx - 250, cy - 20, 34, 34, 'urn');
    tryPlace(`u${obstacleIndex++}`, cx + 206, cy - 20, 34, 34, 'urn');
    tryPlace(`b${obstacleIndex++}`, cx - 250, cy - 22, 44, 44, 'barrel');
    tryPlace(`b${obstacleIndex++}`, cx + 206, cy - 22, 44, 44, 'barrel');
  } else if (pattern === 3) {
    tryPlace(`p${obstacleIndex++}`, cx - 250, cy - 145, 64, 56, 'pillar');
    tryPlace(`p${obstacleIndex++}`, cx + 186, cy + 90, 64, 56, 'pillar');
    tryPlace(`c${obstacleIndex++}`, cx + 186, cy - 145, 64, 56, 'crate');
    tryPlace(`c${obstacleIndex++}`, cx - 250, cy + 90, 64, 56, 'crate');
    tryPlace(`l${obstacleIndex++}`, cx - 22, cy - 120, 84, 30, 'low_cover');
    tryPlace(`l${obstacleIndex++}`, cx - 22, cy + 76, 84, 30, 'low_cover');
    tryPlace(`b${obstacleIndex++}`, cx - 22, cy - 22, 44, 44, 'barrel');
    tryPlace(`b${obstacleIndex++}`, cx - 22, cy + 22, 44, 44, 'barrel');
  } else if (pattern === 4) {
    tryPlace(`p${obstacleIndex++}`, cx - 175, cy - 120, 48, 96, 'pillar');
    tryPlace(`p${obstacleIndex++}`, cx + 127, cy + 24, 48, 96, 'pillar');
    tryPlace(`c${obstacleIndex++}`, cx - 80, cy - 160, 48, 56, 'crate');
    tryPlace(`c${obstacleIndex++}`, cx + 180, cy + 120, 48, 56, 'crate');
    tryPlace(`u${obstacleIndex++}`, cx - 173, cy + 44, 34, 34, 'urn');
    tryPlace(`u${obstacleIndex++}`, cx + 129, cy - 88, 34, 34, 'urn');
    tryPlace(`b${obstacleIndex++}`, cx - 173, cy - 80, 44, 44, 'barrel');
    tryPlace(`b${obstacleIndex++}`, cx + 129, cy + 80, 44, 44, 'barrel');
  } else if (pattern === 5) {
    tryPlace(`p${obstacleIndex++}`, cx - 220, cy - 100, 56, 72, 'pillar');
    tryPlace(`p${obstacleIndex++}`, cx + 164, cy + 28, 56, 72, 'pillar');
    tryPlace(`l${obstacleIndex++}`, cx - 44, cy - 170, 30, 84, 'low_cover');
    tryPlace(`l${obstacleIndex++}`, cx + 50, cy + 140, 30, 84, 'low_cover');
    tryPlace(`c${obstacleIndex++}`, cx - 280, cy - 20, 48, 56, 'crate');
    tryPlace(`c${obstacleIndex++}`, cx + 230, cy - 20, 48, 56, 'crate');
    tryPlace(`b${obstacleIndex++}`, cx - 60, cy - 130, 44, 44, 'barrel');
    tryPlace(`b${obstacleIndex++}`, cx + 70, cy + 100, 44, 44, 'barrel');
  } else if (pattern === 6) {
    tryPlace(`p${obstacleIndex++}`, cx - 44, cy - 120, 88, 56, 'pillar');
    tryPlace(`p${obstacleIndex++}`, cx - 44, cy + 64, 88, 56, 'pillar');
    tryPlace(`c${obstacleIndex++}`, cx - 260, cy - 140, 48, 56, 'crate');
    tryPlace(`c${obstacleIndex++}`, cx + 210, cy + 100, 48, 56, 'crate');
    tryPlace(`u${obstacleIndex++}`, cx - 280, cy + 80, 34, 34, 'urn');
    tryPlace(`u${obstacleIndex++}`, cx + 230, cy - 160, 34, 34, 'urn');
    tryPlace(`b${obstacleIndex++}`, cx - 20, cy - 22, 44, 44, 'barrel');
    tryPlace(`b${obstacleIndex++}`, cx - 20, cy + 22, 44, 44, 'barrel');
  } else {
    tryPlace(`p${obstacleIndex++}`, cx - 280, cy - 160, 56, 56, 'pillar');
    tryPlace(`p${obstacleIndex++}`, cx + 224, cy + 104, 56, 56, 'pillar');
    tryPlace(`c${obstacleIndex++}`, cx + 224, cy - 160, 48, 56, 'crate');
    tryPlace(`c${obstacleIndex++}`, cx - 280, cy + 104, 48, 56, 'crate');
    tryPlace(`l${obstacleIndex++}`, cx - 44, cy - 170, 84, 30, 'low_cover');
    tryPlace(`l${obstacleIndex++}`, cx + 44, cy + 140, 84, 30, 'low_cover');
    tryPlace(`u${obstacleIndex++}`, cx - 180, cy + 140, 34, 34, 'urn');
    tryPlace(`u${obstacleIndex++}`, cx + 180, cy - 140, 34, 34, 'urn');
    tryPlace(`b${obstacleIndex++}`, cx - 22, cy + 150, 44, 44, 'barrel');
  }

  const hasBarrel = obstacles.some((o) => o.kind === 'barrel');
  if (!hasBarrel) {
    const barrelSpots: ReadonlyArray<[number, number]> = [
      [cx - 22, cy - 22],
      [cx - 22, cy + 22],
      [cx + 22, cy - 22],
      [cx + 22, cy + 22],
      [cx - 297, cy - 162],
      [cx + 253, cy - 162],
      [cx - 297, cy + 118],
      [cx + 253, cy + 118],
      [cx - 22, cy - 182],
      [cx - 22, cy + 138],
      [cx - 202, cy - 22],
      [cx + 158, cy - 22],
    ];
    let placedBarrel = false;
    for (let i = 0; i < barrelSpots.length && !placedBarrel; i++) {
      placedBarrel = tryPlace(
        `b${obstacleIndex++}`,
        barrelSpots[i][0],
        barrelSpots[i][1],
        44,
        44,
        'barrel'
      );
    }
    if (!placedBarrel) {
      const inset = WORLD.WALL_THICKNESS + 30;
      for (let by = inset; by <= WORLD.ROOM_HEIGHT - inset - 44 && !placedBarrel; by += 56) {
        for (let bx = inset; bx <= WORLD.ROOM_WIDTH - inset - 44 && !placedBarrel; bx += 56) {
          placedBarrel = tryPlace(`b${obstacleIndex++}`, bx, by, 44, 44, 'barrel');
        }
      }
    }
  }

  return obstacles;
}

function generateBossObstacles(roomKeyStr: string, doors: Record<Direction, boolean>): Obstacle[] {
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
  tryPlace('bb0', cx - 22, cy + 150, 44, 44, 'barrel');

  tryPlace('bu0', cx - 370, cy - 17, 34, 34, 'urn');
  tryPlace('bu1', cx + 322, cy - 17, 34, 34, 'urn');
  tryPlace('bc0', cx - 330, WORLD.WALL_THICKNESS + 14, 48, 56, 'crate');
  tryPlace('bc1', cx + 282, WORLD.WALL_THICKNESS + 14, 48, 56, 'crate');

  return obstacles;
}

export function generateCombatSpawns(
  distance: number,
  obstacles: Obstacle[],
  rng: () => number,
  hazards: FloorHazard[] = [],
  doors?: Record<Direction, boolean>
): EnemySpawnSpec[] {
  const count = Math.min(7, 3 + Math.floor(distance * 0.85) + (rng() > 0.55 ? 1 : 0));
  const pool: EnemyKind[] = ['rusher', 'rusher', 'sniper', 'shotgunner'];
  if (distance >= 2) {
    pool.push('orbiter', 'orbiter', 'shieldbearer');
  }
  if (distance >= 3) {
    pool.push('predictor', 'hex_caster', 'shieldbearer');
  }
  if (distance >= 4) {
    pool.push('predictor', 'hex_caster', 'orbiter');
  }

  const isValidSpawn = (sx: number, sy: number): boolean => {
    if (!isFloorPointClear(sx, sy, obstacles, 34, doors)) return false;
    for (let i = 0; i < hazards.length; i++) {
      if (circleIntersectsRect(sx, sy, 34, hazards[i])) return false;
    }
    return true;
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
  ];

  for (let i = anchors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [anchors[i], anchors[j]] = [anchors[j], anchors[i]];
  }

  const spawns: EnemySpawnSpec[] = [];
  for (let i = 0; i < anchors.length; i++) {
    if (spawns.length >= count) break;
    const ax = anchors[i][0];
    const ay = anchors[i][1];
    const sx = ax + (rng() - 0.5) * 40;
    const sy = ay + (rng() - 0.5) * 32;
    if (!isValidSpawn(sx, sy)) continue;
    const kind = pool[Math.floor(rng() * pool.length)];
    spawns.push({ kind, x: sx, y: sy });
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
      const kind = pool[Math.floor(rng() * pool.length)];
      spawns.push({ kind, x: fx, y: fy });
    }
  }

  if (spawns.length < 2) {
    const inset = WORLD.WALL_THICKNESS + 70;
    for (let gy = inset; gy <= WORLD.ROOM_HEIGHT - inset && spawns.length < 2; gy += 64) {
      for (let gx = inset; gx <= WORLD.ROOM_WIDTH - inset && spawns.length < 2; gx += 64) {
        if (isValidSpawn(gx, gy)) {
          spawns.push({ kind: 'rusher', x: gx, y: gy });
        }
      }
    }
  }

  return spawns;
}

export function generateCombatHazards(
  roomKeyStr: string,
  obstacles: Obstacle[],
  doors: Record<Direction, boolean>,
  rng: () => number
): FloorHazard[] {
  if (rng() > 0.75) return [];

  const hazards: FloorHazard[] = [];
  const count = 1 + Math.floor(rng() * 3);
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

  let attempts = 0;
  while (hazards.length < count && attempts < 160) {
    attempts++;
    const isLaser = rng() < 0.45;
    let w: number;
    let h: number;
    let orientation: FloorHazard['orientation'];
    if (isLaser) {
      const vertical = rng() < 0.5;
      w = vertical ? 18 : 160;
      h = vertical ? 160 : 18;
      orientation = vertical ? 'vertical' : 'horizontal';
    } else {
      w = 58;
      h = 58;
      orientation = undefined;
    }

    const spanX = Math.max(0, maxX - minX - w);
    const spanY = Math.max(0, maxY - minY - h);
    const x = minX + rng() * spanX;
    const y = minY + rng() * spanY;
    if (!isClear(x, y, w, h)) continue;

    const idx = hazards.length;
    hazards.push({
      id: `${roomKeyStr}-hz-${idx}`,
      kind: isLaser ? 'laser_emitter' : 'spikes',
      x,
      y,
      w,
      h,
      orientation,
      phase: 'idle',
      timer: 0.35 + idx * 0.55 + rng() * 0.35,
      idleDuration: 2.1,
      warningDuration: 0.85,
      activeDuration: 1.1,
      hitEnemyIds: [],
      playerHitCooldown: 0,
    });
  }

  return hazards;
}


export function generateDungeonFloor(
  seed: number = Math.floor(Math.random() * 1_000_000)
): DungeonFloor {
  const rng = createSeededRng(seed);
  const gridSize = WORLD.GRID_SIZE;
  const center = Math.floor(gridSize / 2);
  const targetRooms = 10 + Math.floor(rng() * 3);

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

  while (rooms.size < targetRooms && safety < 500) {
    safety++;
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
      if (frontier.length > 1) {
        frontier.splice(pickIdx, 1);
      } else {
        const allRooms = Array.from(rooms.values());
        const fallback = allRooms[Math.floor(rng() * allRooms.length)];
        frontier.push(fallback);
      }
      continue;
    }

    const chosen = candidates[Math.floor(rng() * candidates.length)];
    const nextRoom = createEmptyRoom(current.gx + chosen.dx, current.gy + chosen.dy);
    rooms.set(nextRoom.key, nextRoom);
    frontier.push(nextRoom);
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

  // 1. Boss room: farthest room from start
  nonStartRooms.sort((a, b) => {
    if (b.distance !== a.distance) return b.distance - a.distance;
    return getDegree(a) - getDegree(b);
  });
  const bossRoom = nonStartRooms[0];
  bossRoom.type = 'boss';
  const bossKey = bossRoom.key;

  // 2. Guaranteed Shop room
  const shopCandidates = nonStartRooms
    .filter((r) => r.key !== bossKey)
    .sort((a, b) => {
      const degDiff = getDegree(a) - getDegree(b);
      if (degDiff !== 0) return degDiff;
      return Math.abs(a.distance - 2) - Math.abs(b.distance - 2);
    });
  const shopRoom = shopCandidates[0];
  shopRoom.type = 'shop';
  shopRoom.cleared = true;
  shopRoom.pedestals = createShopPedestals(shopRoom.key, 0, rng);
  const shopKey = shopRoom.key;

  // 3. 1-2 Treasure rooms
  const desiredTreasures = rooms.size >= 12 ? 2 : 1;
  const treasureCandidates = nonStartRooms
    .filter((r) => r.key !== bossKey && r.key !== shopKey)
    .sort((a, b) => {
      const degDiff = getDegree(a) - getDegree(b);
      if (degDiff !== 0) return degDiff;
      return b.distance - a.distance;
    });

  const treasureKeys: string[] = [];
  for (let i = 0; i < desiredTreasures && i < treasureCandidates.length; i++) {
    const tr = treasureCandidates[i];
    tr.type = 'treasure';
    tr.cleared = true;
    const weaponId = rollSpecialWeaponId(undefined, rng);
    const weaponDef = WEAPON_CATALOG[weaponId];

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
        id: `${tr.key}-tr-wpn`,
        kind: 'weapon_free',
        x: WORLD.ROOM_WIDTH / 2 + 115,
        y: WORLD.ROOM_HEIGHT / 2,
        radius: 26,
        collected: false,
        label: weaponDef.name.toUpperCase(),
        sublabel: 'Arma especial',
        cost: 0,
        weaponId,
        pulse: 1.5,
        chargeProgress: 0,
      },
    ];
    treasureKeys.push(tr.key);
  }

  // 4. Populate combat & boss rooms
  for (const room of rooms.values()) {
    if (room.type === 'combat') {
      room.obstacles = generateCombatObstacles(room.key, rng, room.doors);
      room.hazards = generateCombatHazards(room.key, room.obstacles, room.doors, rng);
      room.spawns = generateCombatSpawns(
        room.distance,
        room.obstacles,
        rng,
        room.hazards,
        room.doors
      );
    } else if (room.type === 'boss') {
      room.obstacles = generateBossObstacles(room.key, room.doors);
      room.spawns = [
        {
          kind: 'boss',
          x: WORLD.ROOM_WIDTH / 2,
          y: WORLD.ROOM_HEIGHT / 2 - 40,
        },
      ];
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
    case 'boss':
      return 'Jefe';
  }
}
