import { unlockAchievement } from './achievements';
import { ProceduralAudio } from './audio';
import { createSeededRng, createShopPedestals, findClearFloorPoint } from './dungeon';
import { ParticlePool } from './entities';
import { getLocalizedRelic, getLocalizedUpgrade, getLocalizedWeapon, getStrings, I18nStrings } from './i18n';
import {
  circleIntersectsRect,
  clamp,
  dist,
  resolveEntitySlidingCollisions,
  segmentIntersectsCircle,
  swapRemove,
} from './physics';
import { Language } from './settings';
import { OFFHAND_RELIC_CATALOG, rollOffhandRelicId } from './offhand';
import { rollLootableWeaponId, WEAPON_CATALOG } from './weapons';
import type { ExplosionVariant } from './explosions';
import {
  COLORS,
  EnemyEntity,
  FloorHazard,
  FloorNumber,
  OffhandRelicId,
  Pedestal,
  PlayerEntity,
  RoomData,
  RoomDecal,
  RunStats,
  UpgradeId,
  WeaponId,
  WORLD,
} from './types';

export function updateCombatZones(
  ctx: InteractionContext,
  onDamagePlayer: (amount: number, sx: number, sy: number) => void,
  onDamageEnemy: (enemy: EnemyEntity, amount: number, sx: number, sy: number) => void,
  dt: number
): void {
  const zones = ctx.room.combatZones;
  if (!zones || zones.length === 0) return;
  const player = ctx.player;
  const wt = WORLD.WALL_THICKNESS;

  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    z.timer -= dt;
    if (z.hitPlayerCooldown > 0) {
      z.hitPlayerCooldown = Math.max(0, z.hitPlayerCooldown - dt);
    }

    if (z.armDelay > 0) {
      z.armDelay -= dt;
      if (z.armDelay <= 0 && !z.triggered) {
        if (z.kind === 'mortar_strike' || z.kind === 'explosive_elite' || z.kind === 'ember_nova') {
          z.triggered = true;
          ctx.audio.playExplosion(z.radius >= 95);
          ctx.spawnExplosion?.(z.x, z.y, Math.max(66, z.radius * 0.9), 'fire', 0.66);
          ctx.particles.ring(z.x, z.y, z.color, z.radius * 0.75, 0.34);
          ctx.particles.burst(z.x, z.y, z.color, 18, 60, 240, 3, 6.5, 0.2, 0.45, 'diamond');
          if (
            player.dashTimer <= 0 &&
            dist(player.x, player.y, z.x, z.y) <= z.radius + player.radius * 0.55
          ) {
            onDamagePlayer(z.damage, z.x, z.y);
          }
          if (z.kind === 'explosive_elite') {
            for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx++) {
              const en = ctx.enemies[eIdx];
              if (!en.dying && dist(en.x, en.y, z.x, z.y) <= z.radius + en.radius) {
                onDamageEnemy(en, 24, z.x, z.y);
              }
            }
          }
        } else if (z.kind === 'water_wave') {
          z.triggered = true;
          ctx.audio.playTrapActivate('electric_floor');
        } else if (z.kind === 'magma_pool' || z.kind === 'magma_lane') {
          z.triggered = true;
          ctx.audio.playTrapActivate('laser_emitter');
        } else if (z.kind === 'seismic_ring') {
          z.triggered = true;
          ctx.audio.playTrapActivate('spikes');
          ctx.particles.ring(z.x, z.y, z.color, z.radius + 10, 0.38);
        } else if (z.kind === 'star_fall') {
          z.triggered = true;
          ctx.audio.playTrapActivate('spikes');
          ctx.particles.ring(z.x, z.y, z.color, z.radius * 0.85, 0.34);
          ctx.particles.burst(z.x, z.y, '#e0f2fe', 14, 60, 220, 2.5, 5.5, 0.2, 0.42, 'diamond');
          if (
            player.dashTimer <= 0 &&
            dist(player.x, player.y, z.x, z.y) <= z.radius + player.radius * 0.45
          ) {
            onDamagePlayer(z.damage, z.x, z.y);
          }
        } else if (z.kind === 'prism_beam') {
          z.triggered = true;
          ctx.audio.playTrapActivate('laser_emitter');
        } else if (z.kind === 'frost_zone') {
          z.triggered = true;
        }
      }
      if (z.timer <= 0) {
        swapRemove(zones, i);
      }
      continue;
    }

    if (z.kind === 'water_wave') {
      z.x += (z.vx ?? 0) * dt;
      z.y += (z.vy ?? 0) * dt;
      const w = z.w ?? 34;
      const h = z.h ?? 34;
      if (
        z.x + w < wt - 20 ||
        z.x > WORLD.ROOM_WIDTH - wt + 20 ||
        z.y + h < wt - 20 ||
        z.y > WORLD.ROOM_HEIGHT - wt + 20
      ) {
        swapRemove(zones, i);
        continue;
      }

      if (
        player.dashTimer <= 0 &&
        z.hitPlayerCooldown <= 0 &&
        circleIntersectsRect(player.x, player.y, player.radius - 2, { x: z.x, y: z.y, w, h })
      ) {
        const gaps = z.gapCenters ?? [];
        const halfGap = (z.gapWidth ?? 108) * 0.5 - player.radius * 0.25;
        const axisPos = z.orientation === 'vertical' ? player.y : player.x;
        let inSafeGap = false;
        for (let g = 0; g < gaps.length; g++) {
          if (Math.abs(axisPos - gaps[g]) <= halfGap) {
            inSafeGap = true;
            break;
          }
        }
        if (!inSafeGap) {
          onDamagePlayer(z.damage, z.x + w / 2, z.y + h / 2);
          z.hitPlayerCooldown = 0.85;
        }
      }
    } else if (z.kind === 'electric_trail') {
      if (
        player.dashTimer <= 0 &&
        z.hitPlayerCooldown <= 0 &&
        dist(player.x, player.y, z.x, z.y) <= z.radius + player.radius * 0.55
      ) {
        onDamagePlayer(z.damage, z.x, z.y);
        z.hitPlayerCooldown = 0.75;
      }
    } else if (z.kind === 'void_shrink') {
      const rect = { x: z.x, y: z.y, w: z.w ?? 0, h: z.h ?? 0 };
      if (
        player.dashTimer <= 0 &&
        z.hitPlayerCooldown <= 0 &&
        circleIntersectsRect(player.x, player.y, player.radius - 3, rect)
      ) {
        onDamagePlayer(z.damage, z.x + rect.w / 2, z.y + rect.h / 2);
        z.hitPlayerCooldown = 0.9;
      }
    } else if (z.kind === 'magma_pool') {
      if (
        player.dashTimer <= 0 &&
        z.hitPlayerCooldown <= 0 &&
        dist(player.x, player.y, z.x, z.y) <= z.radius + player.radius * 0.45
      ) {
        onDamagePlayer(z.damage, z.x, z.y);
        z.hitPlayerCooldown = 0.8;
      }
    } else if (z.kind === 'magma_lane') {
      const rect = { x: z.x, y: z.y, w: z.w ?? 0, h: z.h ?? 0 };
      if (
        player.dashTimer <= 0 &&
        z.hitPlayerCooldown <= 0 &&
        circleIntersectsRect(player.x, player.y, player.radius - 3, rect)
      ) {
        onDamagePlayer(z.damage, z.x + rect.w / 2, z.y + rect.h / 2);
        z.hitPlayerCooldown = 0.8;
      }
    } else if (z.kind === 'seismic_ring') {
      const maxR = z.w ?? 380;
      const bandHalf = (z.h ?? 40) * 0.5;
      z.radius = Math.min(maxR, z.radius + 195 * dt);
      const d = dist(player.x, player.y, z.x, z.y);
      if (
        player.dashTimer <= 0 &&
        z.hitPlayerCooldown <= 0 &&
        Math.abs(d - z.radius) <= bandHalf + player.radius * 0.35
      ) {
        onDamagePlayer(z.damage, z.x, z.y);
        z.hitPlayerCooldown = 0.6;
      }
      if (z.radius >= maxR) {
        z.timer = 0;
      }
    } else if (z.kind === 'frost_zone') {
      if (player.dashTimer <= 0 && dist(player.x, player.y, z.x, z.y) <= z.radius) {
        player.frostSlowTimer = Math.max(player.frostSlowTimer ?? 0, 0.25);
      }
    } else if (z.kind === 'prism_beam') {
      const ang = (z.vx ?? 0) + (z.vy ?? 0) * dt;
      z.vx = ang;
      const len = z.w ?? 540;
      const halfW = z.h ?? 10;
      const ex = z.x + Math.cos(ang) * len;
      const ey = z.y + Math.sin(ang) * len;
      if (
        player.dashTimer <= 0 &&
        z.hitPlayerCooldown <= 0 &&
        segmentIntersectsCircle(z.x, z.y, ex, ey, player.x, player.y, halfW + player.radius * 0.45)
      ) {
        onDamagePlayer(z.damage, z.x, z.y);
        z.hitPlayerCooldown = 0.75;
      }
    } else if (z.kind === 'vortex_pull') {
      const d = dist(player.x, player.y, z.x, z.y);
      if (player.dashTimer <= 0 && d > 46 && d <= z.radius) {
        const pull = 122 * (1 - d / (z.radius * 1.45));
        const nx = (z.x - player.x) / d;
        const ny = (z.y - player.y) / d;
        const pullVx = nx * pull;
        const pullVy = ny * pull;
        const doorsLocked = !ctx.room.cleared && ctx.enemies.some((en) => !en.dying);
        const resolved = resolveEntitySlidingCollisions(
          player.x + pullVx * dt,
          player.y + pullVy * dt,
          pullVx,
          pullVy,
          player.radius,
          ctx.room.obstacles,
          ctx.room.doors,
          doorsLocked
        );
        player.x = resolved.x;
        player.y = resolved.y;
      }
    }

    if (z.timer <= 0) {
      swapRemove(zones, i);
    }
  }
}

