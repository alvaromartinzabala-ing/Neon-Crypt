import { ProceduralAudio } from './audio';
import { findClearMinionSpot, ParticlePool } from './entities';
import { spawnRoomDecal } from './interactions';
import {
  clamp,
  dist,
  normalizeAngle,
  reflectVelocity,
  segmentIntersectsCircle,
  steerVelocityToward,
  swapRemove,
  sweepCircleRect,
} from './physics';
import { Language } from './settings';
import { getLocalizedRelic, getStrings } from './i18n';
import {
  AEGIS_BARRIER_DURATION,
  EMP_STUN_DURATION,
  getOffhandReviveHp,
  HEALING_POTION_AMOUNT,
  OFFHAND_RELIC_CATALOG,
  rollOffhandRelicId,
  TOTEM_CLEAR_RADIUS,
  TOTEM_INVULN_DURATION,
} from './offhand';
import {
  BeamEffect,
  COLORS,
  CombatZoneEffect,
  CombatZoneKind,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  FloorNumber,
  Obstacle,
  OffhandRelicId,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  RoomData,
  RunStats,
  UpgradeId,
  WeaponId,
  WORLD,
} from './types';
import { WEAPON_CATALOG, getWeaponScaledStats } from './weapons';
import type { ExplosionVariant } from './explosions';


export interface CombatContext {
  player: PlayerEntity;
  room: RoomData;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  beams: BeamEffect[];
  particles: ParticlePool;
  audio: ProceduralAudio;
  runStats: RunStats;
  isEndPending: () => boolean;
  nextId: () => number;
  addTrauma: (amount: number, dirX?: number, dirY?: number) => void;
  addHitstop: (duration: number) => void;
  spawnFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  spawnPickup: (
    kind: PickupEntity['kind'],
    x: number,
    y: number,
    value?: number,
    magnetized?: boolean,
    relicId?: OffhandRelicId
  ) => void;
  showBanner: (text: string, tone: 'info' | 'danger' | 'gold', duration?: number) => void;
  emitHud: () => void;
  onPlayerKilled: () => void;
  onBossKilled: () => void;
  autoReload?: boolean;
  language?: Language;
  showDamageNumbers?: boolean;
  screenShakeScale?: number;
  floorNumber?: FloorNumber;
  spawnMinion?: (
    kind: EnemyKind,
    x: number,
    y: number,
    opts?: { isEchoSplit?: boolean }
  ) => void;
  spawnCombatZone?: (zone: CombatZoneEffect) => void;
  clearCombatZonesByKind?: (kind: CombatZoneKind) => void;
  nextZoneId?: () => string;
  upgradeStacks?: ReadonlyMap<UpgradeId, number>;
  spawnExplosion?: (x: number, y: number, radius: number, variant?: ExplosionVariant, duration?: number) => void;
  awardCoins?: (baseAmount: number) => void;
}

interface DirectionalArmorResult {
  blocked: boolean;
  damage: number;
  rearCritical: boolean;
}

function resolveDirectionalArmor(
  ctx: CombatContext,
  e: EnemyEntity,
  sourceX: number,
  sourceY: number,
  amount: number
): DirectionalArmorResult {
  const incomingAngle = Math.atan2(sourceY - e.y, sourceX - e.x);
  if (e.shieldArc > 0 && Math.abs(normalizeAngle(incomingAngle - e.aimAngle)) <= e.shieldArc) {
    const strings = getStrings(ctx.language ?? 'es');
    ctx.audio.playHitmarker('shield');
    ctx.audio.playRicochet();
    ctx.particles.burst(sourceX, sourceY, '#38bdf8', 7, 60, 190, 2.5, 5, 0.14, 0.26, 'spark');
    ctx.spawnFloatingText(e.x, e.y - e.radius - 10, strings.feedback.blocked, '#38bdf8', 0.95);
    return { blocked: true, damage: 0, rearCritical: false };
  }

  const rearCritical =
    e.kind === 'blindado' &&
    Math.abs(normalizeAngle(incomingAngle - e.aimAngle)) > Math.PI * 0.65;
  return {
    blocked: false,
    damage: rearCritical ? amount * 1.25 : amount,
    rearCritical,
  };
}

function applyEnemyStun(e: EnemyEntity, stunDuration: number): void {
  if (stunDuration <= 0) return;
  if (e.kind === 'boss' && (e.bossInvulnTimer ?? 0) > 0) return;
  e.stunTimer = Math.max(e.stunTimer, stunDuration * (e.kind === 'boss' ? 0.2 : 1));
}

function damageBossClone(
  ctx: CombatContext,
  owner: EnemyEntity,
  cloneIndex: number,
  damage: number,
  hitX: number,
  hitY: number
): void {
  if (!owner.bossClones) return;
  const clone = owner.bossClones[cloneIndex];
  clone.hp -= Math.max(1, Math.round(damage));
  clone.hitFlash = 0.08;
  ctx.particles.burst(hitX, hitY, COLORS.NAMELESS, 5, 50, 150, 2, 4, 0.12, 0.24, 'spark');
  if (clone.hp <= 0) {
    ctx.particles.ring(clone.x, clone.y, COLORS.NAMELESS, clone.radius + 8, 0.3);
    owner.bossClones.splice(cloneIndex, 1);
  }
}

function damageBossClonesAlongSegment(
  ctx: CombatContext,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  hitRadius: number,
  damage: number,
  stopOnFirst: boolean,
  hitIds?: Set<number> | null
): boolean {
  let hitCount = false;
  for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx++) {
    const e = ctx.enemies[eIdx];
    if (e.dying || !e.bossClones || e.bossClones.length === 0) continue;
    for (let cIdx = e.bossClones.length - 1; cIdx >= 0; cIdx--) {
      const clone = e.bossClones[cIdx];
      const cloneKey = -clone.id;
      if (hitIds && hitIds.has(cloneKey)) continue;
      if (segmentIntersectsCircle(fromX, fromY, toX, toY, clone.x, clone.y, hitRadius + clone.radius)) {
        if (hitIds) hitIds.add(cloneKey);
        damageBossClone(ctx, e, cIdx, damage, clone.x, clone.y);
        hitCount = true;
        if (stopOnFirst) return true;
      }
    }
  }
  return hitCount;
}

function consumeFractionalBonus(
  p: PlayerEntity,
  chance: number | undefined,
  carryKey: 'fractionalProjectileCarry' | 'fractionalPierceCarry' | 'fractionalRicochetCarry'
): number {
  if (!chance || chance <= 0) return 0;
  const total = (p[carryKey] ?? 0) + chance;
  const whole = Math.floor(total);
  p[carryKey] = Number((total - whole).toFixed(4));
  return whole;
}

export function computeScaledShake(trauma: number, scale: number): number {
  const safeTrauma = clamp(Number.isFinite(trauma) ? trauma : 0, 0, 1);
  const safeScale = clamp(Number.isFinite(scale) ? scale : 1, 0, 1);
  return safeTrauma * safeTrauma * 15 * safeScale;
}

function spawnDebrisDecals(
  ctx: CombatContext,
  x: number,
  y: number,
  color: string,
  count: number
): void {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 130;
    spawnRoomDecal(ctx.room, {
      kind: 'debris',
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() - 0.5) * 12,
      size: 2.5 + Math.random() * 4,
      color,
      alpha: 0.95,
      life: 18,
      maxLife: 18,
    });
  }
}

function ejectShellCasing(ctx: CombatContext, p: PlayerEntity): void {
  const side = p.aimAngle + (Math.random() < 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5);
  const sx = p.x + Math.cos(side) * (p.radius + 4);
  const sy = p.y + Math.sin(side) * (p.radius + 4);
  spawnRoomDecal(ctx.room, {
    kind: 'casing',
    x: sx,
    y: sy,
    vx: Math.cos(side) * (45 + Math.random() * 45),
    vy: Math.sin(side) * (45 + Math.random() * 45) - 25,
    angle: Math.random() * Math.PI * 2,
    vAngle: (Math.random() - 0.5) * 16,
    size: 3,
    color: '#d97706',
    alpha: 0.95,
    life: 16,
    maxLife: 16,
  });
}

