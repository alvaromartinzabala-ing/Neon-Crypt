import test from 'node:test';
import assert from 'node:assert/strict';
import { ProceduralAudio } from './audio';
import { CombatContext, damagePlayer, firePlayerWeapon, updateProjectiles } from './combat';
import {
  createShopPedestals,
  findClearFloorPoint,
  generateDungeonFloor,
  getNeighborRoom,
  isFloorPointClear,
} from './dungeon';
import { createEnemy, createPlayer, ParticlePool } from './entities';
import { buildHudSnapshot } from './hud';
import { activatePedestal, checkRoomCleared, InteractionContext } from './interactions';
import {
  checkDoorTransition,
  distancePointToSegment,
  getEntryPositionForDoor,
  hasLineOfSight,
  raycastRoomEndpoint,
  reflectVelocity,
  resolveCircleRect,
  resolveEntitySlidingCollisions,
  segmentIntersectsCircle,
  steerVelocityToward,
  sweepCircleRect,
} from './physics';
import {
  applyUpgradeToStats,
  createBasePlayerStats,
  rollUpgradeChoices,
} from './upgrades';
import {
  WEAPON_CATALOG,
  createWeaponInstance,
  cycleWeaponIndex,
  equipOrReplaceSpecialWeapon,
} from './weapons';
import { BeamEffect, Direction, EnemyEntity, Obstacle, ProjectileEntity, WORLD } from './types';

test('procedural 7x7 dungeon invariants hold across 25 random seeds including Shop & explosive barrels', () => {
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

    let bossCount = 0;
    let treasureCount = 0;
    let shopCount = 0;
    let combatCount = 0;
    let totalBarrels = 0;
    let maxDist = 0;

    for (const room of floor.rooms.values()) {
      assert.ok(room.gx >= 0 && room.gx < 7 && room.gy >= 0 && room.gy < 7);
      if (room.distance > maxDist) maxDist = room.distance;
      if (room.type === 'boss') bossCount++;
      if (room.type === 'treasure') {
        treasureCount++;
        assert.ok(
          room.pedestals.length >= 2,
          'Treasure room must have upgrade and weapon pedestals'
        );
      }
      if (room.type === 'shop') {
        shopCount++;
        assert.equal(room.cleared, true, 'Shop room starts cleared');
        const kinds = new Set(room.pedestals.map((p) => p.kind));
        assert.ok(kinds.has('shop_heal'), 'Shop must offer heal');
        assert.ok(kinds.has('shop_shield'), 'Shop must offer energy shield');
        assert.ok(kinds.has('shop_upgrade'), 'Shop must offer passive upgrade');
        assert.ok(kinds.has('shop_weapon'), 'Shop must offer special weapon');
        assert.ok(kinds.has('shop_reroll'), 'Shop must offer reroll terminal');
        for (const p of room.pedestals) {
          assert.ok(p.cost > 0, 'All shop pedestals must cost shards');
        }
      }
      if (room.type === 'combat') {
        combatCount++;
        assert.ok(room.spawns.length >= 2, 'Combat room must have enemies');
        totalBarrels += room.obstacles.filter((o) => o.kind === 'barrel').length;
      }

      for (const dir of dirs) {
        if (room.doors[dir]) {
          const neighbor = getNeighborRoom(floor, room, dir);
          assert.ok(neighbor, `Room ${room.key} has open ${dir} door with no neighbor`);
        }
      }
    }

    assert.equal(bossCount, 1, `Seed ${seed}: expected 1 boss room`);
    assert.equal(shopCount, 1, `Seed ${seed}: expected 1 guaranteed shop room`);
    assert.ok(floor.shopKey.length > 0 && floor.rooms.get(floor.shopKey)?.type === 'shop');
    assert.ok(
      treasureCount >= 1 && treasureCount <= 2,
      `Seed ${seed}: expected 1-2 treasure rooms, got ${treasureCount}`
    );
    assert.ok(
      combatCount >= 5 && combatCount <= 9,
      `Seed ${seed}: expected 5-9 combat rooms, got ${combatCount}`
    );
    assert.ok(totalBarrels >= combatCount, `Seed ${seed}: expected explosive barrels in combat rooms`);

    const bossRoom = floor.rooms.get(floor.bossKey)!;
    assert.equal(bossRoom.distance, maxDist, 'Boss room must be at maximum BFS distance from start');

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

  const reroll0 = createShopPedestals('3,2', 0, () => 0.25);
  const reroll2 = createShopPedestals('3,2', 2, () => 0.75);
  const terminal0 = reroll0.find((p) => p.kind === 'shop_reroll')!;
  const terminal2 = reroll2.find((p) => p.kind === 'shop_reroll')!;
  assert.ok(terminal2.cost > terminal0.cost, 'Shop reroll cost should increase per reroll');
});