export function updateFloorExitPortal(
  ctx: InteractionContext,
  dt: number,
  onEnterFloorPortal: (targetFloor: FloorNumber) => void
): boolean {
  if (ctx.isEndPending?.()) return false;
  const portal = ctx.room.floorExitPortal;
  if (!portal) return false;
  portal.pulse += dt;

  if (!portal.active) {
    portal.spawnDelay -= dt;
    if (portal.spawnDelay <= 0) {
      portal.active = true;
      const strings = getStrings(ctx.language ?? 'es');
      ctx.audio.playDoorOpen();
      ctx.particles.ring(portal.x, portal.y, '#38bdf8', 32, 0.55);
      ctx.particles.burst(portal.x, portal.y, '#2dd4bf', 18, 60, 210, 3, 6, 0.22, 0.48, 'diamond');
      ctx.showBanner(
        strings.feedback.floorPortalReady.replace('{floor}', String(portal.targetFloor)),
        'gold',
        2.2
      );
      ctx.emitHud();
    }
    return false;
  }

  const near =
    dist(ctx.player.x, ctx.player.y, portal.x, portal.y) <=
    portal.radius + ctx.player.radius + 16;
  if (near && ctx.state.interactPressed) {
    ctx.state.interactPressed = false;
    onEnterFloorPortal(portal.targetFloor);
    return true;
  }

  return false;
}

