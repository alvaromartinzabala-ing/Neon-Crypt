import { ProceduralAudio } from './audio';
import { createSeededRng, createShopPedestals, findClearFloorPoint } from './dungeon';
import { ParticlePool } from './entities';
import { clamp, dist, swapRemove } from './physics';
import {
  COLORS,
  EnemyEntity,
  Pedestal,
  PlayerEntity,
  RoomData,
  RunStats,
  UpgradeId,
  WeaponId,
  WORLD,
} from './types';

export interface InteractionMutableState {
  floorSeed: number;
  combatRoomsClearedCount: number;
  shopFeedbackCooldown: number;
  interactPressed: boolean;
}

export interface InteractionContext {
  state: InteractionMutableState;
  room: RoomData;
  player: PlayerEntity;
  enemies: EnemyEntity[];
  particles: ParticlePool;
  audio: ProceduralAudio;
  runStats: RunStats;
  openUpgradeModal: (victoryAfter: boolean) => void;
  equipSpecialWeapon: (weaponId: WeaponId) => void;
  applyNamedUpgrade: (id: UpgradeId) => void;
  spawnFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  showBanner: (text: string, tone: 'info' | 'danger' | 'gold', duration?: number) => void;
  emitHud: () => void;
}

export function updateRoomInteractions(ctx: InteractionContext, dt: number): void {
  const pedestals = ctx.room.pedestals;
  for (let i = 0; i < pedestals.length; i++) {
    const ped = pedestals[i];
    if (ped.collected) continue;
    ped.pulse += dt;

    const inRange =
      dist(ctx.player.x, ctx.player.y, ped.x, ped.y) <=
      ped.radius + ctx.player.radius + 10;

    if (!inRange) {
      ped.chargeProgress = Math.max(0, ped.chargeProgress - dt * 3.5);
      continue;
    }

    if (ped.cost === 0) {
      activatePedestal(ctx, ped);
      break;
    }

    if (ctx.state.interactPressed) {
      ped.chargeProgress = 1;
    } else {
      ped.chargeProgress = Math.min(1, ped.chargeProgress + dt / 0.45);
    }

    if (ped.chargeProgress >= 1) {
      const bought = activatePedestal(ctx, ped);
      if (!bought) {
        ped.chargeProgress = 0;
      }
      break;
    }
  }
}

