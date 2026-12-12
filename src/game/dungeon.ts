import {
  Direction,
  DungeonFloor,
  EnemyKind,
  EnemySpawnSpec,
  Obstacle,
  RoomData,
  RoomType,
  WORLD,
} from './types';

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

const DIR_OFFSETS: Array<{ dir: Direction; opp: Direction; dx: number; dy: number }> = [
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
    pedestal: null,
    rewardSpawned: false,
  };
}

function createObstacle(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  destructible: boolean
): Obstacle {
  return {
    id,
    x,
    y,
    w,
    h,
    destructible,
    hp: destructible ? 48 : 9999,
    maxHp: destructible ? 48 : 9999,
    hitFlash: 0,
  };
}

function generateCombatObstacles(roomKeyStr: string, rng: () => number): Obstacle[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const pattern = Math.floor(rng() * 5);
  const obstacles: Obstacle[] = [];

  if (pattern === 0) {
    // 4 symmetric pillars with center destructible crates
    const offsets = [
      [-230, -130],
      [230, -130],
      [-230, 130],
      [230, 130],
    ];
    offsets.forEach(([ox, oy], idx) => {
      obstacles.push(
        createObstacle(`${roomKeyStr}-p${idx}`, cx + ox - 32, cy + oy - 32, 64, 64, false)
      );
    });
    obstacles.push(
      createObstacle(`${roomKeyStr}-c0`, cx - 76, cy - 26, 52, 52, true),
      createObstacle(`${roomKeyStr}-c1`, cx + 24, cy - 26, 52, 52, true)
    );
  } else if (pattern === 1) {
    // Twin diagonal barricades (destructible crates flanking indestructible cores)
    obstacles.push(
      createObstacle(`${roomKeyStr}-p0`, cx - 210, cy - 110, 72, 56, false),
      createObstacle(`${roomKeyStr}-p1`, cx + 138, cy + 54, 72, 56, false),
      createObstacle(`${roomKeyStr}-c0`, cx - 130, cy - 110, 48, 56, true),
      createObstacle(`${roomKeyStr}-c1`, cx + 82, cy + 54, 48, 56, true),
      createObstacle(`${roomKeyStr}-c2`, cx + 150, cy - 140, 56, 56, true),
      createObstacle(`${roomKeyStr}-c3`, cx - 206, cy + 84, 56, 56, true)
    );
  } else if (pattern === 2) {
    // Central cyber monolith + flanking destructible cover
    obstacles.push(
      createObstacle(`${roomKeyStr}-p0`, cx - 44, cy - 44, 88, 88, false),
      createObstacle(`${roomKeyStr}-c0`, cx - 260, cy - 28, 56, 56, true),
      createObstacle(`${roomKeyStr}-c1`, cx + 204, cy - 28, 56, 56, true),
      createObstacle(`${roomKeyStr}-c2`, cx - 28, cy - 175, 56, 48, true),
      createObstacle(`${roomKeyStr}-c3`, cx - 28, cy + 127, 56, 48, true)
    );
  } else if (pattern === 3) {
    // Cover bunkers in four quadrants
    const coords = [
      [cx - 250, cy - 145],
      [cx + 186, cy - 145],
      [cx - 250, cy + 90],
      [cx + 186, cy + 90],
    ];
    coords.forEach(([x, y], idx) => {
      obstacles.push(
        createObstacle(`${roomKeyStr}-c${idx}`, x, y, 64, 55, idx % 2 === 0)
      );
    });
  } else {
    // Parallel cover walls leaving wide central and door lanes
    obstacles.push(
      createObstacle(`${roomKeyStr}-p0`, cx - 175, cy - 120, 48, 96, false),
      createObstacle(`${roomKeyStr}-p1`, cx + 127, cy + 24, 48, 96, false),
      createObstacle(`${roomKeyStr}-c0`, cx - 175, cy + 40, 48, 56, true),
      createObstacle(`${roomKeyStr}-c1`, cx + 127, cy - 96, 48, 56, true)
    );
  }

  return obstacles;
}

function generateBossObstacles(roomKeyStr: string): Obstacle[] {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  return [
    createObstacle(`${roomKeyStr}-bp0`, cx - 290, cy - 160, 56, 56, false),
    createObstacle(`${roomKeyStr}-bp1`, cx + 234, cy - 160, 56, 56, false),
    createObstacle(`${roomKeyStr}-bp2`, cx - 290, cy + 104, 56, 56, false),
    createObstacle(`${roomKeyStr}-bp3`, cx + 234, cy + 104, 56, 56, false),
  ];
}

function isSafeSpawnPoint(x: number, y: number, obstacles: Obstacle[]): boolean {
  const pad = 34;
  for (const o of obstacles) {
    if (x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad) {
      return false;
    }
  }
  return true;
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

  // Candidate anchor points well inside room and clear of door entrances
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

  // Shuffle anchors
  for (let i = anchors.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [anchors[i], anchors[j]] = [anchors[j], anchors[i]];
  }

  const spawns: EnemySpawnSpec[] = [];
  for (const [ax, ay] of anchors) {
    if (spawns.length >= count) break;
    const jitterX = (rng() - 0.5) * 40;
    const jitterY = (rng() - 0.5) * 32;
    const sx = ax + jitterX;
    const sy = ay + jitterY;
    if (!isSafeSpawnPoint(sx, sy, obstacles)) continue;
    const kind = pool[Math.floor(rng() * pool.length)];
    spawns.push({ kind, x: sx, y: sy });
  }

  // Fallback guarantee: at least 2 enemies in any combat room
  if (spawns.length < 2) {
    spawns.push({ kind: 'rusher', x: 320, y: 220 }, { kind: 'shotgunner', x: 760, y: 440 });
  }

  return spawns;
}

