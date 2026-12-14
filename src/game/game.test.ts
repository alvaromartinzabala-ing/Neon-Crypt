import test from 'node:test';
import assert from 'node:assert/strict';
import { ProceduralAudio } from './audio';
import {
  CombatContext,
  damagePlayer,
  detonateExplosion,
  destroyObstacle,
  firePlayerWeapon,
  updateProjectiles,
} from './combat';
import {
  COMBAT_LAYOUTS,
  createShopPedestals,
  findClearFloorPoint,
  generateCombatHazards,
  generateCombatSpawns,
  generateDungeonFloor,
  getNeighborRoom,
  isFloorPointClear,
  isObstacleClearOfDoors,
  isRoomNavigable,
} from './dungeon';
import {
  createEnemy,
  createPlayer,
  EnemyUpdateCallbacks,
  ParticlePool,
  triggerPlayerReloadInput,
  updateEnemies,
} from './entities';
import { buildHudSnapshot } from './hud';
import {
  activatePedestal,
  checkRoomCleared,
  InteractionContext,
  updatePickups,
  updateRoomHazards,
  updateRoomPortals,
} from './interactions';
import {
  checkDoorTransition,
  circleIntersectsRect,
  clampEntityToRoom,
  distancePointToSegment,
  findCoverPosition,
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
import { computeViewportTransform } from './renderer';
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
import {
  DEFAULT_SETTINGS,
  DEFAULT_RECORDS,
  FpsTracker,
  loadSettings,
  saveSettings,
  resetSettings,
  loadPlayerRecords,
  recordRunResult,
  SETTINGS_STORAGE_KEY,
} from './settings';
import {
  getStrings,
  getLocalizedFloor,
  getLocalizedRoomLabel,
  getLocalizedWeapon,
  getLocalizedUpgrade,
} from './i18n';
import { computeScaledShake } from './combat';
import {
  BeamEffect,
  Direction,
  EnemyEntity,
  EnemyKind,
  FloorHazard,
  FloorNumber,
  Obstacle,
  PlayerEntity,
  ProjectileEntity,
  RoomData,
  RoomType,
  UpgradeId,
  WeaponId,
  WORLD,
} from './types';

function createTestRoom(): RoomData {
  return {
    gx: 0,
    gy: 0,
    key: 'test-room',
    type: 'combat',
    distance: 1,
    doors: { north: false, south: false, east: false, west: false },
    discovered: true,
    visited: true,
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
  };
}

function createTestObstacle(
  id: string,
  kind: Obstacle['kind'],
  x: number,
  y: number,
  w: number,
  h: number,
  hp: number
): Obstacle {
  return {
    id,
    kind,
    x,
    y,
    w,
    h,
    destructible: kind !== 'pillar',
    hp,
    maxHp: hp,
    hitFlash: 0,
  };
}

function createTestProjectile(
  id: number,
  fromPlayer: boolean,
  x: number,
  y: number,
  vx: number,
  vy: number,
  overrides: Partial<ProjectileEntity> = {}
): ProjectileEntity {
  return {
    id,
    fromPlayer,
    x,
    y,
    vx,
    vy,
    radius: 6,
    damage: 20,
    color: '#38bdf8',
    bouncesLeft: 0,
    pierceLeft: 0,
    homingStrength: 0,
    hitIds: null,
    life: 2,
    maxLife: 2,
    trailX: x,
    trailY: y,
    ...overrides,
  };
}

interface TestCombatHarness {
  ctx: CombatContext;
  player: PlayerEntity;
  room: RoomData;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  beams: BeamEffect[];
  floatingTexts: string[];
}

function createCombatHarness(weaponIds: WeaponId[] = ['pulse']): TestCombatHarness {
  const room = createTestRoom();
  const player = createPlayer();
  player.weapons = weaponIds.map((id) => createWeaponInstance(id));
  player.activeWeaponIndex = 0;

  const enemies: EnemyEntity[] = [];
  const projectiles: ProjectileEntity[] = [];
  const beams: BeamEffect[] = [];
  const floatingTexts: string[] = [];
  const particles = new ParticlePool(128);
  const audio = new ProceduralAudio();
  const runStats = {
    enemiesDefeated: 0,
    roomsCleared: 0,
    totalCombatRooms: 6,
    elapsedSeconds: 0,
    upgradesCollected: 0,
    shardsCollected: 0,
    damageTaken: 0,
    seed: 7,
  };
  let nextId = 1000;

  const ctx: CombatContext = {
    player,
    room,
    enemies,
    projectiles,
    beams,
    particles,
    audio,
    runStats,
    isEndPending: () => false,
    nextId: () => nextId++,
    addTrauma: () => {},
    addHitstop: () => {},
    spawnFloatingText: (_x: number, _y: number, text: string) => {
      floatingTexts.push(text);
    },
    spawnPickup: (kind, x, y, value = 1, magnetized = false) => {
      room.pickups.push({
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
    onPlayerKilled: () => {},
    onBossKilled: () => {},
  };

  return { ctx, player, room, enemies, projectiles, beams, floatingTexts };
}

interface TestInteractionHarness {
  ctx: InteractionContext;
  player: PlayerEntity;
  room: RoomData;
  enemies: EnemyEntity[];
}

function createInteractionHarness(weaponIds: WeaponId[]): TestInteractionHarness {
  const room = createTestRoom();
  const player = createPlayer();
  player.weapons = weaponIds.map((id) => createWeaponInstance(id));
  const enemies: EnemyEntity[] = [];
  const particles = new ParticlePool(64);
  const audio = new ProceduralAudio();
  const runStats = {
    enemiesDefeated: 0,
    roomsCleared: 0,
    totalCombatRooms: 6,
    elapsedSeconds: 0,
    upgradesCollected: 0,
    shardsCollected: 0,
    damageTaken: 0,
    seed: 11,
  };
  const ctx: InteractionContext = {
    state: {
      floorSeed: 11,
      combatRoomsClearedCount: 0,
      shopFeedbackCooldown: 0,
      interactPressed: false,
    },
    room,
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
  return { ctx, player, room, enemies };
}

interface EnemyCallbackLog {
  callbacks: EnemyUpdateCallbacks;
  projectiles: Array<Omit<ProjectileEntity, 'id' | 'hitIds'>>;
  counters: { phaseTwo: number; hazardPulse: number; minion: number };
}

function createEnemyCallbacks(): EnemyCallbackLog {
  const projectiles: Array<Omit<ProjectileEntity, 'id' | 'hitIds'>> = [];
  const counters = { phaseTwo: 0, hazardPulse: 0, minion: 0 };
  const callbacks: EnemyUpdateCallbacks = {
    spawnProjectile: (p) => {
      projectiles.push(p);
    },
    spawnMinion: () => {
      counters.minion++;
    },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {
      counters.phaseTwo++;
    },
    onBossChargeImpact: () => {},
    onBossHazardPulse: () => {
      counters.hazardPulse++;
    },
    particles: new ParticlePool(64),
  };
  return { callbacks, projectiles, counters };
}

test('procedural 9x9 dungeon invariants hold across 25 random seeds and all 3 floors', () => {
  const dirs: Direction[] = ['north', 'south', 'east', 'west'];
  const floorNumbers: FloorNumber[] = [1, 2, 3];
  assert.ok(COMBAT_LAYOUTS.length >= 12, 'At least twelve hand-authored combat layouts');

  for (let seed = 1001; seed <= 1025; seed++) {
    for (const floorNumber of floorNumbers) {
      const floor = generateDungeonFloor(seed, floorNumber);
      const expectedTheme = floorNumber === 1 ? 'crypt' : floorNumber === 2 ? 'reactor' : 'void';
      assert.equal(floor.gridSize, 9, `Seed ${seed} floor ${floorNumber}: expected 9x9 grid`);
      assert.equal(floor.floorNumber, floorNumber);
      assert.equal(floor.theme, expectedTheme);
      assert.ok(
        floor.totalRooms >= 16 && floor.totalRooms <= 20,
        `Seed ${seed} floor ${floorNumber}: expected 16-20 rooms, got ${floor.totalRooms}`
      );

      const startRoom = floor.rooms.get(floor.startKey);
      assert.ok(startRoom, 'Start room must exist');
      assert.equal(startRoom.gx, 4);
      assert.equal(startRoom.gy, 4);
      assert.equal(startRoom.type, 'start');
      assert.equal(startRoom.cleared, true);

      let bossCount = 0;
      let treasureCount = 0;
      let shopCount = 0;
      let combatCount = 0;
      let maxDist = 0;

      for (const room of floor.rooms.values()) {
        assert.ok(room.gx >= 0 && room.gx < 9 && room.gy >= 0 && room.gy < 9);
        assert.equal(
          isRoomNavigable(room),
          true,
          `Seed ${seed} floor ${floorNumber}: room ${room.key} must be navigable`
        );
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
        }

        for (const dir of dirs) {
          if (room.doors[dir]) {
            const neighbor = getNeighborRoom(floor, room, dir);
            assert.ok(neighbor, `Room ${room.key} has open ${dir} door with no neighbor`);
          }
        }
      }

      assert.equal(bossCount, 1, `Seed ${seed} floor ${floorNumber}: expected 1 boss room`);
      assert.equal(shopCount, 1, `Seed ${seed} floor ${floorNumber}: expected 1 guaranteed shop room`);
      assert.ok(floor.shopKey.length > 0 && floor.rooms.get(floor.shopKey)?.type === 'shop');
      assert.equal(
        treasureCount,
        2,
        `Seed ${seed} floor ${floorNumber}: expected 2 treasure rooms, got ${treasureCount}`
      );
      assert.ok(
        combatCount >= 11,
        `Seed ${seed} floor ${floorNumber}: expected at least 11 combat rooms, got ${combatCount}`
      );

      const bossRoom = floor.rooms.get(floor.bossKey)!;
      assert.equal(bossRoom.distance, maxDist, 'Boss room must be at maximum BFS distance from start');

      for (const room of floor.rooms.values()) {
        if (room.type !== 'combat') continue;
        for (const dir of dirs) {
          const neighbor = getNeighborRoom(floor, room, dir);
          if (neighbor && neighbor.type === 'combat') {
            assert.notEqual(
              room.layoutId,
              neighbor.layoutId,
              `Seed ${seed} floor ${floorNumber}: adjacent combat rooms ${room.key}/${neighbor.key} repeated layout ${room.layoutId}`
            );
          }
        }
      }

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
      assert.equal(
        seen.size,
        floor.totalRooms,
        `Seed ${seed} floor ${floorNumber}: all rooms must be connected`
      );
    }
  }

  const reroll0 = createShopPedestals('3,2', 0, () => 0.25);
  const reroll2 = createShopPedestals('3,2', 2, () => 0.75);
  const terminal0 = reroll0.find((p) => p.kind === 'shop_reroll')!;
  const terminal2 = reroll2.find((p) => p.kind === 'shop_reroll')!;
  assert.ok(terminal2.cost > terminal0.cost, 'Shop reroll cost should increase per reroll');
});

test('floor themes, telegraphed hazards, and void portals behave per floor', () => {
  const cryptFloor = generateDungeonFloor(2001, 1);
  assert.equal(cryptFloor.theme, 'crypt');
  let cryptCombatRooms = 0;
  for (const room of cryptFloor.rooms.values()) {
    if (room.type !== 'combat') continue;
    cryptCombatRooms++;
    assert.ok(
      room.obstacles.some((o) => o.kind === 'barrel'),
      `Crypt combat room ${room.key} must contain explosive barrels`
    );
  }
  assert.ok(cryptCombatRooms > 0, 'Crypt floor must contain combat rooms');

  const reactorFloor = generateDungeonFloor(2002, 2);
  assert.equal(reactorFloor.theme, 'reactor');
  let electricSeen = false;
  let laserSeen = false;
  for (const room of reactorFloor.rooms.values()) {
    if (room.type !== 'combat') continue;
    for (const hazard of room.hazards) {
      if (hazard.kind === 'electric_floor') {
        electricSeen = true;
        assert.ok(hazard.warningDuration > 0, 'Electric floor must have a warning window');
      } else if (hazard.kind === 'laser_emitter') {
        laserSeen = true;
        assert.ok(hazard.warningDuration > 0, 'Laser emitter must have a warning window');
      }
    }
  }
  assert.equal(electricSeen, true, 'Reactor floor must spawn electric_floor hazards');
  assert.equal(laserSeen, true, 'Reactor floor must spawn laser_emitter hazards');

  // Electric floors telegraph in warning and only damage during active, respecting dash i-frames.
  const hazardRoom = createTestRoom();
  const hazardPlayer = createPlayer();
  hazardPlayer.x = 340;
  hazardPlayer.y = 340;
  hazardPlayer.dashTimer = 0;
  const electricHazard: FloorHazard = {
    id: 'reactor-electric',
    kind: 'electric_floor',
    x: 300,
    y: 300,
    w: 80,
    h: 80,
    phase: 'idle',
    timer: 0.05,
    idleDuration: 0.4,
    warningDuration: 0.2,
    activeDuration: 1.0,
    hitEnemyIds: [],
    playerHitCooldown: 0,
  };
  hazardRoom.hazards.push(electricHazard);

  const hazardAudio = new ProceduralAudio();
  let playerHits = 0;
  const damagePlayerCallback = (amount: number) => {
    playerHits++;
    hazardPlayer.stats.hp = Math.max(0, hazardPlayer.stats.hp - amount);
  };
  const damageEnemyCallback = () => {};

  updateRoomHazards(
    hazardRoom,
    hazardPlayer,
    [],
    damagePlayerCallback,
    damageEnemyCallback,
    hazardAudio,
    0.1
  );
  assert.equal(electricHazard.phase, 'warning');
  assert.equal(playerHits, 0, 'Warning phase must telegraph without damaging the player');

  updateRoomHazards(
    hazardRoom,
    hazardPlayer,
    [],
    damagePlayerCallback,
    damageEnemyCallback,
    hazardAudio,
    0.2
  );
  assert.equal(electricHazard.phase, 'active');
  assert.equal(playerHits, 1, 'Active phase must damage an overlapping player');

  electricHazard.phase = 'active';
  electricHazard.timer = 1;
  electricHazard.playerHitCooldown = 0;
  hazardPlayer.dashTimer = 0.1;
  updateRoomHazards(
    hazardRoom,
    hazardPlayer,
    [],
    damagePlayerCallback,
    damageEnemyCallback,
    hazardAudio,
    0.01
  );
  assert.equal(playerHits, 1, 'Dashing player should ignore electric floor damage');

  hazardPlayer.dashTimer = 0;
  electricHazard.playerHitCooldown = 0;
  updateRoomHazards(
    hazardRoom,
    hazardPlayer,
    [],
    damagePlayerCallback,
    damageEnemyCallback,
    hazardAudio,
    0.01
  );
  assert.equal(playerHits, 2, 'Non-dashing player should take active electric floor damage');

  const voidFloor = generateDungeonFloor(2003, 3);
  assert.equal(voidFloor.theme, 'void');
  let voidRoom: RoomData | null = null;
  for (const room of voidFloor.rooms.values()) {
    if (room.type !== 'combat') continue;
    assert.ok(room.darkZones.length >= 2, `Void combat room ${room.key} needs dark zones`);
    assert.equal(room.portals.length, 2, `Void combat room ${room.key} needs a portal pair`);
    if (!voidRoom) voidRoom = room;
  }
  assert.ok(voidRoom, 'Void floor must contain combat rooms');

  const harness = createInteractionHarness(['pulse']);
  harness.ctx.room = voidRoom;
  const portalA = voidRoom.portals[0];
  const portalB = voidRoom.portals[1];
  harness.player.x = portalA.x;
  harness.player.y = portalA.y;

  const teleported = updateRoomPortals(harness.ctx, 0.02);
  assert.equal(teleported, true);
  assert.equal(harness.player.x, portalA.targetX);
  assert.equal(harness.player.y, portalA.targetY);
  assert.equal(harness.player.x, portalB.x);
  assert.equal(harness.player.y, portalB.y);
  assert.ok(portalA.cooldown > 0, 'Origin portal must enter cooldown');
  assert.ok(portalB.cooldown > 0, 'Destination portal must enter cooldown');

  const bounced = updateRoomPortals(harness.ctx, 0.02);
  assert.equal(bounced, false, 'Portal cooldown must prevent an immediate rebound');
  assert.equal(harness.player.x, portalB.x);
  assert.equal(harness.player.y, portalB.y);
});

test('createEnemy scales HP and speed across floors 1, 2, and 3', () => {
  const kinds: EnemyKind[] = ['rusher', 'shotgunner', 'orbiter', 'boss'];
  for (const kind of kinds) {
    const floor1 = createEnemy(1, kind, 0, 0, 1);
    const floor2 = createEnemy(1, kind, 0, 0, 2);
    const floor3 = createEnemy(1, kind, 0, 0, 3);

    assert.equal(floor1.hp, floor1.maxHp);
    assert.ok(floor2.maxHp > floor1.maxHp, `${kind} HP should increase on floor 2`);
    assert.ok(floor3.maxHp > floor2.maxHp, `${kind} HP should increase on floor 3`);
    assert.ok(floor2.speed > floor1.speed, `${kind} speed should increase on floor 2`);
    assert.ok(floor3.speed > floor2.speed, `${kind} speed should increase on floor 3`);
  }
});

test('minimap settings clamp opacity, record floor 3, and feed the HUD snapshot', () => {
  class MockStorage implements Storage {
    private store = new Map<string, string>();
    get length(): number {
      return this.store.size;
    }
    clear(): void {
      this.store.clear();
    }
    getItem(key: string): string | null {
      return this.store.get(key) ?? null;
    }
    key(index: number): string | null {
      return Array.from(this.store.keys())[index] ?? null;
    }
    removeItem(key: string): void {
      this.store.delete(key);
    }
    setItem(key: string, value: string): void {
      this.store.set(key, value);
    }
  }

  const storage = new MockStorage();
  const highOpacity = saveSettings(
    {
      ...DEFAULT_SETTINGS,
      minimapSize: 'large',
      minimapOpacity: 2.5,
      minimapShowLegend: false,
      minimapShowShop: false,
      minimapShowTreasure: false,
      minimapShowFloorNumber: false,
    },
    storage
  );
  assert.equal(highOpacity.minimapSize, 'large');
  assert.equal(highOpacity.minimapOpacity, 1, 'Opacity above 1 clamps to 1');
  assert.equal(highOpacity.minimapShowLegend, false);
  assert.equal(highOpacity.minimapShowShop, false);
  assert.equal(highOpacity.minimapShowTreasure, false);
  assert.equal(highOpacity.minimapShowFloorNumber, false);

  const lowOpacity = saveSettings({ ...DEFAULT_SETTINGS, minimapOpacity: -1 }, storage);
  assert.equal(lowOpacity.minimapOpacity, 0.3, 'Opacity below 0.3 clamps to 0.3');

  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      minimapSize: 'small',
      minimapOpacity: 0.05,
      minimapShowLegend: true,
      minimapShowShop: false,
      minimapShowTreasure: false,
      minimapShowFloorNumber: true,
    })
  );
  const loaded = loadSettings(storage);
  assert.equal(loaded.minimapSize, 'small');
  assert.equal(loaded.minimapOpacity, 0.3);
  assert.equal(loaded.minimapShowLegend, true);
  assert.equal(loaded.minimapShowShop, false);
  assert.equal(loaded.minimapShowTreasure, false);
  assert.equal(loaded.minimapShowFloorNumber, true);

  storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ minimapSize: 'huge', minimapOpacity: 0.75 }));
  const invalidSize = loadSettings(storage);
  assert.equal(invalidSize.minimapSize, DEFAULT_SETTINGS.minimapSize);
  assert.equal(invalidSize.minimapOpacity, 0.75);

  const record = recordRunResult(4, 12, false, storage, 3);
  assert.equal(record.bestFloor, 3, 'The fifth argument records the floor reached');

  const floor = generateDungeonFloor(3003, 3);
  const startRoom = floor.rooms.get(floor.startKey);
  assert.ok(startRoom);
  const hudHarness = createCombatHarness();
  const snapshot = buildHudSnapshot({
    phase: 'playing',
    floor,
    currentRoom: startRoom,
    player: hudHarness.player,
    enemies: hudHarness.enemies,
    bossGhostHp: 0,
    doorsLocked: false,
    upgradeStacks: new Map(),
    upgradeChoices: [],
    runStats: hudHarness.ctx.runStats,
    muted: false,
    bannerText: null,
    bannerTone: 'info',
    settings: { ...DEFAULT_SETTINGS, language: 'en', minimapSize: 'large' },
    minimapExpanded: true,
  });
  assert.equal(snapshot.floorNumber, 3);
  assert.equal(snapshot.totalFloors, 3);
  assert.equal(snapshot.floorTheme, 'void');
  assert.equal(snapshot.minimapExpanded, true);
});

