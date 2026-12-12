import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDungeonFloor, getNeighborRoom } from './dungeon';
import {
  checkDoorTransition,
  getEntryPositionForDoor,
  hasLineOfSight,
  reflectVelocity,
  resolveCircleRect,
  steerVelocityToward,
} from './physics';
import {
  applyUpgradeToStats,
  createBasePlayerStats,
  rollUpgradeChoices,
} from './upgrades';
import { ParticlePool } from './entities';
import { Direction, Obstacle, WORLD } from './types';

test('procedural 7x7 dungeon invariants hold across 25 random seeds', () => {
  const dirs: Direction[] = ['north', 'south', 'east', 'west'];

  for (let seed = 1001; seed <= 1025; seed++) {
    const floor = generateDungeonFloor(seed);
    assert.equal(floor.gridSize, 7);
    assert.ok(
      floor.totalRooms >= 9 && floor.totalRooms <= 12,
      `Seed ${seed}: expected 9-12 rooms, got ${floor.totalRooms}`
    );

    const startRoom = floor.rooms.get(floor.startKey);
    assert.ok(startRoom, 'Start room must exist');
    assert.equal(startRoom.gx, 3);
    assert.equal(startRoom.gy, 3);
    assert.equal(startRoom.type, 'start');
    assert.equal(startRoom.cleared, true);

    // Count room types
    let bossCount = 0;
    let treasureCount = 0;
    let combatCount = 0;
    let maxDist = 0;

    for (const room of floor.rooms.values()) {
      assert.ok(room.gx >= 0 && room.gx < 7 && room.gy >= 0 && room.gy < 7);
      if (room.distance > maxDist) maxDist = room.distance;
      if (room.type === 'boss') bossCount++;
      if (room.type === 'treasure') {
        treasureCount++;
        assert.ok(room.pedestal, 'Treasure room must have a pedestal');
      }
      if (room.type === 'combat') {
        combatCount++;
        assert.ok(room.spawns.length >= 2, 'Combat room must have enemies');
      }

      // Bidirectional door symmetry
      for (const dir of dirs) {
        if (room.doors[dir]) {
          const neighbor = getNeighborRoom(floor, room, dir);
          assert.ok(neighbor, `Room ${room.key} has open ${dir} door with no neighbor`);
        }
      }
    }

    assert.equal(bossCount, 1, `Seed ${seed}: expected 1 boss room`);
    assert.ok(
      treasureCount >= 1 && treasureCount <= 2,
      `Seed ${seed}: expected 1-2 treasure rooms, got ${treasureCount}`
    );
    assert.ok(
      combatCount >= 6 && combatCount <= 9,
      `Seed ${seed}: expected 6-9 combat rooms, got ${combatCount}`
    );

    const bossRoom = floor.rooms.get(floor.bossKey)!;
    assert.equal(bossRoom.distance, maxDist, 'Boss room must be at maximum BFS distance from start');

    // Full BFS reachability from start
    const seen = new Set<string>([floor.startKey]);
    const queue = [startRoom];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const dir of dirs) {
        if (!curr.doors[dir]) continue;
        const next = getNeighborRoom(floor, curr, dir);
        if (next && !seen.has(next.key)) {
          seen.add(next.key);
          queue.push(next);
        }
      }
    }
    assert.equal(seen.size, floor.totalRooms, `Seed ${seed}: all rooms must be connected`);
  }
});

