import {
  BossId,
  COLORS,
  CombatZoneEffect,
  CombatZoneKind,
  Direction,
  EliteModifier,
  EnemyEntity,
  EnemyKind,
  FloorNumber,
  Obstacle,
  Particle,
  PlayerEntity,
  ProjectileEntity,
  WORLD,
} from './types';
import {
  EnemyAIFrameContext,
  tickFloorBossTimers,
  updateFloorBossAI,
  updateFloorEnemyAI,
} from './floorEnemies';
import { findClearFloorPoint } from './dungeon';
import {
  checkDoorTransition,
  circleIntersectsRect,
  clamp,
  findCoverPosition,
  hasLineOfSight,
  normalizeAngle,
  resolveCircleRect,
  resolveEntitySlidingCollisions,
} from './physics';
import { createBasePlayerStats } from './upgrades';
import { WEAPON_CATALOG, createWeaponInstance } from './weapons';

export class ParticlePool {
  public readonly items: Particle[];
  private cursor = 0;
  private intensityScale = 1;
  private spawnCarry = 0;
  private burstCarry = 0;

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

  public setIntensityScale(scale: number): void {
    this.intensityScale = Math.max(0, Math.min(1, Number.isFinite(scale) ? scale : 1));
    if (this.intensityScale <= 0) {
      this.clear();
      this.spawnCarry = 0;
      this.burstCarry = 0;
    }
  }

  public getIntensityScale(): number {
    return this.intensityScale;
  }