test('getLocalizedFloor covers floors 1-3 in ES and EN and minimap i18n keys exist', () => {
  const floorNumbers: FloorNumber[] = [1, 2, 3];
  const expectedEsNames = ['Cripta', 'Reactor', 'Vacío'];
  const expectedEnNames = ['Crypt', 'Reactor', 'Void'];

  for (let i = 0; i < floorNumbers.length; i++) {
    const floorNumber = floorNumbers[i];
    const esFloor = getLocalizedFloor(floorNumber, 'es');
    const enFloor = getLocalizedFloor(floorNumber, 'en');
    assert.equal(esFloor.name, expectedEsNames[i]);
    assert.equal(enFloor.name, expectedEnNames[i]);
    assert.ok(esFloor.banner.length > 0 && enFloor.banner.length > 0);
    assert.ok(esFloor.subtitle.length > 0 && enFloor.subtitle.length > 0);
    assert.notEqual(esFloor.banner, enFloor.banner);
    assert.notEqual(esFloor.subtitle, enFloor.subtitle);
  }

  const esStr = getStrings('es');
  const enStr = getStrings('en');

  assert.ok(esStr.settings.minimapSection.length > 0 && enStr.settings.minimapSection.length > 0);
  assert.ok(esStr.settings.minimapSize.length > 0 && enStr.settings.minimapSize.length > 0);
  assert.ok(esStr.settings.minimapSmall.length > 0 && enStr.settings.minimapSmall.length > 0);
  assert.ok(esStr.settings.minimapMedium.length > 0 && enStr.settings.minimapMedium.length > 0);
  assert.ok(esStr.settings.minimapLarge.length > 0 && enStr.settings.minimapLarge.length > 0);
  assert.ok(esStr.settings.minimapOpacity.length > 0 && enStr.settings.minimapOpacity.length > 0);
  assert.ok(esStr.settings.minimapShowLegend.length > 0 && enStr.settings.minimapShowLegend.length > 0);
  assert.ok(esStr.settings.minimapShowShop.length > 0 && enStr.settings.minimapShowShop.length > 0);
  assert.ok(esStr.settings.minimapShowTreasure.length > 0 && enStr.settings.minimapShowTreasure.length > 0);
  assert.ok(
    esStr.settings.minimapShowFloorNumber.length > 0 &&
      enStr.settings.minimapShowFloorNumber.length > 0
  );

  assert.notEqual(esStr.settings.minimapSize, enStr.settings.minimapSize);
  assert.notEqual(esStr.settings.minimapSmall, enStr.settings.minimapSmall);
  assert.notEqual(esStr.settings.minimapMedium, enStr.settings.minimapMedium);
  assert.notEqual(esStr.settings.minimapLarge, enStr.settings.minimapLarge);
  assert.notEqual(esStr.settings.minimapOpacity, enStr.settings.minimapOpacity);
  assert.notEqual(esStr.settings.minimapShowLegend, enStr.settings.minimapShowLegend);
  assert.notEqual(esStr.settings.minimapShowShop, enStr.settings.minimapShowShop);
  assert.notEqual(esStr.settings.minimapShowTreasure, enStr.settings.minimapShowTreasure);
  assert.notEqual(esStr.settings.minimapShowFloorNumber, enStr.settings.minimapShowFloorNumber);

  assert.ok(esStr.hud.minimapLabel.length > 0 && enStr.hud.minimapLabel.length > 0);
  assert.ok(esStr.hud.minimapLegendTreasure.length > 0 && enStr.hud.minimapLegendTreasure.length > 0);
  assert.ok(esStr.hud.minimapLegendShop.length > 0 && enStr.hud.minimapLegendShop.length > 0);
  assert.ok(esStr.hud.minimapLegendBoss.length > 0 && enStr.hud.minimapLegendBoss.length > 0);
  assert.ok(esStr.hud.minimapSimple.length > 0 && enStr.hud.minimapSimple.length > 0);
  assert.ok(esStr.hud.minimapExpanded.length > 0 && enStr.hud.minimapExpanded.length > 0);
  assert.ok(esStr.hud.minimapToggleHint.length > 0 && enStr.hud.minimapToggleHint.length > 0);
  assert.ok(esStr.hud.floorShort.length > 0 && enStr.hud.floorShort.length > 0);

  assert.notEqual(esStr.hud.minimapLabel, enStr.hud.minimapLabel);
  assert.notEqual(esStr.hud.minimapLegendTreasure, enStr.hud.minimapLegendTreasure);
  assert.notEqual(esStr.hud.minimapLegendShop, enStr.hud.minimapLegendShop);
  assert.notEqual(esStr.hud.minimapLegendBoss, enStr.hud.minimapLegendBoss);
  assert.notEqual(esStr.hud.minimapExpanded, enStr.hud.minimapExpanded);
  assert.notEqual(esStr.hud.minimapToggleHint, enStr.hud.minimapToggleHint);
  assert.notEqual(esStr.hud.floorShort, enStr.hud.floorShort);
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

  // Find an obstacle-free horizontal lane for player and rusher within room wall bounds.
  // Player at (px, py), enemy at (px + 95, py), aimAngle = 0.
  // Expanded bounding box x:[px - 20, px + 115], y:[py - 28, py + 28] must not intersect any obstacle (AABB check).
  const wt = WORLD.WALL_THICKNESS;
  const minPx = wt + 20;
  const maxPx = WORLD.ROOM_WIDTH - wt - 115;
  const minPy = wt + 28;
  const maxPy = WORLD.ROOM_HEIGHT - wt - 28;

  let px = 400;
  let py = 330;
  let laneFound = false;

  for (let candidatePy = minPy; candidatePy <= maxPy && !laneFound; candidatePy += 10) {
    for (let candidatePx = minPx; candidatePx <= maxPx && !laneFound; candidatePx += 10) {
      const boxLeft = candidatePx - 20;
      const boxRight = candidatePx + 115;
      const boxTop = candidatePy - 28;
      const boxBottom = candidatePy + 28;

      let obstructed = false;
      for (const obs of combatRoom.obstacles) {
        if (
          boxLeft < obs.x + obs.w &&
          boxRight > obs.x &&
          boxTop < obs.y + obs.h &&
          boxBottom > obs.y
        ) {
          obstructed = true;
          break;
        }
      }

      if (!obstructed) {
        px = candidatePx;
        py = candidatePy;
        laneFound = true;
      }
    }
  }

  player.x = px;
  player.y = py;
  player.aimAngle = 0;
  enemies[0].x = px + 95;
  enemies[0].y = py;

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

test('explosive barrels chain, scorch the floor, and damage enemies plus a non-dashing player', () => {
  const h = createCombatHarness();
  h.room.obstacles.push(
    createTestObstacle('barrel-a', 'barrel', 500, 300, 44, 44, 24),
    createTestObstacle('barrel-b', 'barrel', 500, 380, 44, 44, 24)
  );

  const enemy = createEnemy(1, 'rusher', 600, 300);
  enemy.hp = 200;
  enemy.maxHp = 200;
  h.enemies.push(enemy);

  h.player.x = 540;
  h.player.y = 330;
  h.player.dashTimer = 0;
  h.player.invulnTimer = 0;

  destroyObstacle(h.ctx, 0);

  assert.equal(h.room.obstacles.length, 0, 'barrel chain should clear every adjacent barrel');
  assert.ok(enemy.hp < 200, 'explosion should damage enemies caught in the blast');
  assert.equal(h.player.stats.hp, 5, 'non-dashing player takes exactly one blast hit');
  assert.ok(
    h.room.decals.filter((decal) => decal.kind === 'scorch').length >= 2,
    'each explosion should leave a scorch decal'
  );
});

test('urn, crate, and low_cover destructibles break cleanly through updateProjectiles', () => {
  const kinds: Array<Obstacle['kind']> = ['urn', 'crate', 'low_cover'];

  for (const kind of kinds) {
    const h = createCombatHarness();
    h.player.x = 300;
    h.player.y = 330;
    h.room.obstacles.push(createTestObstacle(`test-${kind}`, kind, 500, 310, 50, 40, 1));
    h.projectiles.push(createTestProjectile(1, true, 450, 330, 400, 0, { damage: 100 }));

    updateProjectiles(h.ctx, 0.2);

    assert.equal(h.room.obstacles.length, 0, `${kind} should be destroyed`);
    assert.ok(
      h.room.decals.some((decal) => decal.kind === 'debris'),
      `${kind} should leave debris decals`
    );
  }
});

test('door clearance and combat hazard generation keep hazards, obstacles, and spawns unobstructed', () => {
  const floor = generateDungeonFloor(2025);

  for (const room of floor.rooms.values()) {
    if (room.type !== 'combat' && room.type !== 'boss') continue;

    for (const obstacle of room.obstacles) {
      assert.equal(
        isObstacleClearOfDoors(obstacle.x, obstacle.y, obstacle.w, obstacle.h, room.doors),
        true,
        `${room.key} obstacle ${obstacle.id} blocks a door`
      );
    }

    for (const hazard of room.hazards) {
      assert.equal(
        isObstacleClearOfDoors(hazard.x, hazard.y, hazard.w, hazard.h, room.doors, 125),
        true,
        `${room.key} hazard ${hazard.id} blocks a door`
      );
    }

    for (const spawn of room.spawns) {
      assert.equal(
        isFloorPointClear(spawn.x, spawn.y, room.obstacles, 34, room.doors),
        true,
        `${room.key} spawn is obstructed`
      );
      for (const hazard of room.hazards) {
        assert.equal(
          circleIntersectsRect(spawn.x, spawn.y, 34, hazard),
          false,
          `${room.key} spawn overlaps a floor hazard`
        );
      }
    }
  }

  const allDoors: Record<Direction, boolean> = {
    north: true,
    south: true,
    east: true,
    west: true,
  };
  const hazards = generateCombatHazards('hazard-test', [], allDoors, () => 0.5);
  assert.ok(hazards.length >= 1, 'deterministic generator should place at least one hazard');
  for (const hazard of hazards) {
    assert.equal(
      isObstacleClearOfDoors(hazard.x, hazard.y, hazard.w, hazard.h, allDoors, 125),
      true
    );
  }

  const spawns = generateCombatSpawns(3, [], () => 0.5, hazards, allDoors);
  assert.ok(spawns.length >= 2, 'combat spawns should still be generated');
  for (const spawn of spawns) {
    assert.equal(isFloorPointClear(spawn.x, spawn.y, [], 34, allDoors), true);
    for (const hazard of hazards) {
      assert.equal(circleIntersectsRect(spawn.x, spawn.y, 34, hazard), false);
    }
  }
});

test('floor hazards cycle idle -> warning -> active -> idle with once-per-cycle damage and dash i-frames', () => {
  const room = createTestRoom();
  const player = createPlayer();
  player.x = 300;
  player.y = 300;
  player.dashTimer = 0;

  const enemy = createEnemy(1, 'rusher', 300, 300);
  const enemies = [enemy];
  const hazard: FloorHazard = {
    id: 'hazard-test',
    kind: 'spikes',
    x: 270,
    y: 270,
    w: 60,
    h: 60,
    phase: 'idle',
    timer: 0.1,
    idleDuration: 0.2,
    warningDuration: 0.2,
    activeDuration: 0.5,
    hitEnemyIds: [],
    playerHitCooldown: 0,
  };
  room.hazards.push(hazard);

  const audio = new ProceduralAudio();
  let playerHits = 0;
  let enemyHits = 0;
  const damagePlayerCallback = (amount: number) => {
    playerHits++;
    player.stats.hp = Math.max(0, player.stats.hp - amount);
  };
  const damageEnemyCallback = (target: EnemyEntity, amount: number) => {
    enemyHits++;
    target.hp -= amount;
  };

  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.1
  );
  assert.equal(hazard.phase, 'warning');

  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.2
  );
  assert.equal(hazard.phase, 'active');
  assert.equal(playerHits, 1);
  assert.equal(enemyHits, 1);
  assert.ok(hazard.hitEnemyIds.includes(enemy.id));

  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.1
  );
  assert.equal(hazard.phase, 'active');
  assert.equal(enemyHits, 1, 'same activation cycle damages each enemy only once');

  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.4
  );
  assert.equal(hazard.phase, 'idle');
  assert.equal(hazard.hitEnemyIds.length, 0);

  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.2
  );
  assert.equal(hazard.phase, 'warning');

  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.2
  );
  assert.equal(hazard.phase, 'active');
  assert.equal(enemyHits, 2, 'next activation cycle can damage the enemy again');

  hazard.phase = 'active';
  hazard.timer = 1;
  hazard.playerHitCooldown = 0;
  hazard.hitEnemyIds.length = 0;
  player.dashTimer = 0.1;
  const hitsBeforeDash = playerHits;
  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.01
  );
  assert.equal(playerHits, hitsBeforeDash, 'dashing player should be immune to floor hazards');

  player.dashTimer = 0;
  hazard.playerHitCooldown = 0;
  updateRoomHazards(
    room,
    player,
    enemies,
    damagePlayerCallback,
    damageEnemyCallback,
    audio,
    0.01
  );
  assert.equal(playerHits, hitsBeforeDash + 1, 'non-dashing player should take hazard damage');
});