export function activatePedestal(ctx: InteractionContext, ped: Pedestal): boolean {
  if (ped.kind === 'upgrade_choice') {
    ped.collected = true;
    ctx.openUpgradeModal(false);
    return true;
  }

  if (ped.kind === 'weapon_free' && ped.weaponId) {
    ped.collected = true;
    ctx.equipSpecialWeapon(ped.weaponId);
    return true;
  }

  if (ctx.player.shards < ped.cost) {
    if (ctx.state.shopFeedbackCooldown <= 0) {
      ctx.state.shopFeedbackCooldown = 0.85;
      ctx.spawnFloatingText(
        ped.x,
        ped.y - 26,
        `FALTAN ${ped.cost - ctx.player.shards} ◆`,
        '#fb7185',
        0.9
      );
    }
    return false;
  }

  if (ped.kind === 'shop_heal') {
    if (ctx.player.stats.hp >= ctx.player.stats.maxHp) {
      if (ctx.state.shopFeedbackCooldown <= 0) {
        ctx.state.shopFeedbackCooldown = 0.85;
        ctx.spawnFloatingText(ped.x, ped.y - 26, 'VIDA AL MÁXIMO', '#94a3b8', 0.9);
      }
      return false;
    }
    ctx.player.shards -= ped.cost;
    ctx.player.stats.hp = Math.min(ctx.player.stats.maxHp, ctx.player.stats.hp + 2);
    ped.collected = true;
    ctx.audio.playShopBuy();
    ctx.particles.ring(ped.x, ped.y, '#ff2a5f', 16, 0.4);
    ctx.spawnFloatingText(ctx.player.x, ctx.player.y - 16, '+1 ♥', '#ff2a5f', 1.1);
    ctx.emitHud();
    return true;
  }

  if (ped.kind === 'shop_shield') {
    if (ctx.player.shield >= ctx.player.maxShield) {
      if (ctx.state.shopFeedbackCooldown <= 0) {
        ctx.state.shopFeedbackCooldown = 0.85;
        ctx.spawnFloatingText(ped.x, ped.y - 26, 'ESCUDO LLENO', '#94a3b8', 0.9);
      }
      return false;
    }
    ctx.player.shards -= ped.cost;
    ctx.player.shield = Math.min(ctx.player.maxShield, ctx.player.shield + 1);
    ped.collected = true;
    ctx.audio.playShopBuy();
    ctx.particles.ring(ctx.player.x, ctx.player.y, COLORS.PLAYER_SHIELD, 18, 0.42);
    ctx.spawnFloatingText(
      ctx.player.x,
      ctx.player.y - 16,
      '+1 ESCUDO',
      COLORS.PLAYER_SHIELD,
      1.1
    );
    ctx.emitHud();
    return true;
  }

  if (ped.kind === 'shop_upgrade' && ped.upgradeId) {
    ctx.player.shards -= ped.cost;
    ped.collected = true;
    ctx.audio.playShopBuy();
    ctx.applyNamedUpgrade(ped.upgradeId);
    ctx.emitHud();
    return true;
  }

  if (ped.kind === 'shop_weapon' && ped.weaponId) {
    ctx.player.shards -= ped.cost;
    ped.collected = true;
    ctx.audio.playShopBuy();
    ctx.equipSpecialWeapon(ped.weaponId);
    return true;
  }

  if (ped.kind === 'shop_reroll') {
    let prevUpgrade: UpgradeId | undefined;
    let prevWeapon: WeaponId | undefined;
    for (let i = 0; i < ctx.room.pedestals.length; i++) {
      const existing = ctx.room.pedestals[i];
      if (existing.kind === 'shop_upgrade') prevUpgrade = existing.upgradeId;
      if (existing.kind === 'shop_weapon') prevWeapon = existing.weaponId;
    }

    ctx.player.shards -= ped.cost;
    ctx.room.rerollCount++;
    const rng = createSeededRng((ctx.state.floorSeed + ctx.room.rerollCount * 7919) >>> 0);
    ctx.room.pedestals = createShopPedestals(
      ctx.room.key,
      ctx.room.rerollCount,
      rng,
      prevUpgrade,
      prevWeapon
    );
    ctx.audio.playShopBuy();
    ctx.particles.ring(ped.x, ped.y, COLORS.SHOP, 22, 0.45);
    ctx.showBanner('STOCK ACTUALIZADO', 'gold', 1.5);
    ctx.emitHud();
    return true;
  }

  return false;
}

