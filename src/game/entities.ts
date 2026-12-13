import {
  COLORS,
  Direction,
  EnemyEntity,
  EnemyKind,
  Obstacle,
  Particle,
  PlayerEntity,
  ProjectileEntity,
  WORLD,
} from './types';
import {
  checkDoorTransition,
  clamp,
  dist,
  hasLineOfSight,
  resolveCircleRect,
  resolveEntitySlidingCollisions,
} from './physics';
import { createBasePlayerStats } from './upgrades';
import { createWeaponInstance } from './weapons';

export class ParticlePool {
  public readonly items: Particle[];
  private cursor = 0;

  constructor(capacity = 320) {
    this.items = Array.from({ length: capacity }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#38bdf8',
      alpha: 1,
      life: 0,
      maxLife: 0.4,
      drag: 4,
      shape: 'square',
      rotation: 0,
      vRot: 0,
    }));
  }

  public clear(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  public spawn(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    size: number,
    maxLife: number,
    shape: Particle['shape'] = 'square',
    drag = 4.5
  ): void {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;

    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.color = color;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.alpha = 1;
    p.drag = drag;
    p.shape = shape;
    p.rotation = Math.random() * Math.PI * 2;
    p.vRot = (Math.random() - 0.5) * 10;
  }

  public burst(
    x: number,
    y: number,
    color: string,
    count: number,
    minSpeed: number,
    maxSpeed: number,
    sizeMin = 3,
    sizeMax = 7,
    lifeMin = 0.2,
    lifeMax = 0.5,
    shape: Particle['shape'] = 'diamond'
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      const lf = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.spawn(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        color,
        sz,
        lf,
        shape,
        4.2
      );
    }
  }

  public ring(x: number, y: number, color: string, size = 14, life = 0.3): void {
    this.spawn(x, y, 0, 0, color, size, life, 'ring', 0);
  }

  public update(dt: number): void {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
      if (p.shape === 'ring') {
        p.size += 180 * dt;
      }
    }
  }
}

export function createPlayer(): PlayerEntity {
  return {
    x: WORLD.ROOM_WIDTH / 2,
    y: WORLD.ROOM_HEIGHT / 2,
    vx: 0,
    vy: 0,
    radius: 15,
    aimAngle: 0,
    stats: createBasePlayerStats(),
    shield: 0,
    maxShield: 2,
    shards: 0,
    weapons: [createWeaponInstance('pulse')],
    activeWeaponIndex: 0,
    fireCooldown: 0,
    dashCooldown: 0,
    dashMaxCooldown: 0.95,
    dashTimer: 0,
    dashDuration: 0.19,
    dashDirX: 1,
    dashDirY: 0,
    dashBufferTimer: 0,
    invulnTimer: 0,
    hitFlash: 0,
    recoilOffset: 0,
    muzzleFlash: 0,
    walkPhase: 0,
    afterimages: [],
  };
}

export interface PlayerInputState {
  moveX: number;
  moveY: number;
  aimWorldX: number;
  aimWorldY: number;
  firing: boolean;
}

export interface PlayerUpdateCallbacks {
  particles: ParticlePool;
  onDash: () => void;
  onDoorExit: (dir: Direction) => void;
  onFire: () => void;
}