test('2-weapon inventory supports equipping, ammo refill, replacing slot 2, and cycling', () => {
  const starter = [createWeaponInstance('pulse')];
  assert.equal(starter[0].ammo, null);
  assert.equal(WEAPON_CATALOG.railgun.cooldown, 1.1);

  const step1 = equipOrReplaceSpecialWeapon(starter, 'railgun');
  assert.equal(step1.weapons.length, 2);
  assert.equal(step1.activeIndex, 1);
  assert.equal(step1.weapons[0].id, 'pulse');
  assert.equal(step1.weapons[1].id, 'railgun');
  assert.equal(step1.weapons[1].ammo, WEAPON_CATALOG.railgun.maxAmmo);

  step1.weapons[1].ammo = 2;
  const refilled = equipOrReplaceSpecialWeapon(step1.weapons, 'railgun');
  assert.equal(refilled.weapons[1].ammo, WEAPON_CATALOG.railgun.maxAmmo);

  const step2 = equipOrReplaceSpecialWeapon(refilled.weapons, 'plasma_launcher');
  assert.equal(step2.weapons.length, 2);
  assert.equal(step2.weapons[0].id, 'pulse');
  assert.equal(step2.weapons[1].id, 'plasma_launcher');

  assert.equal(cycleWeaponIndex(0, 2, 1), 1);
  assert.equal(cycleWeaponIndex(1, 2, 1), 0);
  assert.equal(cycleWeaponIndex(0, 2, -1), 1);
  assert.equal(cycleWeaponIndex(0, 1, 1), 0);
});

test('all 7 passive upgrades mutate player stats accurately and stack', () => {
  let stats = createBasePlayerStats();
  assert.equal(stats.maxHp, 6);
  assert.equal(stats.hp, 6);
  assert.equal(stats.projectileCount, 1);

  stats = applyUpgradeToStats(stats, 'multishot');
  assert.equal(stats.projectileCount, 2);
  assert.equal(stats.projectileDamage, 14.4);

  stats = applyUpgradeToStats(stats, 'ricochet');
  assert.equal(stats.ricochetBounces, 2);

  stats = applyUpgradeToStats(stats, 'piercing');
  assert.equal(stats.pierceCount, 1);

  stats = applyUpgradeToStats(stats, 'homing');
  assert.ok(stats.homingStrength > 0);

  const prevDmg = stats.projectileDamage;
  const prevRad = stats.projectileRadius;
  const prevRate = stats.fireRate;
  stats = applyUpgradeToStats(stats, 'heavy');
  assert.ok(stats.projectileDamage > prevDmg * 1.35);
  assert.ok(stats.projectileRadius > prevRad * 1.25);
  assert.ok(stats.fireRate < prevRate);

  const rateBeforeOc = stats.fireRate;
  const speedBeforeOc = stats.moveSpeed;
  stats = applyUpgradeToStats(stats, 'overclock');
  assert.ok(stats.fireRate > rateBeforeOc * 1.3);
  assert.ok(stats.moveSpeed > speedBeforeOc * 1.15);

  stats.hp = 2;
  stats = applyUpgradeToStats(stats, 'vitality');
  assert.equal(stats.maxHp, 8);
  assert.equal(stats.hp, 4);

  const choices = rollUpgradeChoices(3);
  assert.equal(choices.length, 3);
  const uniqueIds = new Set(choices.map((c) => c.id));
  assert.equal(uniqueIds.size, 3);
});

