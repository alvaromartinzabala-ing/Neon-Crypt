import { clamp } from './physics';
import {
  ActiveUpgradeEntry,
  DungeonFloor,
  EnemyEntity,
  GamePhase,
  HudSnapshot,
  MinimapRoomCell,
  PlayerEntity,
  RoomData,
  RunStats,
  UpgradeDefinition,
  UpgradeId,
  WeaponHudSlot,
} from './types';
import { UPGRADE_CATALOG } from './upgrades';
import { WEAPON_CATALOG } from './weapons';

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
}

export function buildHudSnapshot(input: HudBuildInput): HudSnapshot {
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
    activeUpgrades.push({
      id,
      name: def.name,
      shortLabel: def.shortLabel,
      accent: def.accent,
      stacks,
    });
  }

  const weapons: WeaponHudSlot[] = input.player.weapons.map((w, idx) => {
    const def = WEAPON_CATALOG[w.id];
    return {
      id: w.id,
      name: def.name,
      shortRole: def.shortRole,
      ammo: w.ammo,
      maxAmmo: w.maxAmmo,
      magAmmo: w.magAmmo,
      magSize: w.magSize,
      empowered: w.empoweredShots > 0,
      accent: def.accent,
      active: idx === input.player.activeWeaponIndex,
    };
  });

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
    activeUpgrades,
    minimap,
    gridSize: input.floor.gridSize,
    boss: bossEntity
      ? {
          name: 'THE WARDEN',
          hp: Math.max(0, Math.ceil(bossEntity.hp)),
          maxHp: bossEntity.maxHp,
          ghostHp: Math.max(bossEntity.hp, input.bossGhostHp),
          enraged: bossEntity.bossEnraged,
        }
      : null,
    upgradeChoices: input.upgradeChoices,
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
    showDamageNumbers: input.showDamageNumbers ?? true,
    bannerText: input.bannerText,
    bannerTone: input.bannerTone,
  };
}
