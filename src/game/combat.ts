import { ProceduralAudio } from './audio';
import { findClearMinionSpot, ParticlePool } from './entities';
import { spawnRoomDecal } from './interactions';
import {
  clamp,
  dist,
  distancePointToSegment,
  hasLineOfSight,
  normalizeAngle,
  raycastRoomEndpoint,
  reflectVelocity,
  segmentIntersectsCircle,
  segmentIntersectsRect,
  steerVelocityToward,
  swapRemove,
  sweepCircleRect,
} from './physics';
import { Language } from './settings';
import { getStrings } from './i18n';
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
  PickupEntity,
  PlayerEntity,
  PlayerStats,
  ProjectileEntity,
  RoomData,
  RunStats,
  Vec2,
  WeaponId,
  WeaponInstance,
  WORLD,
} from './types';
import { WEAPON_CATALOG } from './weapons';

const SPECIAL_RESERVE_MULT: Record<FloorNumber, number> = { 1: 1, 2: 1.4, 3: 1.8 };
const SPECIAL_FLOOR_DAMAGE_MULT: Record<WeaponId, Record<FloorNumber, number>> = {
  pulse: { 1: 1, 2: 1, 3: 1 },
  scatter_blaster: { 1: 1, 2: 1.55, 3: 1.70 },
  railgun: { 1: 1, 2: 2.75, 3: 2.95 },
  plasma_smg: { 1: 1, 2: 1.00, 3: 1.04 },
  plasma_launcher: { 1: 1, 2: 1.98, 3: 2.05 },
  ricochet_disc: { 1: 1, 2: 1.60, 3: 1.65 },
  arc_cannon: { 1: 1, 2: 2.75, 3: 3.05 },
  sonic_wave: { 1: 1, 2: 2.45, 3: 2.60 },
};
const SPECIAL_MIN_COOLDOWN_F2: Partial<Record<WeaponId, number>> = {
  railgun: 0.42,
  plasma_launcher: 0.28,
  scatter_blaster: 0.22,
  plasma_smg: 0.048,
  ricochet_disc: 0.16,
  sonic_wave: 0.20,
  arc_cannon: 0.24,
};

export interface SpecialWeaponTuning {
  damageMult: number;
  cooldown: number;
  chargeTime: number;
  pelletCount: number;
  projectileLife: number;
  beamWidth: number;
  explosiveRadius: number;
  spawnMicroRocket: boolean;
  discCount: number;
  discRadius: number;
  arcMaxHops: number;
  arcFalloff: number;
  arcMaxRange: number;
  arcChainRange: number;
  waveRadius: number;
  spawnEchoWave: boolean;
  homingFactor: number;
  maxLauncherRicochet: number;
  smgSpreadStep: number;
  smgSpreadCap: number;
}

export function getSpecialWeaponReserveMultiplier(floorNumber: FloorNumber): number {
  return SPECIAL_RESERVE_MULT[floorNumber] ?? 1;
}

export function scaleSpecialWeaponForFloor(weapon: WeaponInstance, floorNumber: FloorNumber): boolean {
  if (floorNumber < 2 || weapon.maxAmmo === null || weapon.ammo === null) return false;
  const def = WEAPON_CATALOG[weapon.id];
  if (def.maxAmmo === null) return false;
  const targetMax = Math.ceil(def.maxAmmo * getSpecialWeaponReserveMultiplier(floorNumber));
  if (targetMax <= weapon.maxAmmo) return false;
  const delta = targetMax - weapon.maxAmmo;
  weapon.maxAmmo = targetMax;
  weapon.ammo = Math.min(targetMax, weapon.ammo + delta);
  return true;
}