function startPlayerReload(ctx: CombatContext, weaponId: WeaponId): void {
  const def = WEAPON_CATALOG[weaponId];
  const p = ctx.player;
  p.reloadDuration = def.reloadTime;
  p.reloadTimer = def.reloadTime;
  p.reloadWindowStart = 0.46;
  p.reloadWindowEnd = 0.7;
  p.activeReloadLocked = false;
  ctx.audio.playReloadStart();
}

/**
 * Single source of truth for breaking a destructible obstacle.
 * Barrel chain reactions are queued (queueBarrel) or detonated immediately.
 */
export function destroyObstacle(
  ctx: CombatContext,
  index: number,
  queueBarrel?: Obstacle[]
): void {
  const obstacles = ctx.room.obstacles;
  const o = obstacles[index];
  if (!o) return;
  swapRemove(obstacles, index);

  const ox = o.x + o.w / 2;
  const oy = o.y + o.h / 2;

  if (o.kind === 'barrel') {
    if (queueBarrel) {
      queueBarrel.push(o);
    } else {
      detonateExplosion(ctx, ox, oy, 140, 58, true);
    }
    return;
  }

  if (o.kind === 'urn') {
    spawnDebrisDecals(ctx, ox, oy, COLORS.URN, 7);
    ctx.particles.burst(ox, oy, '#f59e0b', 14, 70, 230, 3, 6, 0.2, 0.42, 'square');
    ctx.audio.playPropBreak('urn');

    const missingHp = ctx.player.stats.hp < ctx.player.stats.maxHp;
    const floorNum = ctx.floorNumber ?? 1;
    const heartChance =
      floorNum === 1
        ? missingHp
          ? 0.25
          : 0.12
        : floorNum === 2
          ? missingHp
            ? 0.1
            : 0.04
          : floorNum === 4
            ? missingHp
              ? 0.04
              : 0.02
            : floorNum === 5
              ? missingHp
                ? 0.03
                : 0.01
              : missingHp
                ? 0.05
                : 0.02;
    const roll = Math.random();
    if (roll < heartChance) {
      ctx.spawnPickup('half_heart', ox, oy, 1, false);
    } else {
      const shardCount = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let s = 0; s < shardCount; s++) {
        ctx.spawnPickup('shard', ox, oy, 2, ctx.room.cleared);
      }
    }
    return;
  }

  if (o.kind === 'crate') {
    spawnDebrisDecals(ctx, ox, oy, COLORS.CRATE, 9);
    ctx.particles.burst(ox, oy, '#94a3b8', 14, 70, 220, 3, 6, 0.2, 0.44, 'square');
    ctx.audio.playPropBreak('crate');

    const missingHp = ctx.player.stats.hp < ctx.player.stats.maxHp;
    const floorNum = ctx.floorNumber ?? 1;
    const crateHeartChance = floorNum === 1 ? 0.12 : floorNum === 2 ? 0.05 : 0.02;
    const roll = Math.random();
    if (missingHp && roll < crateHeartChance) {
      ctx.spawnPickup('half_heart', ox, oy, 1, false);
    } else if (roll < crateHeartChance + 0.06) {
      ctx.spawnPickup(
        'relic',
        ox,
        oy,
        1,
        false,
        rollOffhandRelicId(ctx.player.offhandRelic ?? undefined, Math.random, floorNum)
      );
    } else {
      const shardCount = 1 + (Math.random() < 0.5 ? 1 : 0);
      for (let s = 0; s < shardCount; s++) {
        ctx.spawnPickup('shard', ox, oy, 2, ctx.room.cleared);
      }
    }
    return;
  }

  if (o.kind === 'low_cover') {
    spawnDebrisDecals(ctx, ox, oy, COLORS.LOW_COVER, 8);
    ctx.particles.burst(ox, oy, '#94a3b8', 12, 65, 210, 3, 6, 0.2, 0.4, 'square');
    ctx.audio.playPropBreak('low_cover');
    return;
  }

  if (o.kind === 'chest') {
    spawnDebrisDecals(ctx, ox, oy, '#92400e', 10);
    ctx.particles.ring(ox, oy, '#fbbf24', 28, 0.5);
    ctx.particles.burst(ox, oy, '#fde047', 22, 75, 250, 3.2, 6.5, 0.26, 0.58, 'diamond');
    ctx.particles.burst(ox, oy, '#fb7185', 8, 50, 170, 2.5, 4.8, 0.2, 0.4, 'square');
    ctx.audio.playPropBreak('chest');

    const floorNum = ctx.floorNumber ?? 1;
    const shardBurst = 3 + Math.floor(Math.random() * 2);
    for (let s = 0; s < shardBurst; s++) {
      ctx.spawnPickup('shard', ox, oy, 2, ctx.room.cleared);
    }
    const missingHp = ctx.player.stats.hp < ctx.player.stats.maxHp;
    const roll = Math.random();
    if (roll < 0.26) {
      ctx.spawnPickup(
        'relic',
        ox,
        oy,
        1,
        false,
        rollOffhandRelicId(ctx.player.offhandRelic ?? undefined, Math.random, floorNum)
      );
    } else if (missingHp && roll < 0.72) {
      ctx.spawnPickup('half_heart', ox, oy, 1, false);
    } else {
      ctx.spawnPickup('shard', ox, oy, 3, ctx.room.cleared);
    }
    ctx.spawnFloatingText(ox, oy - 18, '+LOOT!', '#fde047', 1.12);
    return;
  }

  if (o.kind === 'bookshelf') {
    spawnDebrisDecals(ctx, ox, oy, '#78350f', 9);
    // Fluttering cream parchment pages + dark oak splinters
    ctx.particles.burst(ox, oy, '#f5eedc', 12, 45, 165, 2.5, 5, 0.28, 0.55, 'square');
    ctx.particles.burst(ox, oy, '#92400e', 10, 65, 210, 3, 6, 0.2, 0.44, 'square');
    ctx.audio.playPropBreak('bookshelf');
    const roll = Math.random();
    if (roll < 0.55) {
      ctx.spawnPickup('shard', ox, oy, 2, ctx.room.cleared);
    } else if (roll < 0.68 && ctx.player.stats.hp < ctx.player.stats.maxHp) {
      ctx.spawnPickup('half_heart', ox, oy, 1, false);
    }
    return;
  }

  if (o.kind === 'table' || o.kind === 'bench') {
    spawnDebrisDecals(ctx, ox, oy, '#6b3e26', 8);
    ctx.particles.burst(ox, oy, '#b45309', 14, 60, 210, 3, 5.5, 0.2, 0.42, 'square');
    ctx.audio.playPropBreak(o.kind);
    if (Math.random() < 0.48) {
      ctx.spawnPickup('shard', ox, oy, 2, ctx.room.cleared);
    }
    return;
  }

  if (o.kind === 'brazier') {
    spawnDebrisDecals(ctx, ox, oy, '#1e293b', 7);
    ctx.particles.ring(ox, oy, '#fb923c', 22, 0.35);
    ctx.particles.burst(ox, oy, '#fbbf24', 16, 70, 240, 2.5, 5.5, 0.18, 0.46, 'diamond');
    ctx.audio.playPropBreak('brazier');
    return;
  }

  ctx.particles.burst(ox, oy, '#94a3b8', 12, 60, 200, 3, 6, 0.2, 0.42, 'square');
}