  public clear(): void {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  private emitRaw(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    size: number,
    maxLife: number,
    shape: Particle['shape'],
    drag: number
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
    if (this.intensityScale <= 0) return;
    if (this.intensityScale < 1) {
      this.spawnCarry += this.intensityScale;
      if (this.spawnCarry < 1 - 1e-6) return;
      this.spawnCarry = Math.max(0, this.spawnCarry - 1);
    }
    this.emitRaw(x, y, vx, vy, color, size, maxLife, shape, drag);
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
    if (this.intensityScale <= 0 || count <= 0) return;
    let emitCount = count;
    if (this.intensityScale < 1) {
      const exact = count * this.intensityScale + this.burstCarry;
      emitCount = Math.floor(exact + 1e-6);
      this.burstCarry = Math.max(0, exact - emitCount);
    }
    for (let i = 0; i < emitCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      const lf = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.emitRaw(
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
    reloadTimer: 0,
    reloadDuration: 0,
    reloadWindowStart: 0.46,
    reloadWindowEnd: 0.7,
    activeReloadLocked: false,
    offhandRelic: null,
    aegisTimer: 0,
    aegisHitCooldown: 0,
    totemFlashTimer: 0,
    empWaveTimer: 0,
    offhandFeedbackCooldown: 0,
    siphonKillCounter: 0,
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
  onReloadComplete?: () => void;
  onReloadStart?: () => void;
}

export function startPlayerReload(player: PlayerEntity): boolean {
  if (player.reloadTimer > 0) return false;
  const weapon = player.weapons[player.activeWeaponIndex];
  if (!weapon) return false;
  if (weapon.magAmmo >= weapon.magSize) return false;
  if (weapon.ammo !== null && weapon.ammo <= 0) return false;

  const def = WEAPON_CATALOG[weapon.id];
  player.reloadDuration = def.reloadTime;
  player.reloadTimer = def.reloadTime;
  player.reloadWindowStart = 0.46;
  player.reloadWindowEnd = 0.7;
  player.activeReloadLocked = false;
  return true;
}

export function triggerPlayerReloadInput(
  player: PlayerEntity
): 'started' | 'active_success' | 'active_fail' | 'ignored' {
  if (player.reloadTimer <= 0) {
    return startPlayerReload(player) ? 'started' : 'ignored';
  }
  if (player.activeReloadLocked) return 'ignored';

  const progress = 1 - player.reloadTimer / Math.max(0.01, player.reloadDuration);
  if (progress >= player.reloadWindowStart && progress <= player.reloadWindowEnd) {
    const weapon = player.weapons[player.activeWeaponIndex];
    if (!weapon) return 'ignored';
    weapon.magAmmo =
      weapon.ammo === null ? weapon.magSize : Math.min(weapon.magSize, weapon.ammo);
    weapon.empoweredShots = Math.max(weapon.empoweredShots, 1);
    player.reloadTimer = 0;
    player.reloadDuration = 0;
    return 'active_success';
  }

  player.activeReloadLocked = true;
  player.reloadTimer += 0.25;
  return 'active_fail';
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
  if (player.aegisTimer > 0) player.aegisTimer = Math.max(0, player.aegisTimer - dt);
  if (player.aegisHitCooldown > 0) player.aegisHitCooldown = Math.max(0, player.aegisHitCooldown - dt);
  if (player.totemFlashTimer > 0) player.totemFlashTimer = Math.max(0, player.totemFlashTimer - dt);
  if (player.empWaveTimer > 0) player.empWaveTimer = Math.max(0, player.empWaveTimer - dt);
  if (player.offhandFeedbackCooldown > 0) {
    player.offhandFeedbackCooldown = Math.max(0, player.offhandFeedbackCooldown - dt);
  }

  if (player.reloadTimer > 0) {
    player.reloadTimer = Math.max(0, player.reloadTimer - dt);
    if (player.reloadTimer <= 0) {
      const activeW = player.weapons[player.activeWeaponIndex];
      if (activeW) {
        activeW.magAmmo =
          activeW.ammo === null ? activeW.magSize : Math.min(activeW.magSize, activeW.ammo);
      }
      player.reloadDuration = 0;
      player.activeReloadLocked = false;
      callbacks.onReloadComplete?.();
    }
  }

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
  const dirX = mag > 0 ? ix / mag : 0;
  const dirY = mag > 0 ? iy / mag : 0;
  if (mag > 1) {
    ix = dirX;
    iy = dirY;
  }

  // 120ms input buffer fires Dash on exact first legal frame
  if (player.dashBufferTimer > 0 && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    player.dashBufferTimer = 0;
    player.dashTimer = player.dashDuration;
    player.dashCooldown = player.dashMaxCooldown;
    player.invulnTimer = Math.max(player.invulnTimer, player.dashDuration + 0.06);
    if (mag > 0) {
      player.dashDirX = dirX;
      player.dashDirY = dirY;
    } else {
      player.dashDirX = Math.cos(player.aimAngle);
      player.dashDirY = Math.sin(player.aimAngle);
    }
    callbacks.particles.ring(player.x, player.y, '#67e8f9', player.radius + 10, 0.28);
    callbacks.particles.ring(player.x, player.y, '#e879f9', player.radius + 4, 0.2);
    // Directional velocity sparks kicked backward along departure vector
    for (let i = 0; i < 8; i++) {
      const spread = (Math.random() - 0.5) * 1.1;
      const ang = Math.atan2(-player.dashDirY, -player.dashDirX) + spread;
      const spd = 110 + Math.random() * 190;
      callbacks.particles.spawn(
        player.x,
        player.y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        i % 2 === 0 ? '#bae6fd' : '#e879f9',
        2.6 + Math.random() * 2.2,
        0.18 + Math.random() * 0.16,
        'spark'
      );
    }
    callbacks.particles.burst(
      player.x,
      player.y,
      COLORS.PLAYER,
      10,
      70,
      220,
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
      alpha: 0.92,
    });
    if (Math.random() < 0.72) {
      callbacks.particles.spawn(
        player.x + (Math.random() - 0.5) * 12,
        player.y + (Math.random() - 0.5) * 12,
        -player.dashDirX * (55 + Math.random() * 90),
        -player.dashDirY * (55 + Math.random() * 90),
        Math.random() < 0.5 ? '#67e8f9' : '#c084fc',
        2.2 + Math.random() * 1.8,
        0.18,
        'spark'
      );
    }
  } else {
    if ((player.frostSlowTimer ?? 0) > 0) {
      player.frostSlowTimer = Math.max(0, (player.frostSlowTimer ?? 0) - dt);
    }
    const slowMult = (player.frostSlowTimer ?? 0) > 0 ? 0.62 : 1;
    const targetVx = ix * player.stats.moveSpeed * slowMult;
    const targetVy = iy * player.stats.moveSpeed * slowMult;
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

  if (player.reloadTimer <= 0 && player.dashTimer <= 0 && input.firing && player.fireCooldown <= 0) {
    callbacks.onFire();
  }
}

let nextZoneSeq = 1;

export function createEnemy(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  floorNumber: FloorNumber = 1,
  eliteModifier?: EliteModifier,
  options?: { isEchoSplit?: boolean }
): EnemyEntity {
  const isEchoSplit = Boolean(options?.isEchoSplit);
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
    aiState: 'advance',
    coverTimer: 0,
    coverCooldown: 0,
    avoidTimer: 0,
    avoidDir: id % 2 === 0 ? 1 : -1,
    stunTimer: 0,
    shieldArc:
      kind === 'blindado'
        ? Math.PI * 0.52
        : kind === 'shieldbearer'
          ? Math.PI * 0.42
          : 0,
    bossPattern: 'spiral',
    bossPatternStep: 0,
    bossSpiralAngle: 0,
    bossChargeDirX: 1,
    bossChargeDirY: 0,
    bossEnraged: false,
    floorNumber,
    eliteModifier,
    splitRemaining: kind === 'eco' && !isEchoSplit ? 1 : 0,
    isEchoSplit,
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
    case 'shieldbearer':
      base.radius = 20;
      base.hp = 78;
      base.maxHp = 78;
      base.speed = 112;
      base.attackCooldown = 1.3;
      base.telegraphDuration = 0.45;
      break;
    case 'predictor':
      base.radius = 18;
      base.hp = 56;
      base.maxHp = 56;
      base.speed = 126;
      base.attackCooldown = 1.2;
      base.telegraphDuration = 0.42;
      break;
    case 'hex_caster':
      base.radius = 22;
      base.hp = 96;
      base.maxHp = 96;
      base.speed = 84;
      base.attackCooldown = 2.2;
      base.telegraphDuration = 0.52;
      break;
    case 'chispa':
      base.radius = 16;
      base.hp = 105;
      base.maxHp = 105;
      base.speed = 195;
      base.stateTimer = 0;
      base.attackCooldown = 1.15 + Math.random() * 0.45;
      base.telegraphDuration = 0.5;
      break;
    case 'artillero':
      base.radius = 20;
      base.hp = 125;
      base.maxHp = 125;
      base.speed = 86;
      base.attackCooldown = 1.65 + Math.random() * 0.5;
      base.telegraphDuration = 0.48;
      break;
    case 'blindado':
      base.radius = 23;
      base.hp = 150;
      base.maxHp = 150;
      base.speed = 96;
      base.attackCooldown = 1.5 + Math.random() * 0.4;
      base.telegraphDuration = 0.58;
      break;
    case 'sombra':
      base.radius = 17;
      base.hp = 120;
      base.maxHp = 120;
      base.speed = 138;
      base.attackCooldown = 1.65 + Math.random() * 0.45;
      base.telegraphDuration = 0.65;
      break;
    case 'devorador':
      base.radius = 25;
      base.hp = 155;
      base.maxHp = 155;
      base.speed = 80;
      base.attackCooldown = 2.1 + Math.random() * 0.5;
      base.telegraphDuration = 0.65;
      base.vortexTimer = 0;
      break;
    case 'eco':
      base.radius = isEchoSplit ? 13 : 21;
      base.hp = isEchoSplit ? 35 : 115;
      base.maxHp = base.hp;
      base.speed = isEchoSplit ? 152 : 116;
      base.attackCooldown = isEchoSplit ? 1.1 : 1.55;
      base.telegraphDuration = isEchoSplit ? 0.36 : 0.45;
      break;
    case 'forjador':
      base.radius = 23;
      base.hp = 150;
      base.maxHp = 150;
      base.speed = 88;
      base.attackCooldown = 1.85 + Math.random() * 0.45;
      base.telegraphDuration = 0.45;
      break;
    case 'piroclasto':
      base.radius = 19;
      base.hp = 135;
      base.maxHp = 135;
      base.speed = 112;
      base.attackCooldown = 1.55 + Math.random() * 0.4;
      base.telegraphDuration = 0.65;
      break;
    case 'brasa':
      base.radius = 15;
      base.hp = 120;
      base.maxHp = 120;
      base.speed = 168;
      base.stateTimer = 0;
      base.attackCooldown = 1.15 + Math.random() * 0.35;
      base.telegraphDuration = 0.35;
      break;
    case 'prisma':
      base.radius = 19;
      base.hp = 140;
      base.maxHp = 140;
      base.speed = 108;
      base.attackCooldown = 1.7 + Math.random() * 0.4;
      base.telegraphDuration = 0.55;
      break;
    case 'glaciar':
      base.radius = 22;
      base.hp = 150;
      base.maxHp = 150;
      base.speed = 90;
      base.attackCooldown = 2.0 + Math.random() * 0.45;
      base.telegraphDuration = 0.65;
      break;
    case 'serafin':
      base.radius = 20;
      base.hp = 136;
      base.maxHp = 136;
      base.speed = 98;
      base.attackCooldown = 1.9 + Math.random() * 0.4;
      base.telegraphDuration = 0.58;
      break;
    case 'boss':
      if (floorNumber === 2) {
        base.bossId = 'ibera_lord';
        base.radius = 48;
        base.hp = 1650;
        base.maxHp = 1650;
        base.speed = 116;
        base.attackCooldown = 0.82;
        base.telegraphDuration = 0.72;
        base.deathDuration = 0.85;
        base.bossPhase = 1;
        base.bossMaxPhases = 3;
        base.bossInvulnTimer = 1.0;
        base.bossGateIndex = 0;
        base.bossGateHpFloor = Math.round((1650 * 3) / 4);
      } else if (floorNumber === 3) {
        base.bossId = 'nameless';
        base.radius = 50;
        base.hp = 2650;
        base.maxHp = 2650;
        base.speed = 122;
        base.attackCooldown = 0.78;
        base.telegraphDuration = 0.75;
        base.deathDuration = 0.95;
        base.bossPhase = 1;
        base.bossMaxPhases = 4;
        base.bossInvulnTimer = 1.2;
        base.bossGateIndex = 0;
        base.bossGateHpFloor = Math.round((2650 * 3) / 4);
        base.bossClones = [];
      } else if (floorNumber === 4) {
        base.bossId = 'crucible';
        base.radius = 52;
        base.hp = 3600;
        base.maxHp = 3600;
        base.speed = 100;
        base.attackCooldown = 0.82;
        base.telegraphDuration = 0.78;
        base.deathDuration = 0.95;
        base.bossPhase = 1;
        base.bossMaxPhases = 4;
        base.bossInvulnTimer = 1.2;
        base.bossGateIndex = 0;
        base.bossGateHpFloor = Math.round((3600 * 3) / 4);
        base.bossPattern = 'charge';
      } else if (floorNumber === 5) {
        base.bossId = 'cryo_seraph';
        base.radius = 54;
        base.hp = 4800;
        base.maxHp = 4800;
        base.speed = 94;
        base.attackCooldown = 0.82;
        base.telegraphDuration = 0.78;
        base.deathDuration = 1.1;
        base.bossPhase = 1;
        base.bossMaxPhases = 5;
        base.bossInvulnTimer = 1.4;
        base.bossGateIndex = 0;
        base.bossGateHpFloor = Math.round((4800 * 4) / 5);
        base.bossPattern = 'spiral';
      } else {
        base.bossId = 'warden';
        base.radius = 44;
        base.hp = 540;
        base.maxHp = 540;
        base.speed = 110;
        base.attackCooldown = 1.1;
        base.telegraphDuration = 0.72;
        base.deathDuration = 0.75;
        base.bossPhase = 1;
        base.bossMaxPhases = 2;
      }
      break;
  }

  let hpMult = 1;
  let speedMult = 1;
  if (floorNumber === 2) {
    hpMult = kind === 'boss' ? 1 : 2.15;
    speedMult = 1.08;
  } else if (floorNumber === 3) {
    hpMult = kind === 'boss' ? 1 : 3.45;
    speedMult = 1.15;
  } else if (floorNumber === 4) {
    hpMult = kind === 'boss' ? 1 : 4.4;
    speedMult = 1.2;
  } else if (floorNumber === 5) {
    hpMult = kind === 'boss' ? 1 : 5.4;
    speedMult = 1.26;
  }

  base.maxHp = Math.round(base.maxHp * hpMult);
  base.hp = Math.round(base.hp * hpMult);
  base.speed *= speedMult;

  if (eliteModifier && kind !== 'boss') {
    if (eliteModifier === 'swift') {
      base.maxHp = Math.round(base.maxHp * 1.35);
      base.hp = base.maxHp;
      base.speed *= 1.35;
      base.attackCooldown *= 0.78;
      base.radius += 2;
    } else if (eliteModifier === 'armored') {
      base.maxHp = Math.round(base.maxHp * 1.65);
      base.hp = base.maxHp;
      base.radius += 3;
    } else if (eliteModifier === 'explosive') {
      base.maxHp = Math.round(base.maxHp * 1.4);
      base.hp = base.maxHp;
      base.radius += 2;
    }
  }

  return base;
}

export interface BestiaryEntry {
  key: string;
  kind: EnemyKind;
  bossId?: BossId;
  floor: FloorNumber;
  hp: number;
  damage: number;
  isBoss: boolean;
  scalesWithFloor: boolean;
  ecoSplitHp?: number;
}

const BESTIARY_SPECS: ReadonlyArray<{ kind: EnemyKind; bossId?: BossId; floor: FloorNumber }> = [
  { kind: 'rusher', floor: 1 },
  { kind: 'sniper', floor: 1 },
  { kind: 'shotgunner', floor: 1 },
  { kind: 'orbiter', floor: 1 },
  { kind: 'shieldbearer', floor: 1 },
  { kind: 'predictor', floor: 1 },
  { kind: 'hex_caster', floor: 1 },
  { kind: 'chispa', floor: 2 },
  { kind: 'artillero', floor: 2 },
  { kind: 'blindado', floor: 2 },
  { kind: 'sombra', floor: 3 },
  { kind: 'devorador', floor: 3 },
  { kind: 'eco', floor: 3 },
  { kind: 'forjador', floor: 4 },
  { kind: 'piroclasto', floor: 4 },
  { kind: 'brasa', floor: 4 },
  { kind: 'prisma', floor: 5 },
  { kind: 'glaciar', floor: 5 },
  { kind: 'serafin', floor: 5 },
  { kind: 'boss', bossId: 'warden', floor: 1 },
  { kind: 'boss', bossId: 'ibera_lord', floor: 2 },
  { kind: 'boss', bossId: 'nameless', floor: 3 },
  { kind: 'boss', bossId: 'crucible', floor: 4 },
  { kind: 'boss', bossId: 'cryo_seraph', floor: 5 },
];

/** Derived from live `createEnemy` factory values so card stats never drift from gameplay constants. */
export const BESTIARY_ENTRIES: readonly BestiaryEntry[] = BESTIARY_SPECS.map((spec) => {
  const sample = createEnemy(0, spec.kind, 0, 0, spec.floor);
  const ecoSplitHp =
    spec.kind === 'eco'
      ? createEnemy(0, 'eco', 0, 0, spec.floor, undefined, { isEchoSplit: true }).maxHp
      : undefined;
  return {
    key: spec.bossId ? `boss:${spec.bossId}` : spec.kind,
    kind: spec.kind,
    bossId: spec.bossId,
    floor: spec.floor,
    hp: sample.maxHp,
    damage: 1,
    isBoss: spec.kind === 'boss',
    scalesWithFloor: spec.kind !== 'boss' && spec.floor < 5,
    ecoSplitHp,
  };
});

export function createBestiaryPreviewEntity(kind: EnemyKind, bossId?: BossId): EnemyEntity {
  const floor: FloorNumber =
    kind === 'boss'
      ? bossId === 'ibera_lord'
        ? 2
        : bossId === 'nameless'
          ? 3
          : bossId === 'crucible'
            ? 4
            : bossId === 'cryo_seraph'
              ? 5
              : 1
      : kind === 'chispa' || kind === 'artillero' || kind === 'blindado'
        ? 2
        : kind === 'sombra' || kind === 'devorador' || kind === 'eco'
          ? 3
          : kind === 'forjador' || kind === 'piroclasto' || kind === 'brasa'
            ? 4
            : kind === 'prisma' || kind === 'glaciar' || kind === 'serafin'
              ? 5
              : 1;
  const entity = createEnemy(0, kind, 0, 0, floor);
  entity.bossInvulnTimer = 0;
  return entity;
}

export interface EnemyUpdateCallbacks {
  spawnProjectile: (p: Omit<ProjectileEntity, 'id' | 'hitIds'>) => void;
  spawnMinion: (
    kind: EnemyKind,
    x: number,
    y: number,
    opts?: { isEchoSplit?: boolean }
  ) => void;
  spawnCombatZone?: (zone: CombatZoneEffect) => void;
  clearCombatZonesByKind?: (kind: CombatZoneKind) => void;
  onSniperTelegraph: () => void;
  onBossPhaseTwo: () => void;
  onBossPhaseChange?: (bossId: BossId, phase: number, maxPhases: number) => void;
  onBossChargeImpact: (x: number, y: number) => void;
  onBossHazardPulse?: (bossX: number, bossY: number) => void;
  particles: ParticlePool;
  floorNumber?: FloorNumber;
}

const COVER_MAX_DURATION = 2.0;
const COVER_PAUSE_DURATION = 2.2;

function isCoverEligible(kind: EnemyKind): boolean {
  return kind === 'sniper' || kind === 'predictor' || kind === 'hex_caster';
}

function updateEnemyCoverState(
  e: EnemyEntity,
  player: PlayerEntity,
  obstacles: Obstacle[],
  dt: number
): { x: number; y: number } | null {
  if (!isCoverEligible(e.kind)) {
    e.coverTimer = 0;
    e.coverCooldown = 0;
    return null;
  }

  if (e.aiState === 'cover') {
    e.coverTimer -= dt;
    const coverPos = findCoverPosition(e.x, e.y, e.radius, player.x, player.y, obstacles);
    if (
      e.coverTimer <= 1e-5 ||
      !coverPos ||
      e.attackCooldown <= 0.25 ||
      e.telegraphTimer > 0
    ) {
      e.aiState = 'advance';
      e.coverTimer = 0;
      e.coverCooldown = COVER_PAUSE_DURATION;
      return null;
    }
    return coverPos;
  }

  if (e.coverCooldown > 0) {
    e.coverCooldown = Math.max(0, e.coverCooldown - dt);
    return null;
  }

  if (e.telegraphTimer <= 0 && e.attackCooldown > 0.65) {
    const coverPos = findCoverPosition(e.x, e.y, e.radius, player.x, player.y, obstacles);
    if (coverPos) {
      e.aiState = 'cover';
      e.coverTimer = COVER_MAX_DURATION;
      return coverPos;
    }
  }

  return null;
}

function isSteeringBlocked(
  x: number,
  y: number,
  radius: number,
  dirX: number,
  dirY: number,
  probeDist: number,
  obstacles: Obstacle[]
): boolean {
  const wt = WORLD.WALL_THICKNESS;
  const minX = wt + radius + 2;
  const maxX = WORLD.ROOM_WIDTH - wt - radius - 2;
  const minY = wt + radius + 2;
  const maxY = WORLD.ROOM_HEIGHT - wt - radius - 2;

  for (let step = 1; step <= 2; step++) {
    const frac = step * 0.5;
    const px = x + dirX * probeDist * frac;
    const py = y + dirY * probeDist * frac;
    if (px < minX || px > maxX || py < minY || py > maxY) {
      return true;
    }
    for (let i = 0; i < obstacles.length; i++) {
      if (circleIntersectsRect(px, py, radius + 2, obstacles[i])) {
        return true;
      }
    }
  }
  return false;
}

function steerVelocityAroundObstacles(
  e: EnemyEntity,
  desiredVx: number,
  desiredVy: number,
  obstacles: Obstacle[],
  dt: number
): { vx: number; vy: number } {
  const speed = Math.hypot(desiredVx, desiredVy);
  if (speed < 12 || obstacles.length === 0) {
    if (e.avoidTimer > 0) e.avoidTimer = Math.max(0, e.avoidTimer - dt);
    return { vx: desiredVx, vy: desiredVy };
  }

  const dirX = desiredVx / speed;
  const dirY = desiredVy / speed;
  const probeDist = e.radius + 20;
  const directBlocked = isSteeringBlocked(e.x, e.y, e.radius, dirX, dirY, probeDist, obstacles);

  if (!directBlocked && e.avoidTimer <= 0) {
    return { vx: desiredVx, vy: desiredVy };
  }

  if (e.avoidTimer > 0) {
    e.avoidTimer = Math.max(0, e.avoidTimer - dt);
    const activeDetour = rotateVector(dirX, dirY, e.avoidDir * 1.15);
    if (!isSteeringBlocked(e.x, e.y, e.radius, activeDetour.x, activeDetour.y, probeDist, obstacles)) {
      return { vx: activeDetour.x * speed, vy: activeDetour.y * speed };
    }
    if (!directBlocked) {
      e.avoidTimer = 0;
      return { vx: desiredVx, vy: desiredVy };
    }
  }

  const primarySign = e.avoidDir >= 0 ? 1 : -1;
  const candidateAngles = [0.95, 1.48, 2.05];
  for (let a = 0; a < candidateAngles.length; a++) {
    const angle = candidateAngles[a];
    for (let s = 0; s < 2; s++) {
      const sign = s === 0 ? primarySign : -primarySign;
      const cand = rotateVector(dirX, dirY, sign * angle);
      if (!isSteeringBlocked(e.x, e.y, e.radius, cand.x, cand.y, probeDist, obstacles)) {
        e.avoidDir = sign;
        e.avoidTimer = 0.34;
        return { vx: cand.x * speed, vy: cand.y * speed };
      }
    }
  }

  e.avoidDir = -primarySign;
  e.avoidTimer = 0.28;
  const fallback = rotateVector(dirX, dirY, e.avoidDir * 1.55);
  return { vx: fallback.x * speed, vy: fallback.y * speed };
}

export function findClearMinionSpot(
  x: number,
  y: number,
  radius: number,
  obstacles: Obstacle[]
): { x: number; y: number } {
  const wt = WORLD.WALL_THICKNESS;
  const margin = wt + radius + 8;
  const cx = clamp(x, margin, WORLD.ROOM_WIDTH - margin);
  const cy = clamp(y, margin, WORLD.ROOM_HEIGHT - margin);

  const isFree = (px: number, py: number): boolean => {
    if (
      px < margin ||
      px > WORLD.ROOM_WIDTH - margin ||
      py < margin ||
      py > WORLD.ROOM_HEIGHT - margin
    ) {
      return false;
    }
    for (let i = 0; i < obstacles.length; i++) {
      if (circleIntersectsRect(px, py, radius + 4, obstacles[i])) return false;
    }
    return true;
  };

  if (isFree(cx, cy)) return { x: cx, y: cy };

  for (let ring = 44; ring <= 176; ring += 44) {
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const tx = cx + Math.cos(ang) * ring;
      const ty = cy + Math.sin(ang) * ring;
      if (isFree(tx, ty)) return { x: tx, y: ty };
    }
  }

  return findClearFloorPoint(cx, cy, obstacles, radius + 4);
}

function resolveEnemyCollisions(enemies: EnemyEntity[], obstacles: Obstacle[]): void {
  const wt = WORLD.WALL_THICKNESS;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dying) continue;

      for (let j = i + 1; j < enemies.length; j++) {
        const other = enemies[j];
        if (other.dying) continue;
        const dx = e.x - other.x;
        const dy = e.y - other.y;
        const d = Math.hypot(dx, dy);
        const minDist = e.radius + other.radius + 4;
        if (d < minDist) {
          const push = (minDist - d) * 0.5;
          let nx: number;
          let ny: number;
          if (d > 0.001) {
            nx = dx / d;
            ny = dy / d;
          } else {
            const fallbackAng = ((e.id * 1.73 + other.id * 0.91) % (Math.PI * 2));
            nx = Math.cos(fallbackAng);
            ny = Math.sin(fallbackAng);
          }
          e.x += nx * push;
          e.y += ny * push;
          other.x -= nx * push;
          other.y -= ny * push;
        }
      }
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dying) continue;