test('findCoverPosition places tactical cover behind a pillar opposite the player', () => {
  const pillar = createTestObstacle('cover-pillar', 'pillar', 500, 300, 64, 64, 9999);
  const playerX = 300;
  const playerY = 332;
  const enemyX = 650;
  const enemyY = 332;

  const cover = findCoverPosition(enemyX, enemyY, 17, playerX, playerY, [pillar]);

  assert.ok(cover, 'a cover position should be found');
  assert.ok(
    cover.x > pillar.x + pillar.w,
    'cover must be on the far side of the pillar from the player'
  );
  assert.ok(Math.abs(cover.y - (pillar.y + pillar.h / 2)) < 1);
  assert.equal(hasLineOfSight(playerX, playerY, cover.x, cover.y, [pillar]), false);
  assert.equal(circleIntersectsRect(cover.x, cover.y, 17, pillar), false);
});

test('shieldbearer blocks frontal fire, takes flank damage, and is hit by radial explosions', () => {
  const h = createCombatHarness();
  const shieldbearer = createEnemy(1, 'shieldbearer', 600, 330);
  shieldbearer.aimAngle = Math.PI;
  h.enemies.push(shieldbearer);

  h.projectiles.push(createTestProjectile(1, true, 560, 330, 300, 0, { damage: 50 }));
  updateProjectiles(h.ctx, 0.05);

  assert.equal(shieldbearer.hp, shieldbearer.maxHp, 'frontal hit inside shieldArc deals 0 damage');
  assert.equal(h.projectiles.length, 0, 'blocked projectile is consumed');
  assert.ok(h.floatingTexts.includes('BLOQUEADO'));

  h.projectiles.push(createTestProjectile(2, true, 640, 330, -300, 0, { damage: 50 }));
  updateProjectiles(h.ctx, 0.05);

  assert.equal(shieldbearer.hp, shieldbearer.maxHp - 50, 'flank shot bypasses the shield');
  assert.equal(shieldbearer.dying, false);

  const radialTarget = createEnemy(2, 'shieldbearer', 800, 330);
  h.enemies.push(radialTarget);
  detonateExplosion(h.ctx, radialTarget.x, radialTarget.y, 100, 20, false);

  assert.ok(radialTarget.hp < radialTarget.maxHp, 'radial explosion damages the shieldbearer');
  assert.equal(radialTarget.dying, false);
});