export function firePlayerWeapon(ctx: CombatContext): void {
  const { player: p } = ctx;
  const stats = p.stats;
  const strings = getStrings(ctx.language ?? 'es');
  const activeWeapon = p.weapons[p.activeWeaponIndex] ?? p.weapons[0];
  if (!activeWeapon) return;

  if (activeWeapon.magAmmo <= 0) {
    if (ctx.autoReload !== false) {
      startPlayerReload(ctx, activeWeapon.id);
      ctx.emitHud();
      return;
    } else {
      ctx.audio.playDryFire();
      ctx.audio.playReloadJam?.();
      p.fireCooldown = Math.max(p.fireCooldown, 0.28);
      ctx.spawnFloatingText(p.x, p.y - 16, strings.feedback.pressReload, '#fbbf24', 0.95);
      ctx.emitHud();
      return;
    }
  }

  activeWeapon.magAmmo -= 1;

  const def = WEAPON_CATALOG[activeWeapon.id];
  const scaled = getWeaponScaledStats(def, activeWeapon.level ?? 1);
  const empowered = activeWeapon.empoweredShots > 0;
  const dmgMult = empowered ? 1.45 : 1;
  if (empowered) {
    activeWeapon.empoweredShots -= 1;
  }

  const isPulse = activeWeapon.id === 'pulse';
  const damageScale = stats.projectileDamage / 16;
  const bonusProjectiles = consumeFractionalBonus(
    p,
    stats.extraProjectileChance,
    'fractionalProjectileCarry'
  );
  const bonusPierce = consumeFractionalBonus(
    p,
    stats.extraPierceChance,
    'fractionalPierceCarry'
  );
  const bonusRicochet = consumeFractionalBonus(
    p,
    stats.extraRicochetChance,
    'fractionalRicochetCarry'
  );
  const effProjectileCount = isPulse
    ? Math.min(7, stats.projectileCount + bonusProjectiles)
    : Math.min(10, scaled.pellets + Math.max(0, stats.projectileCount - 1) + bonusProjectiles);
  const effPierceCount = Math.min(8, stats.pierceCount + bonusPierce + scaled.pierceBonus);
  const effRicochetBounces = Math.min(8, stats.ricochetBounces + bonusRicochet);
  const stacks = ctx.upgradeStacks;
  const isPrismSynergy = stacks
    ? (stacks.get('piercing') ?? 0) > 0 && (stacks.get('ricochet') ?? 0) > 0
    : effPierceCount > 0 && effRicochetBounces > 0;
  const isPlasmaSynergy = stacks
    ? (stacks.get('multishot') ?? 0) > 0 && (stacks.get('heavy') ?? 0) > 0
    : effProjectileCount >= 2 && stats.projectileRadius >= 7;
  const isStormSynergy = stacks
    ? (stacks.get('ricochet') ?? 0) > 0 && (stacks.get('chain_lightning') ?? 0) > 0
    : effRicochetBounces > 0 && (stats.chainLightningLevel ?? 0) > 0;
  const isClusterSynergy = stacks
    ? (stacks.get('multishot') ?? 0) > 0 && (stacks.get('explosive_rounds') ?? 0) > 0
    : effProjectileCount >= 2 && (stats.explosiveLevel ?? 0) > 0;
  const prismDmgMult = isPrismSynergy ? 1.15 : 1;
  const baseSpeed = isPulse ? stats.projectileSpeed : scaled.projectileSpeed * (stats.projectileSpeed / 640);
  const projectileSpeed = baseSpeed * (isPrismSynergy ? 1.25 : 1);
  const baseDamage = Math.round(scaled.damage * damageScale * dmgMult * prismDmgMult);
  const projRadius = isPulse
    ? stats.projectileRadius
    : Math.max(scaled.projectileRadius, stats.projectileRadius - 1);
  const explosiveLevel = stats.explosiveLevel ?? 0;
  const chainLightningLevel = stats.chainLightningLevel ?? 0;
  const cryoLevel = stats.cryoLevel ?? 0;
  const dirX = Math.cos(p.aimAngle);
  const dirY = Math.sin(p.aimAngle);
  p.muzzleFlash = 0.055;
  ejectShellCasing(ctx, p);

  {
    const baseCooldown = isPulse ? 1 / stats.fireRate : scaled.cooldown * (5.26 / Math.max(1, stats.fireRate));
    p.fireCooldown = Math.max(0.055, baseCooldown);
    p.recoilOffset = activeWeapon.id === 'shotgun' || activeWeapon.id === 'plasma_blaster' ? 8.5 : activeWeapon.id === 'rail' ? 7.5 : 5.5;

    const count = effProjectileCount;
    const totalSpread =
      activeWeapon.id === 'shotgun'
        ? Math.max(scaled.spread, count > 1 ? Math.min(0.75, (count - 1) * 0.1) : 0)
        : count > 1
          ? Math.min(0.68, (count - 1) * 0.14)
          : 0;
    const bulletColor = empowered
      ? '#fde047'
      : !isPulse
        ? def.bulletColor
        : isPrismSynergy
          ? '#67e8f9'
          : stats.homingStrength > 0
            ? '#f472b6'
            : effPierceCount > 0
              ? '#c084fc'
              : effRicochetBounces > 0
                ? '#2dd4bf'
                : COLORS.PLAYER_BULLET;

    for (let i = 0; i < count; i++) {
      const ratio = count === 1 ? 0 : i / (count - 1) - 0.5;
      const jitter = (Math.random() - 0.5) * (activeWeapon.id === 'smg' ? scaled.spread : 0.025);
      const angle = p.aimAngle + ratio * totalSpread + jitter;
      const muzzleDist = p.radius + 11;
      const sx = p.x + Math.cos(angle) * muzzleDist;
      const sy = p.y + Math.sin(angle) * muzzleDist;

      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * projectileSpeed,
        vy: Math.sin(angle) * projectileSpeed,
        radius: projRadius,
        damage: baseDamage,
        color: bulletColor,
        bouncesLeft: effRicochetBounces,
        pierceLeft: effPierceCount,
        homingStrength: stats.homingStrength,
        knockbackForce: activeWeapon.id === 'shotgun' ? 240 : isPlasmaSynergy ? 290 : undefined,
        explosiveRadius: scaled.explosiveRadius > 0 ? scaled.explosiveRadius : undefined,
        empowered: empowered || undefined,
        isPrismSynergy: isPrismSynergy || undefined,
        isPlasmaSynergy: isPlasmaSynergy || activeWeapon.id === 'plasma_blaster' || undefined,
        isStormSynergy: isStormSynergy || undefined,
        isClusterSynergy: isClusterSynergy || undefined,
        explosiveLevel: explosiveLevel > 0 ? explosiveLevel : undefined,
        chainLightningLevel: chainLightningLevel > 0 ? chainLightningLevel : undefined,
        cryoLevel: cryoLevel > 0 ? cryoLevel : undefined,
        hitIds: effPierceCount > 0 ? new Set<number>() : null,
        life: activeWeapon.id === 'shotgun' ? 0.62 : 1.9,
        maxLife: activeWeapon.id === 'shotgun' ? 0.62 : 1.9,
        trailX: sx,
        trailY: sy,
      });
    }

    if (activeWeapon.id === 'rail') {
      if (ctx.beams.length >= 24) {
        ctx.beams.splice(0, ctx.beams.length - 23);
      }
      ctx.beams.push({
        x1: p.x + dirX * (p.radius + 12),
        y1: p.y + dirY * (p.radius + 12),
        x2: p.x + dirX * 260,
        y2: p.y + dirY * 260,
        color: '#e879f9',
        life: 0.14,
        maxLife: 0.14,
        width: 4,
      });
    }

    const isHeavy = stats.projectileRadius >= 7 || activeWeapon.id === 'shotgun' || activeWeapon.id === 'plasma_blaster';
    const shotKind = isPrismSynergy
      ? 'prism'
      : isPlasmaSynergy
        ? 'plasma'
        : isStormSynergy
          ? 'storm'
          : isClusterSynergy
            ? 'cluster'
            : empowered
              ? 'empowered'
              : cryoLevel > 0
                ? 'cryo'
                : isHeavy
                  ? 'heavy'
                  : 'standard';
    if (typeof ctx.audio.playWeaponShoot === 'function') {
      ctx.audio.playWeaponShoot(activeWeapon.id, isHeavy, shotKind);
    } else {
      ctx.audio.playShoot(isHeavy, shotKind);
    }
    ctx.audio.playShellCasing();
    ctx.addTrauma(
      activeWeapon.id === 'shotgun' || activeWeapon.id === 'plasma_blaster'
        ? 0.24
        : activeWeapon.id === 'rail'
          ? 0.22
          : isHeavy
            ? 0.15
            : 0.08,
      -dirX,
      -dirY
    );
    ctx.particles.burst(
      p.x + dirX * (p.radius + 12),
      p.y + dirY * (p.radius + 12),
      COLORS.PLAYER_CORE,
      4,
      60,
      160,
      2,
      3.5,
      0.08,
      0.16,
      'spark'
    );
  }

  if (activeWeapon.magAmmo <= 0 && (activeWeapon.ammo === null || activeWeapon.ammo > 0)) {
    if (ctx.autoReload !== false) {
      startPlayerReload(ctx, activeWeapon.id);
    }
  }

  ctx.emitHud();
}