test('physics helpers handle smooth sliding collisions, anti-tunneling sweep, raycast, ricochet, homing, LOS, and doors', () => {
  const hit = resolveCircleRect(95, 120, 15, { x: 100, y: 100, w: 50, h: 50 });
  assert.equal(hit.collided, true);
  assert.ok(hit.pushX < 0, 'Circle to the left of rect should be pushed left');

  const pillar: Obstacle = {
    id: 'p1',
    kind: 'pillar',
    x: 190,
    y: 90,
    w: 40,
    h: 40,
    destructible: false,
    hp: 999,
    maxHp: 999,
    hitFlash: 0,
  };

  const slid = resolveEntitySlidingCollisions(
    180,
    108,
    200,
    140,
    15,
    [pillar],
    { north: false, south: false, east: false, west: false },
    true
  );
  assert.equal(slid.collided, true);
  assert.ok(slid.x <= 175.01, 'Player pushed outside left face of pillar');
  assert.ok(slid.vx <= 0.01, 'Normal inward velocity removed');
  assert.ok(slid.vy > 100, 'Tangential vertical velocity preserved for smooth slide');

  // Swept collision prevents fast projectiles from tunneling straight through thin obstacles or enemies
  const thinCrate: Obstacle = {
    id: 'c-thin',
    kind: 'crate',
    x: 200,
    y: 100,
    w: 20,
    h: 40,
    destructible: true,
    hp: 30,
    maxHp: 30,
    hitFlash: 0,
  };
  const swept = sweepCircleRect(170, 120, 260, 120, 6, thinCrate);
  assert.equal(swept.collided, true, 'Fast bullet segment must detect thin obstacle');
  assert.ok(swept.t > 0 && swept.t < 1);
  assert.equal(swept.normalX, -1);
  assert.equal(swept.normalY, 0);

  const missedSweep = sweepCircleRect(170, 80, 260, 80, 6, thinCrate);
  assert.equal(missedSweep.collided, false, 'Bullet passing cleanly above crate must not hit');

  assert.equal(segmentIntersectsCircle(100, 100, 200, 100, 150, 108, 12), true);
  assert.equal(segmentIntersectsCircle(100, 100, 200, 100, 150, 130, 12), false);

  const ray = raycastRoomEndpoint(100, 110, 0, [pillar]);
  assert.ok(Math.abs(ray.x - 190) < 2, `Expected ray to stop at pillar x=190, got ${ray.x}`);
  assert.equal(ray.hitObstacle?.id, 'p1');
  assert.ok(Math.abs(distancePointToSegment(150, 120, 100, 110, 190, 110) - 10) < 0.01);

  const refl = reflectVelocity(100, 40, -1, 0);
  assert.equal(refl.x, -100);
  assert.equal(refl.y, 40);

  const steered = steerVelocityToward(100, 0, 0, 0, 100, -100, 4, 0.1);
  assert.ok(steered.y < 0, 'Homing should curve velocity toward negative Y');
  assert.ok(Math.abs(Math.hypot(steered.x, steered.y) - 100) < 0.01, 'Speed preserved');

  assert.equal(hasLineOfSight(100, 110, 300, 110, [pillar]), false);
  assert.equal(hasLineOfSight(100, 50, 300, 50, [pillar]), true);

  const doors = { north: true, south: false, east: false, west: false };
  const cx = WORLD.ROOM_WIDTH / 2;
  assert.equal(checkDoorTransition(cx, WORLD.WALL_THICKNESS + 10, 15, doors, false), 'north');
  assert.equal(checkDoorTransition(cx, WORLD.WALL_THICKNESS + 10, 15, doors, true), null);

  const entry = getEntryPositionForDoor('north');
  assert.equal(entry.x, cx);
  assert.ok(entry.y > WORLD.ROOM_HEIGHT - 120);
});

test('findClearFloorPoint avoids central pillars when placing reward chests', () => {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const centerPillar: Obstacle = {
    id: 'center-pillar',
    kind: 'pillar',
    x: cx - 44,
    y: cy - 44,
    w: 88,
    h: 88,
    destructible: false,
    hp: 9999,
    maxHp: 9999,
    hitFlash: 0,
  };

  assert.equal(isFloorPointClear(cx, cy, [centerPillar], 38), false);
  const safe = findClearFloorPoint(cx, cy, [centerPillar], 38);
  assert.equal(isFloorPointClear(safe.x, safe.y, [centerPillar], 38), true);
});