      for (let o = 0; o < obstacles.length; o++) {
        const rect = obstacles[o];
        const hit = resolveCircleRect(e.x, e.y, e.radius, rect);
        if (!hit.collided) continue;

        let pushX = hit.pushX;
        let pushY = hit.pushY;

        const atLeftWall = e.x - e.radius <= wt + 0.5 && pushX < 0;
        const atRightWall = e.x + e.radius >= WORLD.ROOM_WIDTH - wt - 0.5 && pushX > 0;
        const atTopWall = e.y - e.radius <= wt + 0.5 && pushY < 0;
        const atBottomWall = e.y + e.radius >= WORLD.ROOM_HEIGHT - wt - 0.5 && pushY > 0;

        if (atLeftWall || atRightWall) {
          const upClear = e.y - (rect.y - e.radius);
          const downClear = rect.y + rect.h + e.radius - e.y;
          pushX = 0;
          if (Math.abs(pushY) < 0.01) {
            pushY =
              upClear <= downClear && rect.y - e.radius - 0.05 >= wt
                ? -(upClear + 0.05)
                : downClear + 0.05;
          }
        }
        if (atTopWall || atBottomWall) {
          const leftClear = e.x - (rect.x - e.radius);
          const rightClear = rect.x + rect.w + e.radius - e.x;
          pushY = 0;
          if (Math.abs(pushX) < 0.01) {
            pushX =
              leftClear <= rightClear && rect.x - e.radius - 0.05 >= wt
                ? -(leftClear + 0.05)
                : rightClear + 0.05;
          }
        }

        e.x += pushX;
        e.y += pushY;
      }