export function detonateExplosion(
  ctx: CombatContext,
  x: number,
  y: number,
  radius: number,
  damage: number,
  fromBarrel: boolean
): void {
  const isHeavy = fromBarrel || radius >= 95;
  ctx.audio.playExplosion(isHeavy);
  ctx.spawnExplosion?.(x, y, Math.max(68, radius * 0.92), fromBarrel ? 'fire' : 'plasma', isHeavy ? 0.72 : 0.6);

  spawnRoomDecal(ctx.room, {
    kind: 'scorch',
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.random() * Math.PI * 2,
    vAngle: 0,
    size: radius * 0.65,
    color: fromBarrel ? '#1c1917' : '#2a1e3d',
    alpha: 0.72,
    life: 24,
    maxLife: 24,
  });

  const primary = fromBarrel ? COLORS.BARREL : '#e879f9';
  const secondary = fromBarrel ? '#fbbf24' : '#f0abfc';

  ctx.particles.ring(x, y, primary, 18, 0.38);
  ctx.particles.ring(x, y, secondary, 8, 0.28);
  ctx.particles.burst(x, y, primary, 22, 80, 300, 3.5, 7.5, 0.22, 0.55, 'diamond');
  ctx.particles.burst(x, y, secondary, 14, 50, 220, 2.5, 5, 0.16, 0.42, 'square');

  // Direct damageEnemy calls bypass the Shieldbearer frontal shield by design.
  for (let i = 0; i < ctx.enemies.length; i++) {
    const e = ctx.enemies[i];
    if (e.dying) continue;
    const d = dist(x, y, e.x, e.y);
    if (d <= radius + e.radius) {
      const ang = Math.atan2(e.y - y, e.x - x);
      const falloff = clamp(1 - (d / (radius + e.radius)) * 0.35, 0.65, 1);
      damageEnemy(ctx, e, Math.round(damage * falloff), Math.cos(ang), Math.sin(ang), 280, secondary);
    }
  }

  const chainedBarrels: Obstacle[] = [];
  for (let i = ctx.room.obstacles.length - 1; i >= 0; i--) {
    const o = ctx.room.obstacles[i];
    if (!o.destructible) continue;
    const ox = o.x + o.w / 2;
    const oy = o.y + o.h / 2;
    if (dist(x, y, ox, oy) <= radius + 20) {
      o.hp -= damage;
      o.hitFlash = 0.1;
      if (o.hp <= 0) {
        destroyObstacle(ctx, i, chainedBarrels);
      }
    }
  }

  if (fromBarrel && dist(x, y, ctx.player.x, ctx.player.y) <= radius + ctx.player.radius) {
    damagePlayer(ctx, 1, x, y);
  }

  for (let i = 0; i < chainedBarrels.length; i++) {
    const cb = chainedBarrels[i];
    detonateExplosion(ctx, cb.x + cb.w / 2, cb.y + cb.h / 2, 140, 58, true);
  }

  const exDx = ctx.player.x - x;
  const exDy = ctx.player.y - y;
  const exLen = Math.hypot(exDx, exDy) || 1;
  ctx.addHitstop(0.032);
  ctx.addTrauma(fromBarrel ? 0.54 : 0.38, exDx / exLen, exDy / exLen);
}

export function damageEnemy(
  ctx: CombatContext,
  e: EnemyEntity,
  amount: number,
  dirX: number,
  dirY: number,
  knockbackBase = 155,
  colorOverride?: string
): void {
  if (ctx.isEndPending() || e.dying) return;
  if (e.kind === 'boss' && (e.bossInvulnTimer ?? 0) > 0) {
    if (e.hitFlash <= 0) {
      e.hitFlash = 0.04;
      ctx.audio.playHitmarker('invuln');
      const strings = getStrings(ctx.language ?? 'es');
      ctx.spawnFloatingText(e.x, e.y - e.radius - 8, strings.feedback.invulnerable, '#67e8f9', 0.85);
    }
    return;
  }

  const rawDealt = e.eliteModifier === 'armored' ? amount * 0.75 : amount;
  let dealt = Math.max(1, Math.round(rawDealt));
  if (e.kind === 'boss' && e.bossGateHpFloor && e.bossGateHpFloor > 0) {
    const minAllowed = Math.max(1, e.bossGateHpFloor);
    if (e.hp - dealt < minAllowed) {
      dealt = Math.max(0, e.hp - minAllowed);
      e.hp = minAllowed;
    } else {
      e.hp -= dealt;
    }
  } else {
    e.hp -= dealt;
  }
  e.hitFlash = 0.08;

  const kbMult = e.kind === 'boss' ? 0.12 : e.kind === 'orbiter' || e.kind === 'blindado' ? 0.42 : 1;
  e.knockVx += dirX * knockbackBase * kbMult;
  e.knockVy += dirY * knockbackBase * kbMult;

  if (ctx.showDamageNumbers !== false && dealt > 0) {
    ctx.spawnFloatingText(
      e.x,
      e.y - e.radius,
      `${dealt}`,
      colorOverride ?? (dealt >= 24 ? '#fbbf24' : '#e0f2fe'),
      dealt >= 28 ? 1.18 : 0.96
    );
  }

  if (e.hp <= 0) {
    handleEnemyKilled(ctx, e, dirX, dirY);
  } else if (colorOverride === '#34d399' || dealt >= 28) {
    ctx.audio.playHitmarker('crit');
  } else {
    ctx.audio.playHitmarker('normal');
  }
}