test('predictor leads a moving player using player velocity', () => {
  const stillPlayer = createPlayer();
  stillPlayer.x = 400;
  stillPlayer.y = 300;
  stillPlayer.vx = 0;
  stillPlayer.vy = 0;
  const stillPredictor = createEnemy(1, 'predictor', 200, 400);
  stillPredictor.attackCooldown = 5;
  const stillLog = createEnemyCallbacks();
  updateEnemies([stillPredictor], stillPlayer, [], 0.016, stillLog.callbacks);

  const movingPlayer = createPlayer();
  movingPlayer.x = 400;
  movingPlayer.y = 300;
  movingPlayer.vx = 300;
  movingPlayer.vy = 0;
  const movingPredictor = createEnemy(2, 'predictor', 200, 400);
  movingPredictor.attackCooldown = 5;
  const movingLog = createEnemyCallbacks();
  updateEnemies([movingPredictor], movingPlayer, [], 0.016, movingLog.callbacks);

  const distanceToPlayer = Math.hypot(400 - 200, 300 - 400);
  const leadTime = Math.max(0.08, Math.min(0.72, distanceToPlayer / 390));
  const expectedLeadAngle = Math.atan2(
    movingPlayer.y + movingPlayer.vy * leadTime - 400,
    movingPlayer.x + movingPlayer.vx * leadTime - 200
  );

  assert.ok(
    Math.abs(movingPredictor.aimAngle - expectedLeadAngle) < 1e-9,
    'predictor should aim at the player velocity lead point'
  );
  assert.ok(
    movingPredictor.aimAngle > stillPredictor.aimAngle + 0.1,
    'moving target should shift the predictor aim ahead of the direct angle'
  );
});