      e.x = clamp(e.x, wt + e.radius, WORLD.ROOM_WIDTH - wt - e.radius);
      e.y = clamp(e.y, wt + e.radius, WORLD.ROOM_HEIGHT - wt - e.radius);
    }
  }
}

function getEnemyRange(kind: EnemyKind): { min: number; max: number } {
  switch (kind) {
    case 'sniper':
      return { min: 300, max: 440 };
    case 'shotgunner':
      return { min: 135, max: 245 };
    case 'predictor':
      return { min: 230, max: 360 };
    case 'hex_caster':
      return { min: 210, max: 330 };
    case 'shieldbearer':
      return { min: 115, max: 210 };
    case 'orbiter':
      return { min: 165, max: 255 };
    case 'rusher':
    case 'chispa':
    case 'sombra':
    case 'brasa':
      return { min: 0, max: 120 };
    case 'artillero':
      return { min: 210, max: 390 };
    case 'blindado':
      return { min: 110, max: 190 };
    case 'devorador':
      return { min: 130, max: 240 };
    case 'eco':
      return { min: 145, max: 265 };
    case 'forjador':
      return { min: 165, max: 290 };
    case 'piroclasto':
      return { min: 95, max: 185 };
    case 'prisma':
      return { min: 200, max: 320 };
    case 'glaciar':
      return { min: 190, max: 310 };
    case 'serafin':
      return { min: 185, max: 300 };
    case 'boss':
      return { min: 160, max: 320 };
  }
}