function handleEnemyKilled(ctx: CombatContext, e: EnemyEntity, dirX: number, dirY: number): void {
  e.dying = true;
  e.deathTimer = 0;
  e.knockVx = dirX * 190;
  e.knockVy = dirY * 190;
  ctx.runStats.enemiesDefeated++;

  if ((ctx.player.stats.shieldSiphonLevel ?? 0) > 0 && e.kind !== 'boss') {
    const nextKills = (ctx.player.siphonKillCounter ?? 0) + 1;
    if (nextKills >= 5) {
      ctx.player.siphonKillCounter = 0;
      if (ctx.player.shield < ctx.player.maxShield) {
        ctx.player.shield = Math.min(ctx.player.maxShield, ctx.player.shield + 1);
        const strings = getStrings(ctx.language ?? 'es');
        ctx.particles.ring(ctx.player.x, ctx.player.y, '#34d399', 18, 0.36);
        ctx.spawnFloatingText(
          ctx.player.x,
          ctx.player.y - 22,
          strings.feedback.siphonShield,
          '#34d399',
          0.95
        );
        ctx.audio.playSiphonShield();
        ctx.emitHud();
      }
    } else {
      ctx.player.siphonKillCounter = nextKills;
    }
  }

  if (e.kind === 'eco' && (e.splitRemaining ?? 0) > 0 && ctx.spawnMinion) {
    e.splitRemaining = 0;
    for (const side of [-1, 1]) {
      const spot = findClearMinionSpot(
        e.x + side * 22,
        e.y + side * 10,
        13,
        ctx.room.obstacles
      );
      ctx.spawnMinion('eco', spot.x, spot.y, { isEchoSplit: true });
    }
  }

  if (e.kind === 'devorador' && (e.vortexTimer ?? 0) > 0) {
    e.vortexTimer = 0;
    ctx.clearCombatZonesByKind?.('vortex_pull');
  }

  if (e.kind === 'brasa' && ctx.spawnCombatZone) {
    ctx.spawnCombatZone({
      id: ctx.nextZoneId ? ctx.nextZoneId() : `brasa-nova-${e.id}`,
      kind: 'ember_nova',
      x: e.x,
      y: e.y,
      radius: 96,
      timer: 0.85,
      maxTimer: 0.85,
      armDelay: 0.65,
      damage: 1,
      color: COLORS.BRASA,
      hitPlayerCooldown: 0,
    });
  }

  if (e.eliteModifier === 'explosive' && ctx.spawnCombatZone) {
    ctx.spawnCombatZone({
      id: ctx.nextZoneId ? ctx.nextZoneId() : `elite-exp-${e.id}`,
      kind: 'explosive_elite',
      x: e.x,
      y: e.y,
      radius: 105,
      timer: 0.85,
      maxTimer: 0.85,
      armDelay: 0.65,
      damage: 1,
      color: '#f97316',
      hitPlayerCooldown: 0,
    });
  }

  spawnRoomDecal(ctx.room, {
    kind: 'stain',
    x: e.x,
    y: e.y,
    vx: 0,
    vy: 0,
    angle: Math.random() * Math.PI * 2,
    vAngle: 0,
    size: e.radius * 1.7,
    color: e.kind === 'boss' ? '#4c0519' : '#7f1d1d',
    alpha: 0.55,
    life: 20,
    maxLife: 20,
  });

  const baseDrops =
    e.kind === 'boss'
      ? 8
      : e.kind === 'orbiter' || e.kind === 'blindado' || e.kind === 'devorador'
        ? 4
        : e.kind === 'sniper' || e.kind === 'shotgunner' || e.kind === 'artillero' || e.kind === 'eco'
          ? 3
          : e.isEchoSplit
            ? 1
            : 2;
  const shardDrops = baseDrops + (e.eliteModifier ? 3 : 0);
  const shardVal = e.kind === 'boss' ? 3 : 1;
  for (let s = 0; s < shardDrops; s++) {
    ctx.spawnPickup('shard', e.x, e.y, shardVal, false);
  }

  const floorNum = ctx.floorNumber ?? 1;
  const relicDropChance = e.kind === 'boss' ? 0.35 : e.eliteModifier ? 0.22 : 0.02;
  if (Math.random() < relicDropChance) {
    ctx.spawnPickup(
      'relic',
      e.x,
      e.y,
      1,
      false,
      rollOffhandRelicId(ctx.player.offhandRelic ?? undefined, Math.random, floorNum)
    );
  }

  const burstColor =
    e.kind === 'rusher'
      ? COLORS.RUSHER
      : e.kind === 'sniper'
        ? COLORS.SNIPER
        : e.kind === 'shotgunner'
          ? COLORS.SHOTGUNNER
          : e.kind === 'orbiter'
            ? COLORS.ORBITER
            : e.kind === 'shieldbearer'
              ? COLORS.SHIELDBEARER
              : e.kind === 'predictor'
                ? COLORS.PREDICTOR
                : e.kind === 'hex_caster'
                  ? COLORS.HEX_CASTER
                  : e.kind === 'chispa'
                    ? COLORS.CHISPA
                    : e.kind === 'artillero'
                      ? COLORS.ARTILLERO
                      : e.kind === 'blindado'
                        ? COLORS.BLINDADO
                        : e.kind === 'sombra'
                          ? COLORS.SOMBRA
                          : e.kind === 'devorador'
                            ? COLORS.DEVORADOR
                            : e.kind === 'eco'
                              ? COLORS.ECO
                              : e.kind === 'forjador'
                                ? COLORS.FORJADOR
                                : e.kind === 'piroclasto'
                                  ? COLORS.PIROCLASTO
                                  : e.kind === 'brasa'
                                    ? COLORS.BRASA
                                    : e.kind === 'prisma'
                                      ? COLORS.PRISMA
                                      : e.kind === 'glaciar'
                                        ? COLORS.GLACIAR
                                        : e.kind === 'serafin'
                                          ? COLORS.SERAFIN
                                          : COLORS.BOSS;

  if (e.kind === 'boss') {
    ctx.clearCombatZonesByKind?.('prism_beam');
    for (let i = 0; i < ctx.enemies.length; i++) {
      const other = ctx.enemies[i];
      if (other.id !== e.id && !other.dying) {
        other.dying = true;
        other.deathTimer = 0;
      }
    }
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      if (!ctx.projectiles[i].fromPlayer) {
        swapRemove(ctx.projectiles, i);
      }
    }
    ctx.addHitstop(0.045);
    ctx.addTrauma(0.85);
    ctx.audio.playBossDeath();
    ctx.awardCoins?.(25);
    ctx.spawnExplosion?.(e.x, e.y, 138, 'boss', 0.95);
    ctx.spawnExplosion?.(e.x - 38, e.y - 22, 92, 'fire', 0.74);
    ctx.spawnExplosion?.(e.x + 36, e.y + 20, 96, 'boss', 0.84);
    ctx.particles.ring(e.x, e.y, COLORS.BOSS_ACCENT, 26, 0.65);
    ctx.particles.ring(e.x, e.y, COLORS.BOSS, 16, 0.5);
    ctx.particles.burst(e.x, e.y, COLORS.BOSS, 36, 100, 380, 4, 9, 0.35, 0.85, 'diamond');
    ctx.particles.burst(e.x, e.y, COLORS.BOSS_ACCENT, 24, 80, 320, 3, 7, 0.3, 0.75, 'square');
    ctx.room.cleared = true;
    ctx.runStats.roomsCleared++;
    ctx.onBossKilled();
  } else {
    ctx.audio.playEnemyHit(true);
    ctx.addTrauma(0.2);
    if (e.kind === 'orbiter' || e.kind === 'shieldbearer' || e.kind === 'hex_caster') {
      ctx.addHitstop(0.026);
    }
    ctx.particles.ring(e.x, e.y, burstColor, e.radius * 0.7, 0.28);
    ctx.particles.burst(e.x, e.y, burstColor, 16, 70, 230, 3, 6, 0.2, 0.48, 'diamond');
  }

  ctx.emitHud();
}

