import {
  Direction,
  DungeonFloor,
  EnemyKind,
  EnemySpawnSpec,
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
  const destructible = kind !== 'pillar';
  const hp = kind === 'barrel' ? 24 : kind === 'crate' ? 46 : 9999;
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

export function isFloorPointClear(
  x: number,
  y: number,
  obstacles: Obstacle[],
  clearance = 38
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
  clearance = 38
): Vec2 {
  if (isFloorPointClear(preferX, preferY, obstacles, clearance)) {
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
    if (isFloorPointClear(cx, cy, obstacles, clearance)) {
      return { x: cx, y: cy };
    }
  }

  for (let r = 80; r <= 240; r += 40) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      const cx = preferX + Math.cos(ang) * r;
      const cy = preferY + Math.sin(ang) * r;
      if (isFloorPointClear(cx, cy, obstacles, clearance)) {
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
  ];
}

function generateCombatObstacles(roomKeyStr: string, rng: () => number): Obstacle[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const pattern = Math.floor(rng() * 5);
  const obstacles: Obstacle[] = [];

  if (pattern === 0) {
    const offsets = [
      [-230, -130],
      [230, -130],
      [-230, 130],
      [230, 130],
    ];
    offsets.forEach(([ox, oy], idx) => {
      obstacles.push(
        createObstacle(`${roomKeyStr}-p${idx}`, cx + ox - 32, cy + oy - 32, 64, 64, 'pillar')
      );
    });
    obstacles.push(
      createObstacle(`${roomKeyStr}-b0`, cx - 86, cy - 22, 44, 44, 'barrel'),
      createObstacle(`${roomKeyStr}-b1`, cx + 42, cy - 22, 44, 44, 'barrel')
    );
  } else if (pattern === 1) {
    obstacles.push(
      createObstacle(`${roomKeyStr}-p0`, cx - 210, cy - 110, 72, 56, 'pillar'),
      createObstacle(`${roomKeyStr}-p1`, cx + 138, cy + 54, 72, 56, 'pillar'),
      createObstacle(`${roomKeyStr}-c0`, cx - 130, cy - 110, 48, 56, 'crate'),
      createObstacle(`${roomKeyStr}-c1`, cx + 82, cy + 54, 48, 56, 'crate'),
      createObstacle(`${roomKeyStr}-b0`, cx + 155, cy - 132, 44, 44, 'barrel'),
      createObstacle(`${roomKeyStr}-b1`, cx - 199, cy + 88, 44, 44, 'barrel')
    );
  } else if (pattern === 2) {
    obstacles.push(
      createObstacle(`${roomKeyStr}-p0`, cx - 44, cy - 44, 88, 88, 'pillar'),
      createObstacle(`${roomKeyStr}-b0`, cx - 250, cy - 22, 44, 44, 'barrel'),
      createObstacle(`${roomKeyStr}-b1`, cx + 206, cy - 22, 44, 44, 'barrel'),
      createObstacle(`${roomKeyStr}-c0`, cx - 28, cy - 175, 56, 48, 'crate'),
      createObstacle(`${roomKeyStr}-c1`, cx - 28, cy + 127, 56, 48, 'crate')
    );
  } else if (pattern === 3) {
    obstacles.push(
      createObstacle(`${roomKeyStr}-p0`, cx - 250, cy - 145, 64, 56, 'pillar'),
      createObstacle(`${roomKeyStr}-c0`, cx + 186, cy - 145, 64, 56, 'crate'),
      createObstacle(`${roomKeyStr}-c1`, cx - 250, cy + 90, 64, 56, 'crate'),
      createObstacle(`${roomKeyStr}-p1`, cx + 186, cy + 90, 64, 56, 'pillar'),
      createObstacle(`${roomKeyStr}-b0`, cx - 22, cy - 120, 44, 44, 'barrel'),
      createObstacle(`${roomKeyStr}-b1`, cx - 22, cy + 76, 44, 44, 'barrel')
    );
  } else {
    obstacles.push(
      createObstacle(`${roomKeyStr}-p0`, cx - 175, cy - 120, 48, 96, 'pillar'),
      createObstacle(`${roomKeyStr}-p1`, cx + 127, cy + 24, 48, 96, 'pillar'),
      createObstacle(`${roomKeyStr}-b0`, cx - 173, cy + 44, 44, 44, 'barrel'),
      createObstacle(`${roomKeyStr}-b1`, cx + 129, cy - 88, 44, 44, 'barrel')
    );
  }

  return obstacles;
}

function generateBossObstacles(roomKeyStr: string): Obstacle[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  return [
    createObstacle(`${roomKeyStr}-bp0`, cx - 290, cy - 160, 56, 56, 'pillar'),
    createObstacle(`${roomKeyStr}-bp1`, cx + 234, cy - 160, 56, 56, 'pillar'),
    createObstacle(`${roomKeyStr}-bp2`, cx - 290, cy + 104, 56, 56, 'pillar'),
    createObstacle(`${roomKeyStr}-bp3`, cx + 234, cy + 104, 56, 56, 'pillar'),
    createObstacle(`${roomKeyStr}-bb0`, cx - 22, cy + 150, 44, 44, 'barrel'),
  ];
}

function generateCombatSpawns(
  distance: number,
  obstacles: Obstacle[],
  rng: () => number
): EnemySpawnSpec[] {
  const count = Math.min(7, 3 + Math.floor(distance * 0.85) + (rng() > 0.55 ? 1 : 0));
  const pool: EnemyKind[] =
    distance <= 1
      ? ['rusher', 'rusher', 'shotgunner', 'sniper']
      : distance === 2
        ? ['rusher', 'sniper', 'shotgunner', 'orbiter', 'rusher']
        : ['rusher', 'sniper', 'shotgunner', 'orbiter', 'shotgunner', 'sniper'];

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
  for (const [ax, ay] of anchors) {
    if (spawns.length >= count) break;
    const sx = ax + (rng() - 0.5) * 40;
    const sy = ay + (rng() - 0.5) * 32;
    if (!isFloorPointClear(sx, sy, obstacles, 34)) continue;
    const kind = pool[Math.floor(rng() * pool.length)];
    spawns.push({ kind, x: sx, y: sy });
  }

  if (spawns.length < 2) {
    const safeA = findClearFloorPoint(320, 220, obstacles, 34);
    const safeB = findClearFloorPoint(760, 440, obstacles, 34);
    spawns.push({ kind: 'rusher', x: safeA.x, y: safeA.y }, { kind: 'shotgunner', x: safeB.x, y: safeB.y });
  }

  return spawns;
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
      room.obstacles = generateCombatObstacles(room.key, rng);
      room.spawns = generateCombatSpawns(room.distance, room.obstacles, rng);
    } else if (room.type === 'boss') {
      room.obstacles = generateBossObstacles(room.key);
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