test('hex-caster telegraphs before firing alternating spiral and ring volleys', () => {
  const player = createPlayer();
  player.x = 500;
  player.y = 500;
  player.vx = 0;
  player.vy = 0;
  const hexCaster = createEnemy(1, 'hex_caster', 500, 300);
  hexCaster.attackCooldown = 0;
  const log = createEnemyCallbacks();

  updateEnemies([hexCaster], player, [], 0.016, log.callbacks);
  assert.ok(hexCaster.telegraphTimer > 0, 'hex-caster must telegraph before attacking');
  assert.equal(log.projectiles.length, 0);

  const spiralAngleBefore = hexCaster.bossSpiralAngle;
  updateEnemies([hexCaster], player, [], 0.6, log.callbacks);

  assert.equal(log.projectiles.length, 6, 'first pattern fires a six-arm spiral');
  assert.equal(hexCaster.bossPatternStep, 1);
  assert.ok(Math.abs(hexCaster.bossSpiralAngle - (spiralAngleBefore + 0.42)) < 1e-9);
  assert.ok(log.projectiles.every((projectile) => !projectile.fromPlayer));

  hexCaster.attackCooldown = 0;
  updateEnemies([hexCaster], player, [], 0.016, log.callbacks);
  assert.ok(hexCaster.telegraphTimer > 0);

  const ringAngleBefore = hexCaster.bossSpiralAngle;
  updateEnemies([hexCaster], player, [], 0.6, log.callbacks);

  assert.equal(log.projectiles.length, 16, 'second pattern adds a ten-projectile ring');
  assert.equal(hexCaster.bossPatternStep, 2);
  assert.ok(Math.abs(hexCaster.bossSpiralAngle - (ringAngleBefore + Math.PI / 10)) < 1e-9);
});

test('boss enters phase II below half HP, sweeps fans, and pulses hazards during summon', () => {
  const h = createCombatHarness();
  const boss = createEnemy(1, 'boss', WORLD.ROOM_WIDTH / 2, WORLD.ROOM_HEIGHT / 2 - 40);
  h.enemies.push(boss);
  h.player.x = WORLD.ROOM_WIDTH / 2;
  h.player.y = WORLD.ROOM_HEIGHT / 2 + 100;

  const log = createEnemyCallbacks();
  boss.hp = boss.maxHp * 0.5 - 1;
  boss.bossPattern = 'spiral';
  boss.bossPatternStep = 19;
  boss.attackCooldown = 0;

  updateEnemies(h.enemies, h.player, [], 0.016, log.callbacks);

  assert.equal(boss.bossEnraged, true);
  assert.equal(log.counters.phaseTwo, 1);
  assert.equal(boss.bossPattern, 'fan_sweep', 'enraged boss cycles into fan_sweep');
  assert.equal(log.projectiles.length, 4, 'enraged spiral fires four arms before phase sweep');

  updateEnemies(h.enemies, h.player, [], 0.016, log.callbacks);
  assert.equal(log.counters.phaseTwo, 1, 'phase transition callback should only fire once');

  const projectilesBeforeFan = log.projectiles.length;
  boss.attackCooldown = 0;
  updateEnemies(h.enemies, h.player, [], 0.016, log.callbacks);

  assert.equal(
    log.projectiles.length - projectilesBeforeFan,
    7,
    'fan_sweep fires a seven-projectile fan'
  );
  assert.equal(boss.bossPattern, 'fan_sweep');

  boss.bossPattern = 'summon';
  boss.bossPatternStep = 0;
  boss.telegraphTimer = 0.01;
  const minionsBefore = log.counters.minion;
  const pulsesBefore = log.counters.hazardPulse;
  updateEnemies(h.enemies, h.player, [], 0.02, log.callbacks);

  assert.equal(log.counters.minion, minionsBefore + 2, 'summon spawns two rushers');
  assert.equal(
    log.counters.hazardPulse,
    pulsesBefore + 1,
    'summon triggers the boss hazard pulse callback'
  );
  assert.equal(boss.bossPattern, 'spiral');
});

test('all eight catalog weapons fire through firePlayerWeapon', () => {
  const expectedWeapons: WeaponId[] = [
    'pulse',
    'scatter_blaster',
    'railgun',
    'plasma_smg',
    'plasma_launcher',
    'ricochet_disc',
    'arc_cannon',
    'sonic_wave',
  ];
  assert.deepEqual(Object.keys(WEAPON_CATALOG).sort(), [...expectedWeapons].sort());

  for (const id of expectedWeapons) {
    const h = createCombatHarness([id]);
    h.player.x = 300;
    h.player.y = 330;
    h.player.aimAngle = 0;
    const projectilesBefore = h.projectiles.length;
    const beamsBefore = h.beams.length;
    const def = WEAPON_CATALOG[id];

    firePlayerWeapon(h.ctx);

    assert.equal(
      h.player.weapons[0].magAmmo,
      def.magSize - 1,
      `${id} should consume one magazine round`
    );
    assert.equal(
      h.player.weapons[0].ammo,
      def.maxAmmo === null ? null : def.maxAmmo - 1,
      `${id} should consume reserve ammo when finite`
    );
    if (id === 'railgun' || id === 'arc_cannon') {
      assert.equal(h.beams.length, beamsBefore + 1, `${id} should emit a beam`);
    } else {
      assert.ok(h.projectiles.length > projectilesBefore, `${id} should spawn projectiles`);
    }
  }
});

test('railgun pierces destructible props and multiple enemies in one shot', () => {
  const h = createCombatHarness(['railgun']);
  h.player.x = 200;
  h.player.y = 330;
  h.player.aimAngle = 0;
  h.room.obstacles.push(
    createTestObstacle('rail-crate-a', 'crate', 400, 310, 40, 40, 20),
    createTestObstacle('rail-crate-b', 'crate', 520, 310, 40, 40, 20)
  );
  const firstEnemy = createEnemy(1, 'rusher', 700, 330);
  const secondEnemy = createEnemy(2, 'rusher', 850, 330);
  h.enemies.push(firstEnemy, secondEnemy);

  firePlayerWeapon(h.ctx);

  assert.equal(h.beams.length, 1);
  assert.equal(h.room.obstacles.length, 0, 'railgun should pierce and destroy both crates');
  assert.equal(firstEnemy.dying, true, 'first enemy is pierced by the rail beam');
  assert.equal(secondEnemy.dying, true, 'rail beam continues through to the second enemy');
});

test('plasma_smg builds spread and ricochet_disc launches a multi-bounce disc', () => {
  const smgHarness = createCombatHarness(['plasma_smg']);
  smgHarness.player.x = 300;
  smgHarness.player.y = 330;
  smgHarness.player.aimAngle = 0;
  assert.equal(smgHarness.player.smgSpread, 0);

  firePlayerWeapon(smgHarness.ctx);

  assert.ok(smgHarness.player.smgSpread > 0, 'SMG fire should increment smgSpread');
  assert.ok(Math.abs(smgHarness.player.smgSpread - 0.032) < 1e-9);
  assert.ok(smgHarness.projectiles.length >= 1);

  const discHarness = createCombatHarness(['ricochet_disc']);
  discHarness.player.x = 300;
  discHarness.player.y = 330;
  discHarness.player.aimAngle = 0;

  firePlayerWeapon(discHarness.ctx);

  const disc = discHarness.projectiles.find((projectile) => projectile.isDisc);
  assert.ok(disc, 'ricochet_disc should spawn an isDisc projectile');
  assert.ok(disc.bouncesLeft >= 3, 'disc should start with at least three bounces');
  assert.equal(disc.bouncesLeft, 3 + discHarness.player.stats.ricochetBounces);
});