export function splitPrismProjectile(
  ctx: CombatContext,
  b: ProjectileEntity,
  normalX = 0,
  normalY = 0
): void {
  const hasNormal = normalX !== 0 || normalY !== 0;
  const baseAng = hasNormal ? Math.atan2(normalY, normalX) : Math.atan2(b.vy, b.vx);
  const offsets = hasNormal ? [-0.85, 0, 0.85] : [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  const rawX = clamp(
    b.x + normalX * 6,
    WORLD.WALL_THICKNESS + 5,
    WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS - 5
  );
  const rawY = clamp(
    b.y + normalY * 6,
    WORLD.WALL_THICKNESS + 5,
    WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS - 5
  );
  const clear = findClearMinionSpot(rawX, rawY, 5, ctx.room.obstacles);
  const sx = clamp(clear.x, WORLD.WALL_THICKNESS + 5, WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS - 5);
  const sy = clamp(clear.y, WORLD.WALL_THICKNESS + 5, WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS - 5);
  for (let i = 0; i < offsets.length; i++) {
    const ang = baseAng + offsets[i];
    ctx.projectiles.push({
      id: ctx.nextId(),
      fromPlayer: false,
      x: sx,
      y: sy,
      vx: Math.cos(ang) * 195,
      vy: Math.sin(ang) * 195,
      radius: 4.5,
      damage: 1,
      color: '#bae6fd',
      bouncesLeft: 0,
      pierceLeft: 0,
      homingStrength: 0,
      life: 1.9,
      maxLife: 1.9,
      trailX: sx,
      trailY: sy,
      splitOnExpire: false,
      hitIds: null,
    });
  }
  ctx.particles.burst(sx, sy, COLORS.PRISMA, 8, 50, 150, 2, 4.5, 0.16, 0.34, 'diamond');
}

export function updateProjectiles(ctx: CombatContext, dt: number): void {
  const wt = WORLD.WALL_THICKNESS;
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const obstacles = ctx.room.obstacles;

  // Sonic waves neutralize enemy projectiles in flight without mutating active indices mid-scan.
  for (let j = ctx.projectiles.length - 1; j >= 0; j--) {
    const other = ctx.projectiles[j];
    if (other.fromPlayer) continue;
    for (let i = 0; i < ctx.projectiles.length; i++) {
      const wave = ctx.projectiles[i];
      if (!wave.fromPlayer || !wave.isWave) continue;
      if (dist(wave.x, wave.y, other.x, other.y) <= wave.radius + other.radius) {
        ctx.particles.burst(other.x, other.y, '#38bdf8', 6, 50, 170, 2, 4, 0.12, 0.24, 'spark');
        swapRemove(ctx.projectiles, j);
        break;
      }
    }
  }

  const removeProjectile = (target: ProjectileEntity): void => {
    const idx = ctx.projectiles.indexOf(target);
    if (idx !== -1) swapRemove(ctx.projectiles, idx);
  };

  const frameProjectiles = ctx.projectiles.slice();
  for (let i = 0; i < frameProjectiles.length; i++) {
    const b = frameProjectiles[i];
    if (ctx.projectiles.indexOf(b) === -1) continue;
    b.life -= dt;
    if (b.life <= 0) {
      if (b.explosiveRadius) {
        detonateExplosion(ctx, b.x, b.y, b.explosiveRadius, b.damage, false);
      } else if (b.splitOnExpire) {
        splitPrismProjectile(ctx, b);
      }
      removeProjectile(b);
      continue;
    }

    if (b.fromPlayer && b.homingStrength > 0) {
      let closest: EnemyEntity | null = null;
      let bestDist = 420;
      for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx++) {
        const cand = ctx.enemies[eIdx];
        if (cand.dying || (b.hitIds && b.hitIds.has(cand.id))) continue;
        const d = dist(b.x, b.y, cand.x, cand.y);
        if (d < bestDist) {
          bestDist = d;
          closest = cand;
        }
      }
      if (closest) {
        const steered = steerVelocityToward(
          b.vx,
          b.vy,
          b.x,
          b.y,
          closest.x,
          closest.y,
          b.homingStrength,
          dt
        );
        b.vx = steered.x;
        b.vy = steered.y;
      }
    }

    const prevX = b.x;
    const prevY = b.y;
    const nextX = prevX + b.vx * dt;
    const nextY = prevY + b.vy * dt;
    b.trailX = prevX;
    b.trailY = prevY;

    // Continuous swept circle-vs-obstacle check to eliminate projectile tunneling
    let bestObsIdx = -1;
    let bestObsT = 2;
    let bestObsX = nextX;
    let bestObsY = nextY;
    let bestObsNx = 0;
    let bestObsNy = 0;

    for (let oIdx = 0; oIdx < obstacles.length; oIdx++) {
      const hit = sweepCircleRect(prevX, prevY, nextX, nextY, b.radius, obstacles[oIdx]);
      if (hit.collided && hit.t < bestObsT) {
        bestObsT = hit.t;
        bestObsIdx = oIdx;
        bestObsX = hit.x;
        bestObsY = hit.y;
        bestObsNx = hit.normalX;
        bestObsNy = hit.normalY;
      }
    }

    if (bestObsIdx !== -1) {
      const o = obstacles[bestObsIdx];
      b.x = bestObsX;
      b.y = bestObsY;

      if (o.destructible) {
        o.hp -= b.fromPlayer ? b.damage : 12;
        o.hitFlash = 0.08;
        if (o.hp <= 0) {
          destroyObstacle(ctx, bestObsIdx);
        }
      }

      if (b.explosiveRadius) {
        detonateExplosion(ctx, b.x, b.y, b.explosiveRadius, b.damage, false);
        removeProjectile(b);
        continue;
      }

      if (b.bouncesLeft > 0) {
        b.x += bestObsNx * 0.5;
        b.y += bestObsNy * 0.5;
        const refl = reflectVelocity(b.vx, b.vy, bestObsNx, bestObsNy);
        b.vx = refl.x;
        b.vy = refl.y;
        b.bouncesLeft--;
        if (b.isStormSynergy) {
          b.bounceBonus = (b.bounceBonus ?? 0) + 1;
          b.color = '#fef08a';
        }
        ctx.audio.playRicochet();
        ctx.particles.burst(b.x, b.y, b.color, 4, 40, 120, 2, 3.5, 0.12, 0.22, 'spark');
      } else {
        if (b.splitOnExpire) {
          splitPrismProjectile(ctx, b, bestObsNx, bestObsNy);
        } else {
          ctx.particles.burst(b.x, b.y, b.color, 5, 40, 140, 2, 4, 0.12, 0.25, 'square');
        }
        removeProjectile(b);
        continue;
      }
    } else {
      b.x = nextX;
      b.y = nextY;
    }

    // Room wall boundary reflection / impact
    let bouncedWall = false;
    let hitWall = false;
    if (b.x - b.radius < wt) {
      hitWall = true;
      if (b.bouncesLeft > 0) {
        b.x = wt + b.radius;
        b.vx = Math.abs(b.vx);
        b.bouncesLeft--;
        bouncedWall = true;
      }
    } else if (b.x + b.radius > W - wt) {
      hitWall = true;
      if (b.bouncesLeft > 0) {
        b.x = W - wt - b.radius;
        b.vx = -Math.abs(b.vx);
        b.bouncesLeft--;
        bouncedWall = true;
      }
    }
    if (b.y - b.radius < wt) {
      hitWall = true;
      if (b.bouncesLeft > 0) {
        b.y = wt + b.radius;
        b.vy = Math.abs(b.vy);
        b.bouncesLeft--;
        bouncedWall = true;
      }
    } else if (b.y + b.radius > H - wt) {
      hitWall = true;
      if (b.bouncesLeft > 0) {
        b.y = H - wt - b.radius;
        b.vy = -Math.abs(b.vy);
        b.bouncesLeft--;
        bouncedWall = true;
      }
    }

    if (bouncedWall) {
      if (b.isStormSynergy) {
        b.bounceBonus = (b.bounceBonus ?? 0) + 1;
        b.color = '#fef08a';
      }
      ctx.audio.playRicochet();
      ctx.particles.burst(b.x, b.y, b.color, 4, 40, 120, 2, 4, 0.12, 0.22, 'spark');
    } else if (hitWall) {
      if (b.explosiveRadius) {
        detonateExplosion(ctx, b.x, b.y, b.explosiveRadius, b.damage, false);
      } else if (b.splitOnExpire) {
        const nx = b.x - b.radius < wt ? 1 : b.x + b.radius > W - wt ? -1 : 0;
        const ny = b.y - b.radius < wt ? 1 : b.y + b.radius > H - wt ? -1 : 0;
        splitPrismProjectile(ctx, b, nx, ny);
      } else {
        ctx.particles.burst(b.x, b.y, b.color, 5, 40, 130, 2, 4, 0.14, 0.26, 'square');
      }
      removeProjectile(b);
      continue;
    }

    // Swept segment-vs-circle hit detection against enemies or player
    if (b.fromPlayer) {
      let removeBullet = false;
      const hitClone = damageBossClonesAlongSegment(
        ctx,
        prevX,
        prevY,
        b.x,
        b.y,
        b.radius,
        b.damage,
        b.pierceLeft <= 0,
        b.hitIds
      );
      if (hitClone) {
        if (b.pierceLeft > 0) {
          b.pierceLeft--;
        } else {
          removeProjectile(b);
          continue;
        }
      }

      for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx++) {
        const e = ctx.enemies[eIdx];
        if (e.dying || (b.hitIds && b.hitIds.has(e.id))) continue;
        if (segmentIntersectsCircle(prevX, prevY, b.x, b.y, e.x, e.y, b.radius + e.radius)) {
          const armor = resolveDirectionalArmor(ctx, e, prevX, prevY, b.damage);
          if (armor.blocked) {
            const nbx = b.x - e.x;
            const nby = b.y - e.y;
            const nLen = Math.hypot(nbx, nby) || 1;
            const nx = nbx / nLen;
            const ny = nby / nLen;
            if (b.bouncesLeft > 0) {
              const refl = reflectVelocity(b.vx, b.vy, nx, ny);
              b.vx = refl.x;
              b.vy = refl.y;
              b.bouncesLeft--;
              b.x = e.x + nx * (e.radius + b.radius + 1);
              b.y = e.y + ny * (e.radius + b.radius + 1);
            } else {
              removeBullet = true;
            }
            break;
          }

          if (b.hitIds) b.hitIds.add(e.id);
          const bSpeed = Math.hypot(b.vx, b.vy) || 1;

          if (b.explosiveRadius) {
            detonateExplosion(ctx, e.x, e.y, b.explosiveRadius, b.damage, false);
            removeBullet = true;
            break;
          }

          if (b.isPlasmaSynergy) {
            ctx.particles.ring(b.x, b.y, '#fb923c', 12, 0.22);
          }

          ctx.particles.burst(b.x, b.y, b.color, 6, 60, 180, 2, 4.5, 0.14, 0.28, 'spark');
          damageEnemy(
            ctx,
            e,
            armor.damage,
            b.vx / bSpeed,
            b.vy / bSpeed,
            b.knockbackForce ?? 155,
            armor.rearCritical ? '#34d399' : undefined
          );

          if (b.explosiveLevel && b.explosiveLevel > 0 && !b.clusterShard) {
            triggerExplosiveRoundSplash(ctx, e, armor.damage, b.explosiveLevel, Boolean(b.isClusterSynergy));
          }

          if (b.chainLightningLevel && b.chainLightningLevel > 0) {
            const stormBoost = b.isStormSynergy && (b.bounceBonus ?? 0) > 0;
            triggerChainLightning(ctx, e, armor.damage, b.chainLightningLevel, stormBoost);
          }

          if (b.cryoLevel && b.cryoLevel > 0 && e.kind !== 'boss' && !e.dying) {
            ctx.audio.playCryoHit();
            e.cryoSlowTimer = Math.min(
              3.5,
              Math.max(e.cryoSlowTimer ?? 0, 1.4 + (b.cryoLevel - 1) * 0.45)
            );
          }

          if (b.stunDuration) {
            applyEnemyStun(e, b.stunDuration);
          }

          if (b.pierceLeft > 0) {
            b.pierceLeft--;
            b.damage = Math.max(2, b.damage * 0.75);
          } else {
            removeBullet = true;
            break;
          }
        }
      }
      if (removeBullet) {
        removeProjectile(b);
      }
    } else {
      if (
        ctx.player.dashTimer <= 0 &&
        segmentIntersectsCircle(
          prevX,
          prevY,
          b.x,
          b.y,
          ctx.player.x,
          ctx.player.y,
          b.radius + ctx.player.radius - 2
        )
      ) {
        damagePlayer(ctx, b.damage, b.x, b.y);
        removeProjectile(b);
      }
    }
  }
}

