import { GameSettings, PlayerRecords, DEFAULT_SETTINGS, DEFAULT_RECORDS } from './settings';
import { getLocalizedRelic, getLocalizedWeapon, getLocalizedUpgrade, getStrings } from './i18n';
import { clamp, dist } from './physics';
import {
  ActiveUpgradeEntry,
  BossId,
  COLORS,
  DungeonFloor,
  EnemyEntity,
  FloorNumber,
  GamePhase,
  HudSnapshot,
  ItemRevealInfo,
  MinimapRoomCell,
  OffhandHudSlot,
  PlayerEntity,
  RoomData,
  RunStats,
  UpgradeDefinition,
  UpgradeId,
  WeaponHudSlot,
  WORLD,
} from './types';
import { OFFHAND_RELIC_CATALOG } from './offhand';
import { UPGRADE_CATALOG } from './upgrades';
import { getWeaponScaledStats, getWeaponUpgradeCost, MAX_WEAPON_LEVEL, WEAPON_CATALOG } from './weapons';

export interface HudBuildInput {
  phase: GamePhase;
  floor: DungeonFloor;
  currentRoom: RoomData;
  player: PlayerEntity;
  enemies: EnemyEntity[];
  bossGhostHp: number;
  doorsLocked: boolean;
  upgradeStacks: Map<UpgradeId, number>;
  upgradeChoices: UpgradeDefinition[];
  runStats: RunStats;
  muted: boolean;
  bannerText: string | null;
  bannerTone: 'info' | 'danger' | 'gold';
  showDamageNumbers?: boolean;
  settings?: GameSettings;
  fps?: number;
  records?: PlayerRecords;
  minimapExpanded?: boolean;
  bossIntro?: { bossId: BossId; timer: number; duration: number } | null;
  itemReveal?: ItemRevealInfo | null;
  floorTransition?: {
    stage: 'fade_out' | 'title_hold' | 'fade_in';
    floorNumber: FloorNumber;
    alpha: number;
  } | null;
  metaCoins?: number;
}