export function updatePickups(ctx: InteractionContext, dt: number): void {
  const pickups = ctx.room.pickups;
  const wt = WORLD.WALL_THICKNESS;
  let hudDirty = false;

  for (let i = pickups.length - 1; i >= 0; i--) {
    const item = pickups[i];
    item.age += dt;

    const d = dist(item.x, item.y, ctx.player.x, ctx.player.y);

    if (item.kind === 'shard') {
      if (ctx.room.cleared && item.age > 0.18) {
        item.magnetized = true;
      }
      if (item.magnetized || d < 78) {
        const ang = Math.atan2(ctx.player.y - item.y, ctx.player.x - item.x);
        const pullSpeed = item.magnetized ? 540 : 280;
        item.vx += (Math.cos(ang) * pullSpeed - item.vx) * Math.min(1, 10 * dt);
        item.vy += (Math.sin(ang) * pullSpeed - item.vy) * Math.min(1, 10 * dt);
      } else {
        const damp = Math.exp(-5.5 * dt);
        item.vx *= damp;
        item.vy *= damp;
      }
    } else {
      if (ctx.player.stats.hp < ctx.player.stats.maxHp && d < 64) {
        const ang = Math.atan2(ctx.player.y - item.y, ctx.player.x - item.x);
        item.vx += (Math.cos(ang) * 240 - item.vx) * Math.min(1, 8 * dt);
        item.vy += (Math.sin(ang) * 240 - item.vy) * Math.min(1, 8 * dt);
      } else {
        const damp = Math.exp(-6 * dt);
        item.vx *= damp;
        item.vy *= damp;
      }
    }

    item.x = clamp(item.x + item.vx * dt, wt + 14, WORLD.ROOM_WIDTH - wt - 14);
    item.y = clamp(item.y + item.vy * dt, wt + 14, WORLD.ROOM_HEIGHT - wt - 14);

    if (d <= ctx.player.radius + 14) {
      if (item.kind === 'shard') {
        ctx.player.shards += item.value;
        ctx.runStats.shardsCollected += item.value;
        ctx.audio.playShardPickup();
        ctx.particles.burst(item.x, item.y, COLORS.SHARD, 4, 30, 95, 2, 3.5, 0.12, 0.24, 'diamond');
        ctx.spawnFloatingText(
          ctx.player.x,
          ctx.player.y - 16,
          `+${item.value}`,
          COLORS.SHARD,
          0.85
        );
        swapRemove(pickups, i);
        hudDirty = true;
      } else if (item.kind === 'half_heart' && ctx.player.stats.hp < ctx.player.stats.maxHp) {
        ctx.player.stats.hp = Math.min(ctx.player.stats.maxHp, ctx.player.stats.hp + item.value);
        ctx.audio.playShopBuy();
        ctx.particles.burst(item.x, item.y, '#ff2a5f', 7, 40, 120, 2.5, 4.5, 0.16, 0.3, 'diamond');
        ctx.spawnFloatingText(ctx.player.x, ctx.player.y - 16, '+½♥', '#ff2a5f', 1.0);
        swapRemove(pickups, i);
        hudDirty = true;
      }
    }
  }

  if (hudDirty) {
    ctx.emitHud();
  }
}

export function checkRoomCleared(ctx: InteractionContext): void {
  if (ctx.room.cleared || ctx.room.type === 'boss') return;

  for (let i = 0; i < ctx.enemies.length; i++) {
    if (!ctx.enemies[i].dying) return;
  }

  ctx.room.cleared = true;
  ctx.runStats.roomsCleared++;
  ctx.state.combatRoomsClearedCount++;
  ctx.audio.playDoorOpen();

  for (let i = 0; i < ctx.room.pickups.length; i++) {
    const pickup = ctx.room.pickups[i];
    if (pickup.kind === 'shard') {
      pickup.magnetized = true;
    }
  }

  if (ctx.state.combatRoomsClearedCount % 2 === 0 && !ctx.room.rewardSpawned) {
    ctx.room.rewardSpawned = true;
    const pos = findClearFloorPoint(
      WORLD.ROOM_WIDTH / 2,
      WORLD.ROOM_HEIGHT / 2,
      ctx.room.obstacles,
      38
    );
    ctx.room.pedestals.push({
      id: `${ctx.room.key}-reward`,
      kind: 'upgrade_choice',
      x: pos.x,
      y: pos.y,
      radius: 26,
      collected: false,
      label: 'MEJORA',
      sublabel: 'Elige 1 de 3',
      cost: 0,
      pulse: 0,
      chargeProgress: 0,
    });
    ctx.particles.ring(pos.x, pos.y, COLORS.TREASURE, 18, 0.5);
    ctx.showBanner('RECOMPENSA', 'gold', 1.8);
  } else {
    ctx.showBanner('DESPEJADA', 'info', 1.2);
  }

  ctx.emitHud();
}