export interface InteractionMutableState {
  floorSeed: number;
  floorNumber?: FloorNumber;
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
  equipOffhandRelic: (relicId: OffhandRelicId) => void;
  equipLootWeapon?: (weaponId: WeaponId) => void;
  awardCoins?: (baseAmount: number) => void;
  spawnExplosion?: (x: number, y: number, radius: number, variant?: ExplosionVariant, duration?: number) => void;
  applyNamedUpgrade: (id: UpgradeId) => void;
  spawnFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  showBanner: (text: string, tone: 'info' | 'danger' | 'gold', duration?: number) => void;
  emitHud: () => void;
  isEndPending?: () => boolean;
  language?: Language;
}

function localizePedestal(ped: Pedestal, strings: I18nStrings, lang: Language): void {
  if (ped.kind === 'shop_heal') {
    ped.label = strings.feedback.healLabel;
    ped.sublabel = strings.feedback.healSub;
  } else if (ped.kind === 'shop_shield') {
    ped.label = strings.feedback.shieldLabel;
    ped.sublabel = strings.feedback.shieldSub;
  } else if (ped.kind === 'shop_reroll') {
    ped.label = strings.feedback.rerollLabel;
    ped.sublabel = strings.feedback.rerollSub;
  } else if (ped.kind === 'shop_upgrade' && ped.upgradeId) {
    const upg = getLocalizedUpgrade(ped.upgradeId, lang);
    ped.label = upg.name;
    ped.sublabel = strings.feedback.upgradeSub;
  } else if (ped.kind === 'shop_relic' && ped.relicId) {
    const rel = getLocalizedRelic(ped.relicId, lang);
    ped.label = rel.name;
    ped.sublabel =
      OFFHAND_RELIC_CATALOG[ped.relicId].mode === 'passive_auto'
        ? strings.feedback.relicAutoSub
        : strings.feedback.relicActiveSub;
  } else if (ped.kind === 'upgrade_choice') {
    ped.label = strings.feedback.pedestalUpgrade;
    ped.sublabel = strings.feedback.pedestalUpgradeSub;
  } else if (ped.kind === 'relic_free' && ped.relicId) {
    const rel = getLocalizedRelic(ped.relicId, lang);
    ped.label = rel.name;
    ped.sublabel =
      OFFHAND_RELIC_CATALOG[ped.relicId].mode === 'passive_auto'
        ? strings.feedback.relicAutoSub
        : strings.feedback.relicActiveSub;
  } else if (ped.kind === 'weapon_drop' && ped.weaponId) {
    const wLoc = getLocalizedWeapon(ped.weaponId, lang);
    ped.label = wLoc.name;
    ped.sublabel = wLoc.shortRole;
  }
}