export function buildHudSnapshot(input: HudBuildInput): HudSnapshot {
  const settings = input.settings ?? DEFAULT_SETTINGS;
  const fps = input.fps ?? 0;
  const records = input.records ?? DEFAULT_RECORDS;
  const showDamageNumbers = input.showDamageNumbers ?? settings.showDamageNumbers;
  const lang = settings.language;
  let bossEntity: EnemyEntity | null = null;
  let enemiesRemaining = 0;

  for (let i = 0; i < input.enemies.length; i++) {
    const e = input.enemies[i];
    if (e.dying) continue;
    enemiesRemaining++;
    if (e.kind === 'boss') {
      bossEntity = e;
    }
  }

  const canFastTravelNow = !input.doorsLocked && enemiesRemaining === 0;
  const dashReadyRatio =
    input.player.dashCooldown <= 0
      ? 1
      : clamp(1 - input.player.dashCooldown / input.player.dashMaxCooldown, 0, 1);

  let clearedTotal = 0;
  const minimap: MinimapRoomCell[] = [];
  for (const room of input.floor.rooms.values()) {
    if (room.visited && room.cleared) clearedTotal++;
    if (!room.discovered) continue;
    const isCurrent = room.key === input.currentRoom.key;
    minimap.push({
      key: room.key,
      gx: room.gx,
      gy: room.gy,
      type: room.type,
      discovered: room.discovered,
      visited: room.visited,
      cleared: room.cleared,
      isCurrent,
      canFastTravel: canFastTravelNow && !isCurrent && room.visited && room.cleared,
      doors: { ...room.doors },
    });
  }

  const activeUpgrades: ActiveUpgradeEntry[] = [];
  for (const [id, stacks] of input.upgradeStacks.entries()) {
    const def = UPGRADE_CATALOG[id];
    const loc = getLocalizedUpgrade(id, lang);
    activeUpgrades.push({
      id,
      name: loc.name || def.name,
      shortLabel: loc.shortLabel || def.shortLabel,
      accent: def.accent,
      stacks,
    });
  }

  const weapons: WeaponHudSlot[] = input.player.weapons.map((w, idx) => {
    const def = WEAPON_CATALOG[w.id];
    const loc = getLocalizedWeapon(w.id, lang);
    const level = Math.max(1, w.level ?? 1);
    const scaled = getWeaponScaledStats(def, level);
    const upgradeCost = getWeaponUpgradeCost(level);
    return {
      id: w.id,
      name: loc.name || def.name,
      shortRole: loc.shortRole || def.shortRole,
      ammo: w.ammo,
      maxAmmo: w.maxAmmo,
      magAmmo: w.magAmmo,
      magSize: w.magSize || scaled.magSize,
      empowered: w.empoweredShots > 0,
      accent: def.accent,
      active: idx === input.player.activeWeaponIndex,
      level,
      maxLevel: MAX_WEAPON_LEVEL,
      upgradeCost,
      canUpgrade: upgradeCost !== null && input.player.shards >= upgradeCost,
      rarity: def.rarity,
    };
  });

  let offhandRelic: OffhandHudSlot | null = null;
  if (input.player.offhandRelic) {
    const relDef = OFFHAND_RELIC_CATALOG[input.player.offhandRelic];
    const relLoc = getLocalizedRelic(input.player.offhandRelic, lang);
    offhandRelic = {
      id: input.player.offhandRelic,
      name: relLoc.name,
      shortRole: relLoc.shortRole,
      mode: relDef.mode,
      accent: relDef.accent,
      glowColor: relDef.glowColor,
      aegisRemaining: input.player.aegisTimer,
    };
  }

  const upgradeChoices: UpgradeDefinition[] = input.upgradeChoices.map((choice) => {
    const loc = getLocalizedUpgrade(choice.id, lang);
    return {
      ...choice,
      name: loc.name || choice.name,
      shortLabel: loc.shortLabel || choice.shortLabel,
      description: loc.description || choice.description,
      effectText: loc.effectText || choice.effectText,
    };
  });

  const strings = getStrings(lang);
  const bossId: BossId = bossEntity?.bossId ?? 'warden';
  const resolvedBossName =
    bossId === 'warden' ? strings.hud.bossName : strings.bosses[bossId].name;

  let bossIntro: HudSnapshot['bossIntro'] = null;
  if (input.bossIntro && input.bossIntro.timer > 0) {
    const info = strings.bosses[input.bossIntro.bossId];
    const elapsed = input.bossIntro.duration - input.bossIntro.timer;
    const fadeIn = clamp(elapsed / 0.28, 0, 1);
    const fadeOut = clamp(input.bossIntro.timer / 0.42, 0, 1);
    const accent =
      input.bossIntro.bossId === 'ibera_lord'
        ? COLORS.IBERA_LORD
        : input.bossIntro.bossId === 'nameless'
          ? COLORS.NAMELESS
          : input.bossIntro.bossId === 'crucible'
            ? COLORS.CRUCIBLE
            : input.bossIntro.bossId === 'cryo_seraph'
              ? COLORS.CRYO_SERAPH
              : COLORS.BOSS;
    bossIntro = {
      name: info.name,
      subtitle: info.subtitle,
      accent,
      alpha: Math.min(fadeIn, fadeOut),
    };
  }

  return {
    phase: input.phase,
    hp: input.player.stats.hp,
    maxHp: input.player.stats.maxHp,
    shield: input.player.shield,
    maxShield: input.player.maxShield,
    shards: input.player.shards,
    dashReadyRatio,
    isDashing: input.player.dashTimer > 0,
    currentRoomType: input.currentRoom.type,
    roomsCleared: clearedTotal,
    totalRooms: input.floor.totalRooms,
    enemiesRemaining,
    doorsLocked: input.doorsLocked,
    canFastTravelNow,
    weapons,
    offhandRelic,
    aegisActiveRemaining: input.player.aegisTimer,
    activeUpgrades,
    minimap,
    gridSize: input.floor.gridSize,
    boss: bossEntity
      ? {
          name: resolvedBossName,
          hp: Math.max(0, Math.ceil(bossEntity.hp)),
          maxHp: bossEntity.maxHp,
          ghostHp: Math.max(bossEntity.hp, input.bossGhostHp),
          enraged: bossEntity.bossEnraged,
          bossId,
          phase: bossEntity.bossPhase ?? 1,
          maxPhases: bossEntity.bossMaxPhases ?? 2,
          invulnerable: (bossEntity.bossInvulnTimer ?? 0) > 0,
        }
      : null,
    upgradeChoices,
    runStats: { ...input.runStats },
    muted: input.muted,
    reloadProgress:
      input.player.reloadTimer > 0
        ? clamp(
            1 - input.player.reloadTimer / Math.max(0.01, input.player.reloadDuration),
            0,
            1
          )
        : null,
    reloadWindowStart: input.player.reloadWindowStart,
    reloadWindowEnd: input.player.reloadWindowEnd,
    activeReloadLocked: input.player.activeReloadLocked,
    showDamageNumbers,
    bannerText: input.bannerText,
    bannerTone: input.bannerTone,
    settings,
    fps,
    records,
    floorNumber: input.floor.floorNumber ?? 1,
    totalFloors: WORLD.TOTAL_FLOORS,
    floorTheme: input.floor.theme ?? 'crypt',
    minimapExpanded: input.minimapExpanded ?? false,
    bossIntro,
    itemReveal: input.itemReveal ?? null,
    floorTransition: input.floorTransition ?? null,
    floorPortalReady: Boolean(input.currentRoom.floorExitPortal?.active),
    canInteract: computeCanInteract(input.phase, input.currentRoom, input.player),
    metaCoins: input.metaCoins ?? 0,
    activeWeaponIndex: input.player.activeWeaponIndex,
  };
}

function computeCanInteract(
  phase: GamePhase,
  room: RoomData,
  player: PlayerEntity
): boolean {
  if (phase !== 'playing') return false;
  const portal = room.floorExitPortal;
  if (
    portal?.active &&
    dist(player.x, player.y, portal.x, portal.y) <= portal.radius + player.radius + 16
  ) {
    return true;
  }
  for (let i = 0; i < room.pedestals.length; i++) {
    const ped = room.pedestals[i];
    if (ped.collected) continue;
    if (ped.cost <= 0 && !(ped.kind === 'relic_free' && player.offhandRelic !== null)) {
      continue;
    }
    if (dist(player.x, player.y, ped.x, ped.y) <= ped.radius + player.radius + 10) {
      return true;
    }
  }
  if (player.offhandRelic !== null) {
    for (let i = 0; i < room.pickups.length; i++) {
      const item = room.pickups[i];
      if (item.kind !== 'relic' || !item.relicId) continue;
      if (dist(player.x, player.y, item.x, item.y) <= player.radius + 16) {
        return true;
      }
    }
  }
  return false;
}