function triggerExplosiveRoundSplash(
  ctx: CombatContext,
  primary: EnemyEntity,
  baseDamage: number,
  level: number,
  clusterNova = false
): void {
  const radius = 66 + (level - 1) * 14;
  const splashDmg = Math.max(2, Math.round(baseDamage * (0.3 + (level - 1) * 0.08)));
  ctx.particles.ring(primary.x, primary.y, '#f97316', 14, 0.28);
  ctx.particles.burst(primary.x, primary.y, '#fb923c', 10, 50, 180, 2.5, 5, 0.14, 0.3, 'diamond');
  for (let i = 0; i < ctx.enemies.length; i++) {
    const other = ctx.enemies[i];
    if (other.id === primary.id || other.dying) continue;
    const d = dist(primary.x, primary.y, other.x, other.y);
    if (d <= radius + other.radius) {
      const ang = Math.atan2(other.y - primary.y, other.x - primary.x);
      damageEnemy(ctx, other, splashDmg, Math.cos(ang), Math.sin(ang), 95, '#fb923c');
    }
  }
  // Cluster Nova synergy: emit 2 non-recursive miniature plasma shrapnel bolts
  if (clusterNova) {
    const baseAng = Math.random() * Math.PI;
    const shardDmg = Math.max(3, Math.round(baseDamage * 0.42));
    for (let s = 0; s < 2; s++) {
      const ang = baseAng + s * Math.PI;
      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: primary.x + Math.cos(ang) * (primary.radius + 6),
        y: primary.y + Math.sin(ang) * (primary.radius + 6),
        vx: Math.cos(ang) * 440,
        vy: Math.sin(ang) * 440,
        radius: 4.5,
        damage: shardDmg,
        color: '#f43f5e',
        bouncesLeft: 1,
        pierceLeft: 0,
        homingStrength: 0,
        clusterShard: true,
        hitIds: null,
        life: 0.55,
        maxLife: 0.55,
        trailX: primary.x,
        trailY: primary.y,
      });
    }
  }
}

function triggerChainLightning(
  ctx: CombatContext,
  source: EnemyEntity,
  baseDamage: number,
  level: number,
  stormSupercharged = false
): void {
  const maxJumps = (level >= 2 ? 2 : 1) + (stormSupercharged ? 1 : 0);
  const jumpRange = stormSupercharged ? 220 : 175;
  const arcDamage = Math.max(
    2,
    Math.round(
      baseDamage *
        (0.45 + Math.min(3, level - 1) * 0.08) *
        (stormSupercharged ? 1.25 : 1)
    )
  );
  const visited = new Set<number>([source.id]);
  let originX = source.x;
  let originY = source.y;

  for (let jump = 0; jump < maxJumps; jump++) {
    let bestEnemy: EnemyEntity | null = null;
    let bestCloneOwner: EnemyEntity | null = null;
    let bestCloneIdx = -1;
    let bestDist = jumpRange;

    for (let i = 0; i < ctx.enemies.length; i++) {
      const candidate = ctx.enemies[i];
      if (!candidate.dying && !visited.has(candidate.id)) {
        const d = dist(originX, originY, candidate.x, candidate.y);
        if (d <= bestDist) {
          bestDist = d;
          bestEnemy = candidate;
          bestCloneOwner = null;
          bestCloneIdx = -1;
        }
      }
      if (!candidate.dying && candidate.bossClones && candidate.bossClones.length > 0) {
        for (let c = 0; c < candidate.bossClones.length; c++) {
          const clone = candidate.bossClones[c];
          const cloneKey = -clone.id;
          if (visited.has(cloneKey)) continue;
          const d = dist(originX, originY, clone.x, clone.y);
          if (d <= bestDist) {
            bestDist = d;
            bestEnemy = null;
            bestCloneOwner = candidate;
            bestCloneIdx = c;
          }
        }
      }
    }

    if (bestEnemy) {
      visited.add(bestEnemy.id);
      const ang = Math.atan2(bestEnemy.y - originY, bestEnemy.x - originX);
      ctx.beams.push({
        x1: originX,
        y1: originY,
        x2: bestEnemy.x,
        y2: bestEnemy.y,
        color: '#22d3ee',
        life: 0.14,
        maxLife: 0.14,
        width: 2.6,
      });
      ctx.particles.burst(bestEnemy.x, bestEnemy.y, '#22d3ee', 5, 40, 140, 2, 3.8, 0.1, 0.2, 'spark');
      ctx.audio.playChainLightning();
      damageEnemy(ctx, bestEnemy, arcDamage, Math.cos(ang), Math.sin(ang), 65, '#22d3ee');
      originX = bestEnemy.x;
      originY = bestEnemy.y;
    } else if (bestCloneOwner && bestCloneIdx >= 0 && bestCloneOwner.bossClones) {
      const clone = bestCloneOwner.bossClones[bestCloneIdx];
      visited.add(-clone.id);
      ctx.beams.push({
        x1: originX,
        y1: originY,
        x2: clone.x,
        y2: clone.y,
        color: '#22d3ee',
        life: 0.14,
        maxLife: 0.14,
        width: 2.6,
      });
      ctx.particles.burst(clone.x, clone.y, '#22d3ee', 5, 40, 140, 2, 3.8, 0.1, 0.2, 'spark');
      damageBossClone(ctx, bestCloneOwner, bestCloneIdx, arcDamage, clone.x, clone.y);
      originX = clone.x;
      originY = clone.y;
    } else {
      break;
    }
  }
}

export type OffhandUseResult =
  | 'used'
  | 'empty'
  | 'full_hp'
  | 'passive_only'
  | 'blocked';