test('combat, shield i-frames, shop economy, room reward progression, and HUD snapshot work cohesively', () => {
  const floor = generateDungeonFloor(4242);
  const combatRoom = Array.from(floor.rooms.values()).find((r) => r.type === 'combat')!;
  const shopRoom = floor.rooms.get(floor.shopKey)!;
  const player = createPlayer();
  const particles = new ParticlePool(64);
  const audio = new ProceduralAudio();
  const enemies: EnemyEntity[] = [createEnemy(1, 'rusher', 500, 330)];
  const projectiles: ProjectileEntity[] = [];
  const beams: BeamEffect[] = [];
  let nextId = 10;
  let endPending = false;

  const runStats = {
    enemiesDefeated: 0,
    roomsCleared: 0,
    totalCombatRooms: 6,
    elapsedSeconds: 0,
    upgradesCollected: 0,
    shardsCollected: 0,
    damageTaken: 0,
    seed: floor.seed,
  };

  const combatCtx: CombatContext = {
    player,
    room: combatRoom,
    enemies,
    projectiles,
    beams,
    particles,
    audio,
    runStats,
    isEndPending: () => endPending,
    nextId: () => nextId++,
    addTrauma: () => {},
    addHitstop: () => {},
    spawnFloatingText: () => {},
    spawnPickup: (kind, x, y, value = 1, magnetized = false) => {
      combatRoom.pickups.push({
        id: nextId++,
        kind,
        x,
        y,
        vx: 0,
        vy: 0,
        value,
        magnetized,
        age: 0,
      });
    },
    showBanner: () => {},
    emitHud: () => {},
    onPlayerKilled: () => {
      endPending = true;
    },
    onBossKilled: () => {},
  };

  // Player dash invulnerability blocks incoming hits
  player.dashTimer = 0.1;
  damagePlayer(combatCtx, 1, 0, 0);
  assert.equal(player.stats.hp, 6);

  // Energy shield absorbs next hit when not dashing
  player.dashTimer = 0;
  player.shield = 1;
  damagePlayer(combatCtx, 1, 0, 0);
  assert.equal(player.shield, 0);
  assert.equal(player.stats.hp, 6);

  // Fire weapon and defeat enemy with projectiles
  player.x = 400;
  player.y = 330;
  player.aimAngle = 0;
  for (let shot = 0; shot < 4; shot++) {
    firePlayerWeapon(combatCtx);
    updateProjectiles(combatCtx, 0.04);
    updateProjectiles(combatCtx, 0.04);
  }
  assert.equal(enemies[0].dying, true, 'Enemy must be defeated by player projectiles');
  assert.equal(runStats.enemiesDefeated, 1);

  // Clearing 2nd combat room spawns a guaranteed unobstructed reward chest
  const interactionCtx: InteractionContext = {
    state: {
      floorSeed: floor.seed,
      combatRoomsClearedCount: 1,
      shopFeedbackCooldown: 0,
      interactPressed: false,
    },
    room: combatRoom,
    player,
    enemies,
    particles,
    audio,
    runStats,
    openUpgradeModal: () => {},
    equipSpecialWeapon: () => {},
    applyNamedUpgrade: () => {},
    spawnFloatingText: () => {},
    showBanner: () => {},
    emitHud: () => {},
  };
  checkRoomCleared(interactionCtx);
  assert.equal(combatRoom.cleared, true);
  assert.equal(interactionCtx.state.combatRoomsClearedCount, 2);
  const reward = combatRoom.pedestals.find((p) => p.kind === 'upgrade_choice');
  assert.ok(reward, 'Reward pedestal should spawn on 2nd cleared combat room');
  assert.equal(isFloorPointClear(reward.x, reward.y, combatRoom.obstacles, 30), true);

  // Shop economy: purchasing heal with insufficient shards fails; sufficient shards succeeds
  interactionCtx.room = shopRoom;
  const healPed = shopRoom.pedestals.find((p) => p.kind === 'shop_heal')!;
  player.shards = 4;
  player.stats.hp = 4;
  assert.equal(activatePedestal(interactionCtx, healPed), false);
  assert.equal(player.shards, 4);

  player.shards = 25;
  assert.equal(activatePedestal(interactionCtx, healPed), true);
  assert.equal(player.shards, 15);
  assert.equal(player.stats.hp, 6);
  assert.equal(healPed.collected, true);

  // Shop reroll changes stock and deducts cost
  const rerollPed = shopRoom.pedestals.find((p) => p.kind === 'shop_reroll')!;
  const prevWeapon = shopRoom.pedestals.find((p) => p.kind === 'shop_weapon')?.weaponId;
  assert.equal(activatePedestal(interactionCtx, rerollPed), true);
  const nextWeapon = shopRoom.pedestals.find((p) => p.kind === 'shop_weapon')?.weaponId;
  assert.notEqual(nextWeapon, prevWeapon, 'Shop reroll should roll a different special weapon');

  // HUD snapshot accurately flags fast-travel on cleared visited rooms
  combatRoom.visited = true;
  const hud = buildHudSnapshot({
    phase: 'playing',
    floor,
    currentRoom: shopRoom,
    player,
    enemies: [],
    bossGhostHp: 0,
    doorsLocked: false,
    upgradeStacks: new Map(),
    upgradeChoices: [],
    runStats,
    muted: false,
    bannerText: null,
    bannerTone: 'info',
  });
  assert.equal(hud.canFastTravelNow, true);
  const combatCell = hud.minimap.find((c) => c.key === combatRoom.key);
  assert.equal(combatCell?.canFastTravel, true);
});

test('pooled particle ring buffer recycles safely without unbounded growth', () => {
  const pool = new ParticlePool(16);
  pool.burst(100, 100, '#38bdf8', 40, 50, 100);
  assert.equal(pool.items.length, 16);
  assert.equal(pool.items.filter((p) => p.active).length, 16);
  pool.update(1.5);
  assert.equal(pool.items.filter((p) => p.active).length, 0);
});