export function getSpecialWeaponTuning(
  id: WeaponId,
  stats: PlayerStats,
  floorNumber: FloorNumber,
  effProjectileCount: number = stats.projectileCount,
  effPierceCount: number = stats.pierceCount,
  effRicochetBounces: number = stats.ricochetBounces
): SpecialWeaponTuning {
  const def = WEAPON_CATALOG[id];
  const fireRateBoost = stats.fireRate / 5.2;
  const multishotPower = Math.max(0, stats.projectileCount - 1 + (stats.extraProjectileChance ?? 0));
  const wholeM = Math.floor(multishotPower);
  const fracM = multishotPower - wholeM;
  const multishotPenalty = Math.max(0.45, Math.pow(0.9, wholeM) * (1 - 0.1 * fracM));
  const multishotComp = floorNumber >= 2 ? 1 / multishotPenalty : 1;
  const heavyBonus = Math.max(0, (stats.projectileRadius - 5.5) / 5.5);
  const piercePower = stats.pierceCount + (stats.extraPierceChance ?? 0);
  const ricoPower = stats.ricochetBounces + (stats.extraRicochetChance ?? 0);

  if (floorNumber < 2 || id === 'pulse') {
    return {
      damageMult: 1,
      cooldown:
        id === 'pulse'
          ? 1 / stats.fireRate
          : Math.max(
              id === 'railgun'
                ? 0.68
                : id === 'plasma_launcher'
                  ? 0.35
                  : id === 'scatter_blaster'
                    ? 0.28
                    : id === 'plasma_smg'
                      ? 0.055
                      : id === 'ricochet_disc'
                        ? 0.2
                        : id === 'sonic_wave'
                          ? 0.24
                          : 0.3,
              def.cooldown / Math.sqrt(fireRateBoost)
            ),
      chargeTime: def.chargeTime ?? 0,
      pelletCount: id === 'scatter_blaster' ? 6 + Math.min(3, effProjectileCount - 1) : 1,
      projectileLife:
        id === 'scatter_blaster'
          ? 0.42
          : id === 'ricochet_disc'
            ? 2.8
            : id === 'sonic_wave'
              ? 0.85
              : id === 'plasma_launcher'
                ? 2.3
                : 1.5,
      beamWidth: 7,
      explosiveRadius: 124,
      spawnMicroRocket: false,
      discCount: 1,
      discRadius: 8,
      arcMaxHops: 4,
      arcFalloff: 0.85,
      arcMaxRange: 400,
      arcChainRange: 185,
      waveRadius: 17,
      spawnEchoWave: false,
      homingFactor: id === 'plasma_launcher' ? 0.65 : id === 'scatter_blaster' ? 0.5 : 1,
      maxLauncherRicochet: 1,
      smgSpreadStep: 0.032,
      smgSpreadCap: 0.38,
    };
  }

  const fMult = SPECIAL_FLOOR_DAMAGE_MULT[id][floorNumber];
  const cooldown = Math.max(
    SPECIAL_MIN_COOLDOWN_F2[id] ?? 0.2,
    def.cooldown / Math.pow(fireRateBoost, 0.78)
  );
  let damageMult = fMult;
  let chargeTime = def.chargeTime ?? 0;
  let pelletCount = 1;
  let projectileLife = 1.5;
  let beamWidth = 7;
  let explosiveRadius = 124;
  let spawnMicroRocket = false;
  let discCount = 1;
  let discRadius = 8;
  let arcMaxHops = 4;
  let arcFalloff = 0.85;
  let arcMaxRange = 400;
  let arcChainRange = 185;
  let waveRadius = 17;
  let spawnEchoWave = false;
  let homingFactor = 1;
  let maxLauncherRicochet = 1;
  let smgSpreadStep = 0.032;
  let smgSpreadCap = 0.38;

  if (id === 'scatter_blaster') {
    pelletCount = 6 + Math.min(6, Math.round(multishotPower * 1.5));
    projectileLife = floorNumber >= 3 ? 0.60 : 0.54;
    homingFactor = 0.65;
  } else if (id === 'railgun') {
    chargeTime = Math.max(0.08, 0.22 / Math.pow(fireRateBoost, 0.9));
    damageMult =
      fMult *
      multishotComp *
      (1 + Math.min(0.45, multishotPower * 0.12) + Math.min(0.40, piercePower * 0.10));
    beamWidth = Math.min(16, 7 + Math.round(heavyBonus * 8));
  } else if (id === 'plasma_launcher') {
    damageMult =
      fMult *
      multishotComp *
      (1 + Math.min(0.40, heavyBonus * 0.35) + Math.min(0.40, multishotPower * 0.10));
    explosiveRadius = Math.min(184, 124 + Math.round(heavyBonus * 55));
    projectileLife = 2.5;
    spawnMicroRocket = effProjectileCount - 1 >= 1;
    homingFactor = 0.85;
    maxLauncherRicochet = Math.min(2, Math.max(1, effRicochetBounces));
  } else if (id === 'ricochet_disc') {
    damageMult =
      fMult *
      multishotComp *
      (1 + Math.min(0.45, ricoPower * 0.08 + piercePower * 0.12));
    discCount = effProjectileCount - 1 >= 1 ? 2 : 1;
    discRadius = Math.min(12, 8 + heavyBonus * 2.5);
    projectileLife = 3.2;
  } else if (id === 'arc_cannon') {
    damageMult = fMult * multishotComp * (1 + Math.min(0.40, multishotPower * 0.12));
    arcMaxHops = Math.min(8, 4 + Math.floor(multishotPower) + Math.max(0, effPierceCount));
    arcFalloff = 0.92;
    arcMaxRange = Math.min(540, 400 + Math.round(heavyBonus * 90 + stats.homingStrength * 14));
    arcChainRange = Math.min(260, 185 + Math.round(heavyBonus * 45 + stats.homingStrength * 10));
  } else if (id === 'sonic_wave') {
    damageMult = fMult * multishotComp * (1 + Math.min(0.35, heavyBonus * 0.25));
    waveRadius = Math.min(32, 17 + Math.round(heavyBonus * 14));
    projectileLife = 0.98;
    spawnEchoWave = effProjectileCount - 1 >= 1;
  } else if (id === 'plasma_smg') {
    smgSpreadStep = 0.024;
    smgSpreadCap = 0.28;
    projectileLife = 1.6;
  }

  return {
    damageMult,
    cooldown,
    chargeTime,
    pelletCount,
    projectileLife,
    beamWidth,
    explosiveRadius,
    spawnMicroRocket,
    discCount,
    discRadius,
    arcMaxHops,
    arcFalloff,
    arcMaxRange,
    arcChainRange,
    waveRadius,
    spawnEchoWave,
    homingFactor,
    maxLauncherRicochet,
    smgSpreadStep,
    smgSpreadCap,
  };
}