test('arc_cannon chains beams, sonic_wave clears hostile fire, and plasma_launcher explodes on impact', () => {
  const arcHarness = createCombatHarness(['arc_cannon']);
  arcHarness.player.x = 300;
  arcHarness.player.y = 330;
  arcHarness.player.aimAngle = 0;
  const firstEnemy = createEnemy(1, 'rusher', 450, 330);
  const secondEnemy = createEnemy(2, 'rusher', 550, 330);
  arcHarness.enemies.push(firstEnemy, secondEnemy);

  firePlayerWeapon(arcHarness.ctx);

  assert.equal(arcHarness.beams.length, 1);
  const arcPoints = arcHarness.beams[0].points ?? [];
  assert.ok(arcPoints.length >= 3, 'arc beam should chain through start plus nearby enemies');
  assert.ok(firstEnemy.hp < firstEnemy.maxHp);
  assert.ok(secondEnemy.hp < secondEnemy.maxHp);

  const sonicHarness = createCombatHarness(['sonic_wave']);
  sonicHarness.player.x = 300;
  sonicHarness.player.y = 330;
  sonicHarness.player.aimAngle = 0;
  sonicHarness.projectiles.push(createTestProjectile(1, false, 340, 330, 0, 0));

  firePlayerWeapon(sonicHarness.ctx);
  assert.ok(sonicHarness.projectiles.some((projectile) => !projectile.fromPlayer));

  updateProjectiles(sonicHarness.ctx, 0.01);

  assert.equal(
    sonicHarness.projectiles.some((projectile) => !projectile.fromPlayer),
    false,
    'sonic wave should neutralize hostile projectiles in flight'
  );
  assert.ok(sonicHarness.projectiles.some((projectile) => projectile.isWave));

  const launcherHarness = createCombatHarness(['plasma_launcher']);
  launcherHarness.player.x = 300;
  launcherHarness.player.y = 330;
  launcherHarness.player.aimAngle = 0;
  const blastTarget = createEnemy(1, 'rusher', 450, 330);
  launcherHarness.enemies.push(blastTarget);

  firePlayerWeapon(launcherHarness.ctx);

  const rocket = launcherHarness.projectiles.find(
    (projectile) => projectile.explosiveRadius === 124
  );
  assert.ok(rocket, 'plasma launcher should spawn an explosive projectile');

  for (let step = 0; step < 20 && !blastTarget.dying; step++) {
    updateProjectiles(launcherHarness.ctx, 0.05);
  }

  assert.equal(blastTarget.dying, true, 'plasma rocket should explode on impact');
  assert.ok(
    launcherHarness.room.decals.some((decal) => decal.kind === 'scorch'),
    'plasma launcher impact should scorch the floor'
  );
});

test('magazine depletion starts reload and active reload windows grant empowered 1.45x shots', () => {
  const depletionHarness = createCombatHarness();
  depletionHarness.player.x = 300;
  depletionHarness.player.y = 330;
  depletionHarness.player.aimAngle = 0;
  depletionHarness.player.weapons[0].magAmmo = 1;

  firePlayerWeapon(depletionHarness.ctx);

  assert.equal(depletionHarness.player.weapons[0].magAmmo, 0);
  assert.ok(depletionHarness.player.reloadTimer > 0, 'empty magazine should start a reload');
  assert.equal(depletionHarness.player.reloadTimer, WEAPON_CATALOG.pulse.reloadTime);

  const successHarness = createCombatHarness();
  successHarness.player.weapons[0].magAmmo = 2;
  assert.equal(triggerPlayerReloadInput(successHarness.player), 'started');
  successHarness.player.reloadTimer = successHarness.player.reloadDuration * 0.4;
  assert.equal(triggerPlayerReloadInput(successHarness.player), 'active_success');
  assert.equal(successHarness.player.weapons[0].magAmmo, WEAPON_CATALOG.pulse.magSize);
  assert.equal(successHarness.player.weapons[0].empoweredShots, 1);
  assert.equal(successHarness.player.reloadTimer, 0);

  successHarness.player.x = 300;
  successHarness.player.y = 330;
  successHarness.player.aimAngle = 0;
  firePlayerWeapon(successHarness.ctx);

  const empoweredShot = successHarness.projectiles[0];
  assert.ok(empoweredShot);
  assert.equal(empoweredShot.empowered, true);
  assert.equal(empoweredShot.damage, Math.round(WEAPON_CATALOG.pulse.damage * 1.45));
  assert.equal(successHarness.player.weapons[0].empoweredShots, 0);

  const failHarness = createCombatHarness();
  failHarness.player.weapons[0].magAmmo = 2;
  assert.equal(triggerPlayerReloadInput(failHarness.player), 'started');
  failHarness.player.reloadTimer = failHarness.player.reloadDuration * 0.9;
  assert.equal(triggerPlayerReloadInput(failHarness.player), 'active_fail');
  assert.equal(failHarness.player.activeReloadLocked, true);
  assert.equal(triggerPlayerReloadInput(failHarness.player), 'ignored');
});

test('shop_ammo and ammo pickups refill special weapon reserves', () => {
  const shopHarness = createInteractionHarness(['pulse', 'railgun']);
  const shopRailgun = shopHarness.player.weapons[1];
  shopRailgun.ammo = 1;
  shopHarness.player.shards = 20;
  const ammoPedestal = createShopPedestals('test-shop', 0, () => 0.25).find(
    (pedestal) => pedestal.kind === 'shop_ammo'
  );
  assert.ok(ammoPedestal);

  const shardsBefore = shopHarness.player.shards;
  assert.equal(activatePedestal(shopHarness.ctx, ammoPedestal), true);
  assert.equal(shopHarness.player.shards, shardsBefore - ammoPedestal.cost);
  assert.ok(shopRailgun.ammo !== null && shopRailgun.ammo > 1);
  assert.equal(ammoPedestal.collected, true);

  const pickupHarness = createInteractionHarness(['pulse', 'railgun']);
  const pickupRailgun = pickupHarness.player.weapons[1];
  pickupRailgun.ammo = 1;
  pickupHarness.player.x = 300;
  pickupHarness.player.y = 300;
  pickupHarness.room.pickups.push({
    id: 1,
    kind: 'ammo',
    x: 300,
    y: 300,
    vx: 0,
    vy: 0,
    value: 1,
    magnetized: false,
    age: 0,
  });

  updatePickups(pickupHarness.ctx, 0.016);

  assert.equal(pickupHarness.room.pickups.length, 0, 'ammo pickup is consumed on contact');
  assert.ok(pickupRailgun.ammo !== null && pickupRailgun.ammo > 1);
});

test('settings.ts: loadSettings/saveSettings/resetSettings with in-memory mock StorageLike and records max-tracking', () => {
  class MockStorage implements Storage {
    private store = new Map<string, string>();
    get length(): number {
      return this.store.size;
    }
    clear(): void {
      this.store.clear();
    }
    getItem(key: string): string | null {
      return this.store.get(key) ?? null;
    }
    key(index: number): string | null {
      return Array.from(this.store.keys())[index] ?? null;
    }
    removeItem(key: string): void {
      this.store.delete(key);
    }
    setItem(key: string, value: string): void {
      this.store.set(key, value);
    }
  }

  const storage = new MockStorage();

  // Default when empty
  const defaultSt = loadSettings(storage);
  assert.equal(defaultSt.language, DEFAULT_SETTINGS.language);
  assert.equal(defaultSt.muted, false);

  // Corrupted JSON fallback
  storage.setItem(SETTINGS_STORAGE_KEY, 'invalid-json{{{');
  const corruptedSt = loadSettings(storage);
  assert.equal(corruptedSt.masterVolume, DEFAULT_SETTINGS.masterVolume);

  // Range clamping for volumes & invalid presets
  storage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      masterVolume: 2.5,
      sfxVolume: -0.5,
      screenShakeScale: 0.75, // invalid preset fallback
      reticleShape: 'unknown',
      reticleColor: 'invalid',
    })
  );
  const clampedSt = loadSettings(storage);
  assert.equal(clampedSt.masterVolume, 1);
  assert.equal(clampedSt.sfxVolume, 0);
  assert.equal(clampedSt.screenShakeScale, 1); // defaults to 1 or stays default
  assert.equal(clampedSt.reticleShape, 'crosshair');
  assert.equal(clampedSt.reticleColor, 'cyan');

  // Legacy neon_crypt_muted_v1 key fallback when settings key missing
  storage.clear();
  storage.setItem('neon_crypt_muted_v1', 'true');
  const legacySt = loadSettings(storage);
  assert.equal(legacySt.muted, true);

  // saveSettings & resetSettings
  const saved = saveSettings({ ...DEFAULT_SETTINGS, muted: true, masterVolume: 0.4 }, storage);
  assert.equal(saved.muted, true);
  assert.equal(saved.masterVolume, 0.4);

  const resetSt = resetSettings(storage);
  assert.equal(resetSt.muted, DEFAULT_SETTINGS.muted);
  assert.equal(resetSt.masterVolume, DEFAULT_SETTINGS.masterVolume);

  // Player Records max-tracking
  const initialRec = loadPlayerRecords(storage);
  assert.equal(initialRec.bestFloor, 0);

  const r1 = recordRunResult(3, 15, false, storage);
  assert.equal(r1.bestFloor, 1);
  assert.equal(r1.bestRoomsCleared, 3);
  assert.equal(r1.bestEnemiesDefeated, 15);
  assert.equal(r1.victories, 0);

  const r2 = recordRunResult(1, 5, false, storage); // lower stats shouldn't decrease max
  assert.equal(r2.bestFloor, 1);
  assert.equal(r2.bestRoomsCleared, 3);
  assert.equal(r2.bestEnemiesDefeated, 15);

  const r3 = recordRunResult(8, 40, true, storage);
  assert.equal(r3.bestFloor, 2);
  assert.equal(r3.bestRoomsCleared, 8);
  assert.equal(r3.bestEnemiesDefeated, 40);
  assert.equal(r3.victories, 1);
});