export function updateRoomInteractions(ctx: InteractionContext, dt: number): void {
  const pedestals = ctx.room.pedestals;
  const lang = ctx.language ?? 'es';
  const strings = getStrings(lang);

  for (let i = 0; i < pedestals.length; i++) {
    const ped = pedestals[i];
    localizePedestal(ped, strings, lang);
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
      if (ped.kind === 'relic_free' && ctx.player.offhandRelic !== null) {
        if (ctx.state.interactPressed) {
          ctx.state.interactPressed = false;
          activatePedestal(ctx, ped);
          break;
        }
        if (ctx.state.shopFeedbackCooldown <= 0) {
          ctx.state.shopFeedbackCooldown = 1.05;
          const isTotem = ctx.player.offhandRelic === 'immortality_totem';
          const keyLabel = 'F';
          const prompt = isTotem
            ? strings.feedback.relicReplaceTotemFmt.replace('{key}', keyLabel)
            : strings.feedback.relicReplacePromptFmt.replace('{key}', keyLabel);
          ctx.spawnFloatingText(
            ped.x,
            ped.y - 30,
            prompt,
            isTotem ? '#fde047' : '#cbd5e1',
            0.85
          );
        }
        continue;
      }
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
  const lang = ctx.language ?? 'es';
  const strings = getStrings(lang);

  if (ped.kind === 'upgrade_choice') {
    ped.collected = true;
    ctx.openUpgradeModal(false);
    return true;
  }

  if (ped.kind === 'relic_free' && ped.relicId) {
    if (ctx.player.offhandRelic === ped.relicId) {
      if (ctx.state.shopFeedbackCooldown <= 0) {
        ctx.state.shopFeedbackCooldown = 0.85;
        ctx.spawnFloatingText(ped.x, ped.y - 26, strings.feedback.relicEquippedAlready, '#94a3b8', 0.9);
      }
      return false;
    }
    ped.collected = true;
    ctx.equipOffhandRelic(ped.relicId);
    return true;
  }

  if (ped.kind === 'weapon_drop' && ped.weaponId) {
    ped.collected = true;
    ctx.equipLootWeapon?.(ped.weaponId);
    return true;
  }

  if (ctx.player.shards < ped.cost) {
    if (ctx.state.shopFeedbackCooldown <= 0) {
      ctx.state.shopFeedbackCooldown = 0.85;
      ctx.spawnFloatingText(
        ped.x,
        ped.y - 26,
        strings.feedback.missingShardsFmt.replace('{count}', (ped.cost - ctx.player.shards).toString()),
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
        ctx.spawnFloatingText(ped.x, ped.y - 26, strings.feedback.maxHp, '#94a3b8', 0.9);
      }
      return false;
    }
    ctx.player.shards -= ped.cost;
    ctx.player.stats.hp = Math.min(ctx.player.stats.maxHp, ctx.player.stats.hp + 2);
    ped.collected = true;
    ctx.audio.playShopBuy();
    ctx.particles.ring(ped.x, ped.y, '#ff2a5f', 16, 0.4);
    ctx.spawnFloatingText(ctx.player.x, ctx.player.y - 16, strings.feedback.plusHp, '#ff2a5f', 1.1);
    ctx.emitHud();
    return true;
  }

  if (ped.kind === 'shop_shield') {
    if (ctx.player.shield >= ctx.player.maxShield) {
      if (ctx.state.shopFeedbackCooldown <= 0) {
        ctx.state.shopFeedbackCooldown = 0.85;
        ctx.spawnFloatingText(ped.x, ped.y - 26, strings.feedback.maxShield, '#94a3b8', 0.9);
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
      strings.feedback.plusShield,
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

  if (ped.kind === 'shop_relic' && ped.relicId) {
    if (ctx.player.offhandRelic === ped.relicId) {
      if (ctx.state.shopFeedbackCooldown <= 0) {
        ctx.state.shopFeedbackCooldown = 0.85;
        ctx.spawnFloatingText(ped.x, ped.y - 26, strings.feedback.relicEquippedAlready, '#94a3b8', 0.9);
      }
      return false;
    }
    ctx.player.shards -= ped.cost;
    ped.collected = true;
    ctx.audio.playShopBuy();
    ctx.equipOffhandRelic(ped.relicId);
    return true;
  }

  if (ped.kind === 'shop_reroll') {
    let prevUpgrade: UpgradeId | undefined;
    let prevRelic: OffhandRelicId | undefined;
    for (let i = 0; i < ctx.room.pedestals.length; i++) {
      const existing = ctx.room.pedestals[i];
      if (existing.kind === 'shop_upgrade') prevUpgrade = existing.upgradeId;
      if (existing.kind === 'shop_relic') prevRelic = existing.relicId;
    }

    ctx.player.shards -= ped.cost;
    ctx.room.rerollCount++;
    const rng = createSeededRng((ctx.state.floorSeed + ctx.room.rerollCount * 7919) >>> 0);
    ctx.room.pedestals = createShopPedestals(
      ctx.room.key,
      ctx.room.rerollCount,
      rng,
      prevUpgrade,
      prevRelic,
      ctx.state.floorNumber ?? 1
    );
    ctx.audio.playShopBuy();
    ctx.particles.ring(ped.x, ped.y, COLORS.SHOP, 22, 0.45);
    ctx.showBanner(strings.feedback.stockUpdated, 'gold', 1.5);
    ctx.emitHud();
    return true;
  }

  return false;
}

export function updatePickups(ctx: InteractionContext, dt: number): void {
  const strings = getStrings(ctx.language ?? 'es');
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
    } else if (item.kind === 'relic') {
      const damp = Math.exp(-5.5 * dt);
      item.vx *= damp;
      item.vy *= damp;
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
        ctx.awardCoins?.(item.value);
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
        ctx.audio.playHeartPickup();
        ctx.particles.burst(item.x, item.y, '#ff2a5f', 7, 40, 120, 2.5, 4.5, 0.16, 0.3, 'diamond');
        ctx.spawnFloatingText(ctx.player.x, ctx.player.y - 16, strings.feedback.plusHalfHp, '#ff2a5f', 1.0);
        swapRemove(pickups, i);
        hudDirty = true;
      } else if (item.kind === 'relic' && item.relicId) {
        if (ctx.player.offhandRelic === item.relicId) {
          if (ctx.state.shopFeedbackCooldown <= 0) {
            ctx.state.shopFeedbackCooldown = 0.9;
            ctx.spawnFloatingText(item.x, item.y - 20, strings.feedback.relicEquippedAlready, '#94a3b8', 0.86);
          }
          continue;
        }
        if (ctx.player.offhandRelic !== null) {
          if (!ctx.state.interactPressed) {
            if (ctx.state.shopFeedbackCooldown <= 0) {
              ctx.state.shopFeedbackCooldown = 1.05;
              const isTotem = ctx.player.offhandRelic === 'immortality_totem';
              const prompt = isTotem
                ? strings.feedback.relicReplaceTotemFmt.replace('{key}', 'F')
                : strings.feedback.relicReplacePromptFmt.replace('{key}', 'F');
              ctx.spawnFloatingText(item.x, item.y - 22, prompt, isTotem ? '#fde047' : '#cbd5e1', 0.82);
            }
            continue;
          }
          ctx.state.interactPressed = false;
        }
        ctx.equipOffhandRelic(item.relicId);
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
  const lang = ctx.language ?? 'es';
  const strings = getStrings(lang);
  if (ctx.room.cleared || ctx.room.type === 'boss') return;

  for (let i = 0; i < ctx.enemies.length; i++) {
    if (!ctx.enemies[i].dying) return;
  }

  ctx.room.cleared = true;
  ctx.runStats.roomsCleared++;
  ctx.state.combatRoomsClearedCount++;
  ctx.audio.playRoomCleared();
  ctx.audio.playDoorOpen();

  for (let i = 0; i < ctx.room.pickups.length; i++) {
    const pickup = ctx.room.pickups[i];
    if (pickup.kind === 'shard') {
      pickup.magnetized = true;
    }
  }

  if (ctx.room.type === 'challenge' && !ctx.room.rewardSpawned) {
    ctx.room.rewardSpawned = true;
    const pos = findClearFloorPoint(
      WORLD.ROOM_WIDTH / 2,
      WORLD.ROOM_HEIGHT / 2,
      ctx.room.obstacles,
      38
    );
    const bonusRelic = rollOffhandRelicId(ctx.player.offhandRelic ?? undefined, Math.random, ctx.state.floorNumber);
    ctx.room.pedestals.push({
      id: `${ctx.room.key}-challenge-reward`,
      kind: 'relic_free',
      x: pos.x,
      y: pos.y,
      radius: 26,
      collected: false,
      label: getLocalizedRelic(bonusRelic, lang).name,
      sublabel: strings.feedback.relicActiveSub,
      cost: 0,
      relicId: bonusRelic,
      pulse: 0,
      chargeProgress: 0,
    });
    ctx.player.shards += 10;
    ctx.runStats.shardsCollected += 10;
    ctx.awardCoins?.(10);
    unlockAchievement('challenge_clear');
    // Challenge rooms also guarantee a bonus lootable weapon drop if one remains unowned!
    const ownedIds = ctx.player.weapons.map((w) => w.id);
    const challengeWeapon = rollLootableWeaponId(ownedIds, Math.random);
    if (challengeWeapon) {
      const wPos = findClearFloorPoint(pos.x + 92, pos.y, ctx.room.obstacles, 36, ctx.room.doors);
      const wLoc = getLocalizedWeapon(challengeWeapon, lang);
      ctx.room.pedestals.push({
        id: `${ctx.room.key}-challenge-weapon`,
        kind: 'weapon_drop',
        x: wPos.x,
        y: wPos.y,
        radius: 26,
        collected: false,
        label: wLoc.name,
        sublabel: wLoc.shortRole,
        cost: 0,
        weaponId: challengeWeapon,
        pulse: 0.7,
        chargeProgress: 0,
      });
      ctx.particles.ring(wPos.x, wPos.y, WEAPON_CATALOG[challengeWeapon].accent, 24, 0.55);
    }
    ctx.particles.ring(pos.x, pos.y, COLORS.TREASURE, 24, 0.55);
    ctx.particles.burst(pos.x, pos.y, COLORS.SHARD, 14, 60, 190, 2.5, 5, 0.2, 0.45, 'diamond');
    ctx.showBanner(strings.feedback.challengeReward, 'gold', 2.2);
  } else if (ctx.state.combatRoomsClearedCount % 2 === 0 && !ctx.room.rewardSpawned) {
    ctx.awardCoins?.(5);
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
      label: strings.feedback.pedestalUpgrade,
      sublabel: strings.feedback.pedestalUpgradeSub,
      cost: 0,
      pulse: 0,
      chargeProgress: 0,
    });
    ctx.particles.ring(pos.x, pos.y, COLORS.TREASURE, 18, 0.5);
    ctx.showBanner(strings.feedback.bannerReward, 'gold', 1.8);
  } else {
    ctx.awardCoins?.(5);
    // ~42% chance after clearing a normal combat room to unlock a lootable weapon!
    const ownedIds = ctx.player.weapons.map((w) => w.id);
    const lootWeapon = !ctx.room.rewardSpawned && Math.random() < 0.42
      ? rollLootableWeaponId(ownedIds, Math.random)
      : null;
    if (lootWeapon) {
      ctx.room.rewardSpawned = true;
      const wPos = findClearFloorPoint(
        WORLD.ROOM_WIDTH / 2,
        WORLD.ROOM_HEIGHT / 2,
        ctx.room.obstacles,
        38
      );
      const wLoc = getLocalizedWeapon(lootWeapon, lang);
      ctx.room.pedestals.push({
        id: `${ctx.room.key}-weapon-drop`,
        kind: 'weapon_drop',
        x: wPos.x,
        y: wPos.y,
        radius: 26,
        collected: false,
        label: wLoc.name,
        sublabel: wLoc.shortRole,
        cost: 0,
        weaponId: lootWeapon,
        pulse: 0,
        chargeProgress: 0,
      });
      ctx.particles.ring(wPos.x, wPos.y, WEAPON_CATALOG[lootWeapon].accent, 22, 0.55);
      ctx.showBanner(`${wLoc.name.toUpperCase()}!`, 'gold', 1.9);
    } else {
      ctx.showBanner(strings.feedback.bannerCleared, 'info', 1.2);
    }
  }

  ctx.emitHud();
}

export function spawnRoomDecal(room: RoomData, decal: RoomDecal, maxDecals = 96): void {
  room.decals.push(decal);
  if (room.decals.length > maxDecals) {
    room.decals.splice(0, room.decals.length - maxDecals);
  }
}

export function updateRoomDecals(decals: RoomDecal[], dt: number): void {
  const wt = WORLD.WALL_THICKNESS;

  for (let i = decals.length - 1; i >= 0; i--) {
    const decal = decals[i];
    decal.life -= dt;
    if (decal.life <= 0) {
      swapRemove(decals, i);
      continue;
    }

    const friction = decal.kind === 'casing' ? 4.5 : decal.kind === 'debris' ? 8 : 12;
    const damp = Math.exp(-friction * dt);
    decal.vx *= damp;
    decal.vy *= damp;
    decal.vAngle *= damp;

    decal.x += decal.vx * dt;
    decal.y += decal.vy * dt;
    decal.angle += decal.vAngle * dt;

    const margin = wt + Math.max(2, decal.size * 0.5);
    const minX = margin;
    const maxX = WORLD.ROOM_WIDTH - margin;
    const minY = margin;
    const maxY = WORLD.ROOM_HEIGHT - margin;

    if (decal.x < minX) {
      decal.x = minX;
      decal.vx = 0;
    } else if (decal.x > maxX) {
      decal.x = maxX;
      decal.vx = 0;
    }
    if (decal.y < minY) {
      decal.y = minY;
      decal.vy = 0;
    } else if (decal.y > maxY) {
      decal.y = maxY;
      decal.vy = 0;
    }
  }
}

export function updateRoomHazards(
  room: RoomData,
  player: PlayerEntity,
  enemies: EnemyEntity[],
  onDamagePlayer: (amount: number, sx: number, sy: number) => void,
  onDamageEnemy: (enemy: EnemyEntity, amount: number, sx: number, sy: number) => void,
  audio: ProceduralAudio,
  dt: number
): void {
  for (let i = 0; i < room.hazards.length; i++) {
    const hazard: FloorHazard = room.hazards[i];

    if (hazard.playerHitCooldown > 0) {
      hazard.playerHitCooldown = Math.max(0, hazard.playerHitCooldown - dt);
    }

    hazard.timer -= dt;
    let transitions = 0;
    while (hazard.timer <= 0 && transitions < 8) {
      transitions++;
      if (hazard.phase === 'idle') {
        hazard.phase = 'warning';
        hazard.timer += hazard.warningDuration;
      } else if (hazard.phase === 'warning') {
        hazard.phase = 'active';
        hazard.timer += hazard.activeDuration;
        hazard.hitEnemyIds.length = 0;
        hazard.playerHitCooldown = 0;
        audio.playTrapActivate(hazard.kind);
      } else {
        hazard.phase = 'idle';
        hazard.timer += hazard.idleDuration;
        hazard.hitEnemyIds.length = 0;
        hazard.playerHitCooldown = 0;
      }
    }

    if (hazard.phase !== 'active') continue;

    const sx = hazard.x + hazard.w / 2;
    const sy = hazard.y + hazard.h / 2;

    if (
      player.dashTimer <= 0 &&
      hazard.playerHitCooldown <= 0 &&
      circleIntersectsRect(player.x, player.y, player.radius, hazard)
    ) {
      const amount = hazard.kind === 'laser_emitter' ? 2 : 1;
      onDamagePlayer(amount, sx, sy);
      hazard.playerHitCooldown = 1.0;
    }

    const enemyAmount = hazard.kind === 'laser_emitter' ? 3 : 2;
    for (let e = 0; e < enemies.length; e++) {
      const enemy = enemies[e];
      if (enemy.dying) continue;
      if (hazard.hitEnemyIds.indexOf(enemy.id) !== -1) continue;
      if (circleIntersectsRect(enemy.x, enemy.y, enemy.radius, hazard)) {
        hazard.hitEnemyIds.push(enemy.id);
        onDamageEnemy(enemy, enemyAmount, sx, sy);
      }
    }
  }
}

export function updateRoomPortals(ctx: InteractionContext, dt: number): boolean {
  const portals = ctx.room.portals;
  if (portals.length === 0) return false;

  const strings = getStrings(ctx.language ?? 'es');

  for (let i = 0; i < portals.length; i++) {
    const portal = portals[i];
    if (portal.cooldown > 0) {
      portal.cooldown = Math.max(0, portal.cooldown - dt);
    }
  }

  for (let i = 0; i < portals.length; i++) {
    const portal = portals[i];
    if (portal.cooldown > 0) continue;

    const reach = portal.radius + ctx.player.radius * 0.45;
    if (dist(ctx.player.x, ctx.player.y, portal.x, portal.y) > reach) continue;

    const originX = ctx.player.x;
    const originY = ctx.player.y;

    ctx.player.x = portal.targetX;
    ctx.player.y = portal.targetY;
    ctx.player.vx *= 0.25;
    ctx.player.vy *= 0.25;
    ctx.player.invulnTimer = Math.max(ctx.player.invulnTimer, 0.35);

    for (let p = 0; p < portals.length; p++) {
      if (portals[p].pairId === portal.pairId) {
        portals[p].cooldown = 1.6;
      }
    }

    ctx.particles.ring(originX, originY, portal.color, 16, 0.4);
    ctx.particles.ring(portal.targetX, portal.targetY, portal.color, 16, 0.4);
    ctx.audio.playTeleport();
    ctx.spawnFloatingText(
      ctx.player.x,
      ctx.player.y - 18,
      strings.feedback.portalUsed,
      portal.color,
      1.0
    );

    return true;
  }

  return false;
}
