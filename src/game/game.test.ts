import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SettingsModal } from '../components/SettingsModal';
import { ProceduralAudio } from './audio';
import { advanceFpsBudget, GameEngine } from './engine';
import { InputController } from './input';
import { buildGitHubIssueUrl, getAppVersion, isDesktopApp } from './issueReport';
import {
  isStandaloneDisplayMode,
  shouldRegisterServiceWorker,
  shouldShowInstallButton,
} from './pwa';
import {
  computeStickVector,
  isTouchDeviceEnvironment,
  projectTouchAimToWorld,
  shouldAutoFireFromStick,
} from './touch';
import {
  canCheckForUpdates,
  canInstallUpdate,
  clampUpdateProgress,
  createInitialUpdateState,
  DEFAULT_APP_VERSION,
  formatAppVersion,
  resolveUpdaterPresentation,
  resolveUpdaterUnavailableReason,
  sanitizeUpdateErrorMessage,
  sanitizeUpdateSnapshot,
  shouldApplyUpdateSnapshot,
  shouldShowDesktopUpdater,
  UpdateStateSnapshot,
} from './updater';
import {
  CombatContext,
  damageEnemy,
  damagePlayer,
  detonateExplosion,
  destroyObstacle,
  firePlayerWeapon,
  updateProjectiles,
  useOffhandRelic,
} from './combat';
import {
  AEGIS_BARRIER_DURATION,
  EMP_STUN_DURATION,
  getOffhandRelicCost,
  getOffhandReviveHp,
  HEALING_POTION_AMOUNT,
  OFFHAND_RELIC_CATALOG,
  OFFHAND_RELIC_IDS,
  rollOffhandRelicId,
  TOTEM_CLEAR_RADIUS,
  TOTEM_INVULN_DURATION,
} from './offhand';
import { getLightQualityConfig, LightBuffer } from './lighting';
import {
  ACHIEVEMENT_IDS,
  ACHIEVEMENTS_STORAGE_KEY,
  loadUnlockedAchievements,
  syncAchievementsFromRecords,
  unlockAchievement,
} from './achievements';
import {
  ALL_MUSIC_TRACK_IDS,
  getMusicTrackMeta,
  midiToHz,
  selectTrackForContext,
} from './music';
import {
  clearPowerFxCaches,
  computeShieldGlowIntensity,
  getProjectileLightMeta,
} from './powerFx';
import {
  clearRetroFxCaches,
  computeChromaticShift,
  computeLightPulse,
  computePolychromeHue,
  computePopBounceScale,
  computeTextTilt,
  getBiomeRetroPalette,
} from './retroFx';
import {
  ALL_SPRITE_BOSS_IDS,
  ALL_SPRITE_ENEMY_KINDS,
  ALL_SPRITE_RELIC_IDS,
  ALL_SPRITE_WEAPON_IDS,
  clearSpriteCache,
  getAllSpriteKeys,
  getAnimationFrameIndex,
  getSpriteCacheSize,
  getSpriteFrameAsset,
  getSpriteSpec,
  PLAYER_SPRITE_FRAME_COUNT,
  shouldFlipSpriteX,
} from './sprites';
import { getBiomeTilesetSpec, getRoomWallLights, getThemeForFloor } from './tilesets';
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
  BESTIARY_ENTRIES,
  createBestiaryPreviewEntity,
  createEnemy,
  createPlayer,
  EnemyUpdateCallbacks,
  findClearMinionSpot,
  ParticlePool,
  PlayerUpdateCallbacks,
  triggerPlayerReloadInput,
  updateEnemies,
  updatePlayer,
} from './entities';
import { buildHudSnapshot } from './hud';
import {
  activatePedestal,
  checkRoomCleared,
  InteractionContext,
  updateCombatZones,
  updateRoomInteractions,
  updateFloorExitPortal,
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
import { GameHud } from '../components/GameHud';
import {
  applyUpgradeToStats,
  createBasePlayerStats,
  getActiveSynergies,
  getAvailableUpgradeIds,
  MAX_PLAYER_HP,
  rollUpgradeChoices,
  SYNERGY_IDS,
  UPGRADE_CATALOG,
} from './upgrades';
import {
  WEAPON_CATALOG,
  LOOTABLE_WEAPON_IDS,
  MAX_WEAPON_LEVEL,
  createWeaponInstance,
  getWeaponScaledStats,
  getWeaponUpgradeCost,
  rollLootableWeaponId,
} from './weapons';
import {
  MAX_ACTIVE_EXPLOSIONS,
  createExplosion,
  getExplosionLightMeta,
  pushExplosion,
  updateExplosions,
} from './explosions';
import {
  MAX_SAVED_RUN_SLOTS,
  SAVE_STORAGE_KEY,
  createDefaultSaveFile,
  deleteSavedRunSlot,
  formatPlayTime,
  getSavedRunSummaries,
  loadSaveFile,
  markTutorialCompleted,
  resetSaveFileCache,
  sanitizeSaveFile,
  upsertSavedRunSlot,
  type SavedRunSlot,
} from './saveFile';
import {
  COSMETICS_STORAGE_KEY,
  MONSTER_SKINS,
  PLAYER_SKINS,
  awardMetaCoins,
  buyMetaPerk,
  buyOrEquipMonsterSkin,
  buyOrEquipPlayerSkin,
  createDefaultCosmetics,
  loadCosmetics,
  sanitizeCosmetics,
  saveCosmetics,
} from './cosmetics';
import {
  DEFAULT_KEYBINDS,
  DEFAULT_SETTINGS,
  DEFAULT_RECORDS,
  FpsTracker,
  getDefaultVisualQuality,
  loadSettings,
  saveSettings,
  resetSettings,
  loadPlayerRecords,
  rebindKeyAction,
  recordRunResult,
  RECORDS_STORAGE_KEY,
  sanitizeKeyBinds,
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
  COLORS,
  CombatZoneEffect,
  CombatZoneKind,
  Direction,
  EliteModifier,
  EnemyEntity,
  EnemyKind,
  FloorHazard,
  FloorNumber,
  HudSnapshot,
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
    equipOffhandRelic: () => {},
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

test('procedural 9x9 dungeon invariants hold across 25 random seeds and all 5 floors', () => {
  const dirs: Direction[] = ['north', 'south', 'east', 'west'];
  const floorNumbers: FloorNumber[] = [1, 2, 3, 4, 5];
  assert.ok(COMBAT_LAYOUTS.length >= 12, 'At least twelve hand-authored combat layouts');

  for (let seed = 1001; seed <= 1025; seed++) {
    for (const floorNumber of floorNumbers) {
      const floor = generateDungeonFloor(seed, floorNumber);
      const expectedTheme =
        floorNumber === 1
          ? 'crypt'
          : floorNumber === 2
            ? 'reactor'
            : floorNumber === 3
              ? 'void'
              : floorNumber === 4
                ? 'foundry'
                : 'cryo';
      assert.equal(floor.gridSize, 9, `Seed ${seed} floor ${floorNumber}: expected 9x9 grid`);
      assert.equal(floor.floorNumber, floorNumber);
      assert.equal(floor.theme, expectedTheme);
      const minRooms = floorNumber >= 3 ? 11 : 16;
      const maxRooms = floorNumber >= 3 ? 14 : 20;
      assert.ok(
        floor.totalRooms >= minRooms && floor.totalRooms <= maxRooms,
        `Seed ${seed} floor ${floorNumber}: expected ${minRooms}-${maxRooms} rooms, got ${floor.totalRooms}`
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
          assert.ok(kinds.has('shop_relic'), 'Shop must offer offhand relic');
          assert.ok(kinds.has('shop_reroll'), 'Shop must offer reroll terminal');
          for (const p of room.pedestals) {
            assert.ok(p.cost > 0, 'All shop pedestals must cost shards');
          }
        }
        if (room.type === 'combat' || room.type === 'challenge') {
          combatCount++;
          assert.ok(room.spawns.length >= 2, 'Combat/challenge room must have enemies');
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
      const minCombatRooms = floorNumber >= 3 ? 6 : 11;
      assert.ok(
        combatCount >= minCombatRooms,
        `Seed ${seed} floor ${floorNumber}: expected at least ${minCombatRooms} combat rooms, got ${combatCount}`
      );

      const bossRoom = floor.rooms.get(floor.bossKey)!;
      assert.equal(bossRoom.distance, maxDist, 'Boss room must be at maximum BFS distance from start');

      for (const room of floor.rooms.values()) {
        if (room.type !== 'combat' && room.type !== 'challenge') continue;
        for (const dir of dirs) {
          const neighbor = getNeighborRoom(floor, room, dir);
          if (neighbor && (neighbor.type === 'combat' || neighbor.type === 'challenge')) {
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
  assert.equal(snapshot.totalFloors, WORLD.TOTAL_FLOORS);
  assert.equal(snapshot.floorTheme, 'void');
  assert.equal(snapshot.minimapExpanded, true);
});

test('getLocalizedFloor covers floors 1-5 in ES and EN and minimap i18n keys exist', () => {
  const floorNumbers: FloorNumber[] = [1, 2, 3, 4, 5];
  const expectedEsNames = ['Cripta', 'Reactor', 'Vacío', 'Fundición', 'Cámara Cero'];
  const expectedEnNames = ['Crypt', 'Reactor', 'Void', 'Foundry', 'Zero Chamber'];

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

test('offhand relic catalog supports weighted rolling, floor pricing, and infinite pulse weapon', () => {
  assert.equal(WEAPON_CATALOG.pulse.maxAmmo, null);
  assert.equal(Object.keys(WEAPON_CATALOG).length, 5);
  assert.equal(OFFHAND_RELIC_IDS.length, 4);
  for (const id of OFFHAND_RELIC_IDS) {
    assert.ok(getOffhandRelicCost(id, 2) > getOffhandRelicCost(id, 1));
    assert.ok(getOffhandRelicCost(id, 3) > getOffhandRelicCost(id, 2));
    assert.notEqual(rollOffhandRelicId(id, () => 0.42, 2), id);
  }
  assert.ok(
    OFFHAND_RELIC_CATALOG.immortality_totem.baseCost > OFFHAND_RELIC_CATALOG.emp_pulse.baseCost &&
      OFFHAND_RELIC_CATALOG.immortality_totem.weight < OFFHAND_RELIC_CATALOG.healing_potion.weight,
    'immortality_totem must be the rarest and most expensive relic'
  );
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
    equipOffhandRelic: () => {},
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
  const prevRelic = shopRoom.pedestals.find((p) => p.kind === 'shop_relic')?.relicId;
  assert.equal(activatePedestal(interactionCtx, rerollPed), true);
  const nextRelic = shopRoom.pedestals.find((p) => p.kind === 'shop_relic')?.relicId;
  assert.notEqual(nextRelic, prevRelic, 'Shop reroll should roll a different offhand relic');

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

test('Pulse Carbine fires cleanly with infinite reserve and scales with multishot', () => {
  const harness = createCombatHarness(['pulse']);
  harness.player.x = 300;
  harness.player.y = 330;
  harness.player.aimAngle = 0;
  firePlayerWeapon(harness.ctx);
  assert.equal(harness.player.weapons[0].ammo, null);
  assert.equal(harness.player.weapons[0].magAmmo, WEAPON_CATALOG.pulse.magSize - 1);
  assert.equal(harness.projectiles.length, 1);
  harness.player.stats.projectileCount = 3;
  harness.player.fireCooldown = 0;
  firePlayerWeapon(harness.ctx);
  assert.equal(harness.projectiles.length, 4);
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

test('shop_relic and relic pickups equip offhand relics cleanly', () => {
  let equipped: string | null = null;
  const shopHarness = createInteractionHarness(['pulse']);
  shopHarness.ctx.equipOffhandRelic = (id) => {
    equipped = id;
    shopHarness.player.offhandRelic = id;
  };
  shopHarness.player.shards = 60;
  const relicPed = createShopPedestals('test-shop', 0, () => 0.25).find(
    (pedestal) => pedestal.kind === 'shop_relic'
  );
  assert.ok(relicPed && relicPed.relicId);
  const shardsBefore = shopHarness.player.shards;
  assert.equal(activatePedestal(shopHarness.ctx, relicPed), true);
  assert.equal(shopHarness.player.shards, shardsBefore - relicPed.cost);
  assert.equal(equipped, relicPed.relicId);
  assert.equal(relicPed.collected, true);

  const pickupHarness = createInteractionHarness(['pulse']);
  pickupHarness.ctx.equipOffhandRelic = (id) => {
    pickupHarness.player.offhandRelic = id;
  };
  pickupHarness.player.x = 300;
  pickupHarness.player.y = 300;
  pickupHarness.room.pickups.push({
    id: 1,
    kind: 'relic',
    relicId: 'aegis_core',
    x: 300,
    y: 300,
    vx: 0,
    vy: 0,
    value: 1,
    magnetized: false,
    age: 0,
  });
  updatePickups(pickupHarness.ctx, 0.016);
  assert.equal(pickupHarness.room.pickups.length, 0);
  assert.equal(pickupHarness.player.offhandRelic, 'aegis_core');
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
  assert.equal(r3.bestFloor, WORLD.TOTAL_FLOORS);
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

  const weaponIds: WeaponId[] = ['pulse'];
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

test('updateProjectiles handles explosive blasts and boss death array mutations without skipping', () => {
  const h = createCombatHarness();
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

test('Floor 1 protection: enemy stats, Warden, room generation, shop costs, and upgrades match main', () => {
  const expectedFloor1Enemies: ReadonlyArray<[EnemyKind, number, number, number]> = [
    ['rusher', 42, 155, 16],
    ['sniper', 48, 105, 17],
    ['shotgunner', 68, 122, 19],
    ['orbiter', 120, 68, 23],
    ['shieldbearer', 78, 112, 20],
    ['predictor', 56, 126, 18],
    ['hex_caster', 96, 84, 22],
  ];

  for (const [kind, hp, speed, radius] of expectedFloor1Enemies) {
    const enemy = createEnemy(1, kind, 200, 200, 1);
    assert.equal(enemy.maxHp, hp, `${kind} Floor 1 maxHp must match main`);
    assert.equal(enemy.hp, hp, `${kind} Floor 1 hp must match main`);
    assert.equal(enemy.speed, speed, `${kind} Floor 1 speed must match main`);
    assert.equal(enemy.radius, radius, `${kind} Floor 1 radius must match main`);
    assert.equal(enemy.eliteModifier, undefined);
  }

  const warden = createEnemy(2, 'boss', 540, 330, 1);
  assert.equal(warden.bossId, 'warden');
  assert.equal(warden.maxHp, 540);
  assert.equal(warden.speed, 110);
  assert.equal(warden.radius, 44);
  assert.equal(warden.attackCooldown, 1.1);
  assert.equal(warden.telegraphDuration, 0.72);
  assert.equal(warden.deathDuration, 0.75);
  assert.equal(warden.bossInvulnTimer, undefined);

  const floor1 = generateDungeonFloor(202607, 1);
  assert.equal(floor1.floorNumber, 1);
  assert.equal(floor1.theme, 'crypt');
  const disallowedOnF1 = new Set<EnemyKind>([
    'chispa',
    'artillero',
    'blindado',
    'sombra',
    'devorador',
    'eco',
  ]);
  for (const room of floor1.rooms.values()) {
    for (const spawn of room.spawns) {
      assert.equal(disallowedOnF1.has(spawn.kind), false, 'Floor 1 must not spawn Floor 2/3 enemies');
      assert.equal(spawn.eliteModifier, undefined, 'Floor 1 must not spawn Floor 2/3 elites');
    }
  }

  let rngSeed = 123456;
  const detRng = () => {
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };
  const shopF1 = createShopPedestals('shop-f1', 0, detRng, undefined, undefined, 1);
  assert.equal(shopF1.length, 5, 'Floor 1 shop offers heal, shield, upgrade, relic, and reroll');
  assert.ok(shopF1.some((p) => p.kind === 'shop_relic'), 'Shop must include offhand relic pedestal');
  const f1NonRelicCosts = shopF1
    .filter((p) => p.kind !== 'shop_relic')
    .map((p) => p.cost)
    .sort((a, b) => a - b);
  assert.deepEqual(f1NonRelicCosts, [8, 10, 14, 18]);

  // Floor 1 upgrades apply full non-diminished value even when stacked multiple times
  let stats = createBasePlayerStats();
  stats = applyUpgradeToStats(stats, 'multishot', 0, 1);
  stats = applyUpgradeToStats(stats, 'multishot', 1, 1);
  assert.equal(stats.projectileCount, 3);
  stats = applyUpgradeToStats(stats, 'heavy', 0, 1);
  stats = applyUpgradeToStats(stats, 'heavy', 1, 1);
  assert.ok(stats.projectileDamage > 24);
});

test('Phase 2.5 scaling: diminishing returns from Floor 2+, enemy HP x1.8/x2.8, TTK targets, shop & healing', () => {
  const base = createBasePlayerStats();
  const stack0 = applyUpgradeToStats(base, 'heavy', 0, 2);
  const stack1 = applyUpgradeToStats(stack0, 'heavy', 1, 2);
  const stack2 = applyUpgradeToStats(stack1, 'heavy', 2, 2);

  const gain1 = stack1.projectileDamage - stack0.projectileDamage;
  const gain2 = stack2.projectileDamage - stack1.projectileDamage;
  assert.ok(stack1.projectileDamage > stack0.projectileDamage, 'repeat copy still increases power');
  assert.ok(gain1 > 0 && gain2 > 0 && gain2 < gain1 * 0.65, 'each repeat renders ~50% marginal gain');

  const f1Multishot2 = applyUpgradeToStats(
    applyUpgradeToStats(base, 'multishot', 0, 1),
    'multishot',
    1,
    1
  );
  const f2Multishot2 = applyUpgradeToStats(f1Multishot2, 'multishot', 2, 2);
  assert.ok(f2Multishot2.projectileCount >= f1Multishot2.projectileCount, 'never removes existing projectiles');

  // Verify increased Floor 2–5 progressive HP scaling while Floor 1 stays untouched
  const f1Rusher = createEnemy(1, 'rusher', 0, 0, 1);
  const f2Rusher = createEnemy(2, 'rusher', 0, 0, 2);
  const f3Rusher = createEnemy(3, 'rusher', 0, 0, 3);
  assert.equal(f2Rusher.maxHp, Math.round(f1Rusher.maxHp * 2.15));
  assert.equal(f3Rusher.maxHp, Math.round(f1Rusher.maxHp * 3.45));

  // Verify measurable TTK target: Floor 2 = 1.5x..2.0x and Floor 3 = 2.0x..2.5x vs Floor 1 typical
  const computeSustainedDps = (seq: Array<[UpgradeId, FloorNumber]>): number => {
    let s = createBasePlayerStats();
    const m = new Map<UpgradeId, number>();
    for (const [uid, fl] of seq) {
      const prev = m.get(uid) ?? 0;
      s = applyUpgradeToStats(s, uid, prev, fl);
      m.set(uid, prev + 1);
    }
    const def = WEAPON_CATALOG.pulse;
    const dmgScale = s.projectileDamage / 16;
    const dmgPerBullet = Math.round(def.damage * dmgScale);
    const effProj = s.projectileCount + (s.extraProjectileChance ?? 0);
    const homingFactor = effProj <= 1.1 ? 1 : s.homingStrength > 0 ? 0.95 : 0.78;
    const magTime = def.magSize / s.fireRate;
    return (dmgPerBullet * effProj * homingFactor * def.magSize) / (magTime + def.reloadTime);
  };

  const f1TypDps = computeSustainedDps([['overclock', 1]]);
  const f1TypHp =
    (createEnemy(10, 'rusher', 0, 0, 1).maxHp +
      createEnemy(11, 'sniper', 0, 0, 1).maxHp +
      createEnemy(12, 'shotgunner', 0, 0, 1).maxHp) /
    3;
  const f1TypTtk = f1TypHp / f1TypDps;

  const f2AvgHp =
    (createEnemy(20, 'chispa', 0, 0, 2).maxHp +
      createEnemy(21, 'artillero', 0, 0, 2).maxHp +
      createEnemy(22, 'blindado', 0, 0, 2).maxHp) /
    3;
  const f2TypDps = computeSustainedDps([
    ['multishot', 1],
    ['heavy', 1],
    ['overclock', 1],
    ['multishot', 2],
    ['overclock', 2],
    ['homing', 2],
  ]);
  const f2Ratio = (f2AvgHp / f2TypDps) / f1TypTtk;
  assert.ok(f2Ratio >= 1.7 && f2Ratio <= 2.45, `Expected F2 TTK ratio 1.7..2.45, got ${f2Ratio.toFixed(2)}`);

  const f3AvgHp =
    (['chispa', 'artillero', 'blindado', 'sombra', 'devorador', 'eco'] as EnemyKind[]).reduce(
      (sum, k, i) => sum + createEnemy(30 + i, k, 0, 0, 3).maxHp,
      0
    ) / 6;
  const f3TypDps = computeSustainedDps([
    ['multishot', 1],
    ['heavy', 1],
    ['overclock', 1],
    ['multishot', 2],
    ['heavy', 2],
    ['overclock', 2],
    ['piercing', 3],
    ['homing', 3],
  ]);
  const f3Ratio = (f3AvgHp / f3TypDps) / f1TypTtk;
  assert.ok(f3Ratio >= 2.3 && f3Ratio <= 3.15, `Expected F3 TTK ratio 2.3..3.15, got ${f3Ratio.toFixed(2)}`);

  // Higher shop costs in Floors 2 and 3
  const shopF2 = createShopPedestals('shop-f2', 0, () => 0.1, undefined, undefined, 2);
  const shopF3 = createShopPedestals('shop-f3', 0, () => 0.1, undefined, undefined, 3);
  assert.ok(Math.min(...shopF2.map((p) => p.cost)) > 9);
  assert.ok(Math.min(...shopF3.map((p) => p.cost)) > Math.min(...shopF2.map((p) => p.cost)));

  // Lower free healing from urns in Floors 2 & 3 vs Floor 1
  const countUrnHearts = (fl: FloorNumber): number => {
    let hearts = 0;
    for (let i = 0; i < 400; i++) {
      const h = createCombatHarness();
      h.ctx.floorNumber = fl;
      h.player.stats.hp = 2;
      h.room.obstacles.push(createTestObstacle(`urn-${i}`, 'urn', 300, 300, 30, 30, 1));
      destroyObstacle(h.ctx, 0, []);
      hearts += h.room.pickups.filter((p) => p.kind === 'half_heart').length;
    }
    return hearts;
  };
  const f1Hearts = countUrnHearts(1);
  const f3Hearts = countUrnHearts(3);
  assert.ok(f3Hearts < f1Hearts, `Expected fewer free hearts on Floor 3 (${f3Hearts}) than Floor 1 (${f1Hearts})`);
});

test('Phase 2.5 enemies & elites: pools, distinct behaviors, Blindado shield, Sombra blink, Devorador vortex, Eco split', () => {
  // Check pools across multiple seeds: elites appear & Floor 1 commons are scarce/absent
  let eliteCount = 0;
  const f3SawForbidden = new Set<EnemyKind>(['rusher', 'sniper', 'shotgunner']);
  const f3SeenNew = new Set<EnemyKind>();
  const f2SeenNew = new Set<EnemyKind>();
  for (let seed = 100; seed < 115; seed++) {
    const fl2 = generateDungeonFloor(seed, 2);
    for (const room of fl2.rooms.values()) {
      for (const s of room.spawns) {
        if (s.kind === 'chispa' || s.kind === 'artillero' || s.kind === 'blindado') {
          f2SeenNew.add(s.kind);
        }
        assert.equal(f3SawForbidden.has(s.kind), false, 'Floor 2 must exclude Floor 1 basic commons');
        if (s.eliteModifier) eliteCount++;
      }
    }
    const fl3 = generateDungeonFloor(seed + 50, 3);
    for (const room of fl3.rooms.values()) {
      for (const s of room.spawns) {
        if (
          s.kind === 'sombra' ||
          s.kind === 'devorador' ||
          s.kind === 'eco' ||
          s.kind === 'chispa' ||
          s.kind === 'artillero' ||
          s.kind === 'blindado'
        ) {
          f3SeenNew.add(s.kind);
        }
        assert.equal(f3SawForbidden.has(s.kind), false, 'Floor 3 must exclude Floor 1 commons');
        if (s.eliteModifier) eliteCount++;
      }
    }
  }
  assert.equal(f2SeenNew.size, 3, 'All 3 Floor 2 enemies should appear across seeded floors');
  assert.equal(f3SeenNew.size, 6, 'All 6 Floor 2+3 enemies should appear on Floor 3');
  assert.ok(eliteCount > 0, 'Occasional elites should spawn across Floors 2 and 3');

  // Exercise AI behaviors
  const h = createCombatHarness();
  const zones: CombatZoneEffect[] = [];
  h.room.combatZones = zones;
  h.player.x = 260;
  h.player.y = 330;

  const baseCallbacks: EnemyUpdateCallbacks = {
    spawnProjectile: (p) => h.projectiles.push({ ...p, id: h.ctx.nextId(), hitIds: null }),
    spawnMinion: (kind, x, y, opts) => {
      h.enemies.push(createEnemy(h.ctx.nextId(), kind, x, y, 3, undefined, opts));
    },
    spawnCombatZone: (z) => zones.push(z),
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossChargeImpact: () => {},
    particles: h.ctx.particles,
    floorNumber: 3,
  };

  // Chispa drops electric trail + fires after telegraph
  const chispa = createEnemy(1, 'chispa', 520, 330, 2);
  chispa.stateTimer = 0;
  chispa.attackCooldown = 0.05;
  for (let s = 0; s < 20; s++) updateEnemies([chispa], h.player, [], 0.05, baseCallbacks);
  assert.ok(zones.some((z) => z.kind === 'electric_trail'), 'Chispa leaves electric trail');

  // Artillero launches mortar strike zone
  const artillero = createEnemy(2, 'artillero', 640, 330, 2);
  artillero.attackCooldown = 0.02;
  for (let s = 0; s < 16; s++) updateEnemies([artillero], h.player, [], 0.05, baseCallbacks);
  assert.ok(zones.some((z) => z.kind === 'mortar_strike'), 'Artillero marks mortar strike zone');

  // Blindado blocks frontal shot, takes rear bonus
  const blindado = createEnemy(3, 'blindado', 520, 330, 2);
  blindado.aimAngle = Math.PI; // facing left toward player at x=260
  const hpBeforeFront = blindado.hp;
  h.projectiles.push(createTestProjectile(50, true, 490, 330, 300, 0, { damage: 20 }));
  updateProjectiles(h.ctx, 0.05);
  assert.equal(blindado.hp, hpBeforeFront, 'Blindado frontal shield must block frontal hit');

  blindado.aimAngle = Math.PI;
  const hpBeforeRear = blindado.hp;
  h.projectiles.push(createTestProjectile(51, true, 565, 330, -300, 0, { damage: 20 }));
  h.enemies.push(blindado);
  updateProjectiles(h.ctx, 0.06);
  assert.equal(blindado.hp, hpBeforeRear - 25, 'Blindado rear hit deals 1.25x bonus damage');

  // Sombra teleports after telegraph
  const sombra = createEnemy(4, 'sombra', 620, 330, 3);
  sombra.attackCooldown = 0.01;
  updateEnemies([sombra], h.player, [], 0.05, baseCallbacks);
  assert.ok(sombra.telegraphTargetX !== undefined, 'Sombra sets blink telegraph target');
  const targetX = sombra.telegraphTargetX!;
  let teleportedX: number | null = null;
  for (let s = 0; s < 20; s++) {
    updateEnemies([sombra], h.player, [], 0.05, baseCallbacks);
    if (sombra.telegraphTargetX === undefined && teleportedX === null) {
      teleportedX = sombra.x;
    }
  }
  assert.ok(
    teleportedX !== null && Math.abs(teleportedX - targetX) < 12,
    'Sombra teleports to marked location after warning'
  );

  // Devorador spawns vortex_pull & Eco splits on kill
  const devorador = createEnemy(5, 'devorador', 440, 330, 3);
  devorador.attackCooldown = 0.01;
  for (let s = 0; s < 18; s++) updateEnemies([devorador], h.player, [], 0.05, baseCallbacks);
  assert.ok(zones.some((z) => z.kind === 'vortex_pull'), 'Devorador channels vortex_pull zone');

  const ecoHarness = createCombatHarness();
  ecoHarness.ctx.spawnMinion = (kind, x, y, opts) => {
    ecoHarness.enemies.push(createEnemy(ecoHarness.ctx.nextId(), kind, x, y, 3, undefined, opts));
  };
  const eco = createEnemy(6, 'eco', 500, 330, 3);
  ecoHarness.enemies.push(eco);
  damageEnemy(ecoHarness.ctx, eco, 999, 1, 0);
  const splitKids = ecoHarness.enemies.filter((en) => en.kind === 'eco' && en.isEchoSplit);
  assert.equal(splitKids.length, 2, 'Primary Eco must split into 2 mini echoes on death');
  assert.equal(splitKids[0].splitRemaining, 0, 'Split echoes must not split infinitely');

  // Verify elite modifiers (swift, armored, explosive) apply visible stat / death zone effects
  const eliteMods: readonly EliteModifier[] = ['swift', 'armored', 'explosive'];
  for (const mod of eliteMods) {
    const baseEnemy = createEnemy(60, 'chispa', 200, 200, 2);
    const eliteEnemy = createEnemy(61, 'chispa', 200, 200, 2, mod);
    assert.equal(eliteEnemy.eliteModifier, mod);
    assert.ok(eliteEnemy.maxHp > baseEnemy.maxHp, `${mod} elite scales HP`);
    if (mod === 'swift') assert.ok(eliteEnemy.speed > baseEnemy.speed);
  }
  const expZones: CombatZoneEffect[] = [];
  const expHarness = createCombatHarness();
  expHarness.ctx.spawnCombatZone = (z) => expZones.push(z);
  const expElite = createEnemy(62, 'chispa', 400, 330, 2, 'explosive');
  expHarness.enemies.push(expElite);
  damageEnemy(expHarness.ctx, expElite, 9999, 1, 0);
  assert.ok(expZones.some((z) => z.kind === 'explosive_elite'), 'Explosive elite leaves warning blast zone on death');
});

test('Phase 2.5 bosses: Ibera Lord and Nameless enforce rebalanced multi-phase dodgeable mechanics', () => {
  const simulateBoss = (floor: FloorNumber, dmgPerTick: number): {
    elapsed: number;
    maxPhaseReached: number;
    sawWaterWave: boolean;
    sawGapSafetyWorks: boolean;
    sawVoidShrink: boolean;
    sawClones: boolean;
    sawPortalRift: boolean;
  } => {
    const h = createCombatHarness();
    const zones: CombatZoneEffect[] = [];
    h.room.combatZones = zones;
    h.ctx.floorNumber = floor;
    h.player.x = 220;
    h.player.y = 330;

    const boss = createEnemy(1, 'boss', 720, 330, floor);
    h.enemies.push(boss);

    const callbacks: EnemyUpdateCallbacks = {
      spawnProjectile: (p) => h.projectiles.push({ ...p, id: h.ctx.nextId(), hitIds: null }),
      spawnMinion: (kind, x, y, opts) => {
        if (h.enemies.length < 8) {
          h.enemies.push(createEnemy(h.ctx.nextId(), kind, x, y, floor, undefined, opts));
        }
      },
      spawnCombatZone: (z) => zones.push(z),
      onSniperTelegraph: () => {},
      onBossPhaseTwo: () => {},
      onBossPhaseChange: () => {},
      onBossChargeImpact: () => {},
      particles: h.ctx.particles,
      floorNumber: floor,
    };

    const interCtx: InteractionContext = {
      state: { floorSeed: 1, floorNumber: floor, combatRoomsClearedCount: 0, shopFeedbackCooldown: 0, interactPressed: false },
      room: h.room,
      player: h.player,
      enemies: h.enemies,
      particles: h.ctx.particles,
      audio: h.ctx.audio,
      runStats: h.ctx.runStats,
      openUpgradeModal: () => {},
      equipOffhandRelic: () => {},
      applyNamedUpgrade: () => {},
      spawnFloatingText: () => {},
      showBanner: () => {},
      emitHud: () => {},
    };

    let elapsed = 0;
    let maxPhaseReached = 1;
    let sawWaterWave = false;
    let sawGapSafetyWorks = false;
    let sawVoidShrink = false;
    let sawClones = false;
    let sawPortalRift = false;
    const dt = 0.05;

    while (!boss.dying && elapsed < 120) {
      updateEnemies(h.enemies, h.player, [], dt, callbacks);

      for (const z of zones) {
        if (z.kind === 'water_wave') {
          sawWaterWave = true;
          if (!sawGapSafetyWorks && z.armDelay <= 0 && z.gapCenters && z.gapCenters.length > 0) {
            let hitInGap = false;
            h.player.x = z.orientation === 'vertical' ? z.x + 12 : z.gapCenters[0];
            h.player.y = z.orientation === 'vertical' ? z.gapCenters[0] : z.y + 12;
            updateCombatZones(interCtx, () => { hitInGap = true; }, () => {}, 0.01);
            if (!hitInGap) sawGapSafetyWorks = true;
            h.player.x = 220;
            h.player.y = 330;
          }
        }
        if (z.kind === 'void_shrink') sawVoidShrink = true;
        if (z.kind === 'boss_portal_rift') sawPortalRift = true;
      }
      if ((boss.bossClones?.length ?? 0) > 0) sawClones = true;
      maxPhaseReached = Math.max(maxPhaseReached, boss.bossPhase ?? 1);

      damageEnemy(h.ctx, boss, dmgPerTick, 1, 0);
      for (let i = zones.length - 1; i >= 0; i--) {
        zones[i].timer -= dt;
        if (zones[i].armDelay > 0) zones[i].armDelay -= dt;
        if (zones[i].timer <= 0) zones.splice(i, 1);
      }
      elapsed += dt;
    }

    return { elapsed, maxPhaseReached, sawWaterWave, sawGapSafetyWorks, sawVoidShrink, sawClones, sawPortalRift };
  };

  const iberaBurst = simulateBoss(2, 600);
  assert.equal(iberaBurst.maxPhaseReached, 3, 'Ibera Lord must reach Phase 3');
  assert.ok(iberaBurst.elapsed >= 6.5 && iberaBurst.elapsed < 12, `Ibera Lord anti-burst duration 6.5..12s (got ${iberaBurst.elapsed.toFixed(1)}s)`);
  const iberaPatterns = simulateBoss(2, 4);
  assert.ok(iberaPatterns.sawWaterWave && iberaPatterns.sawGapSafetyWorks, 'Ibera Lord water waves must have safe dodge gaps');

  const namelessBurst = simulateBoss(3, 600);
  assert.equal(namelessBurst.maxPhaseReached, 4, 'Nameless must reach Phase 4');
  assert.ok(namelessBurst.elapsed >= 8.0 && namelessBurst.elapsed < 15, `Nameless anti-burst duration 8.0..15s (got ${namelessBurst.elapsed.toFixed(1)}s)`);
  const namelessPatterns = simulateBoss(3, 5);
  assert.ok(namelessPatterns.sawClones, 'Nameless must spawn false clones');
  assert.ok(namelessPatterns.sawVoidShrink, 'Nameless must spawn shrinking void arena zones');
  assert.ok(namelessPatterns.sawPortalRift, 'Nameless must open portal rifts');
});

test('Phase 2.5 floor portal & records: [F] portal activation, Floor 3 victory rule, and legacy record preservation', () => {
  const h = createCombatHarness();
  h.room.floorExitPortal = {
    x: 540,
    y: 330,
    radius: 30,
    targetFloor: 2,
    active: false,
    spawnDelay: 0.75,
    pulse: 0,
  };

  const state = {
    floorSeed: 1,
    floorNumber: 1 as FloorNumber,
    combatRoomsClearedCount: 0,
    shopFeedbackCooldown: 0,
    interactPressed: false,
  };
  const interCtx: InteractionContext = {
    state,
    room: h.room,
    player: h.player,
    enemies: h.enemies,
    particles: h.ctx.particles,
    audio: h.ctx.audio,
    runStats: h.ctx.runStats,
    openUpgradeModal: () => {},
    equipOffhandRelic: () => {},
    applyNamedUpgrade: () => {},
    spawnFloatingText: () => {},
    showBanner: () => {},
    emitHud: () => {},
  };

  let descendedFloor: FloorNumber | null = null;
  updateFloorExitPortal(interCtx, 0.4, (f) => {
    descendedFloor = f;
  });
  assert.equal(h.room.floorExitPortal.active, false, 'Portal waits spawnDelay after reward drop');

  updateFloorExitPortal(interCtx, 0.5, (f) => {
    descendedFloor = f;
  });
  assert.equal(h.room.floorExitPortal.active, true, 'Portal activates after reward beat');

  // Far away + pressing F must NOT trigger descent
  h.player.x = 120;
  h.player.y = 120;
  state.interactPressed = true;
  assert.equal(
    updateFloorExitPortal(interCtx, 0.05, (f) => {
      descendedFloor = f;
    }),
    false
  );

  // Near portal + pressing F triggers descent cleanly
  h.player.x = 540;
  h.player.y = 330;
  state.interactPressed = true;
  assert.equal(
    updateFloorExitPortal(interCtx, 0.05, (f) => {
      descendedFloor = f;
    }),
    true
  );
  assert.equal(descendedFloor, 2);

  // Records & victory rules + legacy preservation
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  // Seed legacy pre-Phase-2.5 saved record
  mockStorage.setItem(
    'neon_crypt_records_v1',
    JSON.stringify({ bestFloor: 2, bestRoomsCleared: 14, bestEnemiesDefeated: 95, victories: 1 })
  );
  const loadedLegacy = loadPlayerRecords(mockStorage);
  assert.equal(loadedLegacy.bestFloor, 2);
  assert.equal(loadedLegacy.bestRoomsCleared, 14);
  assert.equal(loadedLegacy.victories, 1);
  assert.equal(loadedLegacy.completed, false);

  // Defeating Floor 2 or Floor 3 does not count as victory or completion when TOTAL_FLOORS === 4
  const afterF2 = recordRunResult(10, 60, true, mockStorage, 2);
  assert.equal(afterF2.victories, 1, 'Floor 2 win must not count as run victory');
  assert.equal(afterF2.completed, false);

  const afterF3Win = recordRunResult(18, 130, true, mockStorage, 3);
  assert.equal(afterF3Win.bestFloor, 3);
  assert.equal(afterF3Win.victories, 1, 'Floor 3 win must open Floor 4 portal, not run victory');
  assert.equal(afterF3Win.completed, false);

  // Reaching Floor 4 and winning does not count as victory or completion when TOTAL_FLOORS === 5
  const afterF4Win = recordRunResult(25, 190, true, mockStorage, 4);
  assert.equal(afterF4Win.bestFloor, 4);
  assert.equal(afterF4Win.victories, 1, 'Floor 4 win must open Floor 5 portal, not run victory');
  assert.equal(afterF4Win.completed, false);

  // Reaching Floor 5 and losing updates bestFloor to 5 without marking completed
  const afterF5Loss = recordRunResult(28, 220, false, mockStorage, 5);
  assert.equal(afterF5Loss.bestFloor, 5);
  assert.equal(afterF5Loss.victories, 1);
  assert.equal(afterF5Loss.completed, false);

  // Completing Floor 5 (defeating Cryo-Seraph) increments victory & sets completed
  const afterF5Win = recordRunResult(32, 260, true, mockStorage, 5);
  assert.equal(afterF5Win.bestFloor, 5);
  assert.equal(afterF5Win.completedFloors, 5);
  assert.equal(afterF5Win.victories, 2);
  assert.equal(afterF5Win.completed, true);
});

test('Phase 2.5 audit regression: Nameless contracts arena on exact phase change without stacking void_shrink, and Eco splits clear pillars', () => {
  const h = createCombatHarness(['pulse']);
  h.player.x = 220;
  h.player.y = 330;
  const centerPillar = createTestObstacle('p-center', 'pillar', 520, 295, 56, 56, 999);
  h.room.obstacles.push(centerPillar);

  const boss = createEnemy(1, 'boss', 760, 330, 3);
  h.enemies.push(boss);

  const zones: CombatZoneEffect[] = [];
  h.room.combatZones = zones;
  let minionIdSeq = 200;

  const callbacks: EnemyUpdateCallbacks = {
    particles: h.ctx.particles,
    floorNumber: 3,
    spawnProjectile: (spec) => {
      h.projectiles.push({ ...spec, id: minionIdSeq++, hitIds: null });
    },
    spawnMinion: (kind, x, y, opts) => {
      h.enemies.push(createEnemy(minionIdSeq++, kind, x, y, 3, undefined, opts));
    },
    spawnCombatZone: (z) => {
      zones.push(z);
    },
    clearCombatZonesByKind: (kind: CombatZoneKind) => {
      for (let i = zones.length - 1; i >= 0; i--) {
        if (zones[i].kind === kind) zones.splice(i, 1);
      }
    },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {},
    onBossHazardPulse: () => {},
  };

  let prevPhase = boss.bossPhase ?? 1;
  const phaseShrinkSnapshots = new Map<number, { count: number; band: number }>();
  const dt = 0.05;
  let elapsed = 0;

  while (!boss.dying && elapsed < 120) {
    updateEnemies(h.enemies, h.player, h.room.obstacles, dt, callbacks);
    const curPhase = boss.bossPhase ?? 1;
    if (curPhase !== prevPhase) {
      const shrinkZones = zones.filter((z) => z.kind === 'void_shrink');
      const topStripBand = shrinkZones[0]?.h ?? 0;
      phaseShrinkSnapshots.set(curPhase, {
        count: shrinkZones.length,
        band: topStripBand,
      });
      prevPhase = curPhase;
    }

    for (const z of zones) {
      if (z.kind === 'boss_portal_rift') {
        assert.equal(
          circleIntersectsRect(z.x, z.y, boss.radius + 4, centerPillar),
          false,
          'Nameless portal rift must clear central pillar by boss radius + 4'
        );
      }
    }

    damageEnemy(h.ctx, boss, 600, 1, 0);
    for (let i = zones.length - 1; i >= 0; i--) {
      zones[i].timer -= dt;
      if (zones[i].armDelay > 0) zones[i].armDelay -= dt;
      if (zones[i].timer <= 0) zones.splice(i, 1);
    }
    elapsed += dt;
  }

  assert.deepEqual(phaseShrinkSnapshots.get(2), { count: 4, band: 66 });
  assert.deepEqual(phaseShrinkSnapshots.get(3), { count: 4, band: 96 });
  assert.deepEqual(phaseShrinkSnapshots.get(4), { count: 4, band: 124 });

  // Eco dying adjacent to a pillar must place splits cleanly outside obstacles
  const ecoRoomPillar = createTestObstacle('eco-pillar', 'pillar', 400, 290, 80, 80, 999);
  const ecoHarness = createCombatHarness(['pulse']);
  ecoHarness.ctx.spawnMinion = (kind, x, y, opts) => {
    ecoHarness.enemies.push(createEnemy(ecoHarness.ctx.nextId(), kind, x, y, 3, undefined, opts));
  };
  ecoHarness.room.obstacles.push(ecoRoomPillar);
  const eco = createEnemy(50, 'eco', 404, 330, 3);
  ecoHarness.enemies.push(eco);
  const fallbackSpot = findClearMinionSpot(440, 330, 13, [ecoRoomPillar]);
  assert.equal(
    circleIntersectsRect(fallbackSpot.x, fallbackSpot.y, 17, ecoRoomPillar),
    false,
    'findClearMinionSpot fallback must resolve clear of solid pillars'
  );
  damageEnemy(ecoHarness.ctx, eco, eco.hp + 20, 1, 0);
  const splits = ecoHarness.enemies.filter((m) => m.isEchoSplit);
  assert.equal(splits.length, 2, 'Eco death must spawn 2 mini-echo splits');
  for (const s of splits) {
    assert.equal(
      circleIntersectsRect(s.x, s.y, s.radius, ecoRoomPillar),
      false,
      'Eco split must not spawn inside a pillar'
    );
  }
});

test('Phase 2.5 audit regression: Pulse Carbine hits bossClones, respects blindado shield, and stun cancels telegraphs safely', () => {
  const h = createCombatHarness(['pulse']);
  h.player.x = 200;
  h.player.y = 330;
  h.player.aimAngle = 0;

  const boss = createEnemy(1, 'boss', 860, 330, 3);
  boss.bossClones = [
    { id: 901, x: 420, y: 330, radius: 34, hp: 100, maxHp: 100, angle: 0, attackCooldown: 1, life: 8, hitFlash: 0 },
  ];
  h.enemies.push(boss);

  firePlayerWeapon(h.ctx);
  for (let i = 0; i < 20 && boss.bossClones[0].hp === 100; i++) {
    updateProjectiles(h.ctx, 0.05);
  }
  assert.ok(boss.bossClones[0].hp < 100, 'Pulse shots must damage Nameless false clones');

  const blindado = createEnemy(2, 'blindado', 360, 330, 2);
  blindado.aimAngle = Math.PI;
  const startHp = blindado.hp;
  h.enemies.length = 0;
  h.projectiles.length = 0;
  h.enemies.push(blindado);
  h.player.fireCooldown = 0;
  firePlayerWeapon(h.ctx);
  for (let i = 0; i < 15; i++) updateProjectiles(h.ctx, 0.05);
  assert.equal(blindado.hp, startHp, 'Frontal hit must be blocked by Blindado shield');

  blindado.aimAngle = 0;
  h.player.fireCooldown = 0;
  h.projectiles.length = 0;
  firePlayerWeapon(h.ctx);
  for (let i = 0; i < 15 && blindado.hp === startHp; i++) updateProjectiles(h.ctx, 0.05);
  assert.ok(blindado.hp < startHp, 'Rear flank hit must damage Blindado');

  const stunH = createCombatHarness(['pulse']);
  stunH.player.x = 200;
  stunH.player.y = 330;
  const devorador = createEnemy(20, 'devorador', 440, 330, 3);
  devorador.telegraphTimer = 0.55;
  devorador.vortexTimer = 0.7;
  devorador.stunTimer = 0.4;
  stunH.enemies.push(devorador);
  const activeZones: CombatZoneEffect[] = [
    {
      id: 'vp-1',
      kind: 'vortex_pull',
      x: 240,
      y: 330,
      radius: 170,
      timer: 1,
      maxTimer: 1,
      armDelay: 0.1,
      damage: 0,
      color: '#a855f7',
      hitPlayerCooldown: 0,
    },
  ];
  const clearedKinds: CombatZoneKind[] = [];
  updateEnemies(stunH.enemies, stunH.player, stunH.room.obstacles, 0.05, {
    particles: stunH.ctx.particles,
    floorNumber: 3,
    spawnProjectile: () => {},
    spawnMinion: () => {},
    clearCombatZonesByKind: (kind) => {
      clearedKinds.push(kind);
      for (let i = activeZones.length - 1; i >= 0; i--) {
        if (activeZones[i].kind === kind) activeZones.splice(i, 1);
      }
    },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossChargeImpact: () => {},
    onBossHazardPulse: () => {},
  });
  assert.equal(devorador.telegraphTimer, 0);
  assert.equal(devorador.vortexTimer, 0);
  assert.ok(clearedKinds.includes('vortex_pull'));
});

test('Phase 2.5 audit regression: GameEngine clears boss-hz-* traps, guards pendingEndPhase races, blocks teleport during transitions, and isolates dev records', () => {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;

  const mockWindow = {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    localStorage: mockStorage,
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  };
  const mockDocument = {
    hidden: false,
    body: { dataset: {} as Record<string, string> },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  Object.defineProperty(globalThis, 'window', { value: mockWindow, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'document', { value: mockDocument, configurable: true, writable: true });

  const mockCanvas = {
    width: 1280,
    height: 720,
    style: {},
    parentElement: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    getContext: () => ({
      setTransform: () => {},
    }),
  } as unknown as HTMLCanvasElement;

  class TestableGameEngine extends GameEngine {
    protected override isDevEnvironment(): boolean {
      return true;
    }

    public triggerBossKilled(): void {
      this.combatCtx.onBossKilled();
    }

    public triggerPlayerKilled(): void {
      this.combatCtx.onPlayerKilled();
    }

    public getCurrentRoom(): RoomData {
      return this.currentRoom;
    }

    public getFloorRooms(): Map<string, RoomData> {
      return this.floor.rooms;
    }

    public getCombatCtx(): CombatContext {
      return this.combatCtx;
    }

    public getInteractionCtx(): InteractionContext {
      return this.interactionCtx;
    }

    public getPendingEnd(): 'gameover' | 'victory' | null {
      return this.pendingEndPhase;
    }

    public startTransition(targetFloor: FloorNumber): void {
      this.beginFloorTransition(targetFloor);
    }

    public resetPendingEndForTest(): void {
      this.pendingEndPhase = null;
      this.floorTransitionState = null;
    }
  }

  let latestHud: HudSnapshot | null = null;
  const engine = new TestableGameEngine(mockCanvas, (snap) => {
    latestHud = snap;
  });

  try {
    // 1) Dev Floor 2 run isolates localStorage records & cleans boss-hz-* traps on boss kill
    engine.startDevFloorRun(2, 4242);
    const bossRoom = Array.from(engine.getFloorRooms().values()).find((r) => r.type === 'boss')!;
    const roomHaz = engine.getCurrentRoom();
    roomHaz.hazards.push(
      {
        id: 'boss-hz-99',
        kind: 'spikes',
        x: 300,
        y: 300,
        w: 58,
        h: 58,
        phase: 'active',
        timer: 1,
        idleDuration: 2,
        warningDuration: 0.8,
        activeDuration: 1,
        hitEnemyIds: [],
        playerHitCooldown: 0,
      },
      {
        id: 'room-spikes-1',
        kind: 'spikes',
        x: 500,
        y: 300,
        w: 58,
        h: 58,
        phase: 'idle',
        timer: 1,
        idleDuration: 2,
        warningDuration: 0.8,
        activeDuration: 1,
        hitEnemyIds: [],
        playerHitCooldown: 0,
      }
    );

    engine.triggerBossKilled();
    assert.equal(
      roomHaz.hazards.some((h) => h.id.startsWith('boss-hz-')),
      false,
      'Boss death must remove boss-hz-* hazards'
    );
    assert.equal(
      roomHaz.hazards.some((h) => h.id === 'room-spikes-1'),
      true,
      'Static room hazards must remain after boss death'
    );

    // Prepare a visited/cleared target room for teleport checks
    bossRoom.visited = true;
    bossRoom.cleared = true;
    engine.startTransition(3);
    assert.equal(
      engine.teleportToRoom(bossRoom.key),
      false,
      'teleportToRoom must stay blocked during floorTransitionState'
    );

    // 2) Dev run death must NOT write persistent records to storage
    engine.resetPendingEndForTest();
    engine.triggerPlayerKilled();
    assert.equal(store.get(RECORDS_STORAGE_KEY), undefined, 'Dev runs must not persist records to localStorage');

    // 3) Simultaneous end-phase race guard: once player is killed, boss kill & portal interaction are ignored
    engine.triggerBossKilled();
    assert.equal(engine.getPendingEnd(), 'gameover', 'onBossKilled must not overwrite pending gameover');

    // 4) Floor 3 & Floor 4 kills open portals; Floor 5 dev win stays isolated AND guards races
    engine.startDevFloorRun(3, 5151);
    engine.triggerBossKilled();
    assert.equal(engine.getPendingEnd(), null, 'Floor 3 Nameless kill must open portal to Floor 4');
    assert.equal(engine.getCurrentRoom().floorExitPortal?.targetFloor, 4);

    engine.startDevFloorRun(4, 5252);
    engine.triggerBossKilled();
    assert.equal(engine.getPendingEnd(), null, 'Floor 4 Crucible kill must open portal to Floor 5');
    assert.equal(engine.getCurrentRoom().floorExitPortal?.targetFloor, 5);

    engine.startDevFloorRun(5, 5353);
    const f5Boss = createEnemy(77, 'boss', 540, 330, 5);
    engine.getCurrentRoom().floorExitPortal = {
      x: 540,
      y: 330,
      radius: 30,
      targetFloor: 5,
      active: true,
      spawnDelay: 0,
      pulse: 0,
    };
    engine.triggerBossKilled();
    assert.equal(engine.getPendingEnd(), 'victory');
    assert.equal(store.get(RECORDS_STORAGE_KEY), undefined, 'Dev Floor 5 victory must not persist records');

    const prevHp = f5Boss.hp;
    damageEnemy(engine.getCombatCtx(), f5Boss, 100, 1, 0);
    assert.equal(f5Boss.hp, prevHp, 'damageEnemy must return immediately when pendingEndPhase is set');

    engine.getInteractionCtx().state.interactPressed = true;
    assert.equal(
      updateFloorExitPortal(engine.getInteractionCtx(), 0.05, () => {}),
      false,
      'updateFloorExitPortal must return false when isEndPending is true'
    );

    engine.triggerPlayerKilled();
    assert.equal(engine.getPendingEnd(), 'victory', 'onPlayerKilled must not overwrite pending victory');

    // 5) Real non-dev startNewRun DOES write records on death and allows teleport when no transition is active
    engine.startNewRun(6161);
    const adjCleared = Array.from(engine.getFloorRooms().values()).find((r) => r.key !== engine.getCurrentRoom().key)!;
    adjCleared.visited = true;
    adjCleared.cleared = true;
    assert.equal(engine.teleportToRoom(adjCleared.key), true, 'teleportToRoom works when idle & doors unlocked');
    engine.triggerPlayerKilled();
    assert.ok(store.get(RECORDS_STORAGE_KEY), 'Standard non-dev run death must persist records');
    assert.ok(latestHud !== null);
  } finally {
    engine.destroy();
    Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'document', { value: prevDocument, configurable: true, writable: true });
  }
});

test('Phase 3 settings migration, audio uiGain separation, ParticlePool scaling, and Bestiary catalog integrity', () => {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  // Legacy pre-Phase-3 settings payload migrates safely preserving prior preferences
  mockStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      language: 'en',
      masterVolume: 0.7,
      sfxVolume: 0.5,
      muted: false,
      showFps: true,
      screenShakeScale: 0.5,
    })
  );

  const migrated = loadSettings(mockStorage);
  assert.equal(migrated.language, 'en');
  assert.equal(migrated.masterVolume, 0.7);
  assert.equal(migrated.sfxVolume, 0.5);
  assert.equal(migrated.showFps, true);
  assert.equal(migrated.uiVolume, DEFAULT_SETTINGS.uiVolume);
  assert.equal(migrated.particleIntensity, 'high');
  assert.equal(migrated.brightness, 1);
  assert.equal(migrated.fpsLimit, 0);
  assert.equal(migrated.resolution, 'auto');
  assert.equal(migrated.fullscreen, false);
  assert.deepEqual(migrated.keybinds, DEFAULT_KEYBINDS);

  // Persist custom Phase 3 settings with clamping and reset cleanly to defaults
  const saved = saveSettings(
    {
      ...migrated,
      uiVolume: 0.25,
      brightness: 1.8, // clamped to 1.3
      fpsLimit: 60,
      particleIntensity: 'low',
      resolution: '1600x900',
      fullscreen: true,
    },
    mockStorage
  );
  assert.equal(saved.brightness, 1.3);
  const reloaded = loadSettings(mockStorage);
  assert.equal(reloaded.uiVolume, 0.25);
  assert.equal(reloaded.brightness, 1.3);
  assert.equal(reloaded.fpsLimit, 60);
  assert.equal(reloaded.particleIntensity, 'low');
  assert.equal(reloaded.resolution, '1600x900');
  assert.equal(reloaded.fullscreen, true);

  const reset = resetSettings(mockStorage);
  assert.deepEqual(reset, DEFAULT_SETTINGS);

  // Audio uiGain separates UI volume from combat SFX gain
  const audio = new ProceduralAudio();
  audio.setMuted(false);
  audio.setVolumes(0.8, 0.5, 0.2);
  assert.ok(Math.abs(audio.getEffectiveGain() - 0.4) < 1e-6);
  assert.ok(Math.abs(audio.getEffectiveUiGain() - 0.16) < 1e-6);
  audio.setVolumes(0.8, 0.9, 0.2);
  assert.ok(Math.abs(audio.getEffectiveUiGain() - 0.16) < 1e-6, 'SFX volume change must not affect UI gain');

  // ParticlePool density scaling (0%, 50%, 100%)
  const pool = new ParticlePool(120);
  pool.setIntensityScale(0);
  pool.burst(100, 100, '#38bdf8', 20, 40, 80);
  assert.equal(pool.items.filter((p) => p.active).length, 0, '0% particle intensity emits 0 particles');

  pool.clear();
  pool.setIntensityScale(0.5);
  pool.burst(100, 100, '#38bdf8', 20, 40, 80);
  assert.equal(pool.items.filter((p) => p.active).length, 10, '50% particle intensity emits half count');

  pool.clear();
  for (let i = 0; i < 10; i++) {
    pool.spawn(100, 100, 10, 10, '#38bdf8', 4, 0.5);
  }
  assert.equal(pool.items.filter((p) => p.active).length, 5, '50% single spawn emits half count');

  pool.clear();
  pool.setIntensityScale(1);
  pool.burst(100, 100, '#38bdf8', 20, 40, 80);
  assert.equal(pool.items.filter((p) => p.active).length, 20, '100% particle intensity emits full count');

  // Bestiary catalog derives directly from live enemies & bosses (all 19 common + 5 bosses)
  assert.equal(BESTIARY_ENTRIES.length, 24);
  for (const entry of BESTIARY_ENTRIES) {
    const sample = createBestiaryPreviewEntity(entry.kind, entry.bossId);
    assert.equal(sample.maxHp, entry.hp, `${entry.key} HP must match factory maxHp`);
    assert.equal(sample.bossInvulnTimer ?? 0, 0, 'Preview boss should render without shield mask');
    assert.ok(entry.damage >= 1);
  }
});

test('Phase 3 keybind rebinding, reserved key blocking, collision swaps, InputController binding, FPS throttling, and Issue/Desktop helpers', () => {
  // Reserved keys Escape, F3, F11 cannot be bound
  for (const reserved of ['Escape', 'F3', 'F11']) {
    const blocked = rebindKeyAction(DEFAULT_KEYBINDS, 'interact', reserved);
    assert.equal(blocked.ok, false);
    if (!blocked.ok) {
      assert.equal(blocked.reason, 'reserved');
    }
  }

  // Rebinding to free key succeeds cleanly
  const reboundFree = rebindKeyAction(DEFAULT_KEYBINDS, 'interact', 'KeyG');
  assert.equal(reboundFree.ok, true);
  if (reboundFree.ok) {
    assert.equal(reboundFree.keybinds.interact, 'KeyG');
    assert.equal(reboundFree.swappedWith, undefined);

    // Rebinding another action onto an already bound key swaps without duplicates
    const swapped = rebindKeyAction(reboundFree.keybinds, 'reload', 'KeyG');
    assert.equal(swapped.ok, true);
    if (swapped.ok) {
      assert.equal(swapped.keybinds.reload, 'KeyG');
      assert.equal(swapped.keybinds.interact, 'KeyR');
      assert.equal(swapped.swappedWith, 'interact');
      assert.equal(new Set(Object.values(swapped.keybinds)).size, Object.keys(DEFAULT_KEYBINDS).length);
    }
  }

  // sanitizeKeyBinds strips reserved/duplicate values cleanly
  const sanitized = sanitizeKeyBinds({ interact: 'Escape', reload: 'KeyW', dash: 'KeyW' });
  assert.equal(sanitized.interact, DEFAULT_KEYBINDS.interact);
  assert.equal(new Set(Object.values(sanitized)).size, Object.keys(DEFAULT_KEYBINDS).length);

  // InputController live rebind + FPS throttling without dropping short click or dash inputs
  const winListeners = new Map<string, Array<(e: unknown) => void>>();
  const docListeners = new Map<string, Array<(e: unknown) => void>>();
  const canvasListeners = new Map<string, Array<(e: unknown) => void>>();

  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;

  Object.defineProperty(globalThis, 'window', {
    value: {
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      addEventListener: (ev: string, fn: (e: unknown) => void) => {
        const list = winListeners.get(ev) ?? [];
        list.push(fn);
        winListeners.set(ev, list);
      },
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: {
      hidden: false,
      addEventListener: (ev: string, fn: (e: unknown) => void) => {
        const list = docListeners.get(ev) ?? [];
        list.push(fn);
        docListeners.set(ev, list);
      },
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });

  const mockCanvas = {
    parentElement: null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    addEventListener: (ev: string, fn: (e: unknown) => void) => {
      const list = canvasListeners.get(ev) ?? [];
      list.push(fn);
      canvasListeners.set(ev, list);
    },
    removeEventListener: () => {},
  } as unknown as HTMLCanvasElement;

  let interactCount = 0;
  let fpsToggles = 0;
  let pauseToggles = 0;

  try {
    const controller = new InputController(mockCanvas, {
      getPhase: () => 'playing',
      onUnlockAudio: () => {},
      onStartRun: () => {},
      onSelectUpgradeIndex: () => {},
      onToggleMute: () => {},
      onTogglePause: () => { pauseToggles++; },
      onUseOffhand: () => {},
      onReload: () => {},
      onInteract: () => { interactCount++; },
      onDashBuffer: () => {},
      onResumeFocus: () => {},
      onResizeCanvas: () => {},
      onToggleFps: () => { fpsToggles++; },
    });

    const rebound = rebindKeyAction(DEFAULT_KEYBINDS, 'interact', 'KeyG');
    assert.equal(rebound.ok, true);
    if (rebound.ok) {
      const nextBinds = rebindKeyAction(rebound.keybinds, 'moveUp', 'KeyI');
      if (nextBinds.ok) controller.setKeybinds(nextBinds.keybinds);
    }

    const fireKeyDown = (code: string) => {
      for (const fn of winListeners.get('keydown') ?? []) {
        fn({ code, repeat: false, ctrlKey: false, metaKey: false, preventDefault: () => {} });
      }
    };

    fireKeyDown('KeyF'); // old key no longer interacts
    assert.equal(interactCount, 0);
    fireKeyDown('KeyG'); // new bound key interacts
    assert.equal(interactCount, 1);

    fireKeyDown('KeyI'); // new moveUp
    assert.equal(controller.getMoveVector().y, -1);

    fireKeyDown('F3');
    assert.equal(fpsToggles, 1, 'F3 global shortcut stays functional after rebinds');
    fireKeyDown('Escape');
    assert.equal(pauseToggles, 1, 'Escape always toggles pause even after rebinds');

    // Quick mousedown -> mouseup while frame is skipped stays buffered until next simulation step
    for (const fn of canvasListeners.get('mousedown') ?? []) {
      fn({ button: 0, clientX: 640, clientY: 360 });
    }
    for (const fn of winListeners.get('mouseup') ?? []) {
      fn({ button: 0 });
    }
    assert.equal(controller.mouseDown, false);
    assert.equal(controller.consumeFireBuffered(), true, 'Click buffered across skipped FPS frames must not be lost');
    assert.equal(controller.consumeFireBuffered(), false);

    // Non-auto resolution scales viewport & keeps pointer world projection exact
    controller.setResolution('1920x1080');
    assert.equal(controller.viewport.width, 1920);
    assert.equal(controller.viewport.height, 1080);
    const vp = controller.viewport;
    const roomCenterCssX = ((vp.offsetX + WORLD.ROOM_WIDTH * 0.5 * vp.scale) / vp.width) * 1280;
    const roomCenterCssY = ((vp.offsetY + WORLD.ROOM_HEIGHT * 0.5 * vp.scale) / vp.height) * 720;
    for (const fn of winListeners.get('mousemove') ?? []) {
      fn({ clientX: roomCenterCssX, clientY: roomCenterCssY });
    }
    assert.ok(Math.abs(controller.mouseWorldX - WORLD.ROOM_WIDTH * 0.5) < 1e-3);
    assert.ok(Math.abs(controller.mouseWorldY - WORLD.ROOM_HEIGHT * 0.5) < 1e-3);
  } finally {
    Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'document', { value: prevDocument, configurable: true, writable: true });
  }

  // FPS budget pacing
  const t1 = advanceFpsBudget(0, 0.016, 30, 0);
  assert.equal(t1.shouldStep, false, '30 FPS limiter skips 16ms tick');
  const t2 = advanceFpsBudget(t1.nextAccumulated, 0.0175, 30, t1.nextUnstepped);
  assert.equal(t2.shouldStep, true, '30 FPS limiter steps at >= ~33.3ms');
  assert.ok(t2.stepDt <= WORLD.MAX_DT && Math.abs(t2.stepDt - 0.0335) < 1e-6);
  const tJitter60 = advanceFpsBudget(0, 0.0158, 60, 0);
  assert.equal(tJitter60.shouldStep, true, '60 FPS limiter tolerates slight RAF frame jitter');
  const tUnlimited = advanceFpsBudget(0, 0.004, 0, 0);
  assert.equal(tUnlimited.shouldStep, true);

  // Issue URL builder & desktop Quit visibility check
  assert.equal(isDesktopApp(undefined), false);
  assert.equal(isDesktopApp({ neonCryptDesktop: undefined }), false);
  assert.equal(isDesktopApp({ neonCryptDesktop: { isDesktop: true } }), true);

  const issueUrl = buildGitHubIssueUrl({
    category: 'controls',
    summary: 'Custom keybind test',
    steps: '1. Open Settings\n2. Rebind dash',
    appVersion: '2.1.0',
    environmentLabel: 'Desktop (linux/x64, Electron 45.7.0)',
    resolution: '1600x900',
    viewportSize: '1600x900',
    language: 'en',
    fpsLimit: 60,
    particleIntensity: 'medium',
  });
  const parsed = new URL(issueUrl);
  assert.equal(`${parsed.origin}${parsed.pathname}`, 'https://github.com/alvaromartinzabala-ing/Neon-Crypt/issues/new');
  assert.equal(parsed.searchParams.get('labels'), 'ui');
  assert.match(parsed.searchParams.get('title') ?? '', /Custom keybind test/);
  assert.match(parsed.searchParams.get('body') ?? '', /2\.1\.0/);
  assert.match(parsed.searchParams.get('body') ?? '', /1600x900/);
  assert.match(parsed.searchParams.get('body') ?? '', /FPS Limit:\*\* 60/);
});

test('Phase 3 audit regression: FPS simulation clock stays drift-free, expanded reserved keys block cleanly, and handleResize updates aim + blocks editable/modifier shortcuts', () => {
  // 1) Decoupled FPS budget maintains zero simulation drift under 59Hz & 144Hz at 30/60 FPS caps
  const simulateFpsClock = (monitorHz: number, fpsLimit: 30 | 60, totalSeconds: number) => {
    const wallStep = 1 / monitorHz;
    const frames = Math.round(totalSeconds * monitorHz);
    let phaseAccum = 0;
    let unstepped = 0;
    let simTotal = 0;
    let steppedCount = 0;
    for (let i = 0; i < frames; i++) {
      const b = advanceFpsBudget(phaseAccum, wallStep, fpsLimit, unstepped);
      phaseAccum = b.nextAccumulated;
      unstepped = b.nextUnstepped;
      if (b.shouldStep) {
        steppedCount++;
        simTotal += b.stepDt;
      }
    }
    simTotal += unstepped;
    return { realTotal: frames * wallStep, simTotal, steppedCount };
  };

  const cap60At59Hz = simulateFpsClock(59, 60, 5);
  assert.ok(
    Math.abs(cap60At59Hz.simTotal - cap60At59Hz.realTotal) < 1e-6,
    `60 FPS cap at 59 Hz must not speed up physics (${cap60At59Hz.simTotal} vs ${cap60At59Hz.realTotal})`
  );

  const cap30At144Hz = simulateFpsClock(144, 30, 5);
  assert.ok(
    Math.abs(cap30At144Hz.simTotal - cap30At144Hz.realTotal) < 1e-6,
    `30 FPS cap at 144 Hz must match real clock (${cap30At144Hz.simTotal} vs ${cap30At144Hz.realTotal})`
  );
  assert.ok(
    cap30At144Hz.steppedCount >= 140 && cap30At144Hz.steppedCount <= 165,
    `Expected ~150 steps in 5s at 30 FPS (got ${cap30At144Hz.steppedCount})`
  );

  // 2) Expanded reserved keys blocked across rebind & sanitization
  const blockedSystemKeys = [
    'Tab',
    'F1',
    'F2',
    'F3',
    'F4',
    'F11',
    'F12',
    'MetaLeft',
    'CapsLock',
    'ContextMenu',
  ];
  for (const key of blockedSystemKeys) {
    const res = rebindKeyAction(DEFAULT_KEYBINDS, 'interact', key);
    assert.equal(res.ok, false, `${key} must be rejected as reserved`);
    if (!res.ok) assert.equal(res.reason, 'reserved');
  }
  const unsanitized = sanitizeKeyBinds({
    interact: 'Tab',
    dash: 'F4',
    reload: 'MetaLeft',
    pause: 'CapsLock',
    mute: 'ContextMenu',
  });
  assert.equal(unsanitized.interact, DEFAULT_KEYBINDS.interact);
  assert.equal(unsanitized.dash, DEFAULT_KEYBINDS.dash);
  assert.equal(unsanitized.reload, DEFAULT_KEYBINDS.reload);
  assert.equal(unsanitized.pause, DEFAULT_KEYBINDS.pause);
  assert.equal(unsanitized.mute, DEFAULT_KEYBINDS.mute);

  // 3) InputController recalculates mouseWorldX/Y on handleResize and ignores editable targets & modifier chords
  const winListeners = new Map<string, Array<(e: unknown) => void>>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;

  Object.defineProperty(globalThis, 'window', {
    value: {
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 2,
      addEventListener: (ev: string, fn: (e: unknown) => void) => {
        const list = winListeners.get(ev) ?? [];
        list.push(fn);
        winListeners.set(ev, list);
      },
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: {
      hidden: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    configurable: true,
    writable: true,
  });

  let canvasLogicalW = 0;
  let canvasDpr = 0;
  const mockCanvas = {
    parentElement: null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as HTMLCanvasElement;

  let fpsToggles = 0;
  let interactCalls = 0;
  let muteCalls = 0;

  try {
    const controller = new InputController(mockCanvas, {
      getPhase: () => 'playing',
      onUnlockAudio: () => {},
      onStartRun: () => {},
      onSelectUpgradeIndex: () => {},
      onToggleMute: () => { muteCalls++; },
      onTogglePause: () => {},
      onUseOffhand: () => {},
      onReload: () => {},
      onInteract: () => { interactCalls++; },
      onDashBuffer: () => {},
      onResumeFocus: () => {},
      onResizeCanvas: (w, _h, dpr) => {
        canvasLogicalW = w;
        canvasDpr = dpr;
      },
      onToggleFps: () => { fpsToggles++; },
    });

    // Pointer moved to (x=300px, y=180px) -> stored pointerNorm, then switch resolution without another mousemove
    for (const fn of winListeners.get('mousemove') ?? []) {
      fn({ clientX: 300, clientY: 180 });
    }
    controller.setResolution('1920x1080');
    assert.equal(canvasLogicalW, 1920);
    assert.equal(canvasDpr, 2, 'Fixed Web resolution must preserve clamped HiDPI dpr');
    const vp = controller.viewport;
    const expectedWorldX = (controller.pointerNormX * vp.width - vp.offsetX) / vp.scale;
    const expectedWorldY = (controller.pointerNormY * vp.height - vp.offsetY) / vp.scale;
    assert.ok(
      Math.abs(controller.mouseWorldX - expectedWorldX) < 1e-4 &&
      Math.abs(controller.mouseWorldY - expectedWorldY) < 1e-4,
      'handleResize must immediately recalculate mouseWorldX/Y from pointerNorm'
    );

    const dispatchKey = (extra: Record<string, unknown>) => {
      for (const fn of winListeners.get('keydown') ?? []) {
        fn({
          code: 'KeyF',
          repeat: false,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          preventDefault: () => {},
          ...extra,
        });
      }
    };

    // Typing inside <input> or <textarea> must not fire F3 or gameplay keys
    dispatchKey({ code: 'F3', target: { tagName: 'INPUT' } });
    dispatchKey({ code: 'KeyF', target: { tagName: 'TEXTAREA' } });
    assert.equal(fpsToggles, 0);
    assert.equal(interactCalls, 0);

    // Modifier chords (Ctrl+F, Meta+M) must not fire game shortcuts
    dispatchKey({ code: 'KeyF', ctrlKey: true });
    dispatchKey({ code: 'KeyM', metaKey: true });
    dispatchKey({ code: 'KeyF', altKey: true });
    assert.equal(interactCalls, 0);
    assert.equal(muteCalls, 0);

    // Clean unmodified presses still fire normally
    dispatchKey({ code: 'F3' });
    dispatchKey({ code: 'KeyF' });
    assert.equal(fpsToggles, 1);
    assert.equal(interactCalls, 1);
  } finally {
    Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'document', { value: prevDocument, configurable: true, writable: true });
  }
});

test('Phase 4 updater: sanitization, guards, version 2.1.0 parity, and conditional desktop-only UI rendering', () => {
  // 1) Progress clamping, error sanitization & snapshot validation
  assert.equal(clampUpdateProgress(-15), 0);
  assert.equal(clampUpdateProgress(42.4), 42);
  assert.equal(clampUpdateProgress(145.9), 100);
  assert.equal(clampUpdateProgress(Number.NaN), null);
  assert.equal(sanitizeUpdateErrorMessage('  ERR_NET: timeout\n  at stackLine:42  '), 'ERR_NET: timeout');
  assert.ok((sanitizeUpdateErrorMessage('x'.repeat(200), 60) ?? '').length <= 60);

  const init = createInitialUpdateState();
  assert.equal(init.status, 'idle');
  assert.equal(init.currentVersion, '3.0.0');
  assert.equal(formatAppVersion('3.0.0'), 'v3.0.0');
  assert.equal(formatAppVersion(' V3.0.0 '), 'v3.0.0');
  assert.equal(formatAppVersion(''), 'v3.0.0');

  const malformed = sanitizeUpdateSnapshot(null, '2.1.0');
  assert.equal(malformed.status, 'idle');
  assert.equal(malformed.currentVersion, '2.1.0');

  const dl = sanitizeUpdateSnapshot({
    status: 'downloading',
    currentVersion: 'v2.1.0',
    targetVersion: 'v2.1.1',
    progress: 132.4,
    errorMessage: 'should clear',
    checkedAt: 123456,
  });
  assert.equal(dl.status, 'downloading');
  assert.equal(dl.currentVersion, '2.1.0');
  assert.equal(dl.targetVersion, '2.1.1');
  assert.equal(dl.progress, 100);
  assert.equal(dl.errorMessage, null);

  const errSnap = sanitizeUpdateSnapshot({
    status: 'error',
    currentVersion: '2.1.0',
    errorMessage: 'Network offline\nError: ECONNRESET',
    progress: 50,
  });
  assert.equal(errSnap.status, 'error');
  assert.equal(errSnap.progress, null);
  assert.equal(errSnap.errorMessage, 'Network offline');

  const unavailSnap = sanitizeUpdateSnapshot({
    status: 'unavailable',
    reason: 'not-appimage',
  });
  assert.equal(unavailSnap.status, 'unavailable');
  assert.equal(unavailSnap.reason, 'not-appimage');

  // 2) State capability guards & environment availability
  assert.equal(canCheckForUpdates(createInitialUpdateState()), true);
  assert.equal(canCheckForUpdates(sanitizeUpdateSnapshot({ status: 'not-available' })), true);
  assert.equal(canCheckForUpdates(sanitizeUpdateSnapshot({ status: 'error' })), true);
  assert.equal(canCheckForUpdates(sanitizeUpdateSnapshot({ status: 'checking' })), false);
  assert.equal(canCheckForUpdates(sanitizeUpdateSnapshot({ status: 'downloading' })), false);
  assert.equal(canCheckForUpdates(sanitizeUpdateSnapshot({ status: 'downloaded' })), false);
  assert.equal(canCheckForUpdates(unavailSnap), false);

  assert.equal(canInstallUpdate(sanitizeUpdateSnapshot({ status: 'downloaded' })), true);
  assert.equal(canInstallUpdate(dl), false);
  assert.equal(canInstallUpdate(errSnap), false);

  assert.equal(resolveUpdaterUnavailableReason({ isPackaged: false, platform: 'linux', envAppImage: '/app/x.AppImage' }), 'dev');
  assert.equal(resolveUpdaterUnavailableReason({ isPackaged: true, platform: 'linux', envAppImage: '' }), 'not-appimage');
  assert.equal(resolveUpdaterUnavailableReason({ isPackaged: true, platform: 'linux', envAppImage: '/tmp/Neon.AppImage' }), null);
  assert.equal(resolveUpdaterUnavailableReason({ isPackaged: true, platform: 'win32', envAppImage: null }), null);

  // 3) Localized presentation helper (ES & EN)
  const esCopy = getStrings('es').updater;
  const enCopy = getStrings('en').updater;
  const dlUiEs = resolveUpdaterPresentation(
    sanitizeUpdateSnapshot({ status: 'downloading', targetVersion: '1.3.0', progress: 42 }),
    esCopy,
    true
  );
  assert.equal(dlUiEs.tone, 'downloading');
  assert.equal(dlUiEs.progressPct, 42);
  assert.match(dlUiEs.statusText ?? '', /v1\.3\.0.*42%/);

  const readyUiEn = resolveUpdaterPresentation(
    sanitizeUpdateSnapshot({ status: 'downloaded', targetVersion: '1.3.0' }),
    enCopy,
    false
  );
  assert.equal(readyUiEn.actionKind, 'install');
  assert.equal(readyUiEn.actionLabel, 'Update to v1.3.0');

  // 4) Version coherence with package.json (2.1.0) and Electron security flags preserved
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
    version: string;
  };
  assert.equal(pkg.version, '3.0.0');
  assert.equal(DEFAULT_APP_VERSION, pkg.version);
  assert.equal(getAppVersion(), pkg.version);

  const mainSource = readFileSync(new URL('../../electron/main.cjs', import.meta.url), 'utf8');
  assert.match(mainSource, /contextIsolation:\s*true/);
  assert.match(mainSource, /nodeIntegration:\s*false/);
  assert.match(mainSource, /sandbox:\s*true/);

  // 5) Conditional DOM & helper visibility: Web shows version v2.1.0 only; Desktop renders updater controls
  assert.equal(shouldShowDesktopUpdater(undefined), false);
  assert.equal(shouldShowDesktopUpdater({ neonCryptDesktop: undefined }), false);
  assert.equal(shouldShowDesktopUpdater({ neonCryptDesktop: { isDesktop: true } }), true);

  const titleSource = readFileSync(new URL('../components/TitleScreen.tsx', import.meta.url), 'utf8');
  assert.match(titleSource, /shouldShowDesktopUpdater\(\) && updateState !== undefined/);
  assert.match(titleSource, /data-testid="title-version-badge"/);

  const noop = () => {};
  const prevWindow = globalThis.window;
  try {
    Object.defineProperty(globalThis, 'window', { value: undefined, configurable: true, writable: true });

    const webSettingsHtml = renderToStaticMarkup(
      createElement(SettingsModal, {
        open: true,
        settings: DEFAULT_SETTINGS,
        appVersion: '2.1.0',
        onUpdate: noop,
        onReset: noop,
        onClose: noop,
        onPlayHover: noop,
        onPlayClick: noop,
        onPlaySample: noop,
      })
    );
    assert.match(webSettingsHtml, /data-testid="settings-version-badge"[^>]*>v2\.1\.0</);
    assert.doesNotMatch(webSettingsHtml, /settings-updates-section/);

    const downloadedState: UpdateStateSnapshot = sanitizeUpdateSnapshot({
      status: 'downloaded',
      currentVersion: '2.1.0',
      targetVersion: '2.1.1',
    });
    Object.defineProperty(globalThis, 'window', {
      value: { neonCryptDesktop: { isDesktop: true } },
      configurable: true,
      writable: true,
    });

    const desktopSettingsHtml = renderToStaticMarkup(
      createElement(SettingsModal, {
        open: true,
        settings: DEFAULT_SETTINGS,
        appVersion: '2.1.0',
        updateState: downloadedState,
        inActiveRun: true,
        onCheckUpdates: noop,
        onInstallUpdate: noop,
        onUpdate: noop,
        onReset: noop,
        onClose: noop,
        onPlayHover: noop,
        onPlayClick: noop,
        onPlaySample: noop,
      })
    );
    assert.match(desktopSettingsHtml, /settings-updates-section/);
    assert.match(desktopSettingsHtml, /settings-updater-install-btn/);
    assert.match(desktopSettingsHtml, /Actualizar a v2\.1\.1/);
  } finally {
    Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true, writable: true });
  }
});

test('Phase 4 audit regression: monotonic revision guards stale snapshots and main.cjs cleans interval/quitAndInstall safely', () => {
  const rev0 = createInitialUpdateState();
  const rev0Incoming = sanitizeUpdateSnapshot({ revision: 0, status: 'checking' });
  const rev3Downloading = sanitizeUpdateSnapshot({
    revision: 3,
    status: 'downloading',
    targetVersion: '2.0.0',
    progress: 65,
  });
  const rev1Stale = sanitizeUpdateSnapshot({
    revision: 1,
    status: 'checking',
  });
  const rev4Downloaded = sanitizeUpdateSnapshot({
    revision: 4,
    status: 'downloaded',
    targetVersion: '2.0.0',
  });
  const negativeRev = sanitizeUpdateSnapshot({ revision: -5, status: 'error', errorMessage: 'old' });

  assert.equal(rev0.revision, 0);
  assert.equal(negativeRev.revision, 0);
  assert.equal(shouldApplyUpdateSnapshot(rev0, rev0Incoming), true, 'Equal baseline revision 0 is accepted');
  assert.equal(shouldApplyUpdateSnapshot(rev0Incoming, rev3Downloading), true, 'Higher revision advances state');
  assert.equal(shouldApplyUpdateSnapshot(rev3Downloading, rev1Stale), false, 'Stale lower revision must be discarded');
  assert.equal(shouldApplyUpdateSnapshot(rev3Downloading, negativeRev), false, 'Clamped old revision must not overwrite newer state');
  assert.equal(shouldApplyUpdateSnapshot(rev3Downloading, rev4Downloaded), true, 'Newer downloaded revision overrides downloading state');

  const mainSource = readFileSync(new URL('../../electron/main.cjs', import.meta.url), 'utf8');
  assert.match(mainSource, /before-quit[\s\S]*clearInterval\(updateCheckInterval\)/);
  assert.match(mainSource, /try\s*\{\s*autoUpdater\.quitAndInstall\(false,\s*true\);\s*\}\s*catch/);
});

test('Phase 5 PWA & Mobile: SW isolation, virtual stick math, world aim projection, and proportional analog movement', () => {
  // 1) Service Worker registration guard (Web HTTPS/localhost only, NEVER Electron or file://)
  assert.equal(
    shouldRegisterServiceWorker({
      isDesktop: false,
      protocol: 'https:',
      hostname: 'neon-crypt-liard.vercel.app',
      hasServiceWorker: true,
    }),
    true
  );
  assert.equal(
    shouldRegisterServiceWorker({
      isDesktop: false,
      protocol: 'http:',
      hostname: 'localhost',
      hasServiceWorker: true,
    }),
    true
  );
  assert.equal(
    shouldRegisterServiceWorker({
      isDesktop: false,
      protocol: 'http:',
      hostname: '127.0.0.1',
      hasServiceWorker: true,
    }),
    true
  );
  assert.equal(
    shouldRegisterServiceWorker({
      isDesktop: true,
      protocol: 'https:',
      hostname: 'localhost',
      hasServiceWorker: true,
    }),
    false,
    'Electron desktop must never register a Service Worker'
  );
  assert.equal(
    shouldRegisterServiceWorker({
      isDesktop: false,
      protocol: 'file:',
      hostname: '',
      hasServiceWorker: true,
    }),
    false,
    'file:// protocol must never register a Service Worker'
  );
  assert.equal(
    shouldRegisterServiceWorker({
      isDesktop: false,
      protocol: 'https:',
      hostname: 'example.com',
      hasServiceWorker: false,
    }),
    false
  );

  // Install button & standalone checks
  assert.equal(
    shouldShowInstallButton({
      isDesktop: false,
      isStandalone: false,
      hasDeferredPrompt: true,
      isTouchDevice: true,
    }),
    true
  );
  assert.equal(
    shouldShowInstallButton({
      isDesktop: false,
      isStandalone: false,
      hasDeferredPrompt: true,
      isTouchDevice: false,
    }),
    false,
    'Non-touch PC must not render the PWA install button'
  );
  assert.equal(
    shouldShowInstallButton({
      isDesktop: true,
      isStandalone: false,
      hasDeferredPrompt: true,
      isTouchDevice: true,
    }),
    false
  );
  assert.equal(
    shouldShowInstallButton({
      isDesktop: false,
      isStandalone: true,
      hasDeferredPrompt: true,
      isTouchDevice: true,
    }),
    false
  );
  assert.equal(
    isStandaloneDisplayMode({
      matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
    }),
    true
  );
  assert.equal(isStandaloneDisplayMode({ navigator: { standalone: true } }), true);
  assert.equal(isStandaloneDisplayMode(undefined), false);

  // 2) Virtual joystick math, auto-fire threshold, and wall-safe aim projection
  const dead = computeStickVector(100, 100, 105, 102, 50, 0.15);
  assert.equal(dead.active, false);
  assert.equal(dead.magnitude, 0);
  assert.equal(dead.x, 0);
  assert.equal(dead.y, 0);

  const partial = computeStickVector(100, 100, 125, 100, 50, 0.15);
  assert.equal(partial.active, true);
  assert.ok(partial.magnitude > 0.35 && partial.magnitude < 0.5, `Expected ~0.412, got ${partial.magnitude}`);
  assert.ok(Math.abs(partial.x - partial.magnitude) < 1e-6);
  assert.equal(partial.y, 0);

  const clamped = computeStickVector(100, 100, 300, 100, 50, 0.15);
  assert.equal(clamped.active, true);
  assert.equal(clamped.magnitude, 1);
  assert.ok(Math.abs(Math.hypot(clamped.x, clamped.y) - 1) < 1e-6);

  const invalid = computeStickVector(0, 0, Number.NaN, 10, 0, 0.15);
  assert.equal(invalid.active, false);
  assert.equal(invalid.magnitude, 0);

  assert.equal(shouldAutoFireFromStick(0.1), false);
  assert.equal(shouldAutoFireFromStick(0.22), true);
  assert.equal(shouldAutoFireFromStick(0.85), true);
  assert.equal(shouldAutoFireFromStick(Number.NaN), false);

  const projCenter = projectTouchAimToWorld({ playerX: 540, playerY: 330, aimAngle: Math.PI / 4, aimDistance: 170 });
  assert.ok(Number.isFinite(projCenter.worldX) && Number.isFinite(projCenter.worldY));
  assert.ok(Math.abs(Math.atan2(projCenter.worldY - 330, projCenter.worldX - 540) - Math.PI / 4) < 1e-5);

  const projNearWall = projectTouchAimToWorld({ playerX: 1020, playerY: 600, aimAngle: 0.25, aimDistance: 200 });
  assert.ok(projNearWall.worldX <= WORLD.ROOM_WIDTH - 8 && projNearWall.worldY <= WORLD.ROOM_HEIGHT - 8);
  assert.ok(Math.abs(Math.atan2(projNearWall.worldY - 600, projNearWall.worldX - 1020) - 0.25) < 1e-4);

  // Device detection isolates PC & Electron
  assert.equal(
    isTouchDeviceEnvironment({
      neonCryptDesktop: { isDesktop: true },
      matchMedia: () => ({ matches: true }),
    }),
    false
  );
  assert.equal(
    isTouchDeviceEnvironment({
      matchMedia: () => ({ matches: false }),
    }),
    false
  );
  assert.equal(
    isTouchDeviceEnvironment({
      matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }),
    }),
    true
  );

  // 3) Analog movement in updatePlayer: proportional walk speed at mag < 1, unit cap at mag > 1, full unit dash
  const callbacks: PlayerUpdateCallbacks = {
    particles: new ParticlePool(16),
    onDash: () => {},
    onDoorExit: () => {},
    onFire: () => {},
  };
  const emptyDoors = { north: false, south: false, east: false, west: false };

  const slowPlayer = createPlayer();
  for (let i = 0; i < 30; i++) {
    updatePlayer(
      slowPlayer,
      { moveX: 0.4, moveY: 0, aimWorldX: slowPlayer.x + 120, aimWorldY: slowPlayer.y, firing: false },
      [],
      emptyDoors,
      true,
      1 / 60,
      callbacks
    );
  }
  const expectedSlowSpeed = slowPlayer.stats.moveSpeed * 0.4;
  assert.ok(
    Math.abs(slowPlayer.vx - expectedSlowSpeed) < 12,
    `Expected proportional speed ~${expectedSlowSpeed}, got ${slowPlayer.vx}`
  );

  // Dashing from partial stick input still dashes along full unit direction (1, 0)
  slowPlayer.dashBufferTimer = 0.14;
  updatePlayer(
    slowPlayer,
    { moveX: 0.4, moveY: 0, aimWorldX: slowPlayer.x + 120, aimWorldY: slowPlayer.y, firing: false },
    [],
    emptyDoors,
    true,
    1 / 60,
    callbacks
  );
  assert.ok(Math.abs(slowPlayer.dashDirX - 1) < 1e-6 && Math.abs(slowPlayer.dashDirY) < 1e-6);

  // Diagonal keyboard input (1, 1) with mag > 1 normalizes cleanly to moveSpeed
  const diagPlayer = createPlayer();
  for (let i = 0; i < 30; i++) {
    updatePlayer(
      diagPlayer,
      { moveX: 1, moveY: 1, aimWorldX: diagPlayer.x + 120, aimWorldY: diagPlayer.y, firing: false },
      [],
      emptyDoors,
      true,
      1 / 60,
      callbacks
    );
  }
  assert.ok(
    Math.abs(Math.hypot(diagPlayer.vx, diagPlayer.vy) - diagPlayer.stats.moveSpeed) < 14,
    'Diagonal keyboard movement must stay capped at moveSpeed'
  );
});

test('v2.0 offhand relics and Ibera Lord clean arena: all 4 relics, legacy keybind migration, and zero environmental traps', () => {
  // 1) Ibera Lord Floor 2 arena spawns zero environmental hazards on generation or phase transitions
  for (const seed of [101, 202608, 77777]) {
    const fl2 = generateDungeonFloor(seed, 2);
    const bossRoom = fl2.rooms.get(fl2.bossKey)!;
    assert.equal(bossRoom.hazards.length, 0, 'Ibera Lord arena must start without environmental traps');
  }
  const iberaH = createCombatHarness(['pulse']);
  iberaH.ctx.floorNumber = 2;
  const ibera = createEnemy(50, 'boss', 540, 300, 2);
  ibera.bossId = 'ibera_lord';
  ibera.bossGateIndex = 0;
  ibera.bossGateHpFloor = Math.round(ibera.maxHp * 0.6);
  ibera.hp = Math.round(ibera.maxHp * 0.5);
  ibera.bossPhase = 1;
  ibera.bossInvulnTimer = 0;
  iberaH.enemies.push(ibera);
  let hazardPulses = 0;
  updateEnemies(iberaH.enemies, iberaH.player, iberaH.room.obstacles, 0.05, {
    particles: iberaH.ctx.particles,
    floorNumber: 2,
    spawnProjectile: () => {},
    spawnMinion: () => {},
    spawnCombatZone: () => {},
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {},
    onBossHazardPulse: () => {
      hazardPulses++;
    },
  });
  assert.ok((ibera.bossInvulnTimer ?? 0) > 0, 'Ibera Lord phase gate must fire');
  assert.equal(hazardPulses, 0, 'Ibera Lord phase gates must never spawn spikes or laser traps');

  // 2) Healing potion: refuses at full HP, heals +3 HP clamped to maxHp and consumes
  const potH = createCombatHarness(['pulse']);
  potH.player.offhandRelic = 'healing_potion';
  potH.player.stats.hp = potH.player.stats.maxHp;
  assert.equal(useOffhandRelic(potH.ctx), 'full_hp');
  assert.equal(potH.player.offhandRelic, 'healing_potion');
  potH.player.stats.hp = 2;
  assert.equal(useOffhandRelic(potH.ctx), 'used');
  assert.equal(potH.player.stats.hp, Math.min(potH.player.stats.maxHp, 2 + HEALING_POTION_AMOUNT));
  assert.equal(potH.player.offhandRelic, null);

  // 3) Aegis Core: refills shield + 2.5s damage-immune barrier
  const aegisH = createCombatHarness(['pulse']);
  aegisH.player.offhandRelic = 'aegis_core';
  aegisH.player.shield = 0;
  const hpBeforeAegis = aegisH.player.stats.hp;
  assert.equal(useOffhandRelic(aegisH.ctx), 'used');
  assert.equal(aegisH.player.shield, aegisH.player.maxShield);
  assert.equal(aegisH.player.aegisTimer, AEGIS_BARRIER_DURATION);
  assert.equal(aegisH.player.offhandRelic, null);
  damagePlayer(aegisH.ctx, 4, 100, 100);
  assert.equal(aegisH.player.stats.hp, hpBeforeAegis, 'Aegis barrier must block incoming HP damage');
  assert.equal(aegisH.player.shield, aegisH.player.maxShield, 'Aegis barrier must preserve shield points');

  // 4) Immortality Totem: manual press does not consume; lethal hit triggers single auto-revive
  const totemH = createCombatHarness(['pulse']);
  totemH.player.offhandRelic = 'immortality_totem';
  totemH.player.stats.hp = 1;
  totemH.player.shield = 0;
  let playerKilledCalls = 0;
  totemH.ctx.onPlayerKilled = () => {
    playerKilledCalls++;
  };
  assert.equal(useOffhandRelic(totemH.ctx), 'passive_only');
  assert.equal(totemH.player.offhandRelic, 'immortality_totem');
  totemH.projectiles.push(
    createTestProjectile(1, false, totemH.player.x + 80, totemH.player.y, -50, 0),
    createTestProjectile(2, false, totemH.player.x + TOTEM_CLEAR_RADIUS + 80, totemH.player.y, -50, 0)
  );
  damagePlayer(totemH.ctx, 5, totemH.player.x + 20, totemH.player.y);
  assert.equal(playerKilledCalls, 0, 'Totem must prevent death on lethal hit');
  assert.equal(totemH.player.offhandRelic, null, 'Totem must be consumed once triggered');
  assert.equal(totemH.player.stats.hp, getOffhandReviveHp(totemH.player.stats.maxHp));
  assert.equal(totemH.player.shield, totemH.player.maxShield);
  assert.equal(totemH.player.invulnTimer, TOTEM_INVULN_DURATION);
  assert.equal(totemH.projectiles.length, 1, 'Totem must clear nearby enemy bullets only');

  // 5) EMP Pulse: clears all enemy bullets and stuns common enemies without altering boss invulnerability
  const empH = createCombatHarness(['pulse']);
  empH.player.offhandRelic = 'emp_pulse';
  const common = createEnemy(1, 'sniper', 400, 300, 1);
  common.telegraphTimer = 0.6;
  const empBoss = createEnemy(2, 'boss', 650, 300, 3);
  empBoss.bossInvulnTimer = 1.5;
  empBoss.stunTimer = 0;
  empH.enemies.push(common, empBoss);
  empH.projectiles.push(
    createTestProjectile(10, false, 900, 500, -100, 0),
    createTestProjectile(11, true, 250, 300, 300, 0)
  );
  assert.equal(useOffhandRelic(empH.ctx), 'used');
  assert.equal(empH.projectiles.filter((p) => !p.fromPlayer).length, 0, 'EMP must clear all enemy projectiles');
  assert.equal(empH.projectiles.filter((p) => p.fromPlayer).length, 1, 'EMP must preserve player projectiles');
  assert.equal(common.stunTimer, EMP_STUN_DURATION);
  assert.equal(common.telegraphTimer, 0);
  assert.equal(empBoss.bossInvulnTimer, 1.5, 'EMP must not alter boss invulnerability');
  assert.equal(empBoss.stunTimer, 0, 'EMP must not stun bosses');

  // 6) Legacy prevWeapon keybind migrates cleanly to useOffhand
  const migrated = sanitizeKeyBinds({ prevWeapon: 'KeyG' });
  assert.equal(migrated.useOffhand, 'KeyG');
});

test('v2.0.0 pre-release audit regressions: relic overwrite guards, Aegis cooldown & floor reset, EMP mortars, Totem race, keybind collision, SW v3, and i18n parity', () => {
  // 1) Aegis hit cooldown prevents sound/text spam during continuous void_shrink / contact damage
  const aegisH = createCombatHarness(['pulse']);
  aegisH.player.offhandRelic = 'aegis_core';
  let ricochetSounds = 0;
  let aegisTexts = 0;
  aegisH.ctx.audio.playRicochet = () => {
    ricochetSounds++;
  };
  aegisH.ctx.spawnFloatingText = () => {
    aegisTexts++;
  };
  assert.equal(useOffhandRelic(aegisH.ctx), 'used');
  aegisTexts = 0;
  for (let tick = 0; tick < 10; tick++) {
    damagePlayer(aegisH.ctx, 1, 100, 100);
  }
  assert.equal(ricochetSounds, 1, 'Aegis must rate-limit ricochet audio during continuous damage');
  assert.equal(aegisTexts, 1, 'Aegis must rate-limit AEGIS floating text during continuous damage');
  aegisH.player.aegisHitCooldown = 0;
  damagePlayer(aegisH.ctx, 1, 100, 100);
  assert.equal(ricochetSounds, 2, 'Aegis must trigger feedback again once cooldown expires');

  // 2) Simultaneous player + boss death (isEndPending === true): Totem must NOT be consumed
  const raceH = createCombatHarness(['pulse']);
  raceH.player.offhandRelic = 'immortality_totem';
  raceH.player.stats.hp = 1;
  raceH.player.shield = 0;
  raceH.ctx.isEndPending = () => true;
  damagePlayer(raceH.ctx, 5, 100, 100);
  assert.equal(raceH.player.offhandRelic, 'immortality_totem', 'Totem must stay intact when end is pending');
  assert.equal(raceH.player.stats.hp, 1);

  // 3) Equipped Totem / relic is protected on relic_free, relic pickups, and duplicate shop_relic
  const guardH = createInteractionHarness(['pulse']);
  guardH.player.offhandRelic = 'immortality_totem';
  guardH.player.shards = 100;
  guardH.player.x = 300;
  guardH.player.y = 300;
  guardH.room.pedestals.push({
    id: 'free-rel',
    kind: 'relic_free',
    relicId: 'emp_pulse',
    x: 300,
    y: 300,
    radius: 26,
    collected: false,
    label: 'EMP',
    cost: 0,
    pulse: 0,
    chargeProgress: 0,
  });
  guardH.ctx.equipOffhandRelic = (id) => {
    guardH.player.offhandRelic = id;
  };
  updateRoomInteractions(guardH.ctx, 0.016);
  assert.equal(guardH.player.offhandRelic, 'immortality_totem', 'Walking over relic_free must not overwrite Totem');
  assert.equal(guardH.room.pedestals[0].collected, false);
  guardH.ctx.state.interactPressed = true;
  updateRoomInteractions(guardH.ctx, 0.016);
  assert.equal(guardH.player.offhandRelic, 'emp_pulse', 'Explicit [F] must replace equipped relic');
  assert.equal(guardH.room.pedestals[0].collected, true);

  guardH.player.offhandRelic = 'immortality_totem';
  guardH.room.pickups.push({
    id: 500,
    kind: 'relic',
    relicId: 'healing_potion',
    x: 300,
    y: 300,
    vx: 0,
    vy: 0,
    value: 1,
    magnetized: false,
    age: 0,
  });
  updatePickups(guardH.ctx, 0.016);
  assert.equal(guardH.player.offhandRelic, 'immortality_totem', 'Walking over relic drop must not overwrite Totem');
  assert.equal(guardH.room.pickups.length, 1);
  guardH.ctx.state.interactPressed = true;
  updatePickups(guardH.ctx, 0.016);
  assert.equal(guardH.player.offhandRelic, 'healing_potion', 'Explicit [F] must swap dropped relic');
  assert.equal(guardH.room.pickups.length, 0);

  const dupShopPed = {
    id: 'dup-shop-rel',
    kind: 'shop_relic' as const,
    relicId: 'healing_potion' as const,
    x: 300,
    y: 300,
    radius: 26,
    collected: false,
    label: 'POTION',
    cost: 14,
    pulse: 0,
    chargeProgress: 0,
  };
  assert.equal(activatePedestal(guardH.ctx, dupShopPed), false, 'Duplicate equipped relic must not sell');
  assert.equal(guardH.player.shards, 100);
  assert.equal(dupShopPed.collected, false);

  // 4) EMP Pulse clears pending mortar_strike alongside enemy bullets and vortex_pull
  const empMortarH = createCombatHarness(['pulse']);
  empMortarH.player.offhandRelic = 'emp_pulse';
  const clearedZones: CombatZoneKind[] = [];
  empMortarH.ctx.clearCombatZonesByKind = (k) => clearedZones.push(k);
  assert.equal(useOffhandRelic(empMortarH.ctx), 'used');
  assert.ok(clearedZones.includes('vortex_pull'));
  assert.ok(clearedZones.includes('mortar_strike'));

  // 5) Floor 2 Ibera Lord arena omits explosive barrel bb0 as well as hazards
  const fl2 = generateDungeonFloor(202608, 2);
  const fl2BossRoom = fl2.rooms.get(fl2.bossKey)!;
  assert.equal(fl2BossRoom.hazards.length, 0);
  assert.equal(
    fl2BossRoom.obstacles.some((o) => o.kind === 'barrel'),
    false,
    'Ibera Lord arena must omit explosive barrel bb0'
  );

  // 6) advanceToNextFloor clears relic timers cleanly
  const engineProto = GameEngine.prototype as unknown as { advanceToNextFloor: (t?: FloorNumber) => void };
  const fakeFloorEngine = {
    floorNumber: 1 as FloorNumber,
    floor: fl2,
    currentRoom: fl2BossRoom,
    runStats: { totalCombatRooms: 0 },
    interactionState: { floorSeed: 0, floorNumber: 1 as FloorNumber },
    player: {
      ...createPlayer(),
      aegisTimer: 2.0,
      aegisHitCooldown: 0.15,
      totemFlashTimer: 0.6,
      empWaveTimer: 0.4,
    },
    settings: DEFAULT_SETTINGS,
    syncSharedContexts: () => {},
    resetRoomEntities: () => {},
    audio: { playDoorOpen: () => {} },
    showBanner: () => {},
    emitHud: () => {},
  };
  engineProto.advanceToNextFloor.call(fakeFloorEngine, 2);
  assert.equal(fakeFloorEngine.player.aegisTimer, 0);
  assert.equal(fakeFloorEngine.player.aegisHitCooldown, 0);
  assert.equal(fakeFloorEngine.player.totemFlashTimer, 0);
  assert.equal(fakeFloorEngine.player.empWaveTimer, 0);

  // 7) Legacy prevWeapon migration handles collision with interact and reserved keys cleanly
  const collided = sanitizeKeyBinds({ interact: 'KeyG', prevWeapon: 'KeyG' });
  assert.equal(collided.interact, 'KeyG');
  assert.notEqual(collided.useOffhand, 'KeyG');
  assert.equal(collided.useOffhand, DEFAULT_KEYBINDS.useOffhand);
  const reservedLegacy = sanitizeKeyBinds({ prevWeapon: 'Escape' });
  assert.equal(reservedLegacy.useOffhand, DEFAULT_KEYBINDS.useOffhand);

  // 8) Version 2.1.0, SW CACHE_NAME = 'neon-crypt-v5', and ES/EN key parity
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
  assert.equal(pkg.version, '3.0.0');
  const swSrc = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.ok(swSrc.includes("const CACHE_NAME = 'neon-crypt-v5';"));
  const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.keys(obj).flatMap((k) => {
      const val = obj[k];
      const path = prefix ? `${prefix}.${k}` : k;
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return flattenKeys(val as Record<string, unknown>, path);
      }
      return [path];
    });
  const esKeys = flattenKeys(getStrings('es') as unknown as Record<string, unknown>).sort();
  const enKeys = flattenKeys(getStrings('en') as unknown as Record<string, unknown>).sort();
  assert.deepEqual(esKeys, enKeys, 'ES and EN i18n dictionaries must stay 100% symmetric');
});

test('v2.0.0 mobile/PWA audit regressions: post-touchend synthetic mouse filtering, transition trigger guards, and SW/HUD contracts', () => {
  // 1) Synthetic mouse events <700ms after touchend/pointerup are blocked even >700ms after touchstart
  const winListeners = new Map<string, Set<EventListener>>();
  const docListeners = new Map<string, Set<EventListener>>();
  const canvasListeners = new Map<string, Set<EventListener>>();
  const makeTarget = (map: Map<string, Set<EventListener>>) => ({
    addEventListener: (type: string, fn: EventListener) => {
      if (!map.has(type)) map.set(type, new Set());
      map.get(type)!.add(fn);
    },
    removeEventListener: (type: string, fn: EventListener) => {
      map.get(type)?.delete(fn);
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 844, height: 390 }),
  });

  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  const prevPerf = globalThis.performance;
  let fakeNow = 1000;
  try {
    Object.defineProperty(globalThis, 'performance', {
      value: { now: () => fakeNow },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
      value: {
        ...makeTarget(winListeners),
        devicePixelRatio: 1,
        innerWidth: 844,
        innerHeight: 390,
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: { ...makeTarget(docListeners), hidden: false },
      configurable: true,
      writable: true,
    });

    const fakeCanvas = {
      ...makeTarget(canvasListeners),
      parentElement: null,
    } as unknown as HTMLCanvasElement;
    const pointerKinds: Array<'mouse' | 'touch'> = [];
    const ctrl = new InputController(fakeCanvas, {
      getPhase: () => 'playing',
      onUnlockAudio: () => {},
      onStartRun: () => {},
      onSelectUpgradeIndex: () => {},
      onToggleMute: () => {},
      onTogglePause: () => {},
      onUseOffhand: () => {},
      onReload: () => {},
      onInteract: () => {},
      onDashBuffer: () => {},
      onResumeFocus: () => {},
      onResizeCanvas: () => {},
      onPointerKindChange: (k) => pointerKinds.push(k),
    });

    // Touch starts at t=1000, held for 2 seconds, released at t=3000
    for (const fn of docListeners.get('touchstart') ?? []) fn({} as Event);
    assert.equal(ctrl.getPointerKind(), 'touch');
    fakeNow = 3000;
    for (const fn of docListeners.get('touchend') ?? []) fn({} as Event);

    // Synthetic mousemove/mousedown at t=3200 (>2000ms after touchstart, <700ms after touchend)
    fakeNow = 3200;
    for (const fn of winListeners.get('mousemove') ?? []) fn({ clientX: 400, clientY: 200 } as unknown as Event);
    for (const fn of canvasListeners.get('mousedown') ?? []) fn({ button: 0, clientX: 400, clientY: 200 } as unknown as Event);
    assert.equal(ctrl.getPointerKind(), 'touch', 'Synthetic mouse event after long stick hold must not exit touch mode');
    assert.equal(ctrl.mouseDown, false, 'Synthetic mousedown after long stick hold must not fire phantom shot');

    // Real mouse move after window expires (t=3800) switches cleanly back to mouse
    fakeNow = 3800;
    for (const fn of winListeners.get('mousemove') ?? []) fn({ clientX: 420, clientY: 210 } as unknown as Event);
    assert.equal(ctrl.getPointerKind(), 'mouse', 'Real mouse input after cooldown must switch back to mouse mode');

    ctrl.destroy();
  } finally {
    Object.defineProperty(globalThis, 'window', { value: prevWindow, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'document', { value: prevDoc, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'performance', { value: prevPerf, configurable: true, writable: true });
  }

  // 2) Discrete trigger* methods stay blocked during floorTransitionState and pendingEndPhase
  const engineProto = GameEngine.prototype as unknown as {
    triggerDash: () => void;
    triggerReload: () => void;
    triggerInteract: () => void;
    triggerUseOffhand: () => void;
  };
  let reloadCalls = 0;
  let offhandCalls = 0;
  const fakeEngine = {
    phase: 'playing',
    pendingEndPhase: null as 'gameover' | 'victory' | null,
    pendingFloorAdvance: false,
    floorTransitionState: { stage: 'fade_out', targetFloor: 2, timer: 0.3, alpha: 0.5 } as unknown,
    audio: { unlock: () => {} },
    player: { dashBufferTimer: 0 },
    interactionState: { interactPressed: false },
    reloadWeapon: () => {
      reloadCalls++;
    },
    useOffhand: () => {
      offhandCalls++;
    },
  };
  engineProto.triggerDash.call(fakeEngine);
  engineProto.triggerReload.call(fakeEngine);
  engineProto.triggerInteract.call(fakeEngine);
  engineProto.triggerUseOffhand.call(fakeEngine);
  assert.equal(fakeEngine.player.dashBufferTimer, 0);
  assert.equal(fakeEngine.interactionState.interactPressed, false);
  assert.equal(reloadCalls, 0);
  assert.equal(offhandCalls, 0);

  fakeEngine.floorTransitionState = null;
  fakeEngine.pendingEndPhase = 'gameover';
  engineProto.triggerDash.call(fakeEngine);
  engineProto.triggerInteract.call(fakeEngine);
  assert.equal(fakeEngine.player.dashBufferTimer, 0);
  assert.equal(fakeEngine.interactionState.interactPressed, false);

  // 3) Static contracts for sw.js v2 & GameHud z-30 interactive layering
  const swSource = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.match(swSource, /const CACHE_NAME = 'neon-crypt-v5'/);
  assert.match(swSource, /cache\.put\('\/',/);
  assert.match(swSource, /cache\.put\('\/index\.html',/);
  assert.match(swSource, /Response\.error\(\)/);

  const hudSource = readFileSync(new URL('../components/GameHud.tsx', import.meta.url), 'utf8');
  assert.match(hudSource, /data-testid="hud-minimap"[\s\S]*z-30/);
  assert.match(hudSource, /data-testid="hud-weapon-dock"[\s\S]*z-30/);
  assert.match(hudSource, /compactMobile \? '' : '\[Tab\] '/);
});

test('v2.0-A world & lighting: visualQuality persistence/migration, LightBuffer caps & NaN guards, and biome tileset specs', () => {
  // 1) visualQuality default heuristic, migration from legacy settings, invalid fallback, and reset
  assert.equal(getDefaultVisualQuality({ neonCryptDesktop: { isDesktop: true } }), 'high');
  assert.equal(
    getDefaultVisualQuality({ matchMedia: (q) => ({ matches: q === '(pointer: coarse)' }) }),
    'medium'
  );
  assert.equal(
    getDefaultVisualQuality({ matchMedia: () => ({ matches: false }) }),
    'high'
  );

  const mem = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    getItem: (k: string) => mem.get(k) ?? null,
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    removeItem: (k: string) => {
      mem.delete(k);
    },
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  mockStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ brightness: 1.1 }));
  assert.equal(loadSettings(mockStorage).visualQuality, 'high');

  mockStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ visualQuality: 'ultra' }));
  assert.equal(loadSettings(mockStorage).visualQuality, 'high');

  saveSettings({ ...DEFAULT_SETTINGS, visualQuality: 'low' }, mockStorage);
  assert.equal(loadSettings(mockStorage).visualQuality, 'low');

  const restored = resetSettings(mockStorage);
  assert.equal(restored.visualQuality, 'high');
  assert.equal(loadSettings(mockStorage).visualQuality, 'high');

  // 2) LightBuffer quality configs, max light caps, projectile budget, clamping & NaN rejection
  const lowCfg = getLightQualityConfig('low', 'crypt');
  const medCfg = getLightQualityConfig('medium', 'reactor');
  const highCfg = getLightQualityConfig('high', 'void');
  assert.equal(lowCfg.enabled, false);
  assert.equal(lowCfg.maxDynamicLights, 0);
  assert.ok(medCfg.enabled && medCfg.maxDynamicLights < highCfg.maxDynamicLights);
  assert.ok(medCfg.maxProjectileLights < highCfg.maxProjectileLights);

  const lb = new LightBuffer();
  assert.equal(lb.addLight(100, 100, 80, '#38bdf8', 0.5, lowCfg), false);
  assert.equal(lb.addLight(Number.NaN, 100, 80, '#38bdf8', 0.5, highCfg), false);
  assert.equal(lb.addLight(100, 100, Number.POSITIVE_INFINITY, '#38bdf8', 0.5, highCfg), false);
  assert.equal(lb.getLights().length, 0);

  assert.equal(lb.addLight(100, 100, 9999, '#abc', 5, highCfg), true);
  assert.equal(lb.getLights()[0].radius, 520, 'Radius must clamp to max 520');
  assert.equal(lb.getLights()[0].intensity, 1, 'Intensity must clamp to max 1');
  assert.equal(lb.getLights()[0].color, '#aabbcc', 'Short hex must normalize');
  lb.clear();

  for (let i = 0; i < medCfg.maxProjectileLights + 10; i++) {
    lb.addLight(i * 10, 200, 48, '#22d3ee', 0.3, medCfg, true);
  }
  assert.equal(lb.getLights().length, medCfg.maxProjectileLights, 'Projectile light cap must hold');
  for (let i = 0; i < medCfg.maxDynamicLights + 20; i++) {
    lb.addLight(i * 10, 300, 80, '#fbbf24', 0.4, medCfg, false);
  }
  assert.equal(lb.getLights().length, medCfg.maxDynamicLights, 'Total dynamic light cap must hold');

  assert.equal(
    lb.addDirectionalLight(200, 200, 300, Number.NaN, 0.7, '#ffffff', 0.5, highCfg),
    false,
    'NaN directional angle must be rejected'
  );

  // 3) Biome tileset specs & deterministic door-safe wall fixtures for Floors 1, 2, 3, 4, 5
  const f1Spec = getBiomeTilesetSpec(getThemeForFloor(1));
  const f2Spec = getBiomeTilesetSpec(getThemeForFloor(2));
  const f3Spec = getBiomeTilesetSpec(getThemeForFloor(3));
  const f4Spec = getBiomeTilesetSpec(getThemeForFloor(4));
  const f5Spec = getBiomeTilesetSpec(getThemeForFloor(5));
  assert.equal(f1Spec.theme, 'crypt');
  assert.equal(f2Spec.theme, 'reactor');
  assert.equal(f3Spec.theme, 'void');
  assert.equal(f4Spec.theme, 'foundry');
  assert.equal(f5Spec.theme, 'cryo');
  assert.notEqual(f1Spec.wallFront, f2Spec.wallFront);
  assert.notEqual(f2Spec.wallFront, f3Spec.wallFront);
  assert.notEqual(f3Spec.wallFront, f4Spec.wallFront);
  assert.notEqual(f4Spec.wallFront, f5Spec.wallFront);
  assert.equal(f1Spec.wallLightKind, 'torch');
  assert.equal(f2Spec.wallLightKind, 'conduit');
  assert.equal(f3Spec.wallLightKind, 'crystal');
  assert.equal(f4Spec.wallLightKind, 'vent');
  assert.equal(f5Spec.wallLightKind, 'prism');

  const testFloor = generateDungeonFloor(4242, 2);
  const startRoom = testFloor.rooms.get(testFloor.startKey)!;
  const fixturesA = getRoomWallLights(startRoom, 'reactor');
  const fixturesB = getRoomWallLights(startRoom, 'reactor');
  assert.deepEqual(fixturesA, fixturesB, 'Wall fixtures must be deterministic');
  assert.ok(fixturesA.length >= 4, 'Room must mount multiple wall light fixtures');
  for (const fx of fixturesA) {
    assert.ok(Number.isFinite(fx.x) && Number.isFinite(fx.y) && fx.radius > 0 && fx.intensity > 0);
  }
});

test('v2.0-B animated sprites: full catalog coverage, animation helpers, flipping, and DOM-less Node safety', () => {
  const allKeys = new Set(getAllSpriteKeys());
  assert.equal(ALL_SPRITE_ENEMY_KINDS.length, 19);
  assert.equal(ALL_SPRITE_BOSS_IDS.length, 5);
  assert.equal(ALL_SPRITE_WEAPON_IDS.length, 5);
  assert.equal(ALL_SPRITE_RELIC_IDS.length, 4);
  assert.equal(PLAYER_SPRITE_FRAME_COUNT, 4);
  assert.ok(allKeys.has('player'), 'player sprite spec missing');
  assert.equal(getSpriteSpec('player').frameCount, 4);

  for (const kind of ALL_SPRITE_ENEMY_KINDS) {
    assert.ok(allKeys.has(kind), `missing enemy sprite key: ${kind}`);
    const spec = getSpriteSpec(kind);
    assert.ok(spec.width >= 48 && spec.height >= 48, `${kind} dimensions too small`);
    assert.ok(spec.frameCount >= 2, `${kind} must animate across multiple frames`);
    assert.ok(spec.fps > 0 && Number.isFinite(spec.fps));
    assert.equal(getSpriteFrameAsset(kind, 0), null, 'DOM-less Node must safely return null');
  }

  for (const bossId of ALL_SPRITE_BOSS_IDS) {
    assert.ok(allKeys.has(bossId), `missing boss sprite key: ${bossId}`);
    const spec = getSpriteSpec(bossId);
    assert.ok(spec.width >= 120 && spec.height >= 120, `${bossId} should be high-res`);
    assert.ok(spec.frameCount >= 2, `${bossId} must animate across multiple frames`);
    assert.equal(getSpriteFrameAsset(bossId, 0), null);
  }

  for (const weaponId of ALL_SPRITE_WEAPON_IDS) {
    const key = `weapon:${weaponId}` as const;
    assert.ok(allKeys.has(key), `missing weapon sprite key: ${key}`);
    const spec = getSpriteSpec(key);
    assert.ok(spec.width >= 48 && spec.height >= 24, `${key} dimensions invalid`);
    assert.equal(spec.frameCount, 1);
    assert.equal(getSpriteFrameAsset(key, 0), null);
  }

  for (const relicId of ALL_SPRITE_RELIC_IDS) {
    const key = `relic:${relicId}` as const;
    assert.ok(allKeys.has(key), `missing relic sprite key: ${key}`);
    const spec = getSpriteSpec(key);
    assert.ok(spec.width >= 40 && spec.height >= 40, `${key} dimensions invalid`);
    assert.equal(spec.frameCount, 1);
    assert.equal(getSpriteFrameAsset(key, 0), null);
  }

  assert.equal(shouldFlipSpriteX(0), false);
  assert.equal(shouldFlipSpriteX(Math.PI), true);
  assert.equal(shouldFlipSpriteX(Math.PI * 0.75), true);
  assert.equal(shouldFlipSpriteX(-Math.PI * 0.25), false);
  assert.equal(shouldFlipSpriteX(Number.NaN), false);

  assert.equal(getAnimationFrameIndex(0, 10, 4), 0);
  assert.equal(getAnimationFrameIndex(0.25, 10, 4), 2);
  assert.equal(getAnimationFrameIndex(0.45, 10, 4), 0);
  assert.equal(getAnimationFrameIndex(-5, 10, 4), 0);
  assert.equal(getAnimationFrameIndex(Number.NaN, 10, 4), 0);
  assert.equal(getAnimationFrameIndex(1, 0, 4), 0);

  clearSpriteCache();
  assert.equal(getSpriteCacheSize(), 0);
});

test('v2.0.1 vitality heart cap above 5: Floor 2+ stacking exceeds 5 hearts, HUD renders all wrapped hearts, and heals respect raised maxHp', () => {
  // Floor 1 remains unchanged (+2 maxHp per stack)
  let f1Stats = createBasePlayerStats();
  f1Stats = applyUpgradeToStats(f1Stats, 'vitality', 0, 1);
  f1Stats = applyUpgradeToStats(f1Stats, 'vitality', 1, 1);
  f1Stats = applyUpgradeToStats(f1Stats, 'vitality', 2, 1);
  assert.equal(f1Stats.maxHp, 12);

  // Floor 2+ repeat stacks still grant +1 half-heart (50% of Floor 1) and never stall at 9/10 HP (5 hearts)
  let stats = createBasePlayerStats();
  const seenMaxHp: number[] = [stats.maxHp];
  for (let stack = 0; stack < 16; stack++) {
    const floor: FloorNumber = stack < 2 ? 1 : stack < 6 ? 2 : 3;
    stats = applyUpgradeToStats(stats, 'vitality', stack, floor);
    seenMaxHp.push(stats.maxHp);
  }
  assert.ok(seenMaxHp.includes(12), 'must reach 6 full hearts (12 HP)');
  assert.ok(seenMaxHp.includes(14), 'must reach 7 full hearts (14 HP)');
  assert.ok(seenMaxHp.includes(16), 'must reach 8 full hearts (16 HP)');
  assert.equal(stats.maxHp, MAX_PLAYER_HP, 'caps cleanly at MAX_PLAYER_HP (20 = 10 full hearts)');

  // buildHudSnapshot preserves raised maxHp > 10 (e.g. 7 and 8 hearts)
  const h = createCombatHarness();
  h.player.stats.maxHp = 16;
  h.player.stats.hp = 11;
  const floor = generateDungeonFloor(20261223, 2);
  const startRoom = floor.rooms.get(floor.startKey);
  assert.ok(startRoom);
  const snap = buildHudSnapshot({
    phase: 'playing',
    floor,
    currentRoom: startRoom,
    player: h.player,
    enemies: [],
    bossGhostHp: 0,
    doorsLocked: false,
    upgradeStacks: new Map([['vitality', 8]]),
    upgradeChoices: [],
    runStats: h.ctx.runStats,
    muted: false,
    bannerText: null,
    bannerTone: 'info',
    settings: DEFAULT_SETTINGS,
    fps: 60,
    records: DEFAULT_RECORDS,
  });
  assert.equal(snap.maxHp, 16);
  assert.equal(snap.hp, 11);

  // Desktop & compact mobile HUD render all 8 heart sockets with flex-wrap
  const pcHudHtml = renderToStaticMarkup(
    createElement(GameHud, {
      hud: snap,
      touchUiActive: false,
      onToggleMute: () => {},
      onTogglePause: () => {},
      onTeleportRoom: () => {},
      onUseOffhand: () => {},
      onToggleDamageNumbers: () => {},
      onToggleMinimap: () => {},
    })
  );
  const pcHeartsMatch = pcHudHtml.match(/data-testid="hud-hearts"[\s\S]*?<\/div>\s*<div class="flex items-center gap-1 pl-2/);
  assert.ok(pcHeartsMatch, 'HUD hearts container must render');
  assert.match(pcHeartsMatch[0], /flex-wrap/);
  assert.equal((pcHeartsMatch[0].match(/viewBox="0 0 24 24"/g) ?? []).length, 8, 'all 8 hearts must render on PC HUD');

  const mobileHudHtml = renderToStaticMarkup(
    createElement(GameHud, {
      hud: snap,
      touchUiActive: true,
      onToggleMute: () => {},
      onTogglePause: () => {},
      onTeleportRoom: () => {},
      onUseOffhand: () => {},
      onToggleDamageNumbers: () => {},
      onToggleMinimap: () => {},
    })
  );
  const mobileHeartsMatch = mobileHudHtml.match(/data-testid="hud-hearts"[\s\S]*?<\/div>\s*<div class="flex items-center gap-1 pl-2/);
  assert.ok(mobileHeartsMatch);
  assert.match(mobileHeartsMatch[0], /w-\[18px\] h-\[18px\]/);
  assert.equal((mobileHeartsMatch[0].match(/viewBox="0 0 24 24"/g) ?? []).length, 8, 'all 8 hearts must render on mobile HUD');

  // Healing potion heals cleanly above 5 hearts (11 -> 14 out of 16)
  h.player.offhandRelic = 'healing_potion';
  assert.equal(useOffhandRelic(h.ctx), 'used');
  assert.equal(h.player.stats.hp, 11 + HEALING_POTION_AMOUNT);
  assert.equal(h.player.offhandRelic, null);
});

test('v2.0.1 Ibera Lord no projectiles: emits 0 boss projectiles across all 3 phases while keeping waves, dashes, and capped Chispas', () => {
  const h = createCombatHarness();
  const zones: CombatZoneEffect[] = [];
  h.room.combatZones = zones;
  h.ctx.floorNumber = 2;
  h.player.x = 200;
  h.player.y = 330;

  const boss = createEnemy(1, 'boss', 680, 330, 2);
  h.enemies.push(boss);

  let bossProjectiles = 0;
  let sawWaterWave = false;
  let sawElectricTrail = false;
  let chargeImpacts = 0;
  let maxPhase = 1;
  let summonCalls = 0;

  const callbacks: EnemyUpdateCallbacks = {
    spawnProjectile: () => {
      bossProjectiles++;
    },
    spawnMinion: (kind, x, y, opts) => {
      if (kind === 'chispa') {
        summonCalls++;
        const stub = createEnemy(h.ctx.nextId(), kind, x, y, 2, undefined, opts);
        stub.attackCooldown = 999;
        stub.telegraphTimer = 0;
        h.enemies.push(stub);
      }
    },
    spawnCombatZone: (z) => {
      zones.push(z);
      if (z.kind === 'water_wave') sawWaterWave = true;
      if (z.kind === 'electric_trail') sawElectricTrail = true;
    },
    clearCombatZonesByKind: (kind) => {
      for (let i = zones.length - 1; i >= 0; i--) {
        if (zones[i].kind === kind) zones.splice(i, 1);
      }
    },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {
      chargeImpacts++;
    },
    particles: h.ctx.particles,
    floorNumber: 2,
  };

  const dt = 0.05;
  let elapsed = 0;
  while (!boss.dying && elapsed < 75) {
    // Only tick Ibera Lord directly (keep spawned Chispas inert so bossProjectiles measures boss exclusively)
    updateEnemies([boss], h.player, [], dt, callbacks);
    // Keep accurate live Chispa count inside Ibera Lord's summon logic by running a second check below
    maxPhase = Math.max(maxPhase, boss.bossPhase ?? 1);
    damageEnemy(h.ctx, boss, 4, 1, 0);
    for (let i = zones.length - 1; i >= 0; i--) {
      zones[i].timer -= dt;
      if (zones[i].timer <= 0) zones.splice(i, 1);
    }
    elapsed += dt;
  }

  assert.equal(bossProjectiles, 0, 'Ibera Lord must emit 0 projectiles across all 3 phases');
  assert.equal(maxPhase, 3, 'Ibera Lord must transition through all 3 phases');
  assert.ok(sawWaterWave, 'Ibera Lord must still launch electrified water waves');
  assert.ok(chargeImpacts > 0, 'Ibera Lord must still perform telegraphed dashes');
  assert.ok(sawElectricTrail, 'Ibera Lord dashes must still leave electric trails');
  assert.ok(summonCalls > 0, 'Ibera Lord must still summon Chispas');

  // Verify simultaneous Chispa summon cap (<= 2 in Phase 1, <= 3 in Phases 2-3)
  const capBoss = createEnemy(2, 'boss', 540, 330, 2);
  const existingChispas = [
    createEnemy(10, 'chispa', 360, 260, 2),
    createEnemy(11, 'chispa', 720, 260, 2),
  ];
  let capSpawned = 0;
  const capCallbacks: EnemyUpdateCallbacks = {
    ...callbacks,
    spawnProjectile: () => {
      assert.fail('Ibera Lord must not emit projectiles while capped on Chispas');
    },
    spawnMinion: (kind) => {
      if (kind === 'chispa') capSpawned++;
    },
  };
  capBoss.bossPhase = 1;
  capBoss.bossPattern = 'summon';
  capBoss.telegraphTimer = 0.01;
  capBoss.telegraphDuration = 0.72;
  // Pass boss + 2 existing Chispas with silenced attack cooldowns
  for (const c of existingChispas) {
    c.attackCooldown = 999;
    c.telegraphTimer = 0;
  }
  updateEnemies([capBoss, ...existingChispas], h.player, [], 0.05, capCallbacks);
  assert.equal(capSpawned, 0, 'Phase 1 must not spawn Chispas when 2 are already active');
  capBoss.bossPhase = 3;
  capBoss.bossPattern = 'summon';
  capBoss.telegraphTimer = 0.01;
  capBoss.telegraphDuration = 0.72;
  updateEnemies([capBoss, ...existingChispas], h.player, [], 0.05, capCallbacks);
  assert.equal(capSpawned, 1, 'Phase 3 must cap simultaneous Chispas at 3 (spawning at most 1 when 2 exist)');
});

test('Floor 4 The Foundry: scaling, pool, economy, clean Crucible arena, AI patterns, anti-burst timing, and legacy v2.0.1 migration', () => {
  assert.equal(WORLD.TOTAL_FLOORS, 5);

  // 1) Generation, clean Crucible arena, pool exclusions, and room spawn counts
  const forbiddenF1 = new Set<EnemyKind>([
    'rusher',
    'sniper',
    'shotgunner',
    'orbiter',
    'shieldbearer',
    'predictor',
    'hex_caster',
  ]);
  const seenFoundry = new Set<EnemyKind>();
  for (let seed = 4001; seed <= 4015; seed++) {
    const f4 = generateDungeonFloor(seed, 4);
    assert.equal(f4.theme, 'foundry');
    assert.equal(f4.floorNumber, 4);
    const bossRoom = f4.rooms.get(f4.bossKey)!;
    assert.equal(bossRoom.hazards.length, 0, 'Crucible boss arena must have 0 environmental traps');
    assert.equal(
      bossRoom.obstacles.some((o) => o.kind === 'barrel'),
      false,
      'Crucible boss arena must have no explosive barrel bb0'
    );
    for (const room of f4.rooms.values()) {
      if (room.type === 'combat') {
        assert.equal(room.portals.length, 0, 'Foundry rooms must not spawn Void portals');
        assert.equal(room.darkZones?.length ?? 0, 0, 'Foundry rooms must not spawn Void dark zones');
        assert.ok(room.spawns.length >= 6 && room.spawns.length <= 9, `Foundry spawn count 6..9, got ${room.spawns.length}`);
        const elites = room.spawns.filter((s) => s.eliteModifier).length;
        assert.ok(elites <= 2, `Foundry maxElites <= 2, got ${elites}`);
        for (const sp of room.spawns) {
          assert.equal(forbiddenF1.has(sp.kind), false, `Foundry must exclude F1 common ${sp.kind}`);
          seenFoundry.add(sp.kind);
        }
      }
    }
  }
  assert.ok(seenFoundry.has('forjador'));
  assert.ok(seenFoundry.has('piroclasto'));
  assert.ok(seenFoundry.has('brasa'));

  // 2) Increased HP/speed scaling (x4.4 HP, x1.2 speed) & Crucible boss base (3600 HP, 4 phases)
  const f1Base = createEnemy(1, 'rusher', 0, 0, 1);
  const f4Rusher = createEnemy(2, 'rusher', 0, 0, 4);
  assert.equal(f4Rusher.maxHp, Math.round(f1Base.maxHp * 4.4));
  assert.ok(Math.abs(f4Rusher.speed / f1Base.speed - 1.2) < 1e-6);

  const crucible = createEnemy(3, 'boss', 540, 300, 4);
  assert.equal(crucible.bossId, 'crucible');
  assert.equal(crucible.maxHp, 3600);
  assert.equal(crucible.bossMaxPhases, 4);

  // 3) Economy Floor 4: shop & relic cost multiplier x1.95
  const shopF4 = createShopPedestals('shop-f4', 0, () => 0.1, undefined, undefined, 4);
  const costsByKind = new Map(shopF4.map((p) => [p.kind, p.cost]));
  assert.equal(costsByKind.get('shop_heal'), 22);
  assert.equal(costsByKind.get('shop_shield'), 30);
  assert.equal(costsByKind.get('shop_upgrade'), 38);
  assert.equal(costsByKind.get('shop_reroll'), 17);
  const shopF4Reroll2 = createShopPedestals('shop-f4', 2, () => 0.1, undefined, undefined, 4);
  assert.equal(shopF4Reroll2.find((p) => p.kind === 'shop_reroll')?.cost, 37);
  assert.equal(getOffhandRelicCost('healing_potion', 4), Math.round(14 * 1.95));
  assert.equal(getOffhandRelicCost('immortality_totem', 4), Math.round(34 * 1.95));

  // 4) Foundry enemies: forjador magma_pool warning, piroclasto short flame cone, brasa ember_nova respecting aegis/dash
  const h = createCombatHarness();
  const zones: CombatZoneEffect[] = [];
  h.room.combatZones = zones;
  h.ctx.floorNumber = 4;
  h.ctx.spawnCombatZone = (z) => zones.push(z);
  h.player.x = 300;
  h.player.y = 330;

  const forjador = createEnemy(10, 'forjador', 520, 330, 4);
  forjador.telegraphTimer = 0.01;
  forjador.telegraphDuration = 0.45;
  forjador.telegraphTargetX = 320;
  forjador.telegraphTargetY = 330;
  const fCallbacks: EnemyUpdateCallbacks = {
    spawnProjectile: (p) => h.projectiles.push({ ...p, id: h.ctx.nextId(), hitIds: null }),
    spawnMinion: () => {},
    spawnCombatZone: (z) => zones.push(z),
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {},
    onBossHazardPulse: () => {
      assert.fail('Crucible must never emit environmental hazard pulses');
    },
    particles: h.ctx.particles,
    floorNumber: 4,
  };
  updateEnemies([forjador], h.player, [], 0.05, fCallbacks);
  const pool = zones.find((z) => z.kind === 'magma_pool');
  assert.ok(pool, 'Forjador must spawn magma_pool after telegraph');
  assert.ok(pool.armDelay >= 0.8, `magma_pool warning must be clear (~0.85s), got ${pool.armDelay}`);

  const piro = createEnemy(11, 'piroclasto', 430, 330, 4);
  piro.aimAngle = Math.PI;
  piro.telegraphTimer = 0.01;
  h.projectiles.length = 0;
  updateEnemies([piro], h.player, [], 0.05, fCallbacks);
  assert.equal(h.projectiles.length, 5, 'Piroclasto must emit a tight 5-bolt short flame cone');
  assert.ok(h.projectiles.every((p) => p.maxLife <= 0.55), 'Piroclasto flame bolts must stay short-range');

  const brasa = createEnemy(12, 'brasa', 315, 330, 4);
  zones.length = 0;
  damageEnemy(h.ctx, brasa, 9999, 1, 0);
  const nova = zones.find((z) => z.kind === 'ember_nova');
  assert.ok(nova, 'Brasa must trigger telegraphed ember_nova on death');
  assert.ok(nova.armDelay >= 0.6);

  // Dash/Aegis safety check for ember_nova detonation
  let hits = 0;
  const interCtx: InteractionContext = {
    state: { floorSeed: 1, floorNumber: 4, combatRoomsClearedCount: 0, shopFeedbackCooldown: 0, interactPressed: false },
    room: h.room,
    player: h.player,
    enemies: h.enemies,
    particles: h.ctx.particles,
    audio: h.ctx.audio,
    runStats: h.ctx.runStats,
    openUpgradeModal: () => {},
    equipOffhandRelic: () => {},
    applyNamedUpgrade: () => {},
    spawnFloatingText: () => {},
    showBanner: () => {},
    emitHud: () => {},
  };
  h.player.dashTimer = 0.2;
  updateCombatZones(interCtx, () => { hits++; }, () => {}, 0.7);
  assert.equal(hits, 0, 'Dashing player must ignore Brasa ember_nova detonation');

  // 5) Crucible simulation: anti-burst timing [60s, 80s], seismic_ring, magma_lane safe walkways, capped brasa summons
  zones.length = 0;
  h.projectiles.length = 0;
  const simBoss = createEnemy(20, 'boss', 540, 300, 4);
  const simEnemies: EnemyEntity[] = [simBoss];
  let sawSeismic = false;
  let sawHorizLane = false;
  let sawVertLane = false;
  let sawSlagOrbs = false;
  let sawBrasaSummon = false;
  let maxPhase = 1;
  let elapsed = 0;
  const dt = 0.1;
  const simCallbacks: EnemyUpdateCallbacks = {
    spawnProjectile: (p) => {
      sawSlagOrbs = true;
      h.projectiles.push({ ...p, id: h.ctx.nextId(), hitIds: null });
    },
    spawnMinion: (kind, x, y) => {
      if (kind === 'brasa') {
        sawBrasaSummon = true;
        simEnemies.push(createEnemy(h.ctx.nextId(), kind, x, y, 4));
      }
    },
    spawnCombatZone: (z) => {
      zones.push(z);
      if (z.kind === 'seismic_ring') sawSeismic = true;
      if (z.kind === 'magma_lane') {
        if (z.orientation === 'horizontal') sawHorizLane = true;
        if (z.orientation === 'vertical') sawVertLane = true;
      }
    },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {},
    onBossHazardPulse: () => {
      assert.fail('Crucible must never emit hazard pulses');
    },
    particles: h.ctx.particles,
    floorNumber: 4,
  };
  h.enemies.length = 0;
  h.enemies.push(simBoss);
  while (!simBoss.dying && elapsed < 110) {
    updateEnemies([simBoss], h.player, [], dt, simCallbacks);
    maxPhase = Math.max(maxPhase, simBoss.bossPhase ?? 1);
    damageEnemy(h.ctx, simBoss, 14, 1, 0);
    for (let i = zones.length - 1; i >= 0; i--) {
      zones[i].timer -= dt;
      if (zones[i].armDelay > 0) zones[i].armDelay -= dt;
      if (zones[i].timer <= 0) zones.splice(i, 1);
    }
    elapsed += dt;
  }
  assert.equal(maxPhase, 4, 'Crucible must transition through all 4 phases');
  assert.ok(sawSeismic, 'Crucible must perform seismic_ring slams');
  assert.ok(sawHorizLane && sawVertLane, 'Crucible must alternate horizontal and vertical magma_lane attacks');
  assert.ok(sawSlagOrbs, 'Crucible must emit controlled slag orbs');
  assert.ok(sawBrasaSummon, 'Crucible must summon capped Brasas');

  const burstCrucible = createEnemy(21, 'boss', 540, 300, 4);
  let burstElapsed = 0;
  while (!burstCrucible.dying && burstElapsed < 30) {
    updateEnemies([burstCrucible], h.player, [], dt, simCallbacks);
    damageEnemy(h.ctx, burstCrucible, 600, 1, 0);
    burstElapsed += dt;
  }
  assert.ok(burstElapsed >= 8.0 && burstElapsed <= 15, `Crucible min anti-burst duration 8..15s (got ${burstElapsed.toFixed(1)}s)`);

  // Verify strict Brasa summon cap (1 in P1-P2, 2 in P3-P4)
  const capCrucible = createEnemy(30, 'boss', 540, 300, 4);
  const existingBrasa = createEnemy(31, 'brasa', 380, 300, 4);
  existingBrasa.attackCooldown = 999;
  let brasaCapSpawned = 0;
  const capCb: EnemyUpdateCallbacks = {
    ...simCallbacks,
    spawnMinion: (kind) => {
      if (kind === 'brasa') brasaCapSpawned++;
    },
  };
  capCrucible.bossPhase = 2;
  capCrucible.bossPattern = 'summon';
  capCrucible.telegraphTimer = 0.01;
  updateEnemies([capCrucible, existingBrasa], h.player, [], 0.05, capCb);
  assert.equal(brasaCapSpawned, 0, 'Crucible Phase 2 must cap simultaneous Brasas at 1');
  capCrucible.bossPhase = 3;
  capCrucible.bossPattern = 'summon';
  capCrucible.telegraphTimer = 0.01;
  updateEnemies([capCrucible, existingBrasa], h.player, [], 0.05, capCb);
  assert.equal(brasaCapSpawned, 1, 'Crucible Phase 3 must cap simultaneous Brasas at 2');

  // 6) Legacy v2.0.1 record migration (bestFloor: 3, victories: 1, completed: true)
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() { return store.size; },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  mockStorage.setItem(
    RECORDS_STORAGE_KEY,
    JSON.stringify({ bestFloor: 3, bestRoomsCleared: 18, bestEnemiesDefeated: 130, victories: 1, completed: true })
  );
  const migrated = loadPlayerRecords(mockStorage);
  assert.equal(migrated.bestFloor, 3, 'Legacy bestFloor must be preserved');
  assert.equal(migrated.victories, 1, 'Legacy victories must be preserved');
  assert.equal(migrated.completedFloors, 3, 'Legacy v2.0.1 completion records 3 completed floors');
  assert.equal(migrated.completed, false, 'Legacy v2.0.1 completion must not show Completed for 4-floor build');

  // 7) ES/EN i18n parity for Floor 4
  const es = getStrings('es');
  const en = getStrings('en');
  assert.ok(es.armory.enemies.forjador.name && en.armory.enemies.forjador.name);
  assert.ok(es.armory.enemies.piroclasto.name && en.armory.enemies.piroclasto.name);
  assert.ok(es.armory.enemies.brasa.name && en.armory.enemies.brasa.name);
  assert.equal(es.bosses.crucible.name, 'THE CRUCIBLE');
  assert.equal(en.bosses.crucible.name, 'THE CRUCIBLE');
  assert.ok(es.armory.scalesFloor3Note.includes('3.4') && en.armory.scalesFloor3Note.includes('3.4'));
  assert.ok(es.end.victoryDesc.includes('5') && en.end.victoryDesc.includes('5'));
});

test('Floor 5 Zero Chamber: scaling, pool, economy, clean Cryo-Seraph arena, prisma split, frost slow, boss patterns, anti-burst timing, and 5-floor migration', () => {
  assert.equal(WORLD.TOTAL_FLOORS, 5);

  // 1) Generation, clean Cryo-Seraph arena, pool exclusions, and room spawn counts
  const forbiddenF1 = new Set<EnemyKind>([
    'rusher',
    'sniper',
    'shotgunner',
    'orbiter',
    'shieldbearer',
    'predictor',
    'hex_caster',
  ]);
  const seenCryo = new Set<EnemyKind>();
  for (let seed = 5001; seed <= 5015; seed++) {
    const f5 = generateDungeonFloor(seed, 5);
    assert.equal(f5.theme, 'cryo');
    assert.equal(f5.floorNumber, 5);
    const bossRoom = f5.rooms.get(f5.bossKey)!;
    assert.equal(bossRoom.hazards.length, 0, 'Cryo-Seraph arena must have 0 environmental traps');
    assert.equal(
      bossRoom.obstacles.some((o) => o.kind === 'barrel'),
      false,
      'Cryo-Seraph arena must have no explosive barrel bb0'
    );
    for (const room of f5.rooms.values()) {
      if (room.type === 'combat') {
        assert.equal(room.portals.length, 0, 'Cryo rooms must not spawn Void portals');
        assert.equal(room.darkZones?.length ?? 0, 0, 'Cryo rooms must not spawn Void dark zones');
        assert.ok(room.spawns.length >= 6 && room.spawns.length <= 10, `Cryo spawn count 6..10, got ${room.spawns.length}`);
        const elites = room.spawns.filter((s) => s.eliteModifier).length;
        assert.ok(elites <= 3, `Cryo maxElites <= 3, got ${elites}`);
        for (const sp of room.spawns) {
          assert.equal(forbiddenF1.has(sp.kind), false, `Cryo must exclude F1 common ${sp.kind}`);
          seenCryo.add(sp.kind);
        }
      }
    }
  }
  assert.ok(seenCryo.has('prisma'));
  assert.ok(seenCryo.has('glaciar'));
  assert.ok(seenCryo.has('serafin'));

  // 2) Increased scaling x5.4 HP / x1.26 speed & Cryo-Seraph base (4800 HP, 5 phases)
  const f1Base = createEnemy(1, 'rusher', 0, 0, 1);
  const f5Rusher = createEnemy(2, 'rusher', 0, 0, 5);
  assert.equal(f5Rusher.maxHp, Math.round(f1Base.maxHp * 5.4));
  assert.ok(Math.abs(f5Rusher.speed / f1Base.speed - 1.26) < 1e-6);
  const seraph = createEnemy(3, 'boss', 540, 300, 5);
  assert.equal(seraph.bossId, 'cryo_seraph');
  assert.equal(seraph.maxHp, 4800);
  assert.equal(seraph.bossMaxPhases, 5);

  // 3) Economy Floor 5: shop & relic cost multiplier x2.25
  const shopF5 = createShopPedestals('shop-f5', 0, () => 0.1, undefined, undefined, 5);
  const costs = new Map(shopF5.map((p) => [p.kind, p.cost]));
  assert.equal(costs.get('shop_heal'), 26);
  assert.equal(costs.get('shop_shield'), 36);
  assert.equal(costs.get('shop_upgrade'), 45);
  assert.equal(costs.get('shop_reroll'), 20);
  const shopF5Reroll2 = createShopPedestals('shop-f5', 2, () => 0.1, undefined, undefined, 5);
  assert.equal(shopF5Reroll2.find((p) => p.kind === 'shop_reroll')?.cost, 44);
  assert.equal(getOffhandRelicCost('healing_potion', 5), Math.round(14 * 2.25));
  assert.equal(getOffhandRelicCost('immortality_totem', 5), Math.round(34 * 2.25));

  // 4) prisma split projectile (on expire) & glaciar frost_zone moderate slow (never immobilizes)
  const h = createCombatHarness();
  const zones: CombatZoneEffect[] = [];
  h.room.combatZones = zones;
  h.ctx.floorNumber = 5;
  h.player.x = 300;
  h.player.y = 330;

  h.projectiles.push({
    id: h.ctx.nextId(),
    fromPlayer: false,
    x: 480,
    y: 330,
    vx: 265,
    vy: 0,
    radius: 7.5,
    damage: 1,
    color: COLORS.PRISMA,
    bouncesLeft: 0,
    pierceLeft: 0,
    homingStrength: 0,
    life: 0.01,
    maxLife: 1.15,
    trailX: 460,
    trailY: 330,
    splitOnExpire: true,
    hitIds: null,
  });
  updateProjectiles(h.ctx, 0.05);
  assert.equal(h.projectiles.length, 3, 'Prisma orb must split into 3 crystal shards on expire');
  assert.ok(h.projectiles.every((p) => !p.splitOnExpire), 'Split shards must not split recursively');

  // frost_zone sets frostSlowTimer without damaging or immobilizing
  zones.push({
    id: 'fz-1',
    kind: 'frost_zone',
    x: 300,
    y: 330,
    radius: 82,
    timer: 3.0,
    maxTimer: 4.0,
    armDelay: 0,
    damage: 0,
    color: COLORS.GLACIAR,
    hitPlayerCooldown: 0,
  });
  let fzHits = 0;
  const interCtx: InteractionContext = {
    state: { floorSeed: 1, floorNumber: 5, combatRoomsClearedCount: 0, shopFeedbackCooldown: 0, interactPressed: false },
    room: h.room,
    player: h.player,
    enemies: h.enemies,
    particles: h.ctx.particles,
    audio: h.ctx.audio,
    runStats: h.ctx.runStats,
    openUpgradeModal: () => {},
    equipOffhandRelic: () => {},
    applyNamedUpgrade: () => {},
    spawnFloatingText: () => {},
    showBanner: () => {},
    emitHud: () => {},
  };
  h.player.dashTimer = 0;
  updateCombatZones(interCtx, () => { fzHits++; }, () => {}, 0.05);
  assert.equal(fzHits, 0, 'frost_zone must not deal damage');
  assert.ok((h.player.frostSlowTimer ?? 0) > 0, 'frost_zone must apply frostSlowTimer');

  // Verify slow reduces walk speed moderately (~0.62x) while still moving
  const normalPlayer = createPlayer();
  const slowedPlayer = createPlayer();
  slowedPlayer.frostSlowTimer = 0.5;
  const moveInput = { moveX: 1, moveY: 0, aimWorldX: 600, aimWorldY: 330, firing: false };
  const playerCb = { particles: h.ctx.particles, onDash: () => {}, onDoorExit: () => {}, onFire: () => {} };
  updatePlayer(normalPlayer, moveInput, [], { north: false, south: false, east: false, west: false }, true, 0.05, playerCb);
  updatePlayer(slowedPlayer, moveInput, [], { north: false, south: false, east: false, west: false }, true, 0.05, playerCb);
  assert.ok(slowedPlayer.vx > 0 && slowedPlayer.vx < normalPlayer.vx * 0.75, 'Frost slow must slow walk moderately without immobilizing');

  // 5) Cryo-Seraph simulation: 5 phases, star roses, prism beams, star_fall, capped summons, timing 75..90s
  zones.length = 0;
  h.projectiles.length = 0;
  const simBoss = createEnemy(50, 'boss', 540, 300, 5);
  let sawRoses = false;
  let sawPrismBeam = false;
  let sawStarFall = false;
  let sawSummon = false;
  let maxPhase = 1;
  let elapsed = 0;
  const dt = 0.1;
  const cb: EnemyUpdateCallbacks = {
    spawnProjectile: (p) => {
      sawRoses = true;
      h.projectiles.push({ ...p, id: h.ctx.nextId(), hitIds: null });
    },
    spawnMinion: (kind) => {
      if (kind === 'prisma' || kind === 'serafin') sawSummon = true;
    },
    spawnCombatZone: (z) => {
      zones.push(z);
      if (z.kind === 'prism_beam') sawPrismBeam = true;
      if (z.kind === 'star_fall') sawStarFall = true;
    },
    clearCombatZonesByKind: (kind) => {
      for (let i = zones.length - 1; i >= 0; i--) {
        if (zones[i].kind === kind) zones.splice(i, 1);
      }
    },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {},
    onBossHazardPulse: () => {
      assert.fail('Cryo-Seraph must never emit environmental hazard pulses');
    },
    particles: h.ctx.particles,
    floorNumber: 5,
  };
  h.enemies.length = 0;
  h.enemies.push(simBoss);
  while (!simBoss.dying && elapsed < 120) {
    updateEnemies([simBoss], h.player, [], dt, cb);
    maxPhase = Math.max(maxPhase, simBoss.bossPhase ?? 1);
    damageEnemy(h.ctx, simBoss, 15, 1, 0);
    for (let i = zones.length - 1; i >= 0; i--) {
      zones[i].timer -= dt;
      if (zones[i].armDelay > 0) zones[i].armDelay -= dt;
      if (zones[i].timer <= 0) zones.splice(i, 1);
    }
    elapsed += dt;
  }
  assert.equal(maxPhase, 5, 'Cryo-Seraph must transition through all 5 phases');
  assert.ok(sawRoses, 'Cryo-Seraph must fire star-rose bursts');
  assert.ok(sawPrismBeam, 'Cryo-Seraph must spawn rotating prism_beam rays');
  assert.ok(sawStarFall, 'Cryo-Seraph must trigger star_fall impacts');
  assert.ok(sawSummon, 'Cryo-Seraph must summon capped prisma/serafin');

  const burstSeraph = createEnemy(51, 'boss', 540, 300, 5);
  let burstSeraphElapsed = 0;
  while (!burstSeraph.dying && burstSeraphElapsed < 35) {
    updateEnemies([burstSeraph], h.player, [], dt, cb);
    damageEnemy(h.ctx, burstSeraph, 600, 1, 0);
    burstSeraphElapsed += dt;
  }
  assert.ok(burstSeraphElapsed >= 10.5 && burstSeraphElapsed <= 18, `Cryo-Seraph min anti-burst duration 10.5..18s (got ${burstSeraphElapsed.toFixed(1)}s)`);

  // Verify strict summon cap <= 2 simultaneous (prisma + serafin)
  const capBoss = createEnemy(60, 'boss', 540, 300, 5);
  const e1 = createEnemy(61, 'prisma', 360, 260, 5);
  const e2 = createEnemy(62, 'serafin', 720, 260, 5);
  e1.attackCooldown = 999;
  e2.attackCooldown = 999;
  let capSpawned = 0;
  capBoss.bossPhase = 4;
  capBoss.bossPattern = 'summon';
  capBoss.telegraphTimer = 0.01;
  updateEnemies([capBoss, e1, e2], h.player, [], 0.05, {
    ...cb,
    spawnMinion: () => { capSpawned++; },
  });
  assert.equal(capSpawned, 0, 'Cryo-Seraph must cap simultaneous prisma+serafin summons at 2');

  // 6) Migration: legacy Floor 4 completed record must NOT show Completed for 5-floor build
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() { return store.size; },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  mockStorage.setItem(
    RECORDS_STORAGE_KEY,
    JSON.stringify({ bestFloor: 4, bestRoomsCleared: 24, bestEnemiesDefeated: 190, victories: 1, completedFloors: 4, completed: true })
  );
  const mig4 = loadPlayerRecords(mockStorage);
  assert.equal(mig4.bestFloor, 4);
  assert.equal(mig4.completedFloors, 4);
  assert.equal(mig4.completed, false, 'Floor 4 completion must not mark 5-floor campaign Completed');

  // 7) ES/EN i18n parity for Floor 5
  const es = getStrings('es');
  const en = getStrings('en');
  assert.ok(es.armory.enemies.prisma.name && en.armory.enemies.prisma.name);
  assert.ok(es.armory.enemies.glaciar.name && en.armory.enemies.glaciar.name);
  assert.ok(es.armory.enemies.serafin.name && en.armory.enemies.serafin.name);
  assert.equal(es.bosses.cryo_seraph.name, 'CRYO-SERAPH');
  assert.equal(en.bosses.cryo_seraph.name, 'CRYO-SERAPH');
  assert.ok(es.armory.scalesFloor4Note.includes('4.0') && en.armory.scalesFloor4Note.includes('4.0'));
  assert.ok(es.end.victoryDesc.includes('5') && es.end.victoryDesc.includes('Cryo-Seraph'));
  assert.ok(en.end.victoryDesc.includes('5') && en.end.victoryDesc.includes('Cryo-Seraph'));
});

test('v2.1.0 pre-release audit regressions: combat zones, Aegis/Totem/Dash safety, EMP clears, phase-gate cleanup, prism_beam anchor, prisma wall split, frostSlowTimer reset, and P4 legacy fallback', () => {
  const makeInterCtx = (h: ReturnType<typeof createCombatHarness>): InteractionContext => ({
    state: { floorSeed: 1, floorNumber: 5, combatRoomsClearedCount: 0, shopFeedbackCooldown: 0, interactPressed: false },
    room: h.room,
    player: h.player,
    enemies: h.enemies,
    particles: h.ctx.particles,
    audio: h.ctx.audio,
    runStats: h.ctx.runStats,
    openUpgradeModal: () => {},
    equipOffhandRelic: () => {},
    applyNamedUpgrade: () => {},
    spawnFloatingText: () => {},
    showBanner: () => {},
    emitHud: () => {},
  });

  // 1) Direct updateCombatZones coverage on magma_pool, magma_lane, seismic_ring, star_fall, prism_beam
  const zoneKinds: Array<CombatZoneEffect> = [
    { id: 'mp', kind: 'magma_pool', x: 300, y: 300, radius: 60, timer: 2, maxTimer: 3, armDelay: 0, damage: 1, color: COLORS.FORJADOR, hitPlayerCooldown: 0 },
    { id: 'ml', kind: 'magma_lane', x: 240, y: 260, w: 120, h: 80, radius: 40, timer: 2, maxTimer: 3, armDelay: 0, damage: 1, color: COLORS.FORJADOR, hitPlayerCooldown: 0 },
    { id: 'sr', kind: 'seismic_ring', x: 250, y: 300, radius: 48, w: 260, h: 38, timer: 2, maxTimer: 2, armDelay: 0, damage: 1, color: COLORS.CRUCIBLE, hitPlayerCooldown: 0 },
    { id: 'sf', kind: 'star_fall', x: 300, y: 300, radius: 60, timer: 1, maxTimer: 1.2, armDelay: 0.01, damage: 1, color: COLORS.SERAFIN, hitPlayerCooldown: 0 },
    { id: 'pb', kind: 'prism_beam', x: 200, y: 300, vx: 0, vy: 0, w: 220, h: 12, radius: 220, timer: 2, maxTimer: 3, armDelay: 0, damage: 1, color: COLORS.PRISMA, hitPlayerCooldown: 0 },
  ];

  for (const z of zoneKinds) {
    // 1a) Non-dashing unshielded player takes damage & respects zone cooldown
    const h = createCombatHarness();
    h.player.x = 300;
    h.player.y = 300;
    h.player.shield = 0;
    h.player.stats.hp = 6;
    h.room.combatZones = [{ ...z }];
    const iCtx = makeInterCtx(h);
    updateCombatZones(iCtx, (amt, sx, sy) => damagePlayer(h.ctx, amt, sx, sy), () => {}, 0.05);
    assert.equal(h.player.stats.hp, 5, `${z.kind} must deal 1 damage to exposed player`);
    if (z.kind !== 'star_fall') {
      assert.ok(h.room.combatZones[0].hitPlayerCooldown > 0, `${z.kind} must set hitPlayerCooldown`);
      h.player.invulnTimer = 0;
      updateCombatZones(iCtx, (amt, sx, sy) => damagePlayer(h.ctx, amt, sx, sy), () => {}, 0.05);
      assert.equal(h.player.stats.hp, 5, `${z.kind} must respect hitPlayerCooldown`);
    }

    // 1b) Dash i-frames ignore damage
    const hd = createCombatHarness();
    hd.player.x = 300;
    hd.player.y = 300;
    hd.player.shield = 0;
    hd.player.stats.hp = 6;
    hd.player.dashTimer = 0.2;
    hd.room.combatZones = [{ ...z }];
    updateCombatZones(makeInterCtx(hd), (amt, sx, sy) => damagePlayer(hd.ctx, amt, sx, sy), () => {}, 0.05);
    assert.equal(hd.player.stats.hp, 6, `${z.kind} must respect dashTimer i-frames`);

    // 1c) Aegis blocks damage with aegisHitCooldown (no spam)
    const ha = createCombatHarness();
    ha.player.x = 300;
    ha.player.y = 300;
    ha.player.shield = 0;
    ha.player.stats.hp = 6;
    ha.player.aegisTimer = 2.0;
    ha.player.aegisHitCooldown = 0;
    ha.room.combatZones = [{ ...z }];
    updateCombatZones(makeInterCtx(ha), (amt, sx, sy) => damagePlayer(ha.ctx, amt, sx, sy), () => {}, 0.05);
    assert.equal(ha.player.stats.hp, 6, `${z.kind} must be blocked by aegisTimer`);
    assert.ok(ha.player.aegisHitCooldown > 0, `${z.kind} must trigger aegisHitCooldown`);

    // 1d) Immortality Totem revives once with no double death
    const ht = createCombatHarness();
    let kills = 0;
    ht.ctx.onPlayerKilled = () => { kills++; };
    ht.player.x = 300;
    ht.player.y = 300;
    ht.player.shield = 0;
    ht.player.stats.hp = 1;
    ht.player.offhandRelic = 'immortality_totem';
    ht.room.combatZones = [{ ...z }];
    updateCombatZones(makeInterCtx(ht), (amt, sx, sy) => damagePlayer(ht.ctx, amt, sx, sy), () => {}, 0.05);
    assert.equal(kills, 0, `${z.kind} lethal hit with totem must not kill player`);
    assert.equal(ht.player.offhandRelic, null, `${z.kind} must consume totem once`);
    assert.ok(ht.player.stats.hp >= 2 && ht.player.invulnTimer > 0);
  }

  // 2) Prisma projectile colliding with a pillar spawns 3 clear, non-recursive shards
  const hp = createCombatHarness();
  const pillar = createTestObstacle('p-center', 'pillar', 420, 290, 60, 60, 999);
  pillar.destructible = false;
  hp.room.obstacles.push(pillar);
  hp.projectiles.push({
    id: hp.ctx.nextId(),
    fromPlayer: false,
    x: 405,
    y: 320,
    vx: 400,
    vy: 0,
    radius: 7.5,
    damage: 1,
    color: COLORS.PRISMA,
    bouncesLeft: 0,
    pierceLeft: 0,
    homingStrength: 0,
    life: 1.0,
    maxLife: 1.15,
    trailX: 395,
    trailY: 320,
    splitOnExpire: true,
    hitIds: null,
  });
  updateProjectiles(hp.ctx, 0.05);
  assert.equal(hp.projectiles.length, 3, 'Prisma pillar collision must emit 3 crystal shards');
  for (const s of hp.projectiles) {
    assert.equal(s.splitOnExpire, false, 'Split shards must never recurse');
    const insidePillar = s.x > pillar.x && s.x < pillar.x + pillar.w && s.y > pillar.y && s.y < pillar.y + pillar.h;
    assert.equal(insidePillar, false, 'Shard must spawn clear of pillar interior');
  }

  // 3) emp_pulse clears ember_nova and star_fall while preserving magma_lane, seismic_ring, prism_beam
  const he = createCombatHarness();
  he.player.offhandRelic = 'emp_pulse';
  const clearedKinds: CombatZoneKind[] = [];
  he.ctx.clearCombatZonesByKind = (k) => { clearedKinds.push(k); };
  assert.equal(useOffhandRelic(he.ctx), 'used');
  assert.ok(clearedKinds.includes('ember_nova'), 'EMP must clear ember_nova');
  assert.ok(clearedKinds.includes('star_fall'), 'EMP must clear star_fall');
  assert.ok(clearedKinds.includes('vortex_pull'));
  assert.ok(clearedKinds.includes('mortar_strike'));
  assert.equal(clearedKinds.includes('magma_lane'), false);
  assert.equal(clearedKinds.includes('seismic_ring'), false);
  assert.equal(clearedKinds.includes('prism_beam'), false);

  // 4) Boss phase-gate cleanups & Cryo-Seraph anchor while prism_beam is active
  const hc = createCombatHarness();
  const cruc = createEnemy(10, 'boss', 540, 300, 4);
  cruc.bossInvulnTimer = 0;
  cruc.hp = cruc.bossGateHpFloor!;
  const crucCleared: CombatZoneKind[] = [];
  updateEnemies([cruc], hc.player, [], 0.05, {
    spawnProjectile: () => {},
    spawnMinion: () => {},
    spawnCombatZone: () => {},
    clearCombatZonesByKind: (k) => { crucCleared.push(k); },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {},
    particles: hc.ctx.particles,
    floorNumber: 4,
  });
  assert.ok(crucCleared.includes('magma_lane') && crucCleared.includes('seismic_ring'));

  const hcs = createCombatHarness();
  const cryo = createEnemy(20, 'boss', 540, 330, 5);
  cryo.bossInvulnTimer = 0;
  cryo.bossPattern = 'fan_sweep';
  cryo.telegraphTimer = 0.01;
  const cryoCleared: CombatZoneKind[] = [];
  const cryoZones: CombatZoneEffect[] = [];
  const cryoCb: EnemyUpdateCallbacks = {
    spawnProjectile: () => {},
    spawnMinion: () => {},
    spawnCombatZone: (z) => { cryoZones.push(z); },
    clearCombatZonesByKind: (k) => { cryoCleared.push(k); },
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossPhaseChange: () => {},
    onBossChargeImpact: () => {},
    particles: hcs.ctx.particles,
    floorNumber: 5,
  };
  updateEnemies([cryo], hcs.player, [], 0.05, cryoCb);
  assert.ok(cryoZones.some((z) => z.kind === 'prism_beam'), 'Cryo-Seraph must spawn prism_beam');
  hcs.player.x = 120;
  hcs.player.y = 120;
  cryo.telegraphTimer = 0;
  updateEnemies([cryo], hcs.player, [], 0.05, cryoCb);
  assert.equal(cryo.vx, 0, 'Cryo-Seraph must stay anchored horizontally while prism_beam is active');
  assert.equal(cryo.vy, 0, 'Cryo-Seraph must stay anchored vertically while prism_beam is active');

  cryoCleared.length = 0;
  cryo.bossInvulnTimer = 0;
  cryo.hp = cryo.bossGateHpFloor!;
  updateEnemies([cryo], hcs.player, [], 0.05, cryoCb);
  assert.ok(cryoCleared.includes('prism_beam'));
  assert.ok(cryoCleared.includes('star_fall'));
  assert.ok(cryoCleared.includes('frost_zone'));

  // 5) resetRoomEntities clears frostSlowTimer & fallback for legacy P4 without completedFloors returns 4
  const fakeEngine = {
    player: { ...createPlayer(), frostSlowTimer: 0.25 },
    projectiles: [] as ProjectileEntity[],
    beams: [] as BeamEffect[],
    floatingTexts: [] as Array<unknown>,
    particles: hc.ctx.particles,
    enemies: [] as EnemyEntity[],
    roomTransitionAlpha: 0,
  };
  const resetRoom = (
    GameEngine.prototype as unknown as {
      resetRoomEntities: (px: number, py: number, invuln: number, fade: number) => void;
    }
  ).resetRoomEntities;
  resetRoom.call(fakeEngine, 540, 330, 0.5, 0.5);
  assert.equal(fakeEngine.player.frostSlowTimer, 0, 'resetRoomEntities must clear frostSlowTimer');

  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() { return store.size; },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  mockStorage.setItem(
    RECORDS_STORAGE_KEY,
    JSON.stringify({ bestFloor: 4, victories: 1, completed: true })
  );
  const mig4NoField = loadPlayerRecords(mockStorage);
  assert.equal(mig4NoField.completedFloors, 4, 'Legacy P4 record without completedFloors preserves 4');
  assert.equal(mig4NoField.completed, false, 'Legacy P4 record must not show Completed for 5-floor build');

  // 6) Package.json & sw.js release 2.1.0 contract
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string };
  assert.equal(pkg.version, '3.0.0');
  const swSrc = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.match(swSrc, /const CACHE_NAME = 'neon-crypt-v5'/);
});

test('Beta rebalance & midgame variety: Tier 2 minFloor:3 gating, 4 Tier 2 effects, 2 Pulse Carbine synergies, boss segment thresholds, and ES/EN parity', () => {
  // 1) Floor 1 regression: Warden stays 540 HP; Tier 2 upgrades excluded from Floors 1-2
  const warden = createEnemy(1, 'boss', 540, 300, 1);
  assert.equal(warden.bossId, 'warden');
  assert.equal(warden.maxHp, 540);
  const tier2Ids = ['explosive_rounds', 'chain_lightning', 'cryo_rounds', 'shield_siphon'] as const;
  for (const f of [1, 2] as const) {
    const avail = getAvailableUpgradeIds(f);
    for (const id of tier2Ids) {
      assert.ok(!avail.includes(id), `Floor ${f} must not include Tier 2 upgrade ${id}`);
    }
    const rolled = rollUpgradeChoices(11, () => 0.37, f);
    assert.ok(rolled.every((u) => (u.minFloor ?? 1) <= 2), `Floor ${f} rolls must exclude Tier 2`);
    const shop = createShopPedestals(`shop-f${f}`, 0, () => 0.99, undefined, undefined, f);
    const upgPed = shop.find((p) => p.kind === 'shop_upgrade');
    if (upgPed?.upgradeId) {
      assert.ok((UPGRADE_CATALOG[upgPed.upgradeId].minFloor ?? 1) <= 2, `Floor ${f} shop must exclude Tier 2`);
    }
  }
  for (const f of [3, 4, 5] as const) {
    const avail = getAvailableUpgradeIds(f);
    for (const id of tier2Ids) {
      assert.ok(avail.includes(id), `Floor ${f} must include Tier 2 upgrade ${id}`);
    }
  }

  // 2) Rebalanced boss HP & gate floor math (F2-F5)
  const ibera = createEnemy(2, 'boss', 540, 300, 2);
  assert.equal(ibera.maxHp, 1650);
  assert.equal(ibera.bossGateHpFloor, Math.round((1650 * 3) / 4));
  const nameless = createEnemy(3, 'boss', 540, 300, 3);
  assert.equal(nameless.maxHp, 2650);
  assert.equal(nameless.bossGateHpFloor, Math.round((2650 * 3) / 4));
  const crucible = createEnemy(4, 'boss', 540, 300, 4);
  assert.equal(crucible.maxHp, 3600);
  assert.equal(crucible.bossGateHpFloor, Math.round((3600 * 3) / 4));
  const seraph = createEnemy(5, 'boss', 540, 300, 5);
  assert.equal(seraph.maxHp, 4800);
  assert.equal(seraph.bossGateHpFloor, Math.round((4800 * 4) / 5));

  // 3) explosive_rounds splash hits nearby enemy, never double-hits primary, never hits player
  const hExp = createCombatHarness();
  hExp.player.x = 200;
  hExp.player.y = 330;
  hExp.player.aimAngle = 0;
  hExp.player.stats = applyUpgradeToStats(hExp.player.stats, 'explosive_rounds', 0, 3);
  const primary = createEnemy(10, 'rusher', 240, 330, 3);
  const neighbor = createEnemy(11, 'rusher', 280, 330, 3);
  const hpBefore = neighbor.hp;
  const playerHpBefore = hExp.player.stats.hp;
  hExp.enemies.push(primary, neighbor);
  firePlayerWeapon(hExp.ctx);
  updateProjectiles(hExp.ctx, 0.08);
  assert.ok(neighbor.hp < hpBefore, 'explosive_rounds must splash nearby enemy');
  assert.equal(hExp.player.stats.hp, playerHpBefore, 'explosive_rounds must never damage player');

  // 4) chain_lightning jumps to 1 enemy (lvl 1) and 2 enemies (lvl 2), supports bossClones, zero recursion
  const hChain = createCombatHarness();
  hChain.player.x = 200;
  hChain.player.y = 330;
  hChain.player.aimAngle = 0;
  hChain.player.stats = applyUpgradeToStats(hChain.player.stats, 'chain_lightning', 0, 3);
  const c1 = createEnemy(20, 'rusher', 240, 330, 3);
  const c2 = createEnemy(21, 'rusher', 340, 330, 3);
  const c3 = createEnemy(22, 'rusher', 440, 330, 3);
  const c2Hp = c2.hp;
  const c3Hp = c3.hp;
  hChain.enemies.push(c1, c2, c3);
  firePlayerWeapon(hChain.ctx);
  updateProjectiles(hChain.ctx, 0.08);
  assert.equal(hChain.ctx.beams.length, 1, 'chain_lightning lvl 1 must jump once');
  assert.ok(c2.hp < c2Hp, 'chain_lightning must damage first chained neighbor');
  assert.equal(c3.hp, c3Hp, 'chain_lightning lvl 1 must not jump twice');

  hChain.ctx.beams.length = 0;
  hChain.player.stats = applyUpgradeToStats(hChain.player.stats, 'chain_lightning', 1, 3);
  c1.x = 240;
  c2.hp = c2.maxHp;
  c3.hp = c3.maxHp;
  const c3Hp2 = c3.hp;
  firePlayerWeapon(hChain.ctx);
  updateProjectiles(hChain.ctx, 0.08);
  assert.equal(hChain.ctx.beams.length, 2, 'chain_lightning lvl 2 must jump twice');
  assert.ok(c3.hp < c3Hp2, 'chain_lightning lvl 2 must damage second chained enemy');

  // 5) cryo_rounds slows common enemies safely without freezing bosses
  const hCryo = createCombatHarness();
  hCryo.player.x = 200;
  hCryo.player.y = 330;
  hCryo.player.aimAngle = 0;
  hCryo.player.stats = applyUpgradeToStats(hCryo.player.stats, 'cryo_rounds', 0, 3);
  const common = createEnemy(30, 'rusher', 240, 330, 3);
  hCryo.enemies.push(common);
  firePlayerWeapon(hCryo.ctx);
  updateProjectiles(hCryo.ctx, 0.08);
  assert.ok((common.cryoSlowTimer ?? 0) > 0, 'cryo_rounds must apply cryoSlowTimer to common enemies');
  const startX = common.x;
  common.vx = 100;
  common.vy = 0;
  common.knockVx = 0;
  common.knockVy = 0;
  common.stunTimer = 0;
  common.attackCooldown = 99;
  const cbNoop: EnemyUpdateCallbacks = {
    spawnProjectile: () => {},
    spawnMinion: () => {},
    onSniperTelegraph: () => {},
    onBossPhaseTwo: () => {},
    onBossChargeImpact: () => {},
    particles: hCryo.ctx.particles,
    floorNumber: 3,
  };
  updateEnemies([common], { ...hCryo.player, x: 900, y: 330 }, [], 0.05, cbNoop);
  assert.ok(Number.isFinite(common.x) && common.x !== startX, 'cryo slow must keep enemy moving without NaN or freeze');

  const hCryoBoss = createCombatHarness();
  hCryoBoss.player.x = 200;
  hCryoBoss.player.y = 330;
  hCryoBoss.player.aimAngle = 0;
  hCryoBoss.player.stats = applyUpgradeToStats(hCryoBoss.player.stats, 'cryo_rounds', 0, 3);
  const cryoBoss = createEnemy(31, 'boss', 260, 330, 3);
  cryoBoss.bossInvulnTimer = 0;
  hCryoBoss.enemies.push(cryoBoss);
  firePlayerWeapon(hCryoBoss.ctx);
  updateProjectiles(hCryoBoss.ctx, 0.08);
  assert.equal(cryoBoss.cryoSlowTimer ?? 0, 0, 'cryo_rounds must never slow/freeze bosses');

  // 6) shield_siphon restores +1 shield every 5 common kills, capped at maxShield
  const hSiphon = createCombatHarness();
  hSiphon.player.stats = applyUpgradeToStats(hSiphon.player.stats, 'shield_siphon', 0, 3);
  hSiphon.player.shield = 0;
  hSiphon.player.maxShield = 2;
  for (let i = 0; i < 4; i++) {
    const k = createEnemy(100 + i, 'rusher', 300, 300, 3);
    damageEnemy(hSiphon.ctx, k, 9999, 1, 0);
  }
  assert.equal(hSiphon.player.shield, 0, '4 kills must not yet trigger shield_siphon');
  const k5 = createEnemy(105, 'rusher', 300, 300, 3);
  damageEnemy(hSiphon.ctx, k5, 9999, 1, 0);
  assert.equal(hSiphon.player.shield, 1, '5th kill must restore +1 shield');
  hSiphon.player.shield = hSiphon.player.maxShield;
  for (let i = 0; i < 5; i++) {
    const k = createEnemy(120 + i, 'rusher', 300, 300, 3);
    damageEnemy(hSiphon.ctx, k, 9999, 1, 0);
  }
  assert.equal(hSiphon.player.shield, hSiphon.player.maxShield, 'shield_siphon must cap at maxShield');

  // 7) Both Pulse Carbine synergies activate accurately and mutate projectile properties
  const hBase = createCombatHarness();
  firePlayerWeapon(hBase.ctx);
  const baseProj = hBase.projectiles[0];
  const baseSpeed = Math.hypot(baseProj.vx, baseProj.vy);

  const prismStacks = new Map([['piercing', 1], ['ricochet', 1]] as const);
  assert.deepEqual(getActiveSynergies(prismStacks), ['prism_beam_synergy']);
  const hPrism = createCombatHarness();
  hPrism.ctx.upgradeStacks = prismStacks;
  hPrism.player.stats = applyUpgradeToStats(applyUpgradeToStats(hPrism.player.stats, 'piercing', 0, 3), 'ricochet', 0, 3);
  firePlayerWeapon(hPrism.ctx);
  const prismProj = hPrism.projectiles[0];
  assert.equal(prismProj.isPrismSynergy, true);
  assert.ok(Math.hypot(prismProj.vx, prismProj.vy) > baseSpeed * 1.2, 'prism_beam_synergy must boost projectile speed +25%');
  assert.ok(prismProj.damage > baseProj.damage, 'prism_beam_synergy must boost projectile damage +15%');

  const plasmaStacks = new Map([['multishot', 1], ['heavy', 1]] as const);
  assert.deepEqual(getActiveSynergies(plasmaStacks), ['plasma_cannon_synergy']);
  const hPlasma = createCombatHarness();
  hPlasma.ctx.upgradeStacks = plasmaStacks;
  hPlasma.player.stats = applyUpgradeToStats(applyUpgradeToStats(hPlasma.player.stats, 'multishot', 0, 3), 'heavy', 0, 3);
  firePlayerWeapon(hPlasma.ctx);
  assert.equal(hPlasma.projectiles[0].isPlasmaSynergy, true);
  assert.equal(hPlasma.projectiles[0].knockbackForce, 290);

  // 8) BETA strings, Tier 2 upgrades, and synergies ES/EN parity
  const es = getStrings('es');
  const en = getStrings('en');
  assert.equal(es.title.betaBadge, 'BETA');
  assert.equal(en.title.betaBadge, 'BETA');
  assert.ok(es.title.betaNotice.length > 0 && en.title.betaNotice.length > 0);
  for (const id of tier2Ids) {
    assert.ok(es.upgrades[id].name && en.upgrades[id].name);
  }
  for (const sid of SYNERGY_IDS) {
    assert.ok(es.synergies[sid].name && en.synergies[sid].name);
  }
});

test('Retro CRT overhaul: retroEffects setting persistence, pure retroFx helpers, DOM-less safety, and ES/EN parity', () => {
  // 1) Setting default, migration, invalid fallback, save & reset
  const mem = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    getItem: (k: string) => mem.get(k) ?? null,
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    removeItem: (k: string) => {
      mem.delete(k);
    },
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.equal(DEFAULT_SETTINGS.retroEffects, true);
  mockStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ brightness: 1.0 }));
  assert.equal(loadSettings(mockStorage).retroEffects, true, 'Legacy save defaults retroEffects to true');

  mockStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ retroEffects: 'yes' }));
  assert.equal(loadSettings(mockStorage).retroEffects, true, 'Invalid type falls back to true');

  saveSettings({ ...DEFAULT_SETTINGS, retroEffects: false }, mockStorage);
  assert.equal(loadSettings(mockStorage).retroEffects, false);
  assert.equal(resetSettings(mockStorage).retroEffects, true);

  // 2) Pure retroFx math helpers: clamping, NaN safety, biome palettes, polychrome foil, bounce pop
  assert.equal(computeChromaticShift(1, 1, 1, false), 0, 'Disabled retroEffects yields zero chromatic shift');
  assert.equal(computeChromaticShift(Number.NaN, -5, Number.POSITIVE_INFINITY, true), 0);
  const heavyShift = computeChromaticShift(1, 1, 1, true);
  assert.ok(heavyShift > 0 && heavyShift <= 6.5, `Shift must stay clamped: ${heavyShift}`);

  for (const theme of ['crypt', 'reactor', 'void', 'foundry', 'cryo'] as const) {
    const pal = getBiomeRetroPalette(theme);
    assert.ok(pal.glowA.startsWith('#') && pal.glowB.startsWith('#') && pal.foilA.startsWith('#'));
  }

  const hueA = computePolychromeHue(0.25, 0);
  const hueB = computePolychromeHue(1.25, 2);
  assert.match(hueA, /^hsl\(\d+, 95%, 68%\)$/);
  assert.notEqual(hueA, hueB);

  const popStart = computePopBounceScale(0.95, 1);
  const popPeak = computePopBounceScale(0.82, 1);
  const popEnd = computePopBounceScale(0.05, 1);
  assert.ok(popPeak > popStart && popPeak > popEnd, 'Damage numbers must overshoot on pop-in');

  const tilt = computeTextTilt(42);
  assert.ok(tilt >= -0.14 && tilt <= 0.14);
  assert.equal(computeTextTilt(Number.NaN), 0);

  const pulseA = computeLightPulse(0, 0, 7.5);
  const pulseB = computeLightPulse(0.45, 1.2, 7.5);
  assert.ok(pulseA >= 0.65 && pulseA <= 1.22, `Light pulse out of bounds: ${pulseA}`);
  assert.ok(pulseB >= 0.65 && pulseB <= 1.22, `Light pulse out of bounds: ${pulseB}`);
  assert.ok(computeLightPulse(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN) >= 0.65);

  const highLight = getLightQualityConfig('high', 'crypt');
  const medLight = getLightQualityConfig('medium', 'crypt');
  const lowLight = getLightQualityConfig('low', 'crypt');
  assert.ok(highLight.maxShafts > medLight.maxShafts && medLight.maxShafts > 0);
  assert.equal(lowLight.maxShafts, 0);
  assert.equal(lowLight.shaftAlpha, 0);

  const lbShaft = new LightBuffer();
  assert.equal(lbShaft.addShaft(100, 100, Number.NaN, 120, 10, 60, '#fbbf24', 0.5, highLight), false);
  assert.equal(lbShaft.addShaft(100, 100, Math.PI / 2, 120, 10, 60, '#fbbf24', 0.5, lowLight), false);
  for (let i = 0; i < highLight.maxShafts + 5; i++) {
    lbShaft.addShaft(100 + i * 20, 40, Math.PI / 2, 9999, 12, 90, '#fff', 5, highLight);
  }
  assert.equal(lbShaft.getShafts().length, highLight.maxShafts, 'Volumetric shaft cap must hold');
  assert.equal(lbShaft.getShafts()[0].length, 520, 'Shaft length must clamp to max 520');
  assert.equal(lbShaft.getShafts()[0].intensity, 1, 'Shaft intensity must clamp to max 1');
  lbShaft.setAmbientFlash('#e879f9', 0.4);
  lbShaft.clear();
  assert.equal(lbShaft.getShafts().length, 0);

  // Power FX lighting metadata & shield glow scaling
  assert.equal(computeShieldGlowIntensity(0, 0, 1.0), 0);
  const s1 = computeShieldGlowIntensity(1, 0, 1.0);
  const s3 = computeShieldGlowIntensity(3, 0, 1.0);
  const aegisGlow = computeShieldGlowIntensity(1, 2.0, 1.0);
  assert.ok(s1 > 0 && s3 > s1 && aegisGlow > s3, 'Shield & Aegis light intensity must scale properly');
  assert.equal(computeShieldGlowIntensity(Number.NaN, -1, Number.NaN), 0);

  const baseProj = {
    id: 1,
    fromPlayer: true,
    x: 0,
    y: 0,
    vx: 100,
    vy: 0,
    radius: 5,
    damage: 16,
    color: '#38bdf8',
    bouncesLeft: 0,
    pierceLeft: 0,
    homingStrength: 0,
    life: 1,
    maxLife: 1,
    trailX: 0,
    trailY: 0,
    hitIds: null,
  };
  const normalMeta = getProjectileLightMeta(baseProj, 1.0);
  const prismMeta = getProjectileLightMeta({ ...baseProj, isPrismSynergy: true }, 1.0);
  const plasmaMeta = getProjectileLightMeta({ ...baseProj, isPlasmaSynergy: true }, 1.0);
  const stormMeta = getProjectileLightMeta({ ...baseProj, isStormSynergy: true, bounceBonus: 1 }, 0.01);
  const cryoMeta = getProjectileLightMeta({ ...baseProj, cryoLevel: 1 }, 1.0);
  assert.ok(prismMeta.radius > normalMeta.radius && plasmaMeta.radius > normalMeta.radius);
  assert.ok(stormMeta.radius > normalMeta.radius && cryoMeta.radius > normalMeta.radius);
  clearPowerFxCaches();
  clearRetroFxCaches();

  // 3) ES/EN parity for retro CRT setting & Phase 3/4 art-board strings
  const esAll = getStrings('es');
  const enAll = getStrings('en');
  const es = esAll.settings;
  const en = enAll.settings;
  assert.ok(es.retroEffects.length > 0 && en.retroEffects.length > 0);
  assert.ok(es.retroEffectsHint.length > 0 && en.retroEffectsHint.length > 0);
  assert.notEqual(es.retroEffects, en.retroEffects);
  assert.ok(esAll.title.bestiary.length > 0 && enAll.title.bestiary.length > 0);
  assert.ok(esAll.title.loreLine.length > 0 && enAll.title.loreLine.length > 0);
  assert.ok(esAll.upgrade.commonBadge.length > 0 && enAll.upgrade.commonBadge.length > 0);
  assert.ok(esAll.upgrade.rareBadge.length > 0 && enAll.upgrade.rareBadge.length > 0);
  assert.ok(esAll.feedback.shopGreeting.length > 0 && enAll.feedback.shopGreeting.length > 0);
});

test('Phase 5 & 6: Challenge rooms on Floors 2-5 only, storm_bounce & cluster_nova synergies, and ES/EN parity', () => {
  // 1) Floor 1 NEVER spawns a challenge room (strict Floor 1 protection)
  const f1 = generateDungeonFloor(777, 1);
  const f1Challenges = Array.from(f1.rooms.values()).filter((r) => r.type === 'challenge');
  assert.equal(f1Challenges.length, 0, 'Floor 1 must remain free of challenge rooms');

  // 2) Floors 2-5 spawn 1 challenge room with valid spawns and at least 1 elite
  for (const floorNum of [2, 3, 4, 5] as const) {
    const floor = generateDungeonFloor(1234 + floorNum, floorNum);
    const chRooms = Array.from(floor.rooms.values()).filter((r) => r.type === 'challenge');
    assert.equal(chRooms.length, 1, `Floor ${floorNum} must include 1 challenge room`);
    const ch = chRooms[0];
    assert.ok(ch.spawns.length > 0, `Floor ${floorNum} challenge room must have spawns`);
    assert.ok(
      ch.spawns.some((s) => s.eliteModifier !== undefined),
      `Floor ${floorNum} challenge room must guarantee at least 1 elite`
    );
  }

  // 3) Storm Ricochet & Cluster Nova synergies activate accurately and behave mechanically
  assert.ok(SYNERGY_IDS.includes('storm_bounce_synergy'));
  assert.ok(SYNERGY_IDS.includes('cluster_nova_synergy'));

  const stormStacks = new Map([['ricochet', 1], ['chain_lightning', 1]] as const);
  assert.deepEqual(getActiveSynergies(stormStacks), ['storm_bounce_synergy']);

  const clusterStacks = new Map([['multishot', 1], ['explosive_rounds', 1]] as const);
  assert.deepEqual(getActiveSynergies(clusterStacks), ['cluster_nova_synergy']);

  const hCluster = createCombatHarness();
  hCluster.ctx.upgradeStacks = clusterStacks;
  hCluster.player.stats = applyUpgradeToStats(
    applyUpgradeToStats(hCluster.player.stats, 'multishot', 0, 3),
    'explosive_rounds',
    0,
    3
  );
  const target = createEnemy(901, 'rusher', 400, 300, 3);
  hCluster.enemies.push(target);
  hCluster.player.x = 300;
  hCluster.player.y = 300;
  hCluster.player.aimAngle = 0;
  firePlayerWeapon(hCluster.ctx);
  assert.equal(hCluster.projectiles[0].isClusterSynergy, true);
  // Advance projectile into enemy so explosive splash triggers 2 non-recursive cluster shards
  hCluster.projectiles.length = 1;
  hCluster.projectiles[0].x = 365;
  hCluster.projectiles[0].y = 300;
  hCluster.projectiles[0].trailX = 365;
  hCluster.projectiles[0].trailY = 300;
  hCluster.projectiles[0].vx = 900;
  hCluster.projectiles[0].vy = 0;
  updateProjectiles(hCluster.ctx, 0.05);
  const shards = hCluster.projectiles.filter((p) => p.clusterShard);
  assert.equal(shards.length, 2, 'cluster_nova_synergy must burst 2 non-recursive shrapnel bolts');

  // 4) ES/EN parity for Challenge rooms, shop sign, and new synergies
  const es = getStrings('es');
  const en = getStrings('en');
  assert.ok(es.rooms.challenge && en.rooms.challenge);
  assert.ok(es.feedback.bannerRoomChallenge && en.feedback.bannerRoomChallenge);
  assert.ok(es.feedback.challengeReward && en.feedback.challengeReward);
  assert.ok(es.feedback.shopSign && en.feedback.shopSign);
  assert.ok(es.hud.minimapLegendChallenge && en.hud.minimapLegendChallenge);
  assert.ok(es.synergies.storm_bounce_synergy.name && en.synergies.storm_bounce_synergy.name);
  assert.ok(es.synergies.cluster_nova_synergy.name && en.synergies.cluster_nova_synergy.name);
});

test('Achievements system: persistence, record sync, corruption safety, and ES/EN parity', () => {
  const mem = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    getItem: (k: string) => mem.get(k) ?? null,
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    removeItem: (k: string) => {
      mem.delete(k);
    },
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.equal(loadUnlockedAchievements(mockStorage).size, 0);
  mockStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, 'not-json');
  assert.equal(loadUnlockedAchievements(mockStorage).size, 0);

  const first = unlockAchievement('first_synergy', mockStorage);
  assert.equal(first.isNew, true);
  assert.equal(unlockAchievement('first_synergy', mockStorage).isNew, false);

  const synced = syncAchievementsFromRecords(
    {
      bestFloor: 5,
      bestRoomsCleared: 14,
      bestEnemiesDefeated: 120,
      victories: 1,
      completed: true,
      completedFloors: 5,
    },
    mockStorage
  );
  assert.ok(synced.has('first_blood'));
  assert.ok(synced.has('floor_2') && synced.has('floor_5'));
  assert.ok(synced.has('campaign_clear'));
  assert.ok(synced.has('room_sweeper'));
  assert.ok(synced.has('slayer_100'));
  assert.ok(synced.has('first_synergy'));

  const es = getStrings('es');
  const en = getStrings('en');
  assert.ok(es.title.achievements && en.title.achievements);
  assert.ok(es.feedback.itemObtainedTitle && en.feedback.itemObtainedTitle);
  assert.ok(es.feedback.continueBtn && en.feedback.continueBtn);
  for (const id of ACHIEVEMENT_IDS) {
    assert.ok(es.achievements.items[id].name && en.achievements.items[id].name);
    assert.ok(es.achievements.items[id].desc && en.achievements.items[id].desc);
  }
});

test('Audio overhaul & adaptive soundtrack: musicVolume persistence, 8 multi-section tracks, DOM-less SFX safety, and ES/EN parity', () => {
  // 1) musicVolume default, legacy migration, clamping, reset
  const mem = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    getItem: (k: string) => mem.get(k) ?? null,
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    removeItem: (k: string) => {
      mem.delete(k);
    },
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };

  assert.equal(DEFAULT_SETTINGS.musicVolume, 0.55);
  mockStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ masterVolume: 0.9 }));
  assert.equal(loadSettings(mockStorage).musicVolume, 0.55, 'Legacy save defaults musicVolume to 0.55');
  saveSettings({ ...DEFAULT_SETTINGS, musicVolume: 1.8 }, mockStorage);
  assert.equal(loadSettings(mockStorage).musicVolume, 1);
  assert.equal(resetSettings(mockStorage).musicVolume, 0.55);

  // 2) Music track catalog & anti-repetition multi-section integrity
  assert.equal(ALL_MUSIC_TRACK_IDS.length, 8);
  for (const id of ALL_MUSIC_TRACK_IDS) {
    const meta = getMusicTrackMeta(id);
    assert.ok(meta.bpm >= 80 && meta.bpm <= 160, `${id} BPM out of range: ${meta.bpm}`);
    assert.equal(meta.sectionCount, 4, `${id} must define 4 distinct sections`);
  }
  assert.equal(midiToHz(69), 440);
  assert.equal(midiToHz(Number.NaN), 440);
  assert.equal(selectTrackForContext('title', 1, false, 0), 'title');
  assert.equal(selectTrackForContext('playing', 1, false, 0), 'crypt_a');
  assert.equal(selectTrackForContext('playing', 1, false, 1), 'crypt_b');
  assert.equal(selectTrackForContext('playing', 2, false, 0), 'reactor');
  assert.equal(selectTrackForContext('playing', 3, false, 0), 'void');
  assert.equal(selectTrackForContext('playing', 4, false, 0), 'foundry');
  assert.equal(selectTrackForContext('playing', 5, false, 0), 'cryo');
  assert.equal(selectTrackForContext('playing', 3, true, 0), 'boss');
  assert.equal(selectTrackForContext('gameover', 1, false, 0), null);
  assert.equal(selectTrackForContext('victory', 5, false, 0), null);

  // 3) ProceduralAudio music channel separation + all new Foley/SFX methods safe without DOM
  const audio = new ProceduralAudio();
  audio.setMuted(false);
  audio.setVolumes(0.8, 0.5, 0.4, 0.25);
  assert.ok(Math.abs(audio.getEffectiveMusicGain() - 0.2) < 1e-6);
  audio.setMusicTrack('title');
  assert.equal(audio.getCurrentMusicTrack(), 'title');
  audio.setMusicDucked(true);
  audio.playShoot(false, 'prism');
  audio.playShoot(true, 'plasma');
  audio.playShoot(false, 'storm');
  audio.playShoot(false, 'cryo');
  audio.playShoot(false, 'cluster');
  audio.playShoot(false, 'empowered');
  audio.playShellCasing();
  audio.playDryFire();
  audio.playHitmarker('normal');
  audio.playHitmarker('crit');
  audio.playHitmarker('shield');
  audio.playHitmarker('kill');
  audio.playHitmarker('invuln');
  audio.playChainLightning();
  audio.playCryoHit();
  audio.playFootstep();
  audio.playSiphonShield();
  audio.playHeartPickup();
  audio.playRoomCleared();
  audio.playBossIntro();
  audio.playFloorAdvance();
  audio.playAchievementUnlock();
  audio.playItemReveal();
  audio.playGameStart();
  audio.playPauseToggle(true);
  audio.playPauseToggle(false);
  audio.playGameOver();
  audio.playVictoryFanfare();
  audio.playEnemyTelegraph('mystic');
  audio.playEnemyTelegraph('mortar');
  audio.playEnemyTelegraph('blink');
  audio.dispose();

  // 4) ES/EN parity for Music Volume label & Settings tabs + 7/4 meter metadata
  const esSettings = getStrings('es').settings;
  const enSettings = getStrings('en').settings;
  assert.ok(esSettings.musicVolume && enSettings.musicVolume);
  assert.notEqual(esSettings.musicVolume, enSettings.musicVolume);
  assert.equal(getMusicTrackMeta('title').stepsPerBar, 14, 'Title track uses hypnotic 7/4 meter');
  assert.equal(getMusicTrackMeta('boss').stepsPerBar, 14, 'Boss track uses urgent 7/4 meter');
  assert.equal(getMusicTrackMeta('crypt_b').stepsPerBar, 16, 'Alternate crypt track uses swung 4/4');
  for (const key of ['audio', 'display', 'gameplay', 'minimap', 'controls', 'updates'] as const) {
    assert.ok(esSettings.tabs[key] && enSettings.tabs[key]);
  }
  const tabbedHtml = renderToStaticMarkup(
    createElement(SettingsModal, {
      open: true,
      settings: DEFAULT_SETTINGS,
      appVersion: '2.1.0',
      onUpdate: () => {},
      onReset: () => {},
      onClose: () => {},
      onPlayHover: () => {},
      onPlayClick: () => {},
      onPlaySample: () => {},
    })
  );
  assert.match(tabbedHtml, /data-testid="settings-tabs"/);
  assert.match(tabbedHtml, /data-settings-tab="audio"/);
  assert.match(tabbedHtml, /data-settings-tab="display"/);
  assert.match(tabbedHtml, /data-settings-tab="controls"/);
});

test('Castle interiors, loot chests, epic combat music intensity, and expanded HUD/minimap', () => {
  // 1) All 5 new castle interior destructibles break cleanly & chests yield loot
  const castleKinds: Array<Obstacle['kind']> = ['bookshelf', 'table', 'bench', 'brazier', 'chest'];
  for (const kind of castleKinds) {
    const h = createCombatHarness();
    h.room.obstacles = [createTestObstacle(`castle-${kind}`, kind, 400, 300, 48, 36, 10)];
    h.player.x = 300;
    h.player.y = 318;
    h.player.aimAngle = 0;
    h.player.stats.projectileDamage = 40;
    firePlayerWeapon(h.ctx);
    for (let step = 0; step < 12; step++) {
      updateProjectiles(h.ctx, 0.04);
    }
    assert.equal(h.room.obstacles.length, 0, `${kind} must break cleanly via projectiles`);
    if (kind === 'chest') {
      assert.ok(h.room.pickups.length >= 3, 'Loot chest must burst multiple pickups');
    }
  }

  // 2) Generated Floor 1 start & combat rooms contain castle furniture without breaking invariants
  const f1 = generateDungeonFloor(4242, 1);
  const startRoom = f1.rooms.get(f1.startKey)!;
  assert.ok(startRoom.obstacles.some((o) => o.kind === 'bookshelf' || o.kind === 'brazier'));
  assert.ok(isRoomNavigable(startRoom));

  let sawCastleCombatProp = false;
  for (const room of f1.rooms.values()) {
    if (room.type === 'combat' && room.obstacles.some((o) =>
      o.kind === 'bookshelf' || o.kind === 'table' || o.kind === 'bench' || o.kind === 'brazier' || o.kind === 'chest'
    )) {
      sawCastleCombatProp = true;
    }
  }
  assert.equal(sawCastleCombatProp, true, 'Combat rooms should spawn castle interior props');

  // 3) Audio combat intensity + castle prop Foley safe without DOM
  const audio = new ProceduralAudio();
  audio.setCombatIntensity(true);
  audio.setCombatIntensity(false);
  audio.playChestOpen();
  audio.playPropBreak('bookshelf');
  audio.playPropBreak('table');
  audio.playPropBreak('bench');
  audio.playPropBreak('brazier');
  audio.playPropBreak('chest');
  audio.dispose();
});

test('explosions system caps active effects, cleans up expired entries, and peaks light during burst', () => {
  const nanExp = createExplosion(Number.NaN, Number.POSITIVE_INFINITY, Number.NaN, 'fire', 0.1);
  assert.equal(Number.isFinite(nanExp.x), true);
  assert.equal(Number.isFinite(nanExp.y), true);
  assert.ok(nanExp.radius >= 24 && nanExp.duration >= 0.28);

  const list: ReturnType<typeof createExplosion>[] = [];
  for (let i = 0; i < MAX_ACTIVE_EXPLOSIONS + 6; i++) {
    pushExplosion(list, createExplosion(i * 10, 100, 96, i % 2 === 0 ? 'fire' : 'boss', 0.6));
  }
  assert.equal(list.length, MAX_ACTIVE_EXPLOSIONS);

  const sample = createExplosion(200, 200, 110, 'fire', 0.7);
  sample.age = 0.4; // mid-burst peak
  const peakMeta = getExplosionLightMeta(sample);
  assert.ok(peakMeta.intensity >= 0.8);
  assert.ok(peakMeta.flash > 0);

  updateExplosions(list, 0.3);
  assert.equal(list.length, MAX_ACTIVE_EXPLOSIONS);
  updateExplosions(list, 0.4);
  assert.equal(list.length, 0);
});

test('five distinct weapons support scaling, upgrades, rolling without duplicates, and safe audio', () => {
  assert.equal(LOOTABLE_WEAPON_IDS.length, 4);
  const pulse = createWeaponInstance('pulse');
  assert.equal(pulse.level, 1);
  assert.equal(pulse.maxAmmo, null);
  assert.equal(getWeaponUpgradeCost(1), 12);
  assert.equal(getWeaponUpgradeCost(2), 20);
  assert.equal(getWeaponUpgradeCost(3), 30);
  assert.equal(getWeaponUpgradeCost(MAX_WEAPON_LEVEL), null);

  const shotgunL1 = getWeaponScaledStats(WEAPON_CATALOG.shotgun, 1);
  const shotgunL4 = getWeaponScaledStats(WEAPON_CATALOG.shotgun, 4);
  assert.ok(shotgunL4.damage > shotgunL1.damage);
  assert.ok(shotgunL4.pellets > shotgunL1.pellets);

  const railL1 = getWeaponScaledStats(WEAPON_CATALOG.rail, 1);
  const railL3 = getWeaponScaledStats(WEAPON_CATALOG.rail, 3);
  assert.ok(railL3.pierceBonus > railL1.pierceBonus);

  const smgL1 = getWeaponScaledStats(WEAPON_CATALOG.smg, 1);
  const smgL3 = getWeaponScaledStats(WEAPON_CATALOG.smg, 3);
  assert.ok(smgL3.spread < smgL1.spread);

  const infernoL1 = getWeaponScaledStats(WEAPON_CATALOG.plasma_blaster, 1);
  const infernoL3 = getWeaponScaledStats(WEAPON_CATALOG.plasma_blaster, 3);
  assert.ok(infernoL3.explosiveRadius > infernoL1.explosiveRadius);

  const picked = rollLootableWeaponId(['pulse', 'smg', 'shotgun'], () => 0.1);
  assert.ok(picked === 'rail' || picked === 'plasma_blaster');
  assert.equal(rollLootableWeaponId(['pulse', ...LOOTABLE_WEAPON_IDS]), null);

  const audio = new ProceduralAudio();
  audio.playWeaponShoot('pulse');
  audio.playWeaponShoot('smg');
  audio.playWeaponShoot('shotgun');
  audio.playWeaponShoot('rail');
  audio.playWeaponShoot('plasma_blaster');
  audio.playWeaponPickup();
  audio.playWeaponUpgrade();
  audio.playExplosion(true);
  audio.playExplosion(false);
  audio.dispose();
});

test('cosmetics store sanitizes corruption, defaults perks to 0, and buys/equips skins atomically', () => {
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const map = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
  (globalThis as { localStorage?: Storage }).localStorage = mockStorage;

  try {
    // Default perks MUST all be 0 so Floor 1 protection stays untouched
    const def = createDefaultCosmetics();
    assert.equal(def.perkLevels.starter_shards, 0);
    assert.equal(def.perkLevels.starter_heart, 0);
    assert.equal(def.perkLevels.starter_shield, 0);
    assert.equal(def.perkLevels.lucky_loot, 0);

    // Corruption safety
    map.set(COSMETICS_STORAGE_KEY, '{not-json');
    assert.equal(loadCosmetics().coins, 0);
    const sanitized = sanitizeCosmetics({
      coins: -50,
      ownedPlayerSkins: ['invalid_skin', 'crimson_knight'],
      equippedPlayerSkin: 'golden_ace',
      perkLevels: { starter_heart: 99, lucky_loot: -4 },
    });
    assert.equal(sanitized.coins, 0);
    assert.equal(sanitized.equippedPlayerSkin, 'classic');
    assert.equal(sanitized.perkLevels.starter_heart, 3);
    assert.equal(sanitized.perkLevels.lucky_loot, 0);

    // Purchasing rejects insufficient funds
    assert.equal(buyOrEquipPlayerSkin(PLAYER_SKINS[1].id).ok, false);
    assert.equal(buyOrEquipMonsterSkin(MONSTER_SKINS[1].id).ok, false);

    // Coins + perk multiplier + atomic purchase/equip
    saveCosmetics({ ...createDefaultCosmetics(), coins: 200 });
    const perkBuy = buyMetaPerk('lucky_loot');
    assert.equal(perkBuy.ok, true);
    assert.equal(perkBuy.data.perkLevels.lucky_loot, 1);

    const beforeCoins = loadCosmetics().coins;
    const afterAward = awardMetaCoins(20);
    assert.equal(afterAward.coins, beforeCoins + 23); // 20 * 1.15 = 23

    const skinBuy = buyOrEquipPlayerSkin('crimson_knight');
    assert.equal(skinBuy.ok, true);
    assert.equal(skinBuy.data.equippedPlayerSkin, 'crimson_knight');
    assert.equal(skinBuy.data.ownedPlayerSkins.includes('crimson_knight'), true);

    const monBuy = buyOrEquipMonsterSkin('toxic_neon');
    assert.equal(monBuy.ok, true);
    assert.equal(monBuy.data.equippedMonsterSkin, 'toxic_neon');
  } finally {
    if (prevStorage) {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  }
});

test('unified saveFile starts clean, sanitizes corruption, supports multi-slot BotW-style runs, and syncs tutorial/i18n', () => {
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const map = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
  (globalThis as { localStorage?: Storage }).localStorage = mockStorage;
  resetSaveFileCache();

  try {
    // 1) Fresh default save has 0 unlocked cosmetics, tutorial pending, and no runs
    const fresh = createDefaultSaveFile();
    assert.equal(fresh.tutorialCompleted, false);
    assert.equal(fresh.cosmetics.coins, 0);
    assert.deepEqual(fresh.cosmetics.ownedPlayerSkins, ['classic']);
    assert.deepEqual(fresh.cosmetics.ownedMonsterSkins, ['classic']);
    assert.equal(fresh.savedRuns.length, 0);

    // 2) Corruption fallback never crashes
    map.set(SAVE_STORAGE_KEY, '{corrupted');
    resetSaveFileCache();
    assert.equal(loadSaveFile().savedRuns.length, 0);
    assert.equal(sanitizeSaveFile(null).tutorialCompleted, false);

    // 3) Multi-slot creation, slot cap, summary formatting & deletion
    const makeSlot = (id: string, floor: FloorNumber, sec: number): SavedRunSlot => ({
      id,
      seed: 12345 + floor,
      startedAt: '2026-12-26T20:00:00.000Z',
      updatedAt: '2026-12-26T20:10:00.000Z',
      elapsedSeconds: sec,
      floorNumber: floor,
      floorTheme: floor === 2 ? 'reactor' : 'crypt',
      currentRoomKey: '4,4',
      roomsCleared: floor * 3,
      totalRooms: 10,
      enemiesDefeated: floor * 12,
      combatRoomsClearedCount: floor * 2,
      clearedRoomKeys: ['4,4'],
      visitedRoomKeys: ['4,4'],
      discoveredRoomKeys: ['4,4'],
      collectedPedestalIds: [],
      player: {
        hp: 6,
        maxHp: 6,
        shield: 1,
        maxShield: 1,
        shards: 15,
        weapons: [createWeaponInstance('pulse', 2)],
        activeWeaponIndex: 0,
        offhandRelic: null,
        stats: createBasePlayerStats(),
        upgradeStacks: [['heavy', 1]],
      },
      runStats: {
        enemiesDefeated: floor * 12,
        roomsCleared: floor * 3,
        totalCombatRooms: 10,
        elapsedSeconds: sec,
        upgradesCollected: 1,
        shardsCollected: 15,
        damageTaken: 2,
        seed: 12345 + floor,
      },
    });

    for (let i = 0; i < MAX_SAVED_RUN_SLOTS + 2; i++) {
      upsertSavedRunSlot(makeSlot(`run-${i}`, ((i % 5) + 1) as FloorNumber, 65 + i * 30));
    }
    const afterCap = loadSaveFile();
    assert.equal(afterCap.savedRuns.length, MAX_SAVED_RUN_SLOTS);

    const summaries = getSavedRunSummaries(afterCap);
    assert.equal(summaries.length, MAX_SAVED_RUN_SLOTS);
    assert.equal(summaries[0].primaryWeaponLevel, 2);

    const afterDelete = deleteSavedRunSlot(summaries[0].id);
    assert.equal(afterDelete.savedRuns.length, MAX_SAVED_RUN_SLOTS - 1);

    markTutorialCompleted(true);
    assert.equal(loadSaveFile().tutorialCompleted, true);
    assert.equal(formatPlayTime(125), '02:05');
    assert.equal(formatPlayTime(3725), '01:02:05');

    // 4) ES/EN parity for intro, tutorial, and saves
    const es = getStrings('es');
    const en = getStrings('en');
    assert.notEqual(es.title.resume, en.title.resume);
    assert.notEqual(es.intro.tagline, en.intro.tagline);
    assert.notEqual(es.tutorial.title, en.tutorial.title);
    assert.notEqual(es.saves.title, en.saves.title);
  } finally {
    resetSaveFileCache();
    if (prevStorage) {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  }
});