test('ProceduralAudio: effective gains, muting, and UI micro-SFX methods', () => {
  const audio = new ProceduralAudio();
  assert.equal(audio.getEffectiveGain(), audio.getMasterVolume() * audio.getSfxVolume());

  audio.setVolumes(0.5, 0.4);
  assert.equal(audio.getMasterVolume(), 0.5);
  assert.equal(audio.getSfxVolume(), 0.4);
  assert.equal(audio.getEffectiveGain(), 0.2);

  audio.setMuted(true);
  assert.equal(audio.isMuted(), true);
  assert.equal(audio.getEffectiveGain(), 0);

  audio.setMuted(false);
  assert.equal(audio.isMuted(), false);
  assert.equal(audio.getEffectiveGain(), 0.2);

  // Execute UI micro-SFX cleanly in Node
  audio.playUiHover();
  audio.playUiClick();
  audio.playSettingsSample();
});

test('FpsTracker: validates dt, thresholds, frame calculations, and reset', () => {
  const tracker = new FpsTracker();
  assert.equal(tracker.recordFrame(0), null);
  assert.equal(tracker.recordFrame(-1), null);
  assert.equal(tracker.recordFrame(NaN), null);

  // Before window threshold, returns null
  assert.equal(tracker.recordFrame(0.016), null);

  tracker.reset();
  let fpsResult: number | null = null;
  for (let i = 0; i < 60; i++) {
    const sample = tracker.recordFrame(1 / 60);
    if (sample !== null) fpsResult = sample;
  }
  assert.equal(typeof fpsResult, 'number');
  assert.ok(fpsResult !== null && fpsResult >= 58 && fpsResult <= 62);

  // Test ~30 FPS accumulation
  tracker.reset();
  fpsResult = null;
  for (let i = 0; i < 30; i++) {
    const sample = tracker.recordFrame(1 / 30);
    if (sample !== null) fpsResult = sample;
  }
  assert.equal(typeof fpsResult, 'number');
  assert.ok(fpsResult !== null && fpsResult >= 28 && fpsResult <= 32);

  tracker.reset();
  // check recordFrame after reset returns null before threshold
  assert.equal(tracker.recordFrame(0.1), null);
});

test('Screen shake & autoReload: combat context variations', () => {
  const shake1 = computeScaledShake(0.8, 0.5);
  const shake2 = computeScaledShake(0.8, 1);
  assert.equal(shake1, 0.5 * shake2);
  assert.equal(computeScaledShake(1, 0), 0);

  const harnessNoAuto = createCombatHarness();
  harnessNoAuto.ctx.autoReload = false;
  harnessNoAuto.player.weapons[0].magAmmo = 0;
  firePlayerWeapon(harnessNoAuto.ctx);
  assert.equal(harnessNoAuto.player.reloadTimer, 0);

  const harnessAuto = createCombatHarness();
  harnessAuto.ctx.autoReload = true;
  harnessAuto.player.weapons[0].magAmmo = 0;
  firePlayerWeapon(harnessAuto.ctx);
  assert.ok(harnessAuto.player.reloadTimer > 0);
});

test('i18n & HUD: distinct strings, catalog resolution, and buildHudSnapshot', () => {
  const esStr = getStrings('es');
  const enStr = getStrings('en');
  assert.notEqual(esStr.title.play, enStr.title.play);
  assert.notEqual(esStr.settings.masterVolume, enStr.settings.masterVolume);
  assert.notEqual(esStr.armory.title, enStr.armory.title);
  assert.notEqual(esStr.pause.resume, enStr.pause.resume);
  assert.notEqual(esStr.end.victoryTitle, enStr.end.victoryTitle);
  assert.notEqual(esStr.hud.dashReady, enStr.hud.dashReady);

  const weaponIds: WeaponId[] = [
    'pulse',
    'scatter_blaster',
    'plasma_smg',
    'railgun',
    'plasma_launcher',
    'ricochet_disc',
    'arc_cannon',
    'sonic_wave',
  ];
  for (const wid of weaponIds) {
    const locEs = getLocalizedWeapon(wid, 'es');
    const locEn = getLocalizedWeapon(wid, 'en');
    assert.ok(locEs.name.length > 0);
    assert.ok(locEn.name.length > 0);
  }

  const upgradeIds: UpgradeId[] = [
    'multishot',
    'ricochet',
    'piercing',
    'homing',
    'heavy',
    'overclock',
    'vitality',
  ];
  for (const uid of upgradeIds) {
    const locEs = getLocalizedUpgrade(uid, 'es');
    const locEn = getLocalizedUpgrade(uid, 'en');
    assert.ok(locEs.name.length > 0);
    assert.ok(locEn.name.length > 0);
  }

  const roomTypes: RoomType[] = ['combat', 'treasure', 'shop', 'boss', 'start'];
  for (const rtype of roomTypes) {
    assert.ok(getLocalizedRoomLabel(rtype, 'es').length > 0);
    assert.ok(getLocalizedRoomLabel(rtype, 'en').length > 0);
  }

  const hudHarness = createCombatHarness();
  const floor = generateDungeonFloor(7);
  const snapshot = buildHudSnapshot({
    phase: 'playing',
    floor,
    currentRoom: hudHarness.room,
    player: hudHarness.player,
    enemies: hudHarness.enemies,
    bossGhostHp: 0,
    doorsLocked: false,
    upgradeStacks: new Map(),
    upgradeChoices: [],
    runStats: hudHarness.ctx.runStats,
    muted: false,
    bannerText: null,
    bannerTone: 'info',
    settings: { ...DEFAULT_SETTINGS, language: 'en' },
    fps: 60,
    records: DEFAULT_RECORDS,
  });
  assert.equal(snapshot.fps, 60);
  assert.equal(snapshot.settings.language, 'en');
  assert.equal(snapshot.hp, hudHarness.player.stats.hp);
  assert.equal(snapshot.weapons[0].name, 'Pulse Carbine');
  assert.ok(esStr.settings.livePreview.length > 0 && enStr.settings.livePreview.length > 0);
  assert.notEqual(esStr.settings.livePreview, enStr.settings.livePreview);
  assert.notEqual(esStr.hud.weaponInventoryLabel, enStr.hud.weaponInventoryLabel);
  assert.notEqual(esStr.hud.empoweredShotsTitle, enStr.hud.empoweredShotsTitle);
  assert.notEqual(esStr.hud.shardsLabel, enStr.hud.shardsLabel);
  assert.notEqual(esStr.hud.activeUpgradesLabel, enStr.hud.activeUpgradesLabel);
  assert.notEqual(esStr.hud.reloadLabel, enStr.hud.reloadLabel);
  assert.equal(snapshot.boss, null);

  const bossSnapshot = buildHudSnapshot({
    phase: 'playing',
    floor,
    currentRoom: hudHarness.room,
    player: hudHarness.player,
    enemies: [createEnemy(99, 'boss', 500, 330)],
    bossGhostHp: 540,
    doorsLocked: true,
    upgradeStacks: new Map(),
    upgradeChoices: [],
    runStats: hudHarness.ctx.runStats,
    muted: false,
    bannerText: null,
    bannerTone: 'info',
    settings: { ...DEFAULT_SETTINGS, language: 'es' },
  });
  assert.equal(bossSnapshot.boss?.name, esStr.hud.bossName);
});

test('common enemies (rusher, shotgunner, orbiter) never seek cover and instead press and flank', () => {
  const commonKinds: EnemyKind[] = ['rusher', 'shotgunner', 'orbiter'];
  const coverCrate = createTestObstacle('cover-crate', 'crate', 480, 290, 56, 56, 60);

  for (const kind of commonKinds) {
    const player = createPlayer();
    player.x = 280;
    player.y = 320;
    const enemy = createEnemy(1, kind, 600, 320);
    enemy.attackCooldown = 4.0;
    const startDist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    const log = createEnemyCallbacks();

    for (let step = 0; step < 30; step++) {
      updateEnemies([enemy], player, [coverCrate], 0.05, log.callbacks);
      assert.notEqual(enemy.aiState, 'cover', `${kind} must never enter cover`);
      assert.equal(enemy.coverTimer, 0, `${kind} coverTimer must stay 0`);
      assert.equal(enemy.coverCooldown, 0, `${kind} coverCooldown must stay 0`);
    }

    const endDist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    assert.ok(endDist < startDist, `${kind} should press toward the player instead of hiding`);
  }

  // Shotgunner and orbiter inside mid-range actively flank laterally while keeping pressure
  const player = createPlayer();
  player.x = 400;
  player.y = 330;
  const shotgunner = createEnemy(2, 'shotgunner', 600, 330);
  shotgunner.attackCooldown = 5.0;
  shotgunner.strafeTimer = 5.0;
  shotgunner.strafeDir = 1;
  const orbiter = createEnemy(3, 'orbiter', 600, 380);
  orbiter.attackCooldown = 5.0;
  orbiter.strafeDir = 1;
  const log = createEnemyCallbacks();

  for (let step = 0; step < 15; step++) {
    updateEnemies([shotgunner, orbiter], player, [], 0.05, log.callbacks);
  }
  assert.equal(shotgunner.aiState, 'flank');
  assert.equal(orbiter.aiState, 'flank');
  assert.ok(Math.abs(shotgunner.y - 330) > 10, 'shotgunner should flank laterally');
  assert.ok(Math.abs(orbiter.y - 380) > 10, 'orbiter should flank laterally');
});