export function updatePlayer(
  player: PlayerEntity,
  input: PlayerInputState,
  obstacles: Obstacle[],
  doors: Record<Direction, boolean>,
  doorsLocked: boolean,
  dt: number,
  callbacks: PlayerUpdateCallbacks
): void {
  if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.dashBufferTimer > 0) player.dashBufferTimer = Math.max(0, player.dashBufferTimer - dt);
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt);
  if (player.recoilOffset > 0) player.recoilOffset = Math.max(0, player.recoilOffset - dt * 28);
  if (player.muzzleFlash > 0) player.muzzleFlash = Math.max(0, player.muzzleFlash - dt);

  // Compact active afterimages in-place without allocating a new array
  let writeIdx = 0;
  for (let i = 0; i < player.afterimages.length; i++) {
    const img = player.afterimages[i];
    img.alpha -= dt * 5.2;
    if (img.alpha > 0) {
      player.afterimages[writeIdx++] = img;
    }
  }
  player.afterimages.length = writeIdx;

  player.aimAngle = Math.atan2(input.aimWorldY - player.y, input.aimWorldX - player.x);

  let ix = input.moveX;
  let iy = input.moveY;
  const mag = Math.hypot(ix, iy);
  if (mag > 0) {
    ix /= mag;
    iy /= mag;
  }

  // 120ms input buffer fires Dash on exact first legal frame
  if (player.dashBufferTimer > 0 && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    player.dashBufferTimer = 0;
    player.dashTimer = player.dashDuration;
    player.dashCooldown = player.dashMaxCooldown;
    player.invulnTimer = Math.max(player.invulnTimer, player.dashDuration + 0.06);
    if (mag > 0) {
      player.dashDirX = ix;
      player.dashDirY = iy;
    } else {
      player.dashDirX = Math.cos(player.aimAngle);
      player.dashDirY = Math.sin(player.aimAngle);
    }
    callbacks.particles.burst(
      player.x,
      player.y,
      COLORS.PLAYER,
      10,
      60,
      190,
      2.5,
      5,
      0.16,
      0.34,
      'diamond'
    );
    callbacks.onDash();
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    const dashSpeed = player.stats.moveSpeed * 2.85;
    player.vx = player.dashDirX * dashSpeed;
    player.vy = player.dashDirY * dashSpeed;
    player.afterimages.push({
      x: player.x,
      y: player.y,
      angle: player.aimAngle,
      alpha: 0.72,
    });
  } else {
    const targetVx = ix * player.stats.moveSpeed;
    const targetVy = iy * player.stats.moveSpeed;
    const accel = mag > 0 ? 15 : 13;
    player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);
    player.vy += (targetVy - player.vy) * Math.min(1, accel * dt);
  }

  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.hitFlash > 0) o.hitFlash = Math.max(0, o.hitFlash - dt);
  }

  const nextX = player.x + player.vx * dt;
  const nextY = player.y + player.vy * dt;
  const resolved = resolveEntitySlidingCollisions(
    nextX,
    nextY,
    player.vx,
    player.vy,
    player.radius,
    obstacles,
    doors,
    doorsLocked
  );
  player.x = resolved.x;
  player.y = resolved.y;
  player.vx = resolved.vx;
  player.vy = resolved.vy;
  player.walkPhase += Math.hypot(player.vx, player.vy) * dt * 0.04;

  const exitDir = checkDoorTransition(player.x, player.y, player.radius, doors, doorsLocked);
  if (exitDir) {
    callbacks.onDoorExit(exitDir);
    return;
  }

  if (input.firing && player.fireCooldown <= 0 && player.dashTimer <= 0) {
    callbacks.onFire();
  }
}

export function createEnemy(id: number, kind: EnemyKind, x: number, y: number): EnemyEntity {
  const base: EnemyEntity = {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 17,
    hp: 40,
    maxHp: 40,
    speed: 140,
    angle: 0,
    hitFlash: 0,
    stateTimer: 0.4 + Math.random() * 0.5,
    attackCooldown: 1.0 + Math.random() * 0.8,
    telegraphTimer: 0,
    telegraphDuration: 0.8,
    aimAngle: 0,
    strafeDir: Math.random() < 0.5 ? -1 : 1,
    strafeTimer: 1.1 + Math.random() * 0.9,
    bossPattern: 'spiral',
    bossPatternStep: 0,
    bossSpiralAngle: 0,
    bossChargeDirX: 1,
    bossChargeDirY: 0,
    bossEnraged: false,
    dying: false,
    deathTimer: 0,
    deathDuration: 0.28,
    knockVx: 0,
    knockVy: 0,
  };

  switch (kind) {
    case 'rusher':
      base.radius = 16;
      base.hp = 42;
      base.maxHp = 42;
      base.speed = 155;
      base.attackCooldown = 0.5;
      break;
    case 'sniper':
      base.radius = 17;
      base.hp = 48;
      base.maxHp = 48;
      base.speed = 105;
      base.attackCooldown = 1.45;
      base.telegraphDuration = 0.8;
      break;
    case 'shotgunner':
      base.radius = 19;
      base.hp = 68;
      base.maxHp = 68;
      base.speed = 122;
      base.attackCooldown = 1.6;
      base.telegraphDuration = 0.35;
      break;
    case 'orbiter':
      base.radius = 23;
      base.hp = 120;
      base.maxHp = 120;
      base.speed = 68;
      base.attackCooldown = 2.6;
      base.telegraphDuration = 0.45;
      break;
    case 'boss':
      base.radius = 44;
      base.hp = 540;
      base.maxHp = 540;
      base.speed = 110;
      base.attackCooldown = 1.1;
      base.telegraphDuration = 0.72;
      base.deathDuration = 0.75;
      break;
  }

  return base;
}