export function generateDungeonFloor(seed: number = Math.floor(Math.random() * 1_000_000)): DungeonFloor {
  const rng = createSeededRng(seed);
  const gridSize = WORLD.GRID_SIZE;
  const center = Math.floor(gridSize / 2); // 3 on 7x7
  const targetRooms = 9 + Math.floor(rng() * 4); // 9..12 rooms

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

  // Branching random walk from center on 7x7 grid
  while (rooms.size < targetRooms && safety < 500) {
    safety++;
    // Pick a room from frontier (bias toward recent rooms for branching arms, occasional hub branch)
    const pickIdx =
      rng() < 0.65
        ? frontier.length - 1
        : Math.floor(rng() * frontier.length);
    const current = frontier[pickIdx] ?? startRoom;

    // Gather valid unvisited neighbors inside 7x7 bounds
    const candidates = DIR_OFFSETS.filter(({ dx, dy }) => {
      const nx = current.gx + dx;
      const ny = current.gy + dy;
      if (nx < 0 || ny < 0 || nx >= gridSize || ny >= gridSize) return false;
      const nk = roomKey(nx, ny);
      if (rooms.has(nk)) return false;

      // Avoid overly dense 2x2 blobs so dungeon keeps clear corridors and dead ends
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
        // Fallback: allow any adjacent cell from any existing room
        const allRooms = Array.from(rooms.values());
        const fallback = allRooms[Math.floor(rng() * allRooms.length)];
        frontier.push(fallback);
      }
      continue;
    }

    const chosen = candidates[Math.floor(rng() * candidates.length)];
    const nx = current.gx + chosen.dx;
    const ny = current.gy + chosen.dy;
    const nextRoom = createEmptyRoom(nx, ny);
    rooms.set(nextRoom.key, nextRoom);
    frontier.push(nextRoom);
  }

  // Connect adjacent rooms with bidirectional doors
  for (const room of rooms.values()) {
    for (const { dir, opp, dx, dy } of DIR_OFFSETS) {
      const neighbor = rooms.get(roomKey(room.gx + dx, room.gy + dy));
      if (neighbor) {
        room.doors[dir] = true;
        neighbor.doors[opp] = true;
      }
    }
  }

  // Compute exact BFS distances from start room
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

  // Helper: degree (number of open doors)
  const getDegree = (r: RoomData): number =>
    (r.doors.north ? 1 : 0) +
    (r.doors.south ? 1 : 0) +
    (r.doors.east ? 1 : 0) +
    (r.doors.west ? 1 : 0);

  const nonStartRooms = Array.from(rooms.values()).filter((r) => r.key !== startKey);

  // Pick Boss room: farthest room from start (tie-break: prefer dead-end leaf)
  nonStartRooms.sort((a, b) => {
    if (b.distance !== a.distance) return b.distance - a.distance;
    return getDegree(a) - getDegree(b);
  });
  const bossRoom = nonStartRooms[0];
  bossRoom.type = 'boss';
  const bossKey = bossRoom.key;

  // Pick 1-2 Treasure rooms (ensure 6-8 combat rooms remain)
  // If total rooms is 9 -> 1 start + 1 boss + 1 treasure = 6 combat
  // If total rooms is 10 -> 1 start + 1 boss + 1 or 2 treasure = 7 or 6 combat
  // If total rooms is 11-12 -> 1 start + 1 boss + 2 treasure = 7 or 8 combat
  const desiredTreasures = rooms.size >= 11 ? 2 : rooms.size === 10 && rng() < 0.5 ? 2 : 1;
  const treasureCandidates = nonStartRooms
    .filter((r) => r.key !== bossKey)
    .sort((a, b) => {
      // Prefer dead ends first, then medium-far distance
      const degDiff = getDegree(a) - getDegree(b);
      if (degDiff !== 0) return degDiff;
      return b.distance - a.distance;
    });

  const treasureKeys: string[] = [];
  for (let i = 0; i < desiredTreasures && i < treasureCandidates.length; i++) {
    const tr = treasureCandidates[i];
    tr.type = 'treasure';
    tr.cleared = true;
    tr.pedestal = {
      x: WORLD.ROOM_WIDTH / 2,
      y: WORLD.ROOM_HEIGHT / 2,
      radius: 26,
      collected: false,
      label: 'MEJORA GRATUITA',
      pulse: 0,
    };
    treasureKeys.push(tr.key);
  }

  // Populate combat & boss rooms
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

  // Reveal immediate neighbors of Start room on minimap (as discovered silhouettes)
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
      return 'Sala Inicial';
    case 'combat':
      return 'Cámara de Combate';
    case 'treasure':
      return 'Cámara del Tesoro';
    case 'boss':
      return 'Cámara del Jefe';
  }
}