test('difficult enemies (sniper, predictor, hex_caster) use cover max 2s consecutively with pause cooldown', () => {
  const hardKinds: EnemyKind[] = ['sniper', 'predictor', 'hex_caster'];
  const coverCrate = createTestObstacle('hard-cover', 'crate', 500, 292, 56, 56, 80);

  for (const kind of hardKinds) {
    const player = createPlayer();
    player.x = 260;
    player.y = 320;
    const enemy = createEnemy(1, kind, 630, 320);
    enemy.attackCooldown = 8.0;
    const log = createEnemyCallbacks();

    // First frame enters cover
    updateEnemies([enemy], player, [coverCrate], 0.05, log.callbacks);
    assert.equal(enemy.aiState, 'cover', `${kind} should take cover behind crate`);

    let consecutiveCoverTime = 0.05;
    let exitedCover = false;
    for (let step = 0; step < 50; step++) {
      updateEnemies([enemy], player, [coverCrate], 0.05, log.callbacks);
      if (enemy.aiState === 'cover') {
        assert.equal(exitedCover, false, `${kind} must not immediately re-enter cover after exiting`);
        consecutiveCoverTime += 0.05;
      } else {
        exitedCover = true;
        break;
      }
    }

    assert.equal(exitedCover, true, `${kind} must exit cover after max 2s`);
    assert.ok(
      consecutiveCoverTime <= 2.0001,
      `${kind} stayed in cover ${consecutiveCoverTime.toFixed(2)}s (max 2.0s)`
    );
    assert.ok(enemy.coverCooldown > 0, `${kind} must enter cover cooldown pause upon exiting`);

    // During pause window (< 2.2s), enemy must stay out of cover
    for (let step = 0; step < 25; step++) {
      updateEnemies([enemy], player, [coverCrate], 0.05, log.callbacks);
      assert.notEqual(enemy.aiState, 'cover', `${kind} must wait during cover pause`);
    }

    // After pause expires and attackCooldown is still > 0.65, enemy can return to cover
    for (let step = 0; step < 30; step++) {
      updateEnemies([enemy], player, [coverCrate], 0.05, log.callbacks);
      if (enemy.aiState === 'cover') break;
    }
    assert.equal(enemy.aiState, 'cover', `${kind} may return to cover once pause finishes`);
  }
});

test('enemies steer around central obstacles instead of getting stuck head-on', () => {
  const player = createPlayer();
  player.x = 240;
  player.y = 330;
  const centerPillar = createTestObstacle('mid-pillar', 'pillar', 496, 286, 88, 88, 9999);
  const rusher = createEnemy(1, 'rusher', 760, 330);
  const log = createEnemyCallbacks();

  for (let step = 0; step < 60; step++) {
    updateEnemies([rusher], player, [centerPillar], 0.05, log.callbacks);
  }

  assert.ok(rusher.x < 520, `rusher should steer past pillar (x=${rusher.x})`);
  assert.equal(circleIntersectsRect(rusher.x, rusher.y, rusher.radius, centerPillar), false);
});

test('wall-adjacent obstacles, coincident enemies, boss summon, and door corridors resolve cleanly', () => {
  const doors = { north: true, south: false, east: false, west: false };
  const wallCrate = createTestObstacle('wall-crate', 'crate', 210, WORLD.WALL_THICKNESS + 14, 48, 56, 50);

  const playerRes = resolveEntitySlidingCollisions(
    230,
    WORLD.WALL_THICKNESS + 15,
    0,
    -120,
    15,
    [wallCrate],
    doors,
    false
  );
  assert.equal(circleIntersectsRect(playerRes.x, playerRes.y, 15, wallCrate), false);
  assert.ok(playerRes.y >= WORLD.WALL_THICKNESS + 15);

  const player = createPlayer();
  player.x = 540;
  player.y = 400;
  const e1 = createEnemy(1, 'rusher', 400, 300);
  const e2 = createEnemy(2, 'rusher', 400, 300);
  const pinchedEnemy = createEnemy(3, 'rusher', 230, WORLD.WALL_THICKNESS + 16);
  const log = createEnemyCallbacks();

  updateEnemies([e1, e2, pinchedEnemy], player, [wallCrate], 0.016, log.callbacks);
  assert.ok(
    Math.hypot(e1.x - e2.x, e1.y - e2.y) >= e1.radius + e2.radius,
    'coincident enemies must separate cleanly'
  );
  assert.equal(
    circleIntersectsRect(pinchedEnemy.x, pinchedEnemy.y, pinchedEnemy.radius, wallCrate),
    false,
    'enemy pinched near wall crate must not end overlapping obstacle'
  );

  // Boss summon avoids placing rushers inside obstacles
  const boss = createEnemy(10, 'boss', 540, 260);
  boss.bossPattern = 'summon';
  boss.telegraphTimer = 0.01;
  const pillar = createTestObstacle('boss-pillar', 'pillar', 458 - 28, 302 - 28, 56, 56, 9999);
  const spawned: Array<{ x: number; y: number }> = [];
  const bossCallbacks: EnemyUpdateCallbacks = {
    ...log.callbacks,
    spawnMinion: (_kind, x, y) => {
      spawned.push({ x, y });
    },
  };
  updateEnemies([boss], player, [pillar], 0.02, bossCallbacks);
  assert.equal(spawned.length, 2);
  for (const s of spawned) {
    assert.equal(
      circleIntersectsRect(s.x, s.y, 16, pillar),
      false,
      'boss summon minion must spawn clear of obstacles'
    );
  }

  // Door corridor clamp and transition match at doorframe edge
  const edgeX = WORLD.ROOM_WIDTH / 2 + (WORLD.DOOR_WIDTH / 2 - 15 * 0.4 - 1);
  const clamped = clampEntityToRoom(edgeX, WORLD.WALL_THICKNESS - 4, 15, doors, false);
  assert.ok(clamped.y < WORLD.WALL_THICKNESS, 'edge inside door corridor enters doorway');
  assert.equal(checkDoorTransition(edgeX, clamped.y, 15, doors, false), 'north');
});

test('updateProjectiles handles sonic_wave and boss death array mutations without skipping', () => {
  const h = createCombatHarness(['plasma_launcher']);
  const boss = createEnemy(1, 'boss', 450, 330);
  boss.hp = 10;
  h.enemies.push(boss);

  const playerBullet = createTestProjectile(2, true, 120, 120, 100, 0, { damage: 5 });
  const enemyBulletA = createTestProjectile(3, false, 700, 200, -50, 0);
  const enemyBulletB = createTestProjectile(4, false, 750, 200, -50, 0);
  const rocket = createTestProjectile(5, true, 430, 330, 300, 0, {
    damage: 40,
    explosiveRadius: 124,
  });
  h.projectiles.push(enemyBulletA, playerBullet, rocket, enemyBulletB);

  updateProjectiles(h.ctx, 0.05);

  assert.equal(boss.dying, true, 'rocket kills boss inside updateProjectiles');
  assert.equal(h.projectiles.some((p) => !p.fromPlayer), false, 'enemy bullets cleared on boss KO');
  assert.equal(h.projectiles.includes(rocket), false, 'detonated rocket removed cleanly');
  assert.equal(h.projectiles.includes(playerBullet), true, 'unrelated player bullet preserved');
});

test('computeViewportTransform fits entire arena inside narrow/short resized windows and FpsTracker ignores spikes', () => {
  const sizes: ReadonlyArray<[number, number]> = [
    [1280, 720],
    [960, 540],
    [640, 360],
    [400, 300],
    [320, 480],
  ];

  for (const [w, h] of sizes) {
    const vp = computeViewportTransform(w, h);
    assert.ok(vp.scale > 0, `${w}x${h} scale must be positive`);
    assert.ok(vp.offsetX >= -0.01, `${w}x${h} left edge must fit`);
    assert.ok(vp.offsetX + WORLD.ROOM_WIDTH * vp.scale <= w + 0.01, `${w}x${h} right edge must fit`);
    assert.ok(vp.offsetY >= -0.01, `${w}x${h} top edge must fit`);
    assert.ok(vp.offsetY + WORLD.ROOM_HEIGHT * vp.scale <= h + 0.01, `${w}x${h} bottom edge must fit`);
  }

  const tracker = new FpsTracker();
  for (let i = 0; i < 60; i++) tracker.recordFrame(1 / 60);
  const steady = tracker.recordFrame(1 / 60);
  assert.ok(steady !== null && steady >= 58);
  assert.equal(tracker.recordFrame(12.0), steady, 'tab-resume spike must not drop FPS to 0');
});