export interface EnemyUpdateCallbacks {
  spawnProjectile: (p: Omit<ProjectileEntity, 'id' | 'hitIds'>) => void;
  spawnMinion: (kind: EnemyKind, x: number, y: number) => void;
  onSniperTelegraph: () => void;
  onBossPhaseTwo: () => void;
  onBossChargeImpact: (x: number, y: number) => void;
  particles: ParticlePool;
}

export function updateEnemies(
  enemies: EnemyEntity[],
  player: PlayerEntity,
  obstacles: Obstacle[],
  dt: number,
  callbacks: EnemyUpdateCallbacks
): void {
  const wt = WORLD.WALL_THICKNESS;
  let activeAttackBudget = 4;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];

    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.dying) {
      e.deathTimer += dt;
      e.x += e.knockVx * dt;
      e.y += e.knockVy * dt;
      e.knockVx *= Math.exp(-8 * dt);
      e.knockVy *= Math.exp(-8 * dt);
      e.angle += dt * 7;
      continue;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const distanceToPlayer = Math.hypot(dx, dy) || 1;
    const dirToPlayerX = dx / distanceToPlayer;
    const dirToPlayerY = dy / distanceToPlayer;
    const angleToPlayer = Math.atan2(dy, dx);
    const hasLOS = hasLineOfSight(e.x, e.y, player.x, player.y, obstacles);

    e.knockVx *= Math.exp(-9 * dt);
    e.knockVy *= Math.exp(-9 * dt);

    if (e.kind === 'rusher') {
      const targetSpeed = hasLOS ? e.speed * 1.62 : e.speed * 0.95;
      const weaveX = hasLOS ? 0 : -dirToPlayerY * e.strafeDir * 0.65;
      const weaveY = hasLOS ? 0 : dirToPlayerX * e.strafeDir * 0.65;
      const desiredVx = (dirToPlayerX + weaveX) * targetSpeed;
      const desiredVy = (dirToPlayerY + weaveY) * targetSpeed;
      const accel = hasLOS ? 6.5 : 4.2;
      e.vx += (desiredVx - e.vx) * Math.min(1, accel * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, accel * dt);
      e.angle = Math.atan2(e.vy, e.vx);

      if (hasLOS && Math.random() < dt * 10) {
        callbacks.particles.spawn(
          e.x - dirToPlayerX * e.radius * 0.7,
          e.y - dirToPlayerY * e.radius * 0.7,
          -e.vx * 0.25,
          -e.vy * 0.25,
          COLORS.RUSHER,
          3.2,
          0.22,
          'diamond',
          5
        );
      }
    } else if (e.kind === 'sniper') {
      if (e.telegraphTimer > 0) {
        e.vx *= Math.exp(-10 * dt);
        e.vy *= Math.exp(-10 * dt);
        e.telegraphTimer -= dt;
        // Lock sniper aim during final 0.18s so the player can dodge out of the telegraph line
        if (e.telegraphTimer > 0.18) {
          e.aimAngle = angleToPlayer;
          e.angle = angleToPlayer;
        }
        if (e.telegraphTimer <= 0) {
          const speed = 560;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(e.aimAngle) * (e.radius + 6),
            y: e.y + Math.sin(e.aimAngle) * (e.radius + 6),
            vx: Math.cos(e.aimAngle) * speed,
            vy: Math.sin(e.aimAngle) * speed,
            radius: 6,
            damage: 1,
            color: COLORS.SNIPER,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.2,
            maxLife: 2.2,
            trailX: e.x,
            trailY: e.y,
          });
          callbacks.particles.burst(
            e.x + Math.cos(e.aimAngle) * e.radius,
            e.y + Math.sin(e.aimAngle) * e.radius,
            COLORS.SNIPER,
            7,
            70,
            190,
            2.5,
            5,
            0.18,
            0.35
          );
          e.attackCooldown = 2.0 + Math.random() * 0.5;
        }
      } else {
        e.aimAngle = angleToPlayer;
        e.angle = angleToPlayer;

        let desiredVx = 0;
        let desiredVy = 0;
        if (distanceToPlayer < 250) {
          desiredVx = -dirToPlayerX * e.speed * 1.15;
          desiredVy = -dirToPlayerY * e.speed * 1.15;
        } else if (distanceToPlayer > 440 || !hasLOS) {
          desiredVx = dirToPlayerX * e.speed;
          desiredVy = dirToPlayerY * e.speed;
        } else {
          desiredVx = -dirToPlayerY * e.strafeDir * e.speed * 0.7;
          desiredVy = dirToPlayerX * e.strafeDir * e.speed * 0.7;
        }
        e.vx += (desiredVx - e.vx) * Math.min(1, 5 * dt);
        e.vy += (desiredVy - e.vy) * Math.min(1, 5 * dt);

        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0 && hasLOS && activeAttackBudget > 0) {
          activeAttackBudget--;
          e.telegraphTimer = e.telegraphDuration;
          e.aimAngle = angleToPlayer;
          e.angle = angleToPlayer;
          callbacks.onSniperTelegraph();
        }
      }
    } else if (e.kind === 'shotgunner') {
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeTimer = 0.7 + Math.random() * 0.9;
        e.strafeDir *= -1;
      }

      const approachBias = distanceToPlayer > 280 ? 0.65 : distanceToPlayer < 160 ? -0.5 : 0.15;
      const desiredVx =
        (dirToPlayerX * approachBias - dirToPlayerY * e.strafeDir * 0.9) * e.speed;
      const desiredVy =
        (dirToPlayerY * approachBias + dirToPlayerX * e.strafeDir * 0.9) * e.speed;
      e.vx += (desiredVx - e.vx) * Math.min(1, 5 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 5 * dt);
      e.angle += dt * 1.8 * e.strafeDir;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer > 0.12) {
          e.aimAngle = angleToPlayer;
        }
        if (e.telegraphTimer <= 0) {
          const baseAng = e.aimAngle;
          const spread = 0.28;
          for (let s = -1; s <= 1; s++) {
            const ang = baseAng + s * spread;
            const speed = 250;
            callbacks.spawnProjectile({
              fromPlayer: false,
              x: e.x + Math.cos(ang) * (e.radius + 4),
              y: e.y + Math.sin(ang) * (e.radius + 4),
              vx: Math.cos(ang) * speed,
              vy: Math.sin(ang) * speed,
              radius: 6.5,
              damage: 1,
              color: COLORS.SHOTGUNNER,
              bouncesLeft: 0,
              pierceLeft: 0,
              homingStrength: 0,
              life: 3.0,
              maxLife: 3.0,
              trailX: e.x,
              trailY: e.y,
            });
          }
          callbacks.particles.burst(e.x, e.y, COLORS.SHOTGUNNER, 8, 50, 140, 3, 5, 0.2, 0.35);
          e.attackCooldown = 1.9 + Math.random() * 0.6;
        }
      } else {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0 && distanceToPlayer < 480 && activeAttackBudget > 0) {
          activeAttackBudget--;
          e.telegraphTimer = e.telegraphDuration;
          e.aimAngle = angleToPlayer;
        }
      }
    } else if (e.kind === 'orbiter') {
      const orbitX = -dirToPlayerY * e.strafeDir;
      const orbitY = dirToPlayerX * e.strafeDir;
      const radialPull = distanceToPlayer > 220 ? 0.55 : -0.15;
      const desiredVx = (dirToPlayerX * radialPull + orbitX * 0.75) * e.speed;
      const desiredVy = (dirToPlayerY * radialPull + orbitY * 0.75) * e.speed;
      e.vx += (desiredVx - e.vx) * Math.min(1, 3.2 * dt);
      e.vy += (desiredVy - e.vy) * Math.min(1, 3.2 * dt);
      e.angle += dt * 0.9;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          const ringCount = 8;
          const offset = e.angle;
          for (let b = 0; b < ringCount; b++) {
            const ang = offset + (b / ringCount) * Math.PI * 2;
            const speed = 225;
            callbacks.spawnProjectile({
              fromPlayer: false,
              x: e.x + Math.cos(ang) * (e.radius + 4),
              y: e.y + Math.sin(ang) * (e.radius + 4),
              vx: Math.cos(ang) * speed,
              vy: Math.sin(ang) * speed,
              radius: 6,
              damage: 1,
              color: COLORS.ORBITER,
              bouncesLeft: 0,
              pierceLeft: 0,
              homingStrength: 0,
              life: 3.4,
              maxLife: 3.4,
              trailX: e.x,
              trailY: e.y,
            });
          }
          callbacks.particles.ring(e.x, e.y, COLORS.ORBITER, e.radius + 8, 0.34);
          e.attackCooldown = 3.0;
        }
      } else {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.telegraphTimer = e.telegraphDuration;
        }
      }
    } else if (e.kind === 'boss') {
      if (!e.bossEnraged && e.hp <= e.maxHp * 0.5) {
        e.bossEnraged = true;
        callbacks.onBossPhaseTwo();
        callbacks.particles.ring(e.x, e.y, COLORS.BOSS_ACCENT, 26, 0.55);
        callbacks.particles.burst(e.x, e.y, COLORS.BOSS, 28, 120, 340, 4, 8, 0.35, 0.65);
      }

      const speedMult = e.bossEnraged ? 1.38 : 1.0;
      e.angle += dt * (e.bossEnraged ? 2.2 : 1.15);

      if (e.bossPattern === 'spiral') {
        const targetX = WORLD.ROOM_WIDTH / 2 + Math.cos(e.bossSpiralAngle * 0.5) * 140;
        const targetY = WORLD.ROOM_HEIGHT / 2 + Math.sin(e.bossSpiralAngle * 0.5) * 80;
        e.vx += ((targetX - e.x) * 1.4 - e.vx) * Math.min(1, 3 * dt);
        e.vy += ((targetY - e.y) * 1.4 - e.vy) * Math.min(1, 3 * dt);

        e.stateTimer -= dt;
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          const arms = e.bossEnraged ? 4 : 3;
          const bulletSpeed = e.bossEnraged ? 285 : 235;
          for (let arm = 0; arm < arms; arm++) {
            const ang = e.bossSpiralAngle + (arm * Math.PI * 2) / arms;
            callbacks.spawnProjectile({
              fromPlayer: false,
              x: e.x + Math.cos(ang) * (e.radius + 6),
              y: e.y + Math.sin(ang) * (e.radius + 6),
              vx: Math.cos(ang) * bulletSpeed,
              vy: Math.sin(ang) * bulletSpeed,
              radius: 6.5,
              damage: 1,
              color: e.bossEnraged ? COLORS.BOSS_ACCENT : COLORS.BOSS,
              bouncesLeft: 0,
              pierceLeft: 0,
              homingStrength: 0,
              life: 3.6,
              maxLife: 3.6,
              trailX: e.x,
              trailY: e.y,
            });
          }
          e.bossSpiralAngle += e.bossEnraged ? 0.34 : 0.28;
          e.attackCooldown = e.bossEnraged ? 0.14 : 0.19;
          e.bossPatternStep++;
        }

        if (e.bossPatternStep >= (e.bossEnraged ? 20 : 15)) {
          e.bossPattern = 'charge';
          e.bossPatternStep = 0;
          e.telegraphDuration = e.bossEnraged ? 0.52 : 0.72;
          e.telegraphTimer = e.telegraphDuration;
          e.aimAngle = angleToPlayer;
          e.bossChargeDirX = dirToPlayerX;
          e.bossChargeDirY = dirToPlayerY;
          callbacks.onSniperTelegraph();
        }
      } else if (e.bossPattern === 'charge') {
        if (e.telegraphTimer > 0) {
          e.vx *= Math.exp(-10 * dt);
          e.vy *= Math.exp(-10 * dt);
          e.telegraphTimer -= dt;
          if (e.telegraphTimer > 0.16) {
            e.aimAngle = angleToPlayer;
            e.bossChargeDirX = dirToPlayerX;
            e.bossChargeDirY = dirToPlayerY;
          }
          if (e.telegraphTimer <= 0) {
            e.stateTimer = e.bossEnraged ? 0.52 : 0.62;
            const dashSpeed = 590 * speedMult;
            e.vx = e.bossChargeDirX * dashSpeed;
            e.vy = e.bossChargeDirY * dashSpeed;
            callbacks.particles.ring(e.x, e.y, COLORS.BOSS_ACCENT, e.radius + 10, 0.3);
          }
        } else {
          e.stateTimer -= dt;
          if (Math.random() < dt * 28) {
            callbacks.particles.spawn(
              e.x,
              e.y,
              -e.vx * 0.18,
              -e.vy * 0.18,
              COLORS.BOSS,
              6,
              0.28,
              'diamond',
              4
            );
          }
          const hitWall =
            e.x - e.radius <= wt + 4 ||
            e.x + e.radius >= WORLD.ROOM_WIDTH - wt - 4 ||
            e.y - e.radius <= wt + 4 ||
            e.y + e.radius >= WORLD.ROOM_HEIGHT - wt - 4;

          if (hitWall || e.stateTimer <= 0) {
            const count = e.bossEnraged ? 12 : 8;
            for (let k = 0; k < count; k++) {
              const ang = (k / count) * Math.PI * 2;
              callbacks.spawnProjectile({
                fromPlayer: false,
                x: e.x + Math.cos(ang) * (e.radius + 4),
                y: e.y + Math.sin(ang) * (e.radius + 4),
                vx: Math.cos(ang) * 240,
                vy: Math.sin(ang) * 240,
                radius: 6,
                damage: 1,
                color: COLORS.BOSS,
                bouncesLeft: 0,
                pierceLeft: 0,
                homingStrength: 0,
                life: 3.0,
                maxLife: 3.0,
                trailX: e.x,
                trailY: e.y,
              });
            }
            callbacks.onBossChargeImpact(e.x, e.y);
            e.vx *= 0.2;
            e.vy *= 0.2;
            e.bossPatternStep++;

            const chargesPerCycle = e.bossEnraged ? 3 : 2;
            if (e.bossPatternStep < chargesPerCycle) {
              e.telegraphDuration = e.bossEnraged ? 0.48 : 0.68;
              e.telegraphTimer = e.telegraphDuration;
              e.aimAngle = angleToPlayer;
              e.bossChargeDirX = dirToPlayerX;
              e.bossChargeDirY = dirToPlayerY;
              callbacks.onSniperTelegraph();
            } else {
              e.bossPattern = 'summon';
              e.bossPatternStep = 0;
              e.telegraphDuration = 0.65;
              e.telegraphTimer = 0.65;
            }
          }
        }
      } else if (e.bossPattern === 'summon') {
        e.vx *= Math.exp(-6 * dt);
        e.vy *= Math.exp(-6 * dt);
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            let activeRushers = 0;
            for (let k = 0; k < enemies.length; k++) {
              if (!enemies[k].dying && enemies[k].kind === 'rusher') {
                activeRushers++;
              }
            }
            const toSpawn = Math.max(0, Math.min(2, 4 - activeRushers));
            for (let s = 0; s < toSpawn; s++) {
              const side = s === 0 ? -1 : 1;
              const sx = clamp(e.x + side * 82, wt + 44, WORLD.ROOM_WIDTH - wt - 44);
              const sy = clamp(e.y + 42, wt + 44, WORLD.ROOM_HEIGHT - wt - 44);
              callbacks.spawnMinion('rusher', sx, sy);
              callbacks.particles.ring(sx, sy, COLORS.RUSHER, 14, 0.35);
            }
            if (toSpawn === 0) {
              for (let k = 0; k < 10; k++) {
                const ang = (k / 10) * Math.PI * 2 + e.angle;
                callbacks.spawnProjectile({
                  fromPlayer: false,
                  x: e.x + Math.cos(ang) * (e.radius + 4),
                  y: e.y + Math.sin(ang) * (e.radius + 4),
                  vx: Math.cos(ang) * 260,
                  vy: Math.sin(ang) * 260,
                  radius: 6,
                  damage: 1,
                  color: COLORS.BOSS_ACCENT,
                  bouncesLeft: 0,
                  pierceLeft: 0,
                  homingStrength: 0,
                  life: 3.0,
                  maxLife: 3.0,
                  trailX: e.x,
                  trailY: e.y,
                });
              }
            }
            e.bossPattern = 'spiral';
            e.bossPatternStep = 0;
            e.attackCooldown = 0.55;
          }
        }
      }
    }

    e.x += (e.vx + e.knockVx) * dt;
    e.y += (e.vy + e.knockVy) * dt;

    for (let j = i + 1; j < enemies.length; j++) {
      const other = enemies[j];
      if (other.dying) continue;
      const d = dist(e.x, e.y, other.x, other.y);
      const minDist = e.radius + other.radius + 4;
      if (d > 0.001 && d < minDist) {
        const push = (minDist - d) * 0.5;
        const nx = (e.x - other.x) / d;
        const ny = (e.y - other.y) / d;
        e.x += nx * push;
        e.y += ny * push;
        other.x -= nx * push;
        other.y -= ny * push;
      }
    }

    for (let o = 0; o < obstacles.length; o++) {
      const hit = resolveCircleRect(e.x, e.y, e.radius, obstacles[o]);
      if (hit.collided) {
        e.x += hit.pushX;
        e.y += hit.pushY;
      }
    }

    e.x = clamp(e.x, wt + e.radius, WORLD.ROOM_WIDTH - wt - e.radius);
    e.y = clamp(e.y, wt + e.radius, WORLD.ROOM_HEIGHT - wt - e.radius);
  }
}