export function getRailgunChargeDuration(stats: PlayerStats, floorNumber: FloorNumber): number {
  return getSpecialWeaponTuning('railgun', stats, floorNumber).chargeTime;
}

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
    magnetized?: boolean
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

function specialWeaponNeedsAmmo(weapons: PlayerEntity['weapons']): boolean {
  for (let i = 0; i < weapons.length; i++) {
    const w = weapons[i];
    if (w.maxAmmo !== null && w.ammo !== null && w.ammo < w.maxAmmo) {
      return true;
    }
  }
  return false;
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
  p.chargeTimer = 0;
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
    const needsAmmo = specialWeaponNeedsAmmo(ctx.player.weapons);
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
          : missingHp
            ? 0.05
            : 0.02;
    const roll = Math.random();
    if (roll < heartChance) {
      ctx.spawnPickup('half_heart', ox, oy, 1, false);
    } else if (needsAmmo && roll < heartChance + 0.18) {
      ctx.spawnPickup('ammo', ox, oy, 1, false);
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
    const needsAmmo = specialWeaponNeedsAmmo(ctx.player.weapons);
    const floorNum = ctx.floorNumber ?? 1;
    const crateHeartChance = floorNum === 1 ? 0.12 : floorNum === 2 ? 0.05 : 0.02;
    const roll = Math.random();
    if (missingHp && roll < crateHeartChance) {
      ctx.spawnPickup('half_heart', ox, oy, 1, false);
    } else if (needsAmmo && roll < crateHeartChance + 0.15) {
      ctx.spawnPickup('ammo', ox, oy, 1, false);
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

  ctx.particles.burst(ox, oy, '#94a3b8', 12, 60, 200, 3, 6, 0.2, 0.42, 'square');
}

export function firePlayerWeapon(ctx: CombatContext): void {
  const { player: p } = ctx;
  const stats = p.stats;
  const strings = getStrings(ctx.language ?? 'es');
  let activeWeapon = p.weapons[p.activeWeaponIndex] ?? p.weapons[0];

  if (activeWeapon.ammo !== null && activeWeapon.ammo <= 0) {
    p.activeWeaponIndex = 0;
    activeWeapon = p.weapons[0];
    ctx.audio.playWeaponSwitch();
    ctx.showBanner(strings.feedback.pulseCarbine, 'info', 1.2);
    ctx.emitHud();
  }

  if (activeWeapon.magAmmo <= 0) {
    if (ctx.autoReload !== false) {
      startPlayerReload(ctx, activeWeapon.id);
      ctx.emitHud();
      return;
    } else {
      ctx.audio.playReloadJam?.();
      p.fireCooldown = Math.max(p.fireCooldown, 0.28);
      ctx.spawnFloatingText(p.x, p.y - 16, strings.feedback.pressReload, '#fbbf24', 0.95);
      ctx.emitHud();
      return;
    }
  }

  activeWeapon.magAmmo -= 1;
  if (activeWeapon.ammo !== null) {
    activeWeapon.ammo -= 1;
  }

  const def = WEAPON_CATALOG[activeWeapon.id];
  const empowered = activeWeapon.empoweredShots > 0;
  const dmgMult = empowered ? 1.45 : 1;
  const accent = empowered ? '#fde047' : def.accent;
  if (empowered) {
    activeWeapon.empoweredShots -= 1;
  }

  const floorNum = ctx.floorNumber ?? 1;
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
  const effProjectileCount = Math.min(7, stats.projectileCount + bonusProjectiles);
  const effPierceCount = Math.min(6, stats.pierceCount + bonusPierce);
  const effRicochetBounces = Math.min(8, stats.ricochetBounces + bonusRicochet);
  const specialTuning = getSpecialWeaponTuning(
    activeWeapon.id,
    stats,
    floorNum,
    effProjectileCount,
    effPierceCount,
    effRicochetBounces
  );
  const baseDamage = Math.round(def.damage * damageScale * specialTuning.damageMult * dmgMult);
  const dirX = Math.cos(p.aimAngle);
  const dirY = Math.sin(p.aimAngle);
  p.muzzleFlash = 0.055;

  if (
    activeWeapon.id === 'pulse' ||
    activeWeapon.id === 'scatter_blaster' ||
    activeWeapon.id === 'plasma_smg'
  ) {
    ejectShellCasing(ctx, p);
  }

  if (activeWeapon.id === 'railgun') {
    p.fireCooldown = specialTuning.cooldown;
    p.chargeDuration = specialTuning.chargeTime;
    p.recoilOffset = 9;

    const startX = p.x + dirX * (p.radius + 10);
    const startY = p.y + dirY * (p.radius + 10);
    const end = raycastRoomEndpoint(startX, startY, p.aimAngle, ctx.room.obstacles);
    const beamWidth = specialTuning.beamWidth;

    ctx.beams.push({
      x1: startX,
      y1: startY,
      x2: end.x,
      y2: end.y,
      color: accent,
      life: 0.24,
      maxLife: 0.24,
      width: beamWidth,
    });

    const hitBarrels: Obstacle[] = [];
    for (let oIdx = ctx.room.obstacles.length - 1; oIdx >= 0; oIdx--) {
      const o = ctx.room.obstacles[oIdx];
      if (!o.destructible) continue;
      if (segmentIntersectsRect(startX, startY, end.x, end.y, o)) {
        o.hp -= baseDamage;
        o.hitFlash = 0.1;
        if (o.hp <= 0) {
          destroyObstacle(ctx, oIdx, hitBarrels);
        }
      }
    }
    for (let i = 0; i < hitBarrels.length; i++) {
      const barrel = hitBarrels[i];
      detonateExplosion(ctx, barrel.x + barrel.w / 2, barrel.y + barrel.h / 2, 140, 58, true);
    }

    damageBossClonesAlongSegment(ctx, startX, startY, end.x, end.y, beamWidth, baseDamage, false);

    for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx++) {
      const e = ctx.enemies[eIdx];
      if (e.dying) continue;
      if (distancePointToSegment(e.x, e.y, startX, startY, end.x, end.y) <= e.radius + beamWidth) {
        const armor = resolveDirectionalArmor(ctx, e, startX, startY, baseDamage);
        if (!armor.blocked) {
          damageEnemy(
            ctx,
            e,
            armor.damage,
            dirX,
            dirY,
            210,
            armor.rearCritical ? '#34d399' : accent
          );
        }
      }
    }

    ctx.audio.playRailgun();
    ctx.addTrauma(0.36, -dirX, -dirY);
    ctx.addHitstop(0.032);
    ctx.particles.burst(end.x, end.y, accent, 14, 70, 240, 2.5, 5.5, 0.15, 0.35, 'spark');
  } else if (activeWeapon.id === 'plasma_launcher') {
    p.fireCooldown = specialTuning.cooldown;
    p.recoilOffset = 7.5;

    const muzzleDist = p.radius + 14;
    const sx = p.x + dirX * muzzleDist;
    const sy = p.y + dirY * muzzleDist;
    const plasmaSpeed = 280;

    ctx.projectiles.push({
      id: ctx.nextId(),
      fromPlayer: true,
      x: sx,
      y: sy,
      vx: dirX * plasmaSpeed,
      vy: dirY * plasmaSpeed,
      radius: 10.5,
      damage: baseDamage,
      color: accent,
      bouncesLeft: Math.min(specialTuning.maxLauncherRicochet, stats.ricochetBounces),
      pierceLeft: 0,
      homingStrength: stats.homingStrength * specialTuning.homingFactor,
      knockbackForce: 250,
      explosiveRadius: specialTuning.explosiveRadius,
      empowered: empowered || undefined,
      hitIds: null,
      life: specialTuning.projectileLife,
      maxLife: specialTuning.projectileLife,
      trailX: sx,
      trailY: sy,
    });

    if (specialTuning.spawnMicroRocket) {
      const microAngle = p.aimAngle + (Math.random() < 0.5 ? 0.16 : -0.16);
      const mdx = Math.cos(microAngle);
      const mdy = Math.sin(microAngle);
      const msx = p.x + mdx * (p.radius + 12);
      const msy = p.y + mdy * (p.radius + 12);
      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: msx,
        y: msy,
        vx: mdx * (plasmaSpeed * 1.15),
        vy: mdy * (plasmaSpeed * 1.15),
        radius: 7.5,
        damage: Math.max(8, Math.round(baseDamage * 0.45)),
        color: accent,
        bouncesLeft: 0,
        pierceLeft: 0,
        homingStrength: Math.max(2.0, stats.homingStrength * 0.9),
        knockbackForce: 180,
        explosiveRadius: Math.round(specialTuning.explosiveRadius * 0.75),
        empowered: empowered || undefined,
        hitIds: null,
        life: specialTuning.projectileLife * 0.9,
        maxLife: specialTuning.projectileLife * 0.9,
        trailX: msx,
        trailY: msy,
      });
    }

    ctx.audio.playPlasmaShot();
    ctx.addTrauma(0.24, -dirX, -dirY);
    ctx.particles.burst(sx, sy, accent, 8, 50, 160, 2.5, 5, 0.14, 0.28, 'diamond');
  } else if (activeWeapon.id === 'scatter_blaster') {
    p.fireCooldown = specialTuning.cooldown;
    p.recoilOffset = 8.5;

    p.vx -= dirX * 145;
    p.vy -= dirY * 145;

    const pellets = specialTuning.pelletCount;
    const spreadCone = 0.54;

    for (let i = 0; i < pellets; i++) {
      const ratio = pellets === 1 ? 0 : i / (pellets - 1) - 0.5;
      const angle = p.aimAngle + ratio * spreadCone + (Math.random() - 0.5) * 0.08;
      const speed = 510 + (Math.random() - 0.5) * 90;
      const sx = p.x + Math.cos(angle) * (p.radius + 11);
      const sy = p.y + Math.sin(angle) * (p.radius + 11);

      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: Math.max(4.5, stats.projectileRadius * 0.85),
        damage: baseDamage,
        color: accent,
        bouncesLeft: effRicochetBounces,
        pierceLeft: effPierceCount,
        homingStrength: stats.homingStrength * specialTuning.homingFactor,
        knockbackForce: 340,
        stunDuration: 0.42,
        empowered: empowered || undefined,
        hitIds: effPierceCount > 0 ? new Set<number>() : null,
        life: specialTuning.projectileLife,
        maxLife: specialTuning.projectileLife,
        trailX: sx,
        trailY: sy,
      });
    }

    ctx.audio.playScatterShot();
    ctx.addTrauma(0.32, -dirX, -dirY);
    ctx.particles.burst(
      p.x + dirX * (p.radius + 12),
      p.y + dirY * (p.radius + 12),
      accent,
      12,
      90,
      240,
      2.5,
      5,
      0.1,
      0.22,
      'spark'
    );
  } else if (activeWeapon.id === 'plasma_smg') {
    p.fireCooldown = specialTuning.cooldown;
    p.recoilOffset = 3.5;
    p.smgSpread = Math.min(specialTuning.smgSpreadCap, p.smgSpread + specialTuning.smgSpreadStep);

    const spread = p.smgSpread;
    const smgCount = Math.max(1, Math.min(3, effProjectileCount));
    for (let i = 0; i < smgCount; i++) {
      const fan = smgCount === 1 ? 0 : (i / (smgCount - 1) - 0.5) * 0.14;
      const angle = p.aimAngle + fan + (Math.random() - 0.5) * spread;
      const sx = p.x + Math.cos(angle) * (p.radius + 11);
      const sy = p.y + Math.sin(angle) * (p.radius + 11);

      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * stats.projectileSpeed,
        vy: Math.sin(angle) * stats.projectileSpeed,
        radius: stats.projectileRadius,
        damage: baseDamage,
        color: accent,
        bouncesLeft: effRicochetBounces,
        pierceLeft: effPierceCount,
        homingStrength: stats.homingStrength,
        empowered: empowered || undefined,
        hitIds: effPierceCount > 0 ? new Set<number>() : null,
        life: specialTuning.projectileLife,
        maxLife: specialTuning.projectileLife,
        trailX: sx,
        trailY: sy,
      });
    }

    const sx = p.x + dirX * (p.radius + 11);
    const sy = p.y + dirY * (p.radius + 11);
    ctx.audio.playSmgShot();
    ctx.addTrauma(0.06, -dirX, -dirY);
    ctx.particles.burst(sx, sy, accent, 3, 50, 150, 2, 3.5, 0.07, 0.14, 'spark');
  } else if (activeWeapon.id === 'ricochet_disc') {
    p.fireCooldown = specialTuning.cooldown;
    p.recoilOffset = 6;

    const discCount = specialTuning.discCount;
    for (let dIdx = 0; dIdx < discCount; dIdx++) {
      const offset = discCount === 1 ? 0 : (dIdx === 0 ? -0.11 : 0.11);
      const angle = p.aimAngle + offset;
      const ddx = Math.cos(angle);
      const ddy = Math.sin(angle);
      const sx = p.x + ddx * (p.radius + 12);
      const sy = p.y + ddy * (p.radius + 12);

      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: ddx * 540,
        vy: ddy * 540,
        radius: specialTuning.discRadius,
        damage: baseDamage,
        color: accent,
        bouncesLeft: 3 + effRicochetBounces,
        pierceLeft: effPierceCount,
        homingStrength: 0,
        isDisc: true,
        empowered: empowered || undefined,
        hitIds: effPierceCount > 0 ? new Set<number>() : null,
        life: specialTuning.projectileLife,
        maxLife: specialTuning.projectileLife,
        trailX: sx,
        trailY: sy,
      });
    }

    const fx = p.x + dirX * (p.radius + 12);
    const fy = p.y + dirY * (p.radius + 12);
    ctx.audio.playDiscShot();
    ctx.addTrauma(0.16, -dirX, -dirY);
    ctx.particles.burst(fx, fy, accent, 8, 60, 190, 2.5, 5, 0.12, 0.26, 'diamond');
  } else if (activeWeapon.id === 'sonic_wave') {
    p.fireCooldown = specialTuning.cooldown;
    p.recoilOffset = 7;

    const sx = p.x + dirX * (p.radius + 12);
    const sy = p.y + dirY * (p.radius + 12);

    ctx.projectiles.push({
      id: ctx.nextId(),
      fromPlayer: true,
      x: sx,
      y: sy,
      vx: dirX * 440,
      vy: dirY * 440,
      radius: specialTuning.waveRadius,
      damage: baseDamage,
      color: accent,
      bouncesLeft: 0,
      pierceLeft: 4 + effPierceCount,
      homingStrength: 0,
      isWave: true,
      knockbackForce: 380,
      stunDuration: 0.32,
      empowered: empowered || undefined,
      hitIds: new Set<number>(),
      life: specialTuning.projectileLife,
      maxLife: specialTuning.projectileLife,
      trailX: sx,
      trailY: sy,
    });

    if (specialTuning.spawnEchoWave) {
      const esx = p.x + dirX * (p.radius + 2);
      const esy = p.y + dirY * (p.radius + 2);
      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: esx,
        y: esy,
        vx: dirX * 365,
        vy: dirY * 365,
        radius: Math.max(13, Math.round(specialTuning.waveRadius * 0.8)),
        damage: Math.max(6, Math.round(baseDamage * 0.55)),
        color: accent,
        bouncesLeft: 0,
        pierceLeft: 4 + effPierceCount,
        homingStrength: 0,
        isWave: true,
        knockbackForce: 260,
        stunDuration: 0.24,
        empowered: empowered || undefined,
        hitIds: new Set<number>(),
        life: specialTuning.projectileLife * 0.92,
        maxLife: specialTuning.projectileLife * 0.92,
        trailX: esx,
        trailY: esy,
      });
    }

    ctx.audio.playSonicShot();
    ctx.addTrauma(0.24, -dirX, -dirY);
    ctx.particles.ring(sx, sy, accent, 12, 0.24);
  } else if (activeWeapon.id === 'arc_cannon') {
    p.fireCooldown = specialTuning.cooldown;
    p.recoilOffset = 6.5;

    const startX = p.x + dirX * (p.radius + 10);
    const startY = p.y + dirY * (p.radius + 10);
    const maxRange = specialTuning.arcMaxRange;

    type ArcTarget =
      | { kind: 'enemy'; key: number; x: number; y: number; radius: number; enemy: EnemyEntity }
      | { kind: 'clone'; key: number; x: number; y: number; radius: number; owner: EnemyEntity; cloneId: number };

    const collectArcTargets = (): ArcTarget[] => {
      const all: ArcTarget[] = [];
      for (let i = 0; i < ctx.enemies.length; i++) {
        const e = ctx.enemies[i];
        if (e.dying) continue;
        all.push({ kind: 'enemy', key: e.id, x: e.x, y: e.y, radius: e.radius, enemy: e });
        if (e.bossClones && e.bossClones.length > 0) {
          for (let c = 0; c < e.bossClones.length; c++) {
            const cl = e.bossClones[c];
            all.push({
              kind: 'clone',
              key: -cl.id,
              x: cl.x,
              y: cl.y,
              radius: cl.radius,
              owner: e,
              cloneId: cl.id,
            });
          }
        }
      }
      return all;
    };

    const candidates = collectArcTargets();
    let target: ArcTarget | null = null;
    let bestConeDist = maxRange;
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const d = dist(p.x, p.y, cand.x, cand.y);
      if (d > maxRange) continue;
      const toEnemy = Math.atan2(cand.y - p.y, cand.x - p.x);
      if (Math.abs(normalizeAngle(toEnemy - p.aimAngle)) > 0.65) continue;
      if (!hasLineOfSight(p.x, p.y, cand.x, cand.y, ctx.room.obstacles)) continue;
      if (d < bestConeDist) {
        bestConeDist = d;
        target = cand;
      }
    }

    let beamEndX = startX + dirX * maxRange;
    let beamEndY = startY + dirY * maxRange;

    if (!target) {
      const wallEnd = raycastRoomEndpoint(startX, startY, p.aimAngle, ctx.room.obstacles);
      const wallLen = dist(startX, startY, wallEnd.x, wallEnd.y);
      const useLen = Math.min(maxRange, wallLen);
      beamEndX = startX + dirX * useLen;
      beamEndY = startY + dirY * useLen;

      let bestAlong = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        if (distancePointToSegment(cand.x, cand.y, startX, startY, beamEndX, beamEndY) > cand.radius + 6) {
          continue;
        }
        const along = (cand.x - startX) * dirX + (cand.y - startY) * dirY;
        if (along > 0 && along < bestAlong) {
          bestAlong = along;
          target = cand;
        }
      }
      if (target) {
        beamEndX = target.x;
        beamEndY = target.y;
      }
    }

    const points: Vec2[] = [{ x: startX, y: startY }];
    if (target) {
      const hitKeys: number[] = [];
      let current: ArcTarget | null = target;
      let hopDamage = baseDamage;

      for (let hop = 0; hop < specialTuning.arcMaxHops && current; hop++) {
        points.push({ x: current.x, y: current.y });
        hitKeys.push(current.key);

        const prev = points[points.length - 2];
        const hopDx = current.x - prev.x;
        const hopDy = current.y - prev.y;
        const hopLen = Math.hypot(hopDx, hopDy) || 1;
        if (current.kind === 'clone') {
          const cloneTarget = current;
          const idx = cloneTarget.owner.bossClones?.findIndex((cl) => cl.id === cloneTarget.cloneId) ?? -1;
          if (idx >= 0) {
            damageBossClone(ctx, cloneTarget.owner, idx, hopDamage, cloneTarget.x, cloneTarget.y);
          }
        } else {
          const armor = resolveDirectionalArmor(ctx, current.enemy, prev.x, prev.y, hopDamage);
          if (!armor.blocked) {
            damageEnemy(
              ctx,
              current.enemy,
              armor.damage,
              hopDx / hopLen,
              hopDy / hopLen,
              130,
              armor.rearCritical ? '#34d399' : accent
            );
            applyEnemyStun(current.enemy, 0.35);
          }
        }

        const refreshed = collectArcTargets();
        let next: ArcTarget | null = null;
        let nextDist = specialTuning.arcChainRange;
        for (let i = 0; i < refreshed.length; i++) {
          const cand = refreshed[i];
          if (hitKeys.indexOf(cand.key) !== -1) continue;
          const d = dist(current.x, current.y, cand.x, cand.y);
          if (d <= nextDist) {
            nextDist = d;
            next = cand;
          }
        }

        current = next;
        hopDamage *= specialTuning.arcFalloff;
      }

      beamEndX = points[points.length - 1].x;
      beamEndY = points[points.length - 1].y;
    } else {
      points.push({ x: beamEndX, y: beamEndY });
    }

    ctx.beams.push({
      x1: startX,
      y1: startY,
      x2: beamEndX,
      y2: beamEndY,
      color: accent,
      life: 0.2,
      maxLife: 0.2,
      width: 4.5,
      points,
    });

    ctx.audio.playArcShot();
    ctx.addTrauma(0.18, -dirX, -dirY);
    ctx.addHitstop(0.025);
    ctx.particles.burst(beamEndX, beamEndY, accent, 10, 70, 220, 2.5, 5, 0.12, 0.26, 'spark');
  } else {
    // Pulse Carbine (infinite ammo starter)
    p.fireCooldown = 1 / stats.fireRate;
    p.recoilOffset = 5.5;

    const count = effProjectileCount;
    const totalSpread = count > 1 ? Math.min(0.68, (count - 1) * 0.14) : 0;
    const bulletColor = empowered
      ? '#fde047'
      : stats.homingStrength > 0
        ? '#f472b6'
        : effPierceCount > 0
          ? '#c084fc'
          : effRicochetBounces > 0
            ? '#2dd4bf'
            : COLORS.PLAYER_BULLET;

    for (let i = 0; i < count; i++) {
      const ratio = count === 1 ? 0 : i / (count - 1) - 0.5;
      const angle = p.aimAngle + ratio * totalSpread + (Math.random() - 0.5) * 0.02;
      const muzzleDist = p.radius + 11;
      const sx = p.x + Math.cos(angle) * muzzleDist;
      const sy = p.y + Math.sin(angle) * muzzleDist;

      ctx.projectiles.push({
        id: ctx.nextId(),
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * stats.projectileSpeed,
        vy: Math.sin(angle) * stats.projectileSpeed,
        radius: stats.projectileRadius,
        damage: baseDamage,
        color: bulletColor,
        bouncesLeft: effRicochetBounces,
        pierceLeft: effPierceCount,
        homingStrength: stats.homingStrength,
        empowered: empowered || undefined,
        hitIds: effPierceCount > 0 ? new Set<number>() : null,
        life: 1.9,
        maxLife: 1.9,
        trailX: sx,
        trailY: sy,
      });
    }

    const isHeavy = stats.projectileRadius >= 7;
    ctx.audio.playShoot(isHeavy);
    ctx.addTrauma(isHeavy ? 0.15 : 0.08, -dirX, -dirY);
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
  ctx.audio.playExplosion();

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
      ctx.audio.playRicochet();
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
  } else {
    ctx.audio.playEnemyHit(false);
  }
}