function rotateVector(x: number, y: number, angle: number): { x: number; y: number } {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: x * c - y * s, y: x * s + y * c };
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

  let activeEnemyCount = 0;
  for (let k = 0; k < enemies.length; k++) {
    if (!enemies[k].dying) activeEnemyCount++;
  }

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
    if ((e.cryoSlowTimer ?? 0) > 0) {
      e.cryoSlowTimer = Math.max(0, (e.cryoSlowTimer ?? 0) - dt);
    }

    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.vx *= Math.exp(-7 * dt);
      e.vy *= Math.exp(-7 * dt);
      if (e.kind !== 'boss') {
        e.telegraphTimer = 0;
        e.telegraphTargetX = undefined;
        e.telegraphTargetY = undefined;
        if ((e.vortexTimer ?? 0) > 0) {
          e.vortexTimer = 0;
          callbacks.clearCombatZonesByKind?.('vortex_pull');
        }
      } else if (
        e.bossId === 'ibera_lord' ||
        e.bossId === 'nameless' ||
        e.bossId === 'crucible' ||
        e.bossId === 'cryo_seraph'
      ) {
        tickFloorBossTimers(e, player, callbacks, dt);
      }
    } else {
      const range = getEnemyRange(e.kind);
      const aimDirX = Math.cos(player.aimAngle);
      const aimDirY = Math.sin(player.aimAngle);
      const enemyFromPlayerX = e.x - player.x;
      const enemyFromPlayerY = e.y - player.y;
      const aimCross = aimDirX * enemyFromPlayerY - aimDirY * enemyFromPlayerX;
      const angleFromPlayer = Math.atan2(enemyFromPlayerY, enemyFromPlayerX);
      const inAimLine =
        Math.abs(normalizeAngle(angleFromPlayer - player.aimAngle)) < 0.4 &&
        distanceToPlayer < 620;
      const dodgeSign = aimCross >= 0 ? 1 : -1;
      const dodgeX = inAimLine ? -aimDirY * dodgeSign : 0;
      const dodgeY = inAimLine ? aimDirX * dodgeSign : 0;
      const flankAngle =
        activeEnemyCount > 1
          ? (i % 2 === 0 ? 1 : -1) * (0.22 + (i % 3) * 0.08)
          : 0;

      const coverPos = updateEnemyCoverState(e, player, obstacles, dt);

      if (e.kind === 'rusher') {
        const targetSpeed = hasLOS ? e.speed * 1.62 : e.speed * 1.05;
        const flankSign = activeEnemyCount > 1 ? (i % 2 === 0 ? 1 : -1) : e.strafeDir;
        const flankStrength = inAimLine ? 0.58 : 0.36;
        let desiredVx = (dirToPlayerX - dirToPlayerY * flankSign * flankStrength) * targetSpeed;
        let desiredVy = (dirToPlayerY + dirToPlayerX * flankSign * flankStrength) * targetSpeed;
        if (inAimLine) {
          desiredVx += dodgeX * e.speed * 0.9;
          desiredVy += dodgeY * e.speed * 0.9;
        }
        if (activeEnemyCount > 1) {
          const rotated = rotateVector(desiredVx, desiredVy, flankAngle * 0.55);
          desiredVx = rotated.x;
          desiredVy = rotated.y;
        }
        const steered = steerVelocityAroundObstacles(e, desiredVx, desiredVy, obstacles, dt);
        const accel = hasLOS ? 6.5 : 4.6;
        e.vx += (steered.vx - e.vx) * Math.min(1, accel * dt);
        e.vy += (steered.vy - e.vy) * Math.min(1, accel * dt);
        e.angle = Math.atan2(e.vy, e.vx);
        e.aiState = inAimLine || activeEnemyCount > 1 ? 'flank' : 'advance';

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
          let settledInCover = false;
          if (coverPos) {
            const cdx = coverPos.x - e.x;
            const cdy = coverPos.y - e.y;
            const cl = Math.hypot(cdx, cdy);
            const moveFactor = cl < 24 ? cl / 24 : 1;
            desiredVx = cl > 0.01 ? (cdx / cl) * e.speed * 1.25 * moveFactor : 0;
            desiredVy = cl > 0.01 ? (cdy / cl) * e.speed * 1.25 * moveFactor : 0;
            e.aiState = 'cover';
            settledInCover = cl < 14;
          } else if (distanceToPlayer < range.min) {
            desiredVx = -dirToPlayerX * e.speed * 1.15;
            desiredVy = -dirToPlayerY * e.speed * 1.15;
            e.aiState = 'retreat';
          } else if (distanceToPlayer > range.max || !hasLOS) {
            desiredVx = dirToPlayerX * e.speed;
            desiredVy = dirToPlayerY * e.speed;
            e.aiState = 'advance';
          } else {
            desiredVx = -dirToPlayerY * e.strafeDir * e.speed * 0.7;
            desiredVy = dirToPlayerX * e.strafeDir * e.speed * 0.7;
            e.aiState = 'strafe';
          }
          if (!settledInCover) {
            desiredVx += dodgeX * e.speed * 0.9;
            desiredVy += dodgeY * e.speed * 0.9;
            if (activeEnemyCount > 1) {
              const rotated = rotateVector(desiredVx, desiredVy, flankAngle * 0.45);
              desiredVx = rotated.x;
              desiredVy = rotated.y;
            }
          }
          const steered = settledInCover
            ? { vx: desiredVx, vy: desiredVy }
            : steerVelocityAroundObstacles(e, desiredVx, desiredVy, obstacles, dt);
          e.vx += (steered.vx - e.vx) * Math.min(1, 5 * dt);
          e.vy += (steered.vy - e.vy) * Math.min(1, 5 * dt);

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

        const approachBias =
          distanceToPlayer > range.max ? 0.85 : distanceToPlayer < range.min ? 0.1 : 0.45;
        let desiredVx =
          (dirToPlayerX * approachBias - dirToPlayerY * e.strafeDir * 0.92) * e.speed * 1.08;
        let desiredVy =
          (dirToPlayerY * approachBias + dirToPlayerX * e.strafeDir * 0.92) * e.speed * 1.08;
        e.aiState = distanceToPlayer > range.max ? 'advance' : 'flank';
        desiredVx += dodgeX * e.speed * 0.85;
        desiredVy += dodgeY * e.speed * 0.85;
        if (activeEnemyCount > 1) {
          const rotated = rotateVector(desiredVx, desiredVy, flankAngle * 0.5);
          desiredVx = rotated.x;
          desiredVy = rotated.y;
        }
        const steered = steerVelocityAroundObstacles(e, desiredVx, desiredVy, obstacles, dt);
        e.vx += (steered.vx - e.vx) * Math.min(1, 5 * dt);
        e.vy += (steered.vy - e.vy) * Math.min(1, 5 * dt);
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
        const radialPull =
          distanceToPlayer > range.max ? 0.72 : distanceToPlayer > range.min * 0.75 ? 0.25 : -0.05;
        let desiredVx = (dirToPlayerX * radialPull + orbitX * 0.88) * e.speed * 1.1;
        let desiredVy = (dirToPlayerY * radialPull + orbitY * 0.88) * e.speed * 1.1;
        desiredVx += dodgeX * e.speed * 0.55;
        desiredVy += dodgeY * e.speed * 0.55;
        if (activeEnemyCount > 1) {
          const rotated = rotateVector(desiredVx, desiredVy, flankAngle * 0.5);
          desiredVx = rotated.x;
          desiredVy = rotated.y;
        }
        const steered = steerVelocityAroundObstacles(e, desiredVx, desiredVy, obstacles, dt);
        e.vx += (steered.vx - e.vx) * Math.min(1, 3.6 * dt);
        e.vy += (steered.vy - e.vy) * Math.min(1, 3.6 * dt);
        e.angle += dt * 0.9;
        e.aiState = distanceToPlayer > range.max ? 'advance' : 'flank';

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
      } else if (e.kind === 'shieldbearer') {
        const turnDelta = normalizeAngle(angleToPlayer - e.aimAngle);
        const maxTurn = 2.4 * dt;
        e.aimAngle = normalizeAngle(e.aimAngle + clamp(turnDelta, -maxTurn, maxTurn));
        e.angle = e.aimAngle;

        let desiredVx = 0;
        let desiredVy = 0;
        if (distanceToPlayer > range.max) {
          desiredVx = dirToPlayerX * e.speed;
          desiredVy = dirToPlayerY * e.speed;
          e.aiState = 'advance';
        } else if (distanceToPlayer < range.min) {
          desiredVx = -dirToPlayerX * e.speed * 0.9;
          desiredVy = -dirToPlayerY * e.speed * 0.9;
          e.aiState = 'retreat';
        } else {
          desiredVx = -dirToPlayerY * e.strafeDir * e.speed * 0.35;
          desiredVy = dirToPlayerX * e.strafeDir * e.speed * 0.35;
          e.aiState = 'strafe';
        }
        if (activeEnemyCount > 1) {
          const rotated = rotateVector(desiredVx, desiredVy, flankAngle * 0.3);
          desiredVx = rotated.x;
          desiredVy = rotated.y;
        }
        const steered = steerVelocityAroundObstacles(e, desiredVx, desiredVy, obstacles, dt);
        e.vx += (steered.vx - e.vx) * Math.min(1, 4 * dt);
        e.vy += (steered.vy - e.vy) * Math.min(1, 4 * dt);

        if (e.telegraphTimer > 0) {
          e.vx *= Math.exp(-5 * dt);
          e.vy *= Math.exp(-5 * dt);
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const spread = 0.055;
            const speed = 320;
            for (let s = -1; s <= 1; s += 2) {
              const ang = e.aimAngle + s * spread;
              callbacks.spawnProjectile({
                fromPlayer: false,
                x: e.x + Math.cos(ang) * (e.radius + 5),
                y: e.y + Math.sin(ang) * (e.radius + 5),
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                radius: 6,
                damage: 1,
                color: COLORS.SHIELDBEARER,
                bouncesLeft: 0,
                pierceLeft: 0,
                homingStrength: 0,
                life: 3.0,
                maxLife: 3.0,
                trailX: e.x,
                trailY: e.y,
              });
            }
            callbacks.particles.burst(
              e.x,
              e.y,
              COLORS.SHIELDBEARER,
              8,
              50,
              150,
              2.5,
              5,
              0.18,
              0.34
            );
            e.attackCooldown = 1.9 + Math.random() * 0.6;
          }
        } else {
          e.attackCooldown -= dt;
          if (
            e.attackCooldown <= 0 &&
            hasLOS &&
            distanceToPlayer < 560 &&
            activeAttackBudget > 0
          ) {
            activeAttackBudget--;
            e.telegraphTimer = e.telegraphDuration;
          }
        }
      } else if (e.kind === 'predictor') {
        const leadT = clamp(distanceToPlayer / 390, 0.08, 0.72);
        const leadX = player.x + player.vx * leadT;
        const leadY = player.y + player.vy * leadT;
        const leadAngle = Math.atan2(leadY - e.y, leadX - e.x);

        if (e.telegraphTimer > 0) {
          e.vx *= Math.exp(-8 * dt);
          e.vy *= Math.exp(-8 * dt);
          e.telegraphTimer -= dt;
          if (e.telegraphTimer > 0.16) {
            e.aimAngle = leadAngle;
            e.angle = leadAngle;
          }
          if (e.telegraphTimer <= 0) {
            const speed = 390;
            const perpX = -Math.sin(e.aimAngle);
            const perpY = Math.cos(e.aimAngle);
            for (let s = -1; s <= 1; s += 2) {
              const off = s * 7;
              callbacks.spawnProjectile({
                fromPlayer: false,
                x: e.x + Math.cos(e.aimAngle) * (e.radius + 4) + perpX * off,
                y: e.y + Math.sin(e.aimAngle) * (e.radius + 4) + perpY * off,
                vx: Math.cos(e.aimAngle) * speed,
                vy: Math.sin(e.aimAngle) * speed,
                radius: 6,
                damage: 1,
                color: COLORS.PREDICTOR,
                bouncesLeft: 0,
                pierceLeft: 0,
                homingStrength: 0,
                life: 3.0,
                maxLife: 3.0,
                trailX: e.x,
                trailY: e.y,
              });
            }
            callbacks.particles.burst(
              e.x,
              e.y,
              COLORS.PREDICTOR,
              7,
              60,
              170,
              2.5,
              5,
              0.18,
              0.34
            );
            e.attackCooldown = 1.7 + Math.random() * 0.6;
          }
        } else {
          e.aimAngle = leadAngle;
          e.angle = leadAngle;

          let desiredVx = 0;
          let desiredVy = 0;
          let settledInCover = false;
          if (coverPos) {
            const cdx = coverPos.x - e.x;
            const cdy = coverPos.y - e.y;
            const cl = Math.hypot(cdx, cdy);
            const moveFactor = cl < 24 ? cl / 24 : 1;
            desiredVx = cl > 0.01 ? (cdx / cl) * e.speed * 1.2 * moveFactor : 0;
            desiredVy = cl > 0.01 ? (cdy / cl) * e.speed * 1.2 * moveFactor : 0;
            e.aiState = 'cover';
            settledInCover = cl < 14;
          } else if (distanceToPlayer < range.min) {
            desiredVx = -dirToPlayerX * e.speed;
            desiredVy = -dirToPlayerY * e.speed;
            e.aiState = 'retreat';
          } else if (distanceToPlayer > range.max || !hasLOS) {
            desiredVx = dirToPlayerX * e.speed;
            desiredVy = dirToPlayerY * e.speed;
            e.aiState = 'advance';
          } else {
            desiredVx = -dirToPlayerY * e.strafeDir * e.speed * 0.8;
            desiredVy = dirToPlayerX * e.strafeDir * e.speed * 0.8;
            e.aiState = 'strafe';
          }
          if (!settledInCover) {
            desiredVx += dodgeX * e.speed * 0.9;
            desiredVy += dodgeY * e.speed * 0.9;
            if (activeEnemyCount > 1) {
              const rotated = rotateVector(desiredVx, desiredVy, flankAngle * 0.45);
              desiredVx = rotated.x;
              desiredVy = rotated.y;
            }
          }
          const steered = settledInCover
            ? { vx: desiredVx, vy: desiredVy }
            : steerVelocityAroundObstacles(e, desiredVx, desiredVy, obstacles, dt);
          e.vx += (steered.vx - e.vx) * Math.min(1, 5.5 * dt);
          e.vy += (steered.vy - e.vy) * Math.min(1, 5.5 * dt);

          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0 && hasLOS && activeAttackBudget > 0) {
            activeAttackBudget--;
            e.telegraphTimer = e.telegraphDuration;
            e.aimAngle = leadAngle;
            e.angle = leadAngle;
            callbacks.onSniperTelegraph();
          }
        }
      } else if (e.kind === 'hex_caster') {
        const orbitX = -dirToPlayerY * e.strafeDir;
        const orbitY = dirToPlayerX * e.strafeDir;
        let desiredVx = 0;
        let desiredVy = 0;
        let settledInCover = false;
        if (coverPos && e.telegraphTimer <= 0) {
          const cdx = coverPos.x - e.x;
          const cdy = coverPos.y - e.y;
          const cl = Math.hypot(cdx, cdy);
          const moveFactor = cl < 24 ? cl / 24 : 1;
          desiredVx = cl > 0.01 ? (cdx / cl) * e.speed * 1.2 * moveFactor : 0;
          desiredVy = cl > 0.01 ? (cdy / cl) * e.speed * 1.2 * moveFactor : 0;
          e.aiState = 'cover';
          settledInCover = cl < 14;
        } else if (distanceToPlayer > range.max) {
          desiredVx = (dirToPlayerX * 0.75 + orbitX * 0.5) * e.speed;
          desiredVy = (dirToPlayerY * 0.75 + orbitY * 0.5) * e.speed;
          e.aiState = 'advance';
        } else if (distanceToPlayer < range.min) {
          desiredVx = (-dirToPlayerX * 0.75 + orbitX * 0.5) * e.speed;
          desiredVy = (-dirToPlayerY * 0.75 + orbitY * 0.5) * e.speed;
          e.aiState = 'retreat';
        } else {
          desiredVx = (dirToPlayerX * 0.12 + orbitX) * e.speed;
          desiredVy = (dirToPlayerY * 0.12 + orbitY) * e.speed;
          e.aiState = 'strafe';
        }
        if (!settledInCover) {
          desiredVx += dodgeX * e.speed * 0.5;
          desiredVy += dodgeY * e.speed * 0.5;
          if (activeEnemyCount > 1) {
            const rotated = rotateVector(desiredVx, desiredVy, flankAngle * 0.5);
            desiredVx = rotated.x;
            desiredVy = rotated.y;
          }
        }
        const steered = settledInCover
          ? { vx: desiredVx, vy: desiredVy }
          : steerVelocityAroundObstacles(e, desiredVx, desiredVy, obstacles, dt);
        e.vx += (steered.vx - e.vx) * Math.min(1, 3.4 * dt);
        e.vy += (steered.vy - e.vy) * Math.min(1, 3.4 * dt);
        e.angle += dt * 1.2;

        if (e.telegraphTimer > 0) {
          e.vx *= Math.exp(-6 * dt);
          e.vy *= Math.exp(-6 * dt);
          e.telegraphTimer -= dt;
          if (e.telegraphTimer <= 0) {
            const speed = 205;
            if (e.bossPatternStep % 2 === 0) {
              const arms = 6;
              for (let arm = 0; arm < arms; arm++) {
                const ang = e.bossSpiralAngle + (arm * Math.PI * 2) / arms;
                callbacks.spawnProjectile({
                  fromPlayer: false,
                  x: e.x + Math.cos(ang) * (e.radius + 4),
                  y: e.y + Math.sin(ang) * (e.radius + 4),
                  vx: Math.cos(ang) * speed,
                  vy: Math.sin(ang) * speed,
                  radius: 6,
                  damage: 1,
                  color: COLORS.HEX_CASTER,
                  bouncesLeft: 0,
                  pierceLeft: 0,
                  homingStrength: 0,
                  life: 3.2,
                  maxLife: 3.2,
                  trailX: e.x,
                  trailY: e.y,
                });
              }
              e.bossSpiralAngle += 0.42;
            } else {
              const count = 10;
              const offset = e.bossSpiralAngle + e.angle * 0.25;
              for (let b = 0; b < count; b++) {
                const ang = offset + (b / count) * Math.PI * 2;
                callbacks.spawnProjectile({
                  fromPlayer: false,
                  x: e.x + Math.cos(ang) * (e.radius + 4),
                  y: e.y + Math.sin(ang) * (e.radius + 4),
                  vx: Math.cos(ang) * speed,
                  vy: Math.sin(ang) * speed,
                  radius: 6,
                  damage: 1,
                  color: COLORS.HEX_CASTER,
                  bouncesLeft: 0,
                  pierceLeft: 0,
                  homingStrength: 0,
                  life: 3.2,
                  maxLife: 3.2,
                  trailX: e.x,
                  trailY: e.y,
                });
              }
              e.bossSpiralAngle += Math.PI / 10;
            }
            e.bossPatternStep++;
            callbacks.particles.ring(e.x, e.y, COLORS.HEX_CASTER, e.radius + 8, 0.34);
            e.attackCooldown = 1.8 + Math.random() * 0.5;
          }
        } else {
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0 && activeAttackBudget > 0) {
            activeAttackBudget--;
            e.telegraphTimer = e.telegraphDuration;
          }
        }
      } else if (
        e.kind === 'chispa' ||
        e.kind === 'artillero' ||
        e.kind === 'blindado' ||
        e.kind === 'sombra' ||
        e.kind === 'devorador' ||
        e.kind === 'eco' ||
        e.kind === 'forjador' ||
        e.kind === 'piroclasto' ||
        e.kind === 'brasa' ||
        e.kind === 'prisma' ||
        e.kind === 'glaciar' ||
        e.kind === 'serafin'
      ) {
        const aiCtx: EnemyAIFrameContext = {
          enemies,
          player,
          obstacles,
          dt,
          dx,
          dy,
          distanceToPlayer,
          dirToPlayerX,
          dirToPlayerY,
          angleToPlayer,
          hasLOS,
          dodgeX,
          dodgeY,
          flankAngle,
          activeEnemyCount,
          callbacks,
          steerAround: steerVelocityAroundObstacles,
          findMinionSpot: findClearMinionSpot,
          nextZoneId: () => `zone-${nextZoneSeq++}`,
        };
        updateFloorEnemyAI(e, aiCtx);
      } else if (
        e.kind === 'boss' &&
        (e.bossId === 'ibera_lord' ||
          e.bossId === 'nameless' ||
          e.bossId === 'crucible' ||
          e.bossId === 'cryo_seraph')
      ) {
        const aiCtx: EnemyAIFrameContext = {
          enemies,
          player,
          obstacles,
          dt,
          dx,
          dy,
          distanceToPlayer,
          dirToPlayerX,
          dirToPlayerY,
          angleToPlayer,
          hasLOS,
          dodgeX,
          dodgeY,
          flankAngle,
          activeEnemyCount,
          callbacks,
          steerAround: steerVelocityAroundObstacles,
          findMinionSpot: findClearMinionSpot,
          nextZoneId: () => `zone-${nextZoneSeq++}`,
        };
        updateFloorBossAI(e, aiCtx);
      } else if (e.kind === 'boss') {
      if (!e.bossEnraged && e.hp <= e.maxHp * 0.5) {
        e.bossEnraged = true;
        callbacks.onBossPhaseTwo();
        callbacks.particles.ring(e.x, e.y, COLORS.BOSS_ACCENT, 26, 0.55);
        callbacks.particles.burst(e.x, e.y, COLORS.BOSS, 28, 120, 340, 4, 8, 0.35, 0.65);
      }

      const speedMult = e.bossEnraged ? 1.4 : 1.0;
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
          e.bossPatternStep = 0;
          if (e.bossEnraged) {
            e.bossPattern = 'fan_sweep';
            e.bossSpiralAngle = angleToPlayer;
            e.attackCooldown = 0.3;
          } else {
            e.bossPattern = 'charge';
            e.telegraphDuration = 0.72;
            e.telegraphTimer = e.telegraphDuration;
            e.aimAngle = angleToPlayer;
            e.bossChargeDirX = dirToPlayerX;
            e.bossChargeDirY = dirToPlayerY;
            callbacks.onSniperTelegraph();
          }
        }
      } else if (e.bossPattern === 'fan_sweep') {
        e.vx += ((WORLD.ROOM_WIDTH / 2 - e.x) * 0.9 - e.vx) * Math.min(1, 2.4 * dt);
        e.vy += ((WORLD.ROOM_HEIGHT / 2 - e.y) * 0.9 - e.vy) * Math.min(1, 2.4 * dt);

        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          const bulletSpeed = e.bossEnraged ? 300 : 255;
          const offsets = [-0.45, -0.3, -0.15, 0.15, 0.3, 0.45, 0.6];
          for (let k = 0; k < offsets.length; k++) {
            const ang = e.bossSpiralAngle + offsets[k];
            callbacks.spawnProjectile({
              fromPlayer: false,
              x: e.x + Math.cos(ang) * (e.radius + 6),
              y: e.y + Math.sin(ang) * (e.radius + 6),
              vx: Math.cos(ang) * bulletSpeed,
              vy: Math.sin(ang) * bulletSpeed,
              radius: 6.5,
              damage: 1,
              color: COLORS.BOSS_ACCENT,
              bouncesLeft: 0,
              pierceLeft: 0,
              homingStrength: 0,
              life: 3.4,
              maxLife: 3.4,
              trailX: e.x,
              trailY: e.y,
            });
          }
          e.bossSpiralAngle += 0.22;
          e.attackCooldown = 0.24;
          e.bossPatternStep++;
          callbacks.particles.burst(
            e.x,
            e.y,
            COLORS.BOSS_ACCENT,
            6,
            40,
            110,
            2.5,
            4.5,
            0.15,
            0.3
          );
        }

        if (e.bossPatternStep >= 10) {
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
              const rawX = e.x + side * 82;
              const rawY = e.y + 42;
              const spot = findClearMinionSpot(rawX, rawY, 16, obstacles);
              callbacks.spawnMinion('rusher', spot.x, spot.y);
              callbacks.particles.ring(spot.x, spot.y, COLORS.RUSHER, 14, 0.35);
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
            callbacks.onBossHazardPulse?.(e.x, e.y);
            e.bossPattern = 'spiral';
            e.bossPatternStep = 0;
            e.attackCooldown = 0.55;
          }
        }
      }
    }
    }

    const cryoMult = e.kind !== 'boss' && (e.cryoSlowTimer ?? 0) > 0 ? 0.58 : 1;
    e.x += (e.vx * cryoMult + e.knockVx) * dt;
    e.y += (e.vy * cryoMult + e.knockVy) * dt;
  }

  resolveEnemyCollisions(enemies, obstacles);
}
