import { ProceduralAudio } from './audio';
import { ParticlePool } from './entities';
import {
  clamp,
  dist,
  distancePointToSegment,
  raycastRoomEndpoint,
  reflectVelocity,
  segmentIntersectsCircle,
  segmentIntersectsRect,
  steerVelocityToward,
  swapRemove,
  sweepCircleRect,
} from './physics';
import {
  BeamEffect,
  COLORS,
  EnemyEntity,
  FloatingText,
  Obstacle,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  RoomData,
  RunStats,
  WORLD,
} from './types';
import { WEAPON_CATALOG } from './weapons';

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
  addTrauma: (amount: number) => void;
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
}

export function firePlayerWeapon(ctx: CombatContext): void {
  const { player: p } = ctx;
  const stats = p.stats;
  let activeWeapon = p.weapons[p.activeWeaponIndex] ?? p.weapons[0];

  if (activeWeapon.ammo !== null && activeWeapon.ammo <= 0) {
    p.activeWeaponIndex = 0;
    activeWeapon = p.weapons[0];
    ctx.audio.playWeaponSwitch();
    ctx.showBanner('PULSE CARBINE', 'info', 1.2);
    ctx.emitHud();
  }

  const damageScale = stats.projectileDamage / 16;
  const fireRateBoost = stats.fireRate / 5.2;
  p.muzzleFlash = 0.055;

  if (activeWeapon.id === 'railgun') {
    activeWeapon.ammo = Math.max(0, (activeWeapon.ammo ?? 1) - 1);
    p.fireCooldown = Math.max(0.68, WEAPON_CATALOG.railgun.cooldown / Math.sqrt(fireRateBoost));
    p.recoilOffset = 9;

    const startX = p.x + Math.cos(p.aimAngle) * (p.radius + 10);
    const startY = p.y + Math.sin(p.aimAngle) * (p.radius + 10);
    const end = raycastRoomEndpoint(startX, startY, p.aimAngle, ctx.room.obstacles);

    ctx.beams.push({
      x1: startX,
      y1: startY,
      x2: end.x,
      y2: end.y,
      color: WEAPON_CATALOG.railgun.accent,
      life: 0.24,
      maxLife: 0.24,
      width: 7,
    });

    const railDamage = Math.round(WEAPON_CATALOG.railgun.damage * damageScale);
    const dirX = Math.cos(p.aimAngle);
    const dirY = Math.sin(p.aimAngle);

    const hitBarrels: Obstacle[] = [];
    for (let oIdx = ctx.room.obstacles.length - 1; oIdx >= 0; oIdx--) {
      const o = ctx.room.obstacles[oIdx];
      if (!o.destructible) continue;
      if (segmentIntersectsRect(startX, startY, end.x, end.y, o)) {
        o.hp -= railDamage;
        o.hitFlash = 0.1;
        if (o.hp <= 0) {
          swapRemove(ctx.room.obstacles, oIdx);
          if (o.kind === 'barrel') {
            hitBarrels.push(o);
          } else {
            ctx.particles.burst(
              o.x + o.w / 2,
              o.y + o.h / 2,
              '#94a3b8',
              12,
              60,
              200,
              3,
              6,
              0.2,
              0.42,
              'square'
            );
          }
        }
      }
    }
    for (let i = 0; i < hitBarrels.length; i++) {
      const barrel = hitBarrels[i];
      detonateExplosion(
        ctx,
        barrel.x + barrel.w / 2,
        barrel.y + barrel.h / 2,
        135,
        55,
        true
      );
    }

    let hitAny = false;
    for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx++) {
      const e = ctx.enemies[eIdx];
      if (e.dying) continue;
      if (distancePointToSegment(e.x, e.y, startX, startY, end.x, end.y) <= e.radius + 7) {
        hitAny = true;
        damageEnemy(ctx, e, railDamage, dirX, dirY, 210, '#22d3ee');
      }
    }

    ctx.audio.playRailgun();
    ctx.addTrauma(0.36);
    if (hitAny) ctx.addHitstop(0.032);
    ctx.particles.burst(end.x, end.y, '#22d3ee', 14, 70, 240, 2.5, 5.5, 0.15, 0.35, 'spark');
    ctx.emitHud();
    return;
  }

  if (activeWeapon.id === 'plasma_launcher') {
    activeWeapon.ammo = Math.max(0, (activeWeapon.ammo ?? 1) - 1);
    p.fireCooldown = Math.max(
      0.35,
      WEAPON_CATALOG.plasma_launcher.cooldown / Math.sqrt(fireRateBoost)
    );
    p.recoilOffset = 7.5;

    const muzzleDist = p.radius + 14;
    const sx = p.x + Math.cos(p.aimAngle) * muzzleDist;
    const sy = p.y + Math.sin(p.aimAngle) * muzzleDist;
    const plasmaSpeed = 325;

    ctx.projectiles.push({
      id: ctx.nextId(),
      fromPlayer: true,
      x: sx,
      y: sy,
      vx: Math.cos(p.aimAngle) * plasmaSpeed,
      vy: Math.sin(p.aimAngle) * plasmaSpeed,
      radius: 10.5,
      damage: Math.round(WEAPON_CATALOG.plasma_launcher.damage * damageScale),
      color: WEAPON_CATALOG.plasma_launcher.accent,
      bouncesLeft: Math.min(1, stats.ricochetBounces),
      pierceLeft: 0,
      homingStrength: stats.homingStrength * 0.65,
      explosiveRadius: 118,
      knockbackForce: 250,
      hitIds: null,
      life: 2.3,
      maxLife: 2.3,
      trailX: sx,
      trailY: sy,
    });

    ctx.audio.playPlasmaShot();
    ctx.addTrauma(0.24);
    ctx.particles.burst(sx, sy, '#e879f9', 8, 50, 160, 2.5, 5, 0.14, 0.28, 'diamond');
    ctx.emitHud();
    return;
  }

  if (activeWeapon.id === 'scatter_blaster') {
    activeWeapon.ammo = Math.max(0, (activeWeapon.ammo ?? 1) - 1);
    p.fireCooldown = Math.max(
      0.28,
      WEAPON_CATALOG.scatter_blaster.cooldown / Math.sqrt(fireRateBoost)
    );
    p.recoilOffset = 8.5;

    p.vx -= Math.cos(p.aimAngle) * 145;
    p.vy -= Math.sin(p.aimAngle) * 145;

    const pellets = 6 + Math.min(3, stats.projectileCount - 1);
    const spreadCone = 0.54;
    const pelletDamage = Math.round(WEAPON_CATALOG.scatter_blaster.damage * damageScale);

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
        damage: pelletDamage,
        color: WEAPON_CATALOG.scatter_blaster.accent,
        bouncesLeft: stats.ricochetBounces,
        pierceLeft: stats.pierceCount,
        homingStrength: stats.homingStrength * 0.5,
        knockbackForce: 340,
        hitIds: stats.pierceCount > 0 ? new Set<number>() : null,
        life: 0.42,
        maxLife: 0.42,
        trailX: sx,
        trailY: sy,
      });
    }

    ctx.audio.playScatterShot();
    ctx.addTrauma(0.32);
    ctx.particles.burst(
      p.x + Math.cos(p.aimAngle) * (p.radius + 12),
      p.y + Math.sin(p.aimAngle) * (p.radius + 12),
      '#fb923c',
      12,
      90,
      240,
      2.5,
      5,
      0.1,
      0.22,
      'spark'
    );
    ctx.emitHud();
    return;
  }

  // Pulse Carbine (infinite ammo starter)
  p.fireCooldown = 1 / stats.fireRate;
  p.recoilOffset = 5.5;

  const count = stats.projectileCount;
  const totalSpread = count > 1 ? Math.min(0.68, (count - 1) * 0.14) : 0;
  const bulletColor =
    stats.homingStrength > 0
      ? '#f472b6'
      : stats.pierceCount > 0
        ? '#c084fc'
        : stats.ricochetBounces > 0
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
      damage: stats.projectileDamage,
      color: bulletColor,
      bouncesLeft: stats.ricochetBounces,
      pierceLeft: stats.pierceCount,
      homingStrength: stats.homingStrength,
      hitIds: stats.pierceCount > 0 ? new Set<number>() : null,
      life: 1.9,
      maxLife: 1.9,
      trailX: sx,
      trailY: sy,
    });
  }

  const isHeavy = stats.projectileRadius >= 7;
  ctx.audio.playShoot(isHeavy);
  ctx.addTrauma(isHeavy ? 0.15 : 0.08);
  ctx.particles.burst(
    p.x + Math.cos(p.aimAngle) * (p.radius + 12),
    p.y + Math.sin(p.aimAngle) * (p.radius + 12),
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

export function detonateExplosion(
  ctx: CombatContext,
  x: number,
  y: number,
  radius: number,
  damage: number,
  fromBarrel: boolean
): void {
  ctx.audio.playExplosion();
  ctx.addTrauma(fromBarrel ? 0.52 : 0.36);
  ctx.addHitstop(0.03);

  const primary = fromBarrel ? COLORS.BARREL : '#e879f9';
  const secondary = fromBarrel ? '#fbbf24' : '#f0abfc';

  ctx.particles.ring(x, y, primary, 18, 0.38);
  ctx.particles.ring(x, y, secondary, 8, 0.28);
  ctx.particles.burst(x, y, primary, 22, 80, 300, 3.5, 7.5, 0.22, 0.55, 'diamond');
  ctx.particles.burst(x, y, secondary, 14, 50, 220, 2.5, 5, 0.16, 0.42, 'square');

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
        swapRemove(ctx.room.obstacles, i);
        if (o.kind === 'barrel') {
          chainedBarrels.push(o);
        }
      }
    }
  }

  if (fromBarrel) {
    const roll = Math.random();
    const missingHp = ctx.player.stats.hp < ctx.player.stats.maxHp;
    if (roll < (missingHp ? 0.34 : 0.18)) {
      ctx.spawnPickup('half_heart', x, y, 1, false);
    } else if (roll < 0.82) {
      const shardCount = 1 + (Math.random() < 0.45 ? 1 : 0);
      for (let s = 0; s < shardCount; s++) {
        ctx.spawnPickup('shard', x, y, 2, ctx.room.cleared);
      }
    }
  }

  for (let i = 0; i < chainedBarrels.length; i++) {
    const cb = chainedBarrels[i];
    detonateExplosion(ctx, cb.x + cb.w / 2, cb.y + cb.h / 2, 135, 55, true);
  }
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
  const dealt = Math.max(1, Math.round(amount));
  e.hp -= dealt;
  e.hitFlash = 0.08;

  const kbMult = e.kind === 'boss' ? 0.12 : e.kind === 'orbiter' ? 0.42 : 1;
  e.knockVx += dirX * knockbackBase * kbMult;
  e.knockVy += dirY * knockbackBase * kbMult;

  ctx.spawnFloatingText(
    e.x,
    e.y - e.radius,
    `${dealt}`,
    colorOverride ?? (dealt >= 24 ? '#fbbf24' : '#e0f2fe'),
    dealt >= 28 ? 1.18 : 0.96
  );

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

  const shardDrops =
    e.kind === 'boss'
      ? 8
      : e.kind === 'orbiter'
        ? 4
        : e.kind === 'sniper' || e.kind === 'shotgunner'
          ? 3
          : 2;
  const shardVal = e.kind === 'boss' ? 3 : 1;
  for (let s = 0; s < shardDrops; s++) {
    ctx.spawnPickup('shard', e.x, e.y, shardVal, false);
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

  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const b = ctx.projectiles[i];
    b.life -= dt;
    if (b.life <= 0) {
      if (b.explosiveRadius) {
        detonateExplosion(ctx, b.x, b.y, b.explosiveRadius, b.damage, false);
      }
      swapRemove(ctx.projectiles, i);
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
          const ox = o.x + o.w / 2;
          const oy = o.y + o.h / 2;
          const wasBarrel = o.kind === 'barrel';
          swapRemove(obstacles, bestObsIdx);
          if (wasBarrel) {
            detonateExplosion(ctx, ox, oy, 135, 55, true);
          } else {
            ctx.particles.burst(ox, oy, '#94a3b8', 14, 70, 220, 3, 6.5, 0.2, 0.46, 'square');
            ctx.audio.playEnemyHit(false);
          }
        }
      }

      if (b.explosiveRadius) {
        detonateExplosion(ctx, b.x, b.y, b.explosiveRadius, b.damage, false);
        swapRemove(ctx.projectiles, i);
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
        swapRemove(ctx.projectiles, i);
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
      swapRemove(ctx.projectiles, i);
      continue;
    }

    // Swept segment-vs-circle hit detection against enemies or player
    if (b.fromPlayer) {
      let removeBullet = false;
      for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx++) {
        const e = ctx.enemies[eIdx];
        if (e.dying || (b.hitIds && b.hitIds.has(e.id))) continue;
        if (segmentIntersectsCircle(prevX, prevY, b.x, b.y, e.x, e.y, b.radius + e.radius)) {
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
            b.damage,
            b.vx / bSpeed,
            b.vy / bSpeed,
            b.knockbackForce ?? 155
          );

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
        swapRemove(ctx.projectiles, i);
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
        swapRemove(ctx.projectiles, i);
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

  if (p.shield > 0) {
    p.shield--;
    p.invulnTimer = 0.8;
    p.hitFlash = 0.1;
    const ang = Math.atan2(p.y - sourceY, p.x - sourceX);
    p.vx = Math.cos(ang) * 200;
    p.vy = Math.sin(ang) * 200;
    ctx.audio.playShieldBreak();
    ctx.addHitstop(0.032);
    ctx.addTrauma(0.32);
    ctx.particles.ring(p.x, p.y, COLORS.PLAYER_SHIELD, 20, 0.4);
    ctx.particles.burst(p.x, p.y, COLORS.PLAYER_SHIELD, 18, 90, 260, 3, 6, 0.2, 0.45, 'diamond');
    ctx.spawnFloatingText(p.x, p.y - 16, 'ESCUDO', COLORS.PLAYER_SHIELD, 1.05);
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
  ctx.addTrauma(0.58);
  ctx.particles.burst(p.x, p.y, '#ff2a5f', 18, 90, 260, 3, 6, 0.2, 0.48, 'diamond');
  ctx.spawnFloatingText(p.x, p.y - 12, `-${amount}`, '#ff2a5f', 1.15);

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