function handleEnemyKilled(ctx: CombatContext, e: EnemyEntity, dirX: number, dirY: number): void {
  e.dying = true;
  e.deathTimer = 0;
  e.knockVx = dirX * 190;
  e.knockVy = dirY * 190;
  ctx.runStats.enemiesDefeated++;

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
  const ammoDropChance =
    floorNum === 1 ? 0.22 : e.kind === 'boss' ? 1.0 : e.eliteModifier ? 0.55 : 0.24;
  if (specialWeaponNeedsAmmo(ctx.player.weapons) && Math.random() < ammoDropChance) {
    ctx.spawnPickup('ammo', e.x, e.y, 1, false);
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
                              : COLORS.BOSS;

  if (e.kind === 'boss') {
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
        ctx.audio.playRicochet();
        ctx.particles.burst(b.x, b.y, b.color, 4, 40, 120, 2, 3.5, 0.12, 0.22, 'spark');
      } else {
        ctx.particles.burst(b.x, b.y, b.color, 5, 40, 140, 2, 4, 0.12, 0.25, 'square');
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
      ctx.audio.playRicochet();
      ctx.particles.burst(b.x, b.y, b.color, 4, 40, 120, 2, 4, 0.12, 0.22, 'spark');
    } else if (hitWall) {
      if (b.explosiveRadius) {
        detonateExplosion(ctx, b.x, b.y, b.explosiveRadius, b.damage, false);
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

export function damagePlayer(
  ctx: CombatContext,
  amount: number,
  sourceX: number,
  sourceY: number
): void {
  const p = ctx.player;
  if (p.dashTimer > 0 || p.invulnTimer > 0 || ctx.isEndPending()) return;
  const strings = getStrings(ctx.language ?? 'es');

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