test('all 7 passive upgrades mutate player stats accurately and stack', () => {
  let stats = createBasePlayerStats();
  assert.equal(stats.maxHp, 6);
  assert.equal(stats.hp, 6);
  assert.equal(stats.projectileCount, 1);

  // Multishot: +1 projectile, -10% damage
  stats = applyUpgradeToStats(stats, 'multishot');
  assert.equal(stats.projectileCount, 2);
  assert.equal(stats.projectileDamage, 14.4);

  // Ricochet: +2 bounces
  stats = applyUpgradeToStats(stats, 'ricochet');
  assert.equal(stats.ricochetBounces, 2);

  // Piercing: +1 pierce
  stats = applyUpgradeToStats(stats, 'piercing');
  assert.equal(stats.pierceCount, 1);

  // Homing: adds steering rate
  stats = applyUpgradeToStats(stats, 'homing');
  assert.ok(stats.homingStrength > 0);

  // Heavy: +40% damage, +30% radius, -15% fireRate
  const prevDmg = stats.projectileDamage;
  const prevRad = stats.projectileRadius;
  const prevRate = stats.fireRate;
  stats = applyUpgradeToStats(stats, 'heavy');
  assert.ok(stats.projectileDamage > prevDmg * 1.35);
  assert.ok(stats.projectileRadius > prevRad * 1.25);
  assert.ok(stats.fireRate < prevRate);

  // Overclock: +35% fireRate, +20% speed
  const rateBeforeOc = stats.fireRate;
  const speedBeforeOc = stats.moveSpeed;
  stats = applyUpgradeToStats(stats, 'overclock');
  assert.ok(stats.fireRate > rateBeforeOc * 1.3);
  assert.ok(stats.moveSpeed > speedBeforeOc * 1.15);

  // Vitality: +2 maxHp (1 heart) and heals +2 hp
  stats.hp = 2;
  stats = applyUpgradeToStats(stats, 'vitality');
  assert.equal(stats.maxHp, 8);
  assert.equal(stats.hp, 4);

  // Rolling 3 upgrade choices yields 3 unique definitions
  const choices = rollUpgradeChoices(3);
  assert.equal(choices.length, 3);
  const uniqueIds = new Set(choices.map((c) => c.id));
  assert.equal(uniqueIds.size, 3);
});

test('physics helpers handle circle-rect collision, ricochet reflection, homing, LOS, and doors', () => {
  // Circle-rect resolution
  const hit = resolveCircleRect(95, 120, 15, { x: 100, y: 100, w: 50, h: 50 });
  assert.equal(hit.collided, true);
  assert.ok(hit.pushX < 0, 'Circle to the left of rect should be pushed left');

  // Velocity reflection off vertical wall normal (-1, 0)
  const refl = reflectVelocity(100, 40, -1, 0);
  assert.equal(refl.x, -100);
  assert.equal(refl.y, 40);

  // Homing steers velocity upward toward target above
  const steered = steerVelocityToward(100, 0, 0, 0, 100, -100, 4, 0.1);
  assert.ok(steered.y < 0, 'Homing should curve velocity toward negative Y');
  assert.ok(Math.abs(Math.hypot(steered.x, steered.y) - 100) < 0.01, 'Speed preserved');

  // Line of sight blocked by pillar
  const pillar: Obstacle = {
    id: 'p1',
    x: 190,
    y: 90,
    w: 40,
    h: 40,
    destructible: false,
    hp: 999,
    maxHp: 999,
    hitFlash: 0,
  };
  assert.equal(hasLineOfSight(100, 110, 300, 110, [pillar]), false);
  assert.equal(hasLineOfSight(100, 50, 300, 50, [pillar]), true);

  // Door transition works when unlocked and blocked when locked
  const doors = { north: true, south: false, east: false, west: false };
  const cx = WORLD.ROOM_WIDTH / 2;
  assert.equal(
    checkDoorTransition(cx, WORLD.WALL_THICKNESS + 10, 15, doors, false),
    'north'
  );
  assert.equal(
    checkDoorTransition(cx, WORLD.WALL_THICKNESS + 10, 15, doors, true),
    null
  );

  // Exiting north enters next room near south door
  const entry = getEntryPositionForDoor('north');
  assert.equal(entry.x, cx);
  assert.ok(entry.y > WORLD.ROOM_HEIGHT - 120);
});

test('pooled particle ring buffer recycles safely without unbounded growth', () => {
  const pool = new ParticlePool(16);
  pool.burst(100, 100, '#38bdf8', 40, 50, 100);
  assert.equal(pool.items.length, 16);
  assert.equal(pool.items.filter((p) => p.active).length, 16);
  pool.update(1.5);
  assert.equal(pool.items.filter((p) => p.active).length, 0);
});