export function useOffhandRelic(ctx: CombatContext): OffhandUseResult {
  const p = ctx.player;
  if (ctx.isEndPending()) return 'blocked';
  const relicId = p.offhandRelic;
  if (!relicId) return 'empty';

  const lang = ctx.language ?? 'es';
  const strings = getStrings(lang);

  if (relicId === 'immortality_totem') {
    if (p.offhandFeedbackCooldown <= 0) {
      p.offhandFeedbackCooldown = 0.85;
      ctx.audio.playRelicDenied();
      ctx.spawnFloatingText(p.x, p.y - 22, strings.feedback.totemAutoHint, '#fde047', 0.92);
    }
    return 'passive_only';
  }

  if (relicId === 'healing_potion') {
    if (p.stats.hp >= p.stats.maxHp) {
      if (p.offhandFeedbackCooldown <= 0) {
        p.offhandFeedbackCooldown = 0.85;
        ctx.audio.playRelicDenied();
        ctx.spawnFloatingText(p.x, p.y - 22, strings.feedback.maxHp, '#94a3b8', 0.92);
      }
      return 'full_hp';
    }
    const healed = Math.min(HEALING_POTION_AMOUNT, p.stats.maxHp - p.stats.hp);
    p.stats.hp += healed;
    p.offhandRelic = null;
    ctx.audio.playPotionUse();
    ctx.particles.ring(p.x, p.y, OFFHAND_RELIC_CATALOG.healing_potion.accent, 22, 0.45);
    ctx.particles.burst(p.x, p.y, '#fda4af', 14, 55, 165, 2.5, 5, 0.2, 0.42, 'diamond');
    ctx.spawnFloatingText(
      p.x,
      p.y - 18,
      strings.feedback.potionHealedFmt.replace('{amount}', String(healed)),
      '#fb7185',
      1.08
    );
    ctx.emitHud();
    return 'used';
  }

  if (relicId === 'aegis_core') {
    p.shield = p.maxShield;
    p.aegisTimer = Math.max(p.aegisTimer, AEGIS_BARRIER_DURATION);
    p.offhandRelic = null;
    ctx.audio.playAegisUse();
    ctx.particles.ring(p.x, p.y, OFFHAND_RELIC_CATALOG.aegis_core.accent, 28, 0.5);
    ctx.particles.burst(p.x, p.y, '#bae6fd', 18, 70, 220, 2.5, 5, 0.22, 0.46, 'diamond');
    ctx.spawnFloatingText(p.x, p.y - 18, strings.feedback.aegisActivated, '#38bdf8', 1.1);
    ctx.emitHud();
    return 'used';
  }

  // emp_pulse: clears all enemy projectiles & stuns common enemies without touching boss invulnerability
  p.empWaveTimer = 0.55;
  p.offhandRelic = null;
  let clearedBullets = 0;
  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const proj = ctx.projectiles[i];
    if (!proj.fromPlayer) {
      if (clearedBullets < 30) {
        ctx.particles.burst(proj.x, proj.y, '#e879f9', 3, 25, 90, 2, 3.5, 0.1, 0.22, 'spark');
      }
      swapRemove(ctx.projectiles, i);
      clearedBullets++;
    }
  }

  ctx.clearCombatZonesByKind?.('vortex_pull');
  ctx.clearCombatZonesByKind?.('mortar_strike');
  ctx.clearCombatZonesByKind?.('ember_nova');
  ctx.clearCombatZonesByKind?.('star_fall');
  for (let i = 0; i < ctx.enemies.length; i++) {
    const e = ctx.enemies[i];
    if (e.dying || e.kind === 'boss') continue;
    e.stunTimer = Math.max(e.stunTimer, EMP_STUN_DURATION);
    e.telegraphTimer = 0;
    if (e.vortexTimer !== undefined) {
      e.vortexTimer = 0;
    }
    ctx.particles.ring(e.x, e.y, '#a855f7', e.radius + 8, 0.35);
  }

  ctx.audio.playEmpPulse();
  ctx.addTrauma(0.4);
  ctx.addHitstop(0.032);
  ctx.particles.ring(p.x, p.y, '#e879f9', 40, 0.55);
  const empName = getLocalizedRelic('emp_pulse', lang).name.toUpperCase();
  ctx.spawnFloatingText(p.x, p.y - 20, `${empName}!`, '#e879f9', 1.15);
  ctx.emitHud();
  return 'used';
}

export function damagePlayer(
  ctx: CombatContext,
  amount: number,
  sourceX: number,
  sourceY: number
): void {
  const p = ctx.player;
  if (p.dashTimer > 0 || p.invulnTimer > 0 || ctx.isEndPending()) return;
  const strings = getStrings(ctx.language ?? 'es');

  if (p.aegisTimer > 0) {
    if (p.aegisHitCooldown <= 0) {
      p.aegisHitCooldown = 0.2;
      ctx.audio.playRicochet();
      ctx.particles.ring(p.x, p.y, '#38bdf8', p.radius + 14, 0.28);
      ctx.particles.burst(p.x, p.y, '#bae6fd', 10, 60, 190, 2, 4.5, 0.14, 0.28, 'spark');
      ctx.spawnFloatingText(p.x, p.y - 18, strings.feedback.aegisBlocked, '#7dd3fc', 0.96);
      ctx.emitHud();
    }
    return;
  }

  if (p.shield > 0) {
    p.shield--;
    p.invulnTimer = 0.8;
    p.hitFlash = 0.1;
    const ang = Math.atan2(p.y - sourceY, p.x - sourceX);
    p.vx = Math.cos(ang) * 200;
    p.vy = Math.sin(ang) * 200;
    ctx.audio.playShieldBreak();
    ctx.addHitstop(0.032);
    ctx.addTrauma(0.32, p.x - sourceX, p.y - sourceY);
    ctx.particles.ring(p.x, p.y, COLORS.PLAYER_SHIELD, 20, 0.4);
    ctx.particles.burst(p.x, p.y, COLORS.PLAYER_SHIELD, 18, 90, 260, 3, 6, 0.2, 0.45, 'diamond');
    ctx.spawnFloatingText(p.x, p.y - 16, strings.feedback.shieldHit, COLORS.PLAYER_SHIELD, 1.05);
    ctx.emitHud();
    return;
  }

  p.stats.hp = Math.max(0, p.stats.hp - amount);
  ctx.runStats.damageTaken += amount;
  p.invulnTimer = 0.95;
  p.hitFlash = 0.14;

  const ang = Math.atan2(p.y - sourceY, p.x - sourceX);
  p.vx = Math.cos(ang) * 260;
  p.vy = Math.sin(ang) * 260;

  if (p.stats.hp <= 0 && p.offhandRelic === 'immortality_totem') {
    p.offhandRelic = null;
    p.stats.hp = getOffhandReviveHp(p.stats.maxHp);
    p.shield = p.maxShield;
    p.invulnTimer = TOTEM_INVULN_DURATION;
    p.totemFlashTimer = 0.75;
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const proj = ctx.projectiles[i];
      if (!proj.fromPlayer && dist(p.x, p.y, proj.x, proj.y) <= TOTEM_CLEAR_RADIUS) {
        ctx.particles.burst(proj.x, proj.y, '#fef08a', 3, 30, 110, 2, 4, 0.12, 0.24, 'spark');
        swapRemove(ctx.projectiles, i);
      }
    }
    ctx.audio.playTotemRevive();
    ctx.addHitstop(0.055);
    ctx.addTrauma(0.65);
    ctx.particles.ring(p.x, p.y, '#fbbf24', 36, 0.65);
    ctx.particles.ring(p.x, p.y, '#fef08a', 18, 0.45);
    ctx.particles.burst(p.x, p.y, '#fbbf24', 34, 90, 340, 3.5, 7, 0.3, 0.7, 'diamond');
    ctx.showBanner(strings.feedback.totemTriggered, 'gold', 2.2);
    ctx.spawnFloatingText(p.x, p.y - 22, strings.feedback.totemTriggered, '#fde047', 1.15);
    ctx.emitHud();
    return;
  }

  ctx.audio.playPlayerDamage();
  ctx.addHitstop(0.038);
  ctx.addTrauma(0.58, p.x - sourceX, p.y - sourceY);
  ctx.particles.burst(p.x, p.y, '#ff2a5f', 18, 90, 260, 3, 6, 0.2, 0.48, 'diamond');
  if (ctx.showDamageNumbers !== false) {
    ctx.spawnFloatingText(p.x, p.y - 12, `-${amount}`, '#ff2a5f', 1.15);
  }

  if (p.stats.hp <= 0) {
    ctx.particles.ring(p.x, p.y, '#ff2a5f', 20, 0.55);
    ctx.onPlayerKilled();
  }

  ctx.emitHud();
}

export function updateCombatEffects(
  beams: BeamEffect[],
  floatingTexts: FloatingText[],
  dt: number
): void {
  for (let i = beams.length - 1; i >= 0; i--) {
    beams[i].life -= dt;
    if (beams[i].life <= 0) {
      swapRemove(beams, i);
    }
  }
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const t = floatingTexts[i];
    t.life -= dt;
    if (t.life <= 0) {
      swapRemove(floatingTexts, i);
      continue;
    }
    t.y += t.vy * dt;
    t.vy *= Math.exp(-3.5 * dt);
  }
}
