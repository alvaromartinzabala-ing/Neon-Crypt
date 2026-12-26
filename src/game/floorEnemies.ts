import type { EnemyUpdateCallbacks } from './entities';
import { clamp, dist, normalizeAngle } from './physics';
import {
  BossId,
  COLORS,
  EnemyEntity,
  Obstacle,
  PlayerEntity,
  WORLD,
} from './types';

export interface EnemyAIFrameContext {
  enemies: EnemyEntity[];
  player: PlayerEntity;
  obstacles: Obstacle[];
  dt: number;
  dx: number;
  dy: number;
  distanceToPlayer: number;
  dirToPlayerX: number;
  dirToPlayerY: number;
  angleToPlayer: number;
  hasLOS: boolean;
  dodgeX: number;
  dodgeY: number;
  flankAngle: number;
  activeEnemyCount: number;
  callbacks: EnemyUpdateCallbacks;
  steerAround: (
    e: EnemyEntity,
    desiredVx: number,
    desiredVy: number,
    obstacles: Obstacle[],
    dt: number
  ) => { vx: number; vy: number };
  findMinionSpot: (
    x: number,
    y: number,
    radius: number,
    obstacles: Obstacle[]
  ) => { x: number; y: number };
  nextZoneId: () => string;
}

interface BossRiftPairState {
  rifts: { x: number; y: number; fireTimer: number; life: number; armed: boolean; armTimer: number }[];
  pendingShrinkPhase: number;
  vortexZoneTimer: number;
  prismBeamTimer: number;
}

const bossStateMap = new WeakMap<EnemyEntity, BossRiftPairState>();

function getBossAuxState(e: EnemyEntity): BossRiftPairState {
  let state = bossStateMap.get(e);
  if (!state) {
    state = { rifts: [], pendingShrinkPhase: 1, vortexZoneTimer: 0, prismBeamTimer: 0 };
    bossStateMap.set(e, state);
  }
  return state;
}

function clampArena(val: number, radius: number, maxSpan: number): number {
  const wt = WORLD.WALL_THICKNESS;
  return clamp(val, wt + radius + 6, maxSpan - wt - radius - 6);
}

function rotateAngleToward(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}

export function updateFloorEnemyAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  const {
    player,
    obstacles,
    dt,
    distanceToPlayer,
    dirToPlayerX,
    dirToPlayerY,
    angleToPlayer,
    hasLOS,
    dodgeX,
    dodgeY,
    callbacks,
    steerAround,
    findMinionSpot,
    nextZoneId,
  } = ctx;

  const isEmpoweredVoid = (e.floorNumber ?? 2) >= 3;

  if (e.kind === 'forjador' || e.kind === 'piroclasto' || e.kind === 'brasa') {
    updateFoundryEnemyAI(e, ctx);
    return;
  }

  if (e.kind === 'prisma' || e.kind === 'glaciar' || e.kind === 'serafin') {
    updateCryoEnemyAI(e, ctx);
    return;
  }

  if (e.kind === 'chispa') {
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeDir = -e.strafeDir;
      e.strafeTimer = 0.7 + Math.random() * 0.6;
    }

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.aimAngle = angleToPlayer;
      e.angle = e.aimAngle;
      e.aiState = 'telegraph';

      if (e.telegraphTimer <= 0) {
        const boltCount = isEmpoweredVoid ? 5 : 3;
        const spreadStep = isEmpoweredVoid ? 0.2 : 0.24;
        const mid = (boltCount - 1) * 0.5;
        const speed = isEmpoweredVoid ? 330 : 295;
        for (let k = 0; k < boltCount; k++) {
          const ang = e.aimAngle + (k - mid) * spreadStep;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 4),
            y: e.y + Math.sin(ang) * (e.radius + 4),
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: 4.5,
            damage: 1,
            color: COLORS.CHISPA,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 1.75,
            maxLife: 1.75,
            trailX: e.x,
            trailY: e.y,
          });
        }
        e.vx = Math.cos(e.aimAngle) * e.speed * 1.45;
        e.vy = Math.sin(e.aimAngle) * e.speed * 1.45;
        callbacks.particles.ring(e.x, e.y, COLORS.CHISPA, e.radius + 8, 0.26);
        e.attackCooldown = isEmpoweredVoid ? 1.05 : 1.3;
      }
      return;
    }

    const zigX = -dirToPlayerY * e.strafeDir * 0.68;
    const zigY = dirToPlayerX * e.strafeDir * 0.68;
    const speed = distanceToPlayer < 120 ? e.speed * 0.85 : e.speed;
    const desiredVx = (dirToPlayerX * 0.82 + zigX) * speed + dodgeX * 95;
    const desiredVy = (dirToPlayerY * 0.82 + zigY) * speed + dodgeY * 95;
    const steered = steerAround(e, desiredVx, desiredVy, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 7.5 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 7.5 * dt);
    e.angle = Math.atan2(e.vy, e.vx);
    e.aimAngle = angleToPlayer;
    e.aiState = 'flank';

    e.stateTimer -= dt;
    if (e.stateTimer <= 0 && Math.hypot(e.vx, e.vy) > 95 && callbacks.spawnCombatZone) {
      e.stateTimer = isEmpoweredVoid ? 0.22 : 0.28;
      callbacks.spawnCombatZone({
        id: nextZoneId(),
        kind: 'electric_trail',
        x: e.x,
        y: e.y,
        radius: 17,
        timer: isEmpoweredVoid ? 1.55 : 1.25,
        maxTimer: isEmpoweredVoid ? 1.55 : 1.25,
        armDelay: 0.16,
        damage: 1,
        color: COLORS.CHISPA,
        hitPlayerCooldown: 0,
      });
    }

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && hasLOS && distanceToPlayer < 350) {
      e.telegraphTimer = e.telegraphDuration;
      e.aimAngle = angleToPlayer;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  if (e.kind === 'artillero') {
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeDir = -e.strafeDir;
      e.strafeTimer = 1.4 + Math.random() * 0.8;
    }

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-9 * dt);
      e.vy *= Math.exp(-9 * dt);
      e.angle = e.aimAngle;
      e.aiState = 'telegraph';

      if (e.telegraphTimer <= 0) {
        const tx = e.telegraphTargetX ?? player.x;
        const ty = e.telegraphTargetY ?? player.y;
        const strikes = isEmpoweredVoid ? 2 : 1;
        for (let s = 0; s < strikes; s++) {
          const offsetAngle = s === 0 ? 0 : angleToPlayer + Math.PI * 0.5;
          const offsetDist = s === 0 ? 0 : 78;
          const zx = clampArena(tx + Math.cos(offsetAngle) * offsetDist, 48, WORLD.ROOM_WIDTH);
          const zy = clampArena(ty + Math.sin(offsetAngle) * offsetDist, 48, WORLD.ROOM_HEIGHT);
          const armDelay = isEmpoweredVoid ? 0.96 + s * 0.18 : 1.08;
          callbacks.spawnCombatZone?.({
            id: nextZoneId(),
            kind: 'mortar_strike',
            x: zx,
            y: zy,
            w: e.x,
            h: e.y,
            radius: isEmpoweredVoid ? 66 : 58,
            timer: armDelay + 0.25,
            maxTimer: armDelay + 0.25,
            armDelay,
            damage: 1,
            color: COLORS.ARTILLERO,
            hitPlayerCooldown: 0,
          });
        }
        callbacks.particles.ring(e.x, e.y, COLORS.ARTILLERO, e.radius + 8, 0.28);
        e.telegraphTargetX = undefined;
        e.telegraphTargetY = undefined;
        e.attackCooldown = isEmpoweredVoid ? 1.65 : 1.95;
      }
      return;
    }

    let desiredVx = 0;
    let desiredVy = 0;
    if (distanceToPlayer < 210) {
      desiredVx = -dirToPlayerX * e.speed * 0.9;
      desiredVy = -dirToPlayerY * e.speed * 0.9;
      e.aiState = 'retreat';
    } else if (distanceToPlayer > 390) {
      desiredVx = dirToPlayerX * e.speed;
      desiredVy = dirToPlayerY * e.speed;
      e.aiState = 'advance';
    } else {
      desiredVx = -dirToPlayerY * e.strafeDir * e.speed * 0.78 + dodgeX * 70;
      desiredVy = dirToPlayerX * e.strafeDir * e.speed * 0.78 + dodgeY * 70;
      e.aiState = 'strafe';
    }
    const steered = steerAround(e, desiredVx, desiredVy, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 5.5 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 5.5 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = angleToPlayer;

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && distanceToPlayer < 620) {
      e.telegraphTargetX = clampArena(player.x + player.vx * 0.25, 52, WORLD.ROOM_WIDTH);
      e.telegraphTargetY = clampArena(player.y + player.vy * 0.25, 52, WORLD.ROOM_HEIGHT);
      e.telegraphTimer = e.telegraphDuration;
      e.aimAngle = Math.atan2(e.telegraphTargetY - e.y, e.telegraphTargetX - e.x);
      callbacks.onSniperTelegraph();
    }
    return;
  }

  if (e.kind === 'blindado') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      // Turn very slowly during telegraph so flanking behind its shield is rewarded.
      e.aimAngle = rotateAngleToward(e.aimAngle, angleToPlayer, 0.35 * dt);
      e.angle = e.aimAngle;
      e.aiState = 'telegraph';

      if (e.telegraphTimer <= 0) {
        const count = isEmpoweredVoid ? 5 : 3;
        const mid = (count - 1) * 0.5;
        const speed = isEmpoweredVoid ? 290 : 255;
        for (let k = 0; k < count; k++) {
          const ang = e.aimAngle + (k - mid) * 0.22;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 6),
            y: e.y + Math.sin(ang) * (e.radius + 6),
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: 6,
            damage: 1,
            color: COLORS.BLINDADO,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.2,
            maxLife: 2.2,
            trailX: e.x,
            trailY: e.y,
          });
        }
        callbacks.particles.ring(e.x, e.y, '#38bdf8', e.radius + 8, 0.28);
        e.attackCooldown = isEmpoweredVoid ? 1.4 : 1.7;
      }
      return;
    }

    e.aimAngle = rotateAngleToward(e.aimAngle, angleToPlayer, 1.55 * dt);
    e.angle = e.aimAngle;
    const approachScale = distanceToPlayer < 110 ? 0.25 : 1;
    const desiredVx = dirToPlayerX * e.speed * approachScale;
    const desiredVy = dirToPlayerY * e.speed * approachScale;
    const steered = steerAround(e, desiredVx, desiredVy, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 5.2 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 5.2 * dt);
    e.aiState = 'advance';

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && hasLOS && distanceToPlayer < 380) {
      e.telegraphTimer = e.telegraphDuration;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  if (e.kind === 'sombra') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-10 * dt);
      e.vy *= Math.exp(-10 * dt);
      e.aimAngle = angleToPlayer;
      e.angle = angleToPlayer;
      e.aiState = 'telegraph';

      if (e.telegraphTimer <= 0) {
        const tx = e.telegraphTargetX ?? e.x;
        const ty = e.telegraphTargetY ?? e.y;
        callbacks.particles.burst(e.x, e.y, COLORS.SOMBRA, 12, 50, 180, 3, 5.5, 0.16, 0.35, 'diamond');
        e.x = tx;
        e.y = ty;
        e.telegraphTargetX = undefined;
        e.telegraphTargetY = undefined;
        const postAngle = Math.atan2(player.y - e.y, player.x - e.x);
        e.aimAngle = postAngle;
        e.angle = postAngle;
        callbacks.particles.ring(e.x, e.y, COLORS.SOMBRA, e.radius + 10, 0.32);

        for (let k = -1; k <= 1; k++) {
          const ang = postAngle + k * 0.22;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 5),
            y: e.y + Math.sin(ang) * (e.radius + 5),
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            radius: 5,
            damage: 1,
            color: COLORS.SOMBRA,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.0,
            maxLife: 2.0,
            trailX: e.x,
            trailY: e.y,
          });
        }
        e.attackCooldown = 1.85;
      }
      return;
    }

    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeDir = -e.strafeDir;
      e.strafeTimer = 1.0 + Math.random() * 0.7;
    }
    const desiredVx =
      (dirToPlayerX * 0.65 - dirToPlayerY * e.strafeDir * 0.65) * e.speed + dodgeX * 85;
    const desiredVy =
      (dirToPlayerY * 0.65 + dirToPlayerX * e.strafeDir * 0.65) * e.speed + dodgeY * 85;
    const steered = steerAround(e, desiredVx, desiredVy, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 6.2 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 6.2 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = angleToPlayer;
    e.aiState = 'flank';

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && distanceToPlayer < 460) {
      const behindX = player.x - dirToPlayerX * 112 - dirToPlayerY * e.strafeDir * 36;
      const behindY = player.y - dirToPlayerY * 112 + dirToPlayerX * e.strafeDir * 36;
      const spot = findMinionSpot(behindX, behindY, e.radius + 4, obstacles);
      e.telegraphTargetX = spot.x;
      e.telegraphTargetY = spot.y;
      e.telegraphTimer = e.telegraphDuration;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  if (e.kind === 'devorador') {
    const aux = getBossAuxState(e);
    if ((e.vortexTimer ?? 0) > 0) {
      e.vortexTimer = Math.max(0, (e.vortexTimer ?? 0) - dt);
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.angle += dt * 4.5;
      e.aimAngle = angleToPlayer;
      e.aiState = 'telegraph';

      aux.vortexZoneTimer -= dt;
      if (aux.vortexZoneTimer <= 0 && callbacks.spawnCombatZone) {
        aux.vortexZoneTimer = 0.14;
        callbacks.spawnCombatZone({
          id: nextZoneId(),
          kind: 'vortex_pull',
          x: e.x,
          y: e.y,
          radius: 235,
          timer: 0.2,
          maxTimer: 0.2,
          armDelay: 0,
          damage: 0,
          color: COLORS.DEVORADOR,
          hitPlayerCooldown: 0,
        });
      }

      if ((e.vortexTimer ?? 0) <= 0) {
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + e.angle;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 4),
            y: e.y + Math.sin(ang) * (e.radius + 4),
            vx: Math.cos(ang) * 215,
            vy: Math.sin(ang) * 215,
            radius: 5.5,
            damage: 1,
            color: COLORS.DEVORADOR,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.5,
            maxLife: 2.5,
            trailX: e.x,
            trailY: e.y,
          });
        }
        callbacks.particles.ring(e.x, e.y, COLORS.DEVORADOR, e.radius + 12, 0.34);
        e.attackCooldown = 2.4;
      }
      return;
    }

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.aimAngle = angleToPlayer;
      e.angle = angleToPlayer;
      e.aiState = 'telegraph';

      if (e.telegraphTimer <= 0) {
        e.vortexTimer = 1.45;
        aux.vortexZoneTimer = 0;
        callbacks.particles.ring(e.x, e.y, COLORS.DEVORADOR, 28, 0.45);
      }
      return;
    }

    const desiredVx =
      distanceToPlayer < 130
        ? -dirToPlayerX * e.speed * 0.7
        : distanceToPlayer > 240
          ? dirToPlayerX * e.speed
          : -dirToPlayerY * e.strafeDir * e.speed * 0.65;
    const desiredVy =
      distanceToPlayer < 130
        ? -dirToPlayerY * e.speed * 0.7
        : distanceToPlayer > 240
          ? dirToPlayerY * e.speed
          : dirToPlayerX * e.strafeDir * e.speed * 0.65;
    const steered = steerAround(e, desiredVx, desiredVy, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 4.5 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 4.5 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = angleToPlayer;
    e.aiState = 'advance';

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && distanceToPlayer < 310) {
      e.telegraphTimer = e.telegraphDuration;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  // e.kind === 'eco'
  e.strafeTimer -= dt;
  if (e.strafeTimer <= 0) {
    e.strafeDir = -e.strafeDir;
    e.strafeTimer = 1.1 + Math.random() * 0.6;
  }

  if (e.telegraphTimer > 0) {
    e.telegraphTimer -= dt;
    e.vx *= Math.exp(-7 * dt);
    e.vy *= Math.exp(-7 * dt);
    e.aimAngle = angleToPlayer;
    e.angle += dt * 4.5;
    e.aiState = 'telegraph';

    if (e.telegraphTimer <= 0) {
      if (e.isEchoSplit) {
        callbacks.spawnProjectile({
          fromPlayer: false,
          x: e.x + dirToPlayerX * (e.radius + 4),
          y: e.y + dirToPlayerY * (e.radius + 4),
          vx: dirToPlayerX * 285,
          vy: dirToPlayerY * 285,
          radius: 4.5,
          damage: 1,
          color: COLORS.ECO,
          bouncesLeft: 0,
          pierceLeft: 0,
          homingStrength: 0,
          life: 2.0,
          maxLife: 2.0,
          trailX: e.x,
          trailY: e.y,
        });
      } else {
        for (const offset of [-0.18, 0.18]) {
          const ang = angleToPlayer + offset;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 4),
            y: e.y + Math.sin(ang) * (e.radius + 4),
            vx: Math.cos(ang) * 265,
            vy: Math.sin(ang) * 265,
            radius: 5,
            damage: 1,
            color: COLORS.ECO,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.3,
            maxLife: 2.3,
            trailX: e.x,
            trailY: e.y,
          });
        }
      }
      e.attackCooldown = e.isEchoSplit ? 1.25 : 1.65;
    }
    return;
  }

  const minRange = e.isEchoSplit ? 95 : 145;
  const maxRange = e.isEchoSplit ? 195 : 265;
  const desiredVx =
    distanceToPlayer < minRange
      ? -dirToPlayerX * e.speed * 0.85
      : distanceToPlayer > maxRange
        ? dirToPlayerX * e.speed
        : -dirToPlayerY * e.strafeDir * e.speed * 0.85 + dodgeX * 80;
  const desiredVy =
    distanceToPlayer < minRange
      ? -dirToPlayerY * e.speed * 0.85
      : distanceToPlayer > maxRange
        ? dirToPlayerY * e.speed
        : dirToPlayerX * e.strafeDir * e.speed * 0.85 + dodgeY * 80;
  const steered = steerAround(e, desiredVx, desiredVy, obstacles, dt);
  e.vx += (steered.vx - e.vx) * Math.min(1, 5.5 * dt);
  e.vy += (steered.vy - e.vy) * Math.min(1, 5.5 * dt);
  e.aimAngle = angleToPlayer;
  e.angle += dt * (e.isEchoSplit ? 3.2 : 1.8);
  e.aiState = 'strafe';

  e.attackCooldown -= dt;
  if (e.attackCooldown <= 0 && hasLOS && distanceToPlayer < 410) {
    e.telegraphTimer = e.telegraphDuration;
    callbacks.onSniperTelegraph();
  }
}

function updateFoundryEnemyAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  const {
    player,
    obstacles,
    dt,
    distanceToPlayer,
    dirToPlayerX,
    dirToPlayerY,
    angleToPlayer,
    hasLOS,
    callbacks,
    steerAround,
    nextZoneId,
  } = ctx;

  if (e.kind === 'forjador') {
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeDir = -e.strafeDir;
      e.strafeTimer = 1.2 + Math.random() * 0.8;
    }

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.aimAngle = angleToPlayer;
      e.angle = e.aimAngle;
      if (e.telegraphTimer <= 0) {
        const tx = clampArena(e.telegraphTargetX ?? player.x, 70, WORLD.ROOM_WIDTH);
        const ty = clampArena(e.telegraphTargetY ?? player.y, 70, WORLD.ROOM_HEIGHT);
        callbacks.particles.ring(e.x, e.y, COLORS.FORJADOR, e.radius + 14, 0.35);
        callbacks.spawnCombatZone?.({
          id: nextZoneId(),
          kind: 'magma_pool',
          x: tx,
          y: ty,
          radius: 68,
          timer: 4.35,
          maxTimer: 4.35,
          armDelay: 0.85,
          damage: 1,
          color: COLORS.FORJADOR,
          hitPlayerCooldown: 0,
        });
        e.telegraphTargetX = undefined;
        e.telegraphTargetY = undefined;
        e.attackCooldown = 2.5 + Math.random() * 0.5;
      }
      return;
    }

    let desX = -dirToPlayerY * e.strafeDir * 0.55;
    let desY = dirToPlayerX * e.strafeDir * 0.55;
    if (distanceToPlayer > 290) {
      desX += dirToPlayerX * 0.8;
      desY += dirToPlayerY * 0.8;
    } else if (distanceToPlayer < 165) {
      desX -= dirToPlayerX * 0.55;
      desY -= dirToPlayerY * 0.55;
    }
    const steered = steerAround(e, desX * e.speed, desY * e.speed, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 5.5 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 5.5 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = e.aimAngle;

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && distanceToPlayer < 480) {
      e.telegraphTargetX = clampArena(player.x + player.vx * 0.2, 70, WORLD.ROOM_WIDTH);
      e.telegraphTargetY = clampArena(player.y + player.vy * 0.2, 70, WORLD.ROOM_HEIGHT);
      e.telegraphTimer = e.telegraphDuration;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  if (e.kind === 'piroclasto') {
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeDir = -e.strafeDir;
      e.strafeTimer = 0.9 + Math.random() * 0.6;
    }

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-7 * dt);
      e.vy *= Math.exp(-7 * dt);
      e.aimAngle = rotateAngleToward(e.aimAngle, angleToPlayer, 1.1 * dt);
      e.angle = e.aimAngle;
      if (e.telegraphTimer <= 0) {
        const spreads = [-0.28, -0.14, 0, 0.14, 0.28];
        for (let i = 0; i < spreads.length; i++) {
          const ang = e.aimAngle + spreads[i];
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 5),
            y: e.y + Math.sin(ang) * (e.radius + 5),
            vx: Math.cos(ang) * 365,
            vy: Math.sin(ang) * 365,
            radius: 6.5,
            damage: 1,
            color: COLORS.PIROCLASTO,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 0.5,
            maxLife: 0.5,
            trailX: e.x,
            trailY: e.y,
          });
        }
        callbacks.particles.burst(
          e.x + Math.cos(e.aimAngle) * e.radius,
          e.y + Math.sin(e.aimAngle) * e.radius,
          COLORS.BRASA,
          12,
          120,
          290,
          3,
          6,
          0.16,
          0.34,
          'diamond'
        );
        e.attackCooldown = 1.85 + Math.random() * 0.45;
      }
      return;
    }

    let desX = -dirToPlayerY * e.strafeDir * 0.65;
    let desY = dirToPlayerX * e.strafeDir * 0.65;
    if (distanceToPlayer > 185) {
      desX += dirToPlayerX * 0.95;
      desY += dirToPlayerY * 0.95;
    } else if (distanceToPlayer < 95) {
      desX -= dirToPlayerX * 0.4;
      desY -= dirToPlayerY * 0.4;
    }
    const steered = steerAround(e, desX * e.speed, desY * e.speed, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 6.5 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 6.5 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = e.aimAngle;

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && hasLOS && distanceToPlayer < 260) {
      e.telegraphTimer = e.telegraphDuration;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  // brasa: agile ember skirmisher that weaves & lunges (spawns ember_nova on death)
  if (e.kind === 'brasa') {
    e.strafeTimer -= dt;
    if (e.strafeTimer <= 0) {
      e.strafeDir = -e.strafeDir;
      e.strafeTimer = 0.6 + Math.random() * 0.5;
    }

    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-9 * dt);
      e.vy *= Math.exp(-9 * dt);
      e.aimAngle = angleToPlayer;
      e.angle = e.aimAngle;
      if (e.telegraphTimer <= 0) {
        e.stateTimer = 0.26;
        e.vx = Math.cos(e.aimAngle) * e.speed * 2.15;
        e.vy = Math.sin(e.aimAngle) * e.speed * 2.15;
        e.attackCooldown = 1.4 + Math.random() * 0.4;
      }
      return;
    }

    if (e.stateTimer > 0) {
      e.stateTimer -= dt;
      return;
    }

    const desX = dirToPlayerX * 0.92 - dirToPlayerY * e.strafeDir * 0.5;
    const desY = dirToPlayerY * 0.92 + dirToPlayerX * e.strafeDir * 0.5;
    const steered = steerAround(e, desX * e.speed, desY * e.speed, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 8.5 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 8.5 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = e.aimAngle;

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && distanceToPlayer < 270) {
      e.telegraphTimer = e.telegraphDuration;
    }
  }
}

function updateCryoEnemyAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  const {
    player,
    obstacles,
    dt,
    distanceToPlayer,
    dirToPlayerX,
    dirToPlayerY,
    angleToPlayer,
    hasLOS,
    callbacks,
    steerAround,
    nextZoneId,
  } = ctx;

  e.strafeTimer -= dt;
  if (e.strafeTimer <= 0) {
    e.strafeDir = -e.strafeDir;
    e.strafeTimer = 1.0 + Math.random() * 0.7;
  }

  if (e.kind === 'prisma') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.aimAngle = angleToPlayer;
      e.angle = e.aimAngle;
      if (e.telegraphTimer <= 0) {
        callbacks.spawnProjectile({
          fromPlayer: false,
          x: e.x + Math.cos(e.aimAngle) * (e.radius + 6),
          y: e.y + Math.sin(e.aimAngle) * (e.radius + 6),
          vx: Math.cos(e.aimAngle) * 265,
          vy: Math.sin(e.aimAngle) * 265,
          radius: 7.5,
          damage: 1,
          color: COLORS.PRISMA,
          bouncesLeft: 0,
          pierceLeft: 0,
          homingStrength: 0,
          life: 1.15,
          maxLife: 1.15,
          trailX: e.x,
          trailY: e.y,
          splitOnExpire: true,
        });
        callbacks.particles.ring(e.x, e.y, COLORS.PRISMA, e.radius + 10, 0.28);
        e.attackCooldown = 1.85 + Math.random() * 0.4;
      }
      return;
    }

    let desX = -dirToPlayerY * e.strafeDir * 0.65;
    let desY = dirToPlayerX * e.strafeDir * 0.65;
    if (distanceToPlayer > 320) {
      desX += dirToPlayerX * 0.75;
      desY += dirToPlayerY * 0.75;
    } else if (distanceToPlayer < 200) {
      desX -= dirToPlayerX * 0.65;
      desY -= dirToPlayerY * 0.65;
    }
    const steered = steerAround(e, desX * e.speed, desY * e.speed, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 6 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 6 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = e.aimAngle;
    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && hasLOS && distanceToPlayer < 520) {
      e.telegraphTimer = e.telegraphDuration;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  if (e.kind === 'glaciar') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.angle = e.aimAngle;
      if (e.telegraphTimer <= 0) {
        if (e.bossPatternStep % 2 === 0 && callbacks.spawnCombatZone) {
          const fx = clampArena(player.x + player.vx * 0.15, 86, WORLD.ROOM_WIDTH);
          const fy = clampArena(player.y + player.vy * 0.15, 86, WORLD.ROOM_HEIGHT);
          callbacks.spawnCombatZone({
            id: nextZoneId(),
            kind: 'frost_zone',
            x: fx,
            y: fy,
            radius: 82,
            timer: 4.6,
            maxTimer: 4.6,
            armDelay: 0.8,
            damage: 0,
            color: COLORS.GLACIAR,
            hitPlayerCooldown: 0,
          });
        } else {
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(e.aimAngle) * (e.radius + 6),
            y: e.y + Math.sin(e.aimAngle) * (e.radius + 6),
            vx: Math.cos(e.aimAngle) * 440,
            vy: Math.sin(e.aimAngle) * 440,
            radius: 5,
            damage: 1,
            color: COLORS.GLACIAR,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.0,
            maxLife: 2.0,
            trailX: e.x,
            trailY: e.y,
          });
        }
        callbacks.particles.ring(e.x, e.y, COLORS.GLACIAR, e.radius + 10, 0.3);
        e.bossPatternStep = (e.bossPatternStep + 1) % 2;
        e.attackCooldown = 2.05 + Math.random() * 0.4;
      }
      return;
    }

    let desX = -dirToPlayerY * e.strafeDir * 0.52;
    let desY = dirToPlayerX * e.strafeDir * 0.52;
    if (distanceToPlayer > 310) {
      desX += dirToPlayerX * 0.72;
      desY += dirToPlayerY * 0.72;
    } else if (distanceToPlayer < 190) {
      desX -= dirToPlayerX * 0.5;
      desY -= dirToPlayerY * 0.5;
    }
    const steered = steerAround(e, desX * e.speed, desY * e.speed, obstacles, dt);
    e.vx += (steered.vx - e.vx) * Math.min(1, 5.2 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 5.2 * dt);
    e.aimAngle = angleToPlayer;
    e.angle = e.aimAngle;
    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0 && hasLOS && distanceToPlayer < 520) {
      e.aimAngle = angleToPlayer;
      e.telegraphTimer = e.telegraphDuration;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  // serafin: floating geometric emitter (clean ring & cross patterns)
  if (e.telegraphTimer > 0) {
    e.telegraphTimer -= dt;
    e.vx *= Math.exp(-8 * dt);
    e.vy *= Math.exp(-8 * dt);
    e.angle += dt * 2.5;
    if (e.telegraphTimer <= 0) {
      if (e.bossPatternStep % 2 === 0) {
        const ringCount = 6;
        const base = e.bossSpiralAngle;
        for (let i = 0; i < ringCount; i++) {
          const ang = base + (i * Math.PI * 2) / ringCount;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 5),
            y: e.y + Math.sin(ang) * (e.radius + 5),
            vx: Math.cos(ang) * 175,
            vy: Math.sin(ang) * 175,
            radius: 5.5,
            damage: 1,
            color: COLORS.SERAFIN,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 3.1,
            maxLife: 3.1,
            trailX: e.x,
            trailY: e.y,
          });
        }
        e.bossSpiralAngle += Math.PI / 6;
      } else {
        const base = angleToPlayer;
        for (let arm = 0; arm < 4; arm++) {
          const ang = base + (arm * Math.PI) / 2;
          for (const spd of [165, 225]) {
            callbacks.spawnProjectile({
              fromPlayer: false,
              x: e.x + Math.cos(ang) * (e.radius + 5),
              y: e.y + Math.sin(ang) * (e.radius + 5),
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              radius: 5,
              damage: 1,
              color: COLORS.CRYO_SERAPH,
              bouncesLeft: 0,
              pierceLeft: 0,
              homingStrength: 0,
              life: 2.8,
              maxLife: 2.8,
              trailX: e.x,
              trailY: e.y,
            });
          }
        }
      }
      callbacks.particles.ring(e.x, e.y, COLORS.SERAFIN, e.radius + 10, 0.32);
      e.bossPatternStep = (e.bossPatternStep + 1) % 2;
      e.attackCooldown = 1.95 + Math.random() * 0.4;
    }
    return;
  }

  let desX = -dirToPlayerY * e.strafeDir * 0.72;
  let desY = dirToPlayerX * e.strafeDir * 0.72;
  if (distanceToPlayer > 300) {
    desX += dirToPlayerX * 0.65;
    desY += dirToPlayerY * 0.65;
  } else if (distanceToPlayer < 185) {
    desX -= dirToPlayerX * 0.6;
    desY -= dirToPlayerY * 0.6;
  }
  const steered = steerAround(e, desX * e.speed, desY * e.speed, obstacles, dt);
  e.vx += (steered.vx - e.vx) * Math.min(1, 5.5 * dt);
  e.vy += (steered.vy - e.vy) * Math.min(1, 5.5 * dt);
  e.aimAngle = angleToPlayer;
  e.angle = e.aimAngle;
  e.attackCooldown -= dt;
  if (e.attackCooldown <= 0 && distanceToPlayer < 520) {
    e.telegraphTimer = e.telegraphDuration;
    callbacks.onSniperTelegraph();
  }
}

function tickNamelessAuxTimers(
  e: EnemyEntity,
  aux: BossRiftPairState,
  player: PlayerEntity,
  phase: number,
  callbacks: EnemyUpdateCallbacks,
  dt: number
): void {
  if (!e.bossClones) e.bossClones = [];
  for (let i = e.bossClones.length - 1; i >= 0; i--) {
    const c = e.bossClones[i];
    c.life -= dt;
    c.hitFlash = Math.max(0, c.hitFlash - dt);
    c.angle += dt * 1.8;
    c.attackCooldown -= dt;
    if (c.attackCooldown <= 0) {
      const aim = Math.atan2(player.y - c.y, player.x - c.x);
      callbacks.spawnProjectile({
        fromPlayer: false,
        x: c.x + Math.cos(aim) * (c.radius + 4),
        y: c.y + Math.sin(aim) * (c.radius + 4),
        vx: Math.cos(aim) * 235,
        vy: Math.sin(aim) * 235,
        radius: 5,
        damage: 1,
        color: COLORS.NAMELESS,
        bouncesLeft: 0,
        pierceLeft: 0,
        homingStrength: 0,
        life: 2.5,
        maxLife: 2.5,
        trailX: c.x,
        trailY: c.y,
      });
      c.attackCooldown = phase >= 3 ? 1.35 : 1.75;
    }
    if (c.life <= 0) {
      e.bossClones.splice(i, 1);
    }
  }

  for (let r = aux.rifts.length - 1; r >= 0; r--) {
    const rift = aux.rifts[r];
    rift.life -= dt;
    if (!rift.armed) {
      rift.armTimer -= dt;
      if (rift.armTimer <= 0) rift.armed = true;
    } else {
      rift.fireTimer -= dt;
      if (rift.fireTimer <= 0) {
        const toPlayer = Math.atan2(player.y - rift.y, player.x - rift.x);
        for (const spread of [-0.26, 0.26]) {
          const ang = toPlayer + spread;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: rift.x,
            y: rift.y,
            vx: Math.cos(ang) * 215,
            vy: Math.sin(ang) * 215,
            radius: 5,
            damage: 1,
            color: '#c084fc',
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.3,
            maxLife: 2.3,
            trailX: rift.x,
            trailY: rift.y,
          });
        }
        rift.fireTimer = 1.45;
      }
    }
    if (rift.life <= 0) {
      aux.rifts.splice(r, 1);
    }
  }
}

export function tickFloorBossTimers(
  e: EnemyEntity,
  player: PlayerEntity,
  callbacks: EnemyUpdateCallbacks,
  dt: number
): void {
  if ((e.bossInvulnTimer ?? 0) > 0) {
    e.bossInvulnTimer = Math.max(0, (e.bossInvulnTimer ?? 0) - dt);
  }
  if (e.bossId === 'nameless') {
    const aux = getBossAuxState(e);
    tickNamelessAuxTimers(e, aux, player, e.bossPhase ?? 1, callbacks, dt);
  } else if (e.bossId === 'cryo_seraph') {
    const aux = getBossAuxState(e);
    if (aux.prismBeamTimer > 0) {
      aux.prismBeamTimer = Math.max(0, aux.prismBeamTimer - dt);
    }
  }
}

function advanceBossPhaseGates(
  e: EnemyEntity,
  bossId: BossId,
  totalSegments: number,
  gateDuration: number,
  callbacks: EnemyUpdateCallbacks,
  dt: number
): boolean {
  if ((e.bossInvulnTimer ?? 0) > 0) {
    e.bossInvulnTimer = Math.max(0, (e.bossInvulnTimer ?? 0) - dt);
  }

  if (
    (e.bossInvulnTimer ?? 0) <= 0 &&
    e.bossGateHpFloor &&
    e.bossGateHpFloor > 0 &&
    e.hp <= e.bossGateHpFloor
  ) {
    const nextGateIndex = (e.bossGateIndex ?? 0) + 1;
    e.bossGateIndex = nextGateIndex;
    e.bossInvulnTimer = gateDuration;

    const totalGates = totalSegments - 1;
    if (nextGateIndex >= totalGates) {
      e.bossGateHpFloor = 0;
    } else {
      e.bossGateHpFloor = Math.round((e.maxHp * (totalGates - nextGateIndex)) / totalSegments);
    }

    const maxPhases = e.bossMaxPhases ?? (bossId === 'ibera_lord' ? 3 : 4);
    const nextPhase = Math.min(maxPhases, 1 + Math.floor(nextGateIndex / 3));
    if (nextPhase > (e.bossPhase ?? 1)) {
      e.bossPhase = nextPhase;
      if (nextPhase >= maxPhases) {
        e.bossEnraged = true;
      }
      if (nextPhase === 2) {
        callbacks.onBossPhaseTwo();
      }
      callbacks.onBossPhaseChange?.(bossId, nextPhase, maxPhases);
      callbacks.particles.burst(e.x, e.y, COLORS.BOSS_ACCENT, 24, 90, 320, 4, 7, 0.28, 0.62, 'diamond');
    }

    callbacks.particles.ring(e.x, e.y, '#38bdf8', e.radius + 16, 0.55);
    if (bossId !== 'ibera_lord' && bossId !== 'crucible' && bossId !== 'cryo_seraph') {
      callbacks.onBossHazardPulse?.(e.x, e.y);
    }
    return true;
  }

  return false;
}

function spawnWaterWave(
  e: EnemyEntity,
  phase: number,
  verticalSweep: boolean,
  ctx: EnemyAIFrameContext
): void {
  const { callbacks, nextZoneId } = ctx;
  const wt = WORLD.WALL_THICKNESS;
  const innerW = WORLD.ROOM_WIDTH - wt * 2;
  const innerH = WORLD.ROOM_HEIGHT - wt * 2;
  const armDelay = 0.78;
  const speedBase = phase >= 3 ? 255 : phase === 2 ? 230 : 205;

  if (verticalSweep) {
    // Tall wave moving horizontally (left -> right or right -> left), safe gaps along Y
    const fromLeft = (e.bossPatternStep % 2) === 0;
    const midY = WORLD.ROOM_HEIGHT * 0.5;
    const offset = ((e.bossPatternStep % 3) - 1) * 42;
    const gap1 = clamp(midY - 125 + offset, wt + 88, WORLD.ROOM_HEIGHT - wt - 88);
    const gap2 = clamp(midY + 125 - offset, wt + 88, WORLD.ROOM_HEIGHT - wt - 88);
    callbacks.spawnCombatZone?.({
      id: nextZoneId(),
      kind: 'water_wave',
      x: fromLeft ? wt + 4 : WORLD.ROOM_WIDTH - wt - 38,
      y: wt,
      w: 34,
      h: innerH,
      radius: 17,
      vx: fromLeft ? speedBase : -speedBase,
      vy: 0,
      orientation: 'vertical',
      gapCenters: [gap1, gap2],
      gapWidth: 118,
      timer: armDelay + 5.2,
      maxTimer: armDelay + 5.2,
      armDelay,
      damage: 1,
      color: COLORS.IBERA_LORD,
      hitPlayerCooldown: 0,
    });
  } else {
    // Wide wave moving vertically (top -> bottom or bottom -> top), safe gaps along X
    const fromTop = (e.bossPatternStep % 2) === 0;
    const midX = WORLD.ROOM_WIDTH * 0.5;
    const offset = ((e.bossPatternStep % 3) - 1) * 60;
    const gap1 = clamp(midX - 185 + offset, wt + 100, WORLD.ROOM_WIDTH - wt - 100);
    const gap2 = clamp(midX + 185 - offset, wt + 100, WORLD.ROOM_WIDTH - wt - 100);
    callbacks.spawnCombatZone?.({
      id: nextZoneId(),
      kind: 'water_wave',
      x: wt,
      y: fromTop ? wt + 4 : WORLD.ROOM_HEIGHT - wt - 38,
      w: innerW,
      h: 34,
      radius: 17,
      vx: 0,
      vy: fromTop ? speedBase * 0.82 : -speedBase * 0.82,
      orientation: 'horizontal',
      gapCenters: [gap1, gap2],
      gapWidth: 122,
      timer: armDelay + 4.4,
      maxTimer: armDelay + 4.4,
      armDelay,
      damage: 1,
      color: COLORS.IBERA_LORD,
      hitPlayerCooldown: 0,
    });
  }
}

function updateIberaLordAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  const { enemies, obstacles, dt, dirToPlayerX, dirToPlayerY, angleToPlayer, callbacks, nextZoneId } = ctx;
  const wt = WORLD.WALL_THICKNESS;
  const phase = e.bossPhase ?? 1;

  const gateTriggered = advanceBossPhaseGates(e, 'ibera_lord', 9, 5.6, callbacks, dt);
  if (gateTriggered) {
    spawnWaterWave(e, e.bossPhase ?? phase, (e.bossGateIndex ?? 0) % 2 === 0, ctx);
  }

  e.angle += dt * (1.2 + phase * 0.55);

  if (e.bossPattern === 'spiral') {
    const centerX = WORLD.ROOM_WIDTH / 2 + Math.cos(e.bossSpiralAngle * 0.6) * 150;
    const centerY = WORLD.ROOM_HEIGHT / 2 + Math.sin(e.bossSpiralAngle * 0.6) * 85;
    e.vx += ((centerX - e.x) * 1.6 - e.vx) * Math.min(1, 3.2 * dt);
    e.vy += ((centerY - e.y) * 1.6 - e.vy) * Math.min(1, 3.2 * dt);
    e.bossSpiralAngle += dt * (1.2 + phase * 0.3);

    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      spawnWaterWave(e, phase, e.bossPatternStep % 2 === 0, ctx);
      callbacks.particles.ring(e.x, e.y, COLORS.IBERA_LORD, e.radius + 14, 0.34);
      e.bossPatternStep++;
      if (e.bossPatternStep >= (phase >= 2 ? 3 : 2)) {
        e.bossPattern = 'charge';
        e.bossPatternStep = 0;
        e.telegraphDuration = phase >= 3 ? 0.62 : 0.78;
        e.telegraphTimer = e.telegraphDuration;
        e.aimAngle = angleToPlayer;
        e.bossChargeDirX = dirToPlayerX;
        e.bossChargeDirY = dirToPlayerY;
        callbacks.onSniperTelegraph();
      } else {
        e.stateTimer = phase >= 3 ? 1.4 : phase === 2 ? 1.65 : 1.9;
      }
    }
    return;
  }

  if (e.bossPattern === 'charge') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      e.vx *= Math.exp(-9 * dt);
      e.vy *= Math.exp(-9 * dt);
      if (e.telegraphTimer > 0.14) {
        e.aimAngle = angleToPlayer;
        e.bossChargeDirX = dirToPlayerX;
        e.bossChargeDirY = dirToPlayerY;
      }
      if (e.telegraphTimer <= 0) {
        e.stateTimer = 0.55;
        const dashSpeed = 520 + phase * 48;
        e.vx = e.bossChargeDirX * dashSpeed;
        e.vy = e.bossChargeDirY * dashSpeed;
        callbacks.particles.ring(e.x, e.y, COLORS.IBERA_LORD, e.radius + 10, 0.32);
      }
      return;
    }

    e.stateTimer -= dt;
    if (Math.random() < dt * 16 && callbacks.spawnCombatZone) {
      callbacks.spawnCombatZone({
        id: nextZoneId(),
        kind: 'electric_trail',
        x: e.x,
        y: e.y,
        radius: 20,
        timer: 1.35,
        maxTimer: 1.35,
        armDelay: 0.16,
        damage: 1,
        color: COLORS.IBERA_LORD,
        hitPlayerCooldown: 0,
      });
    }

    const hitWall =
      e.x - e.radius <= wt + 4 ||
      e.x + e.radius >= WORLD.ROOM_WIDTH - wt - 4 ||
      e.y - e.radius <= wt + 4 ||
      e.y + e.radius >= WORLD.ROOM_HEIGHT - wt - 4;

    if (hitWall || e.stateTimer <= 0) {
      callbacks.particles.ring(e.x, e.y, '#38bdf8', e.radius + 26, 0.36);
      callbacks.onBossChargeImpact(e.x, e.y);
      e.vx *= 0.2;
      e.vy *= 0.2;
      e.bossPatternStep++;

      const maxCharges = phase >= 3 ? 3 : 2;
      if (e.bossPatternStep < maxCharges) {
        e.telegraphDuration = phase >= 3 ? 0.6 : 0.76;
        e.telegraphTimer = e.telegraphDuration;
        e.aimAngle = angleToPlayer;
        e.bossChargeDirX = dirToPlayerX;
        e.bossChargeDirY = dirToPlayerY;
        callbacks.onSniperTelegraph();
      } else {
        e.bossPattern = 'summon';
        e.bossPatternStep = 0;
        e.telegraphDuration = 0.72;
        e.telegraphTimer = 0.72;
      }
    }
    return;
  }

  // bossPattern === 'summon' (limited Chispas)
  e.vx *= Math.exp(-6 * dt);
  e.vy *= Math.exp(-6 * dt);
  if (e.telegraphTimer > 0) {
    e.telegraphTimer -= dt;
    if (e.telegraphTimer <= 0) {
      let activeChispas = 0;
      for (let k = 0; k < enemies.length; k++) {
        if (!enemies[k].dying && enemies[k].kind === 'chispa') {
          activeChispas++;
        }
      }
      const maxAllowed = phase >= 2 ? 3 : 2;
      const toSpawn = Math.max(0, Math.min(2, maxAllowed - activeChispas));
      for (let s = 0; s < toSpawn; s++) {
        const side = s === 0 ? -1 : 1;
        const spot = ctx.findMinionSpot(e.x + side * 95, e.y + 40, 18, obstacles);
        callbacks.spawnMinion('chispa', spot.x, spot.y);
        callbacks.particles.ring(spot.x, spot.y, COLORS.CHISPA, 16, 0.35);
      }
      spawnWaterWave(e, phase, phase >= 2, ctx);
      callbacks.particles.ring(e.x, e.y, COLORS.IBERA_LORD, e.radius + 14, 0.34);
      e.bossPattern = 'spiral';
      e.bossPatternStep = 0;
      e.stateTimer = 1.7;
    }
  } else {
    e.bossPattern = 'spiral';
    e.stateTimer = 1.7;
  }
}

function spawnVoidShrinkRing(phase: number, ctx: EnemyAIFrameContext): void {
  if (!ctx.callbacks.spawnCombatZone) return;
  ctx.callbacks.clearCombatZonesByKind?.('void_shrink');
  const wt = WORLD.WALL_THICKNESS;
  const band = phase >= 4 ? 124 : phase === 3 ? 96 : 66;
  const innerW = WORLD.ROOM_WIDTH - wt * 2;
  const innerH = WORLD.ROOM_HEIGHT - wt * 2;
  const duration = 12.5;
  const armDelay = 1.15;

  const strips = [
    { x: wt, y: wt, w: innerW, h: band },
    { x: wt, y: WORLD.ROOM_HEIGHT - wt - band, w: innerW, h: band },
    { x: wt, y: wt + band, w: band, h: innerH - band * 2 },
    { x: WORLD.ROOM_WIDTH - wt - band, y: wt + band, w: band, h: innerH - band * 2 },
  ];

  for (let i = 0; i < strips.length; i++) {
    const s = strips[i];
    ctx.callbacks.spawnCombatZone({
      id: ctx.nextZoneId(),
      kind: 'void_shrink',
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      radius: band,
      timer: duration,
      maxTimer: duration,
      armDelay,
      damage: 1,
      color: COLORS.NAMELESS,
      hitPlayerCooldown: 0,
    });
  }
}

function updateNamelessAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  const { player, obstacles, dt, callbacks, nextZoneId } = ctx;
  const phase = e.bossPhase ?? 1;
  const aux = getBossAuxState(e);

  const gateTriggered = advanceBossPhaseGates(e, 'nameless', 12, 6.8, callbacks, dt);
  const currentPhase = e.bossPhase ?? phase;
  if (gateTriggered && currentPhase !== aux.pendingShrinkPhase) {
    aux.pendingShrinkPhase = currentPhase;
    if (currentPhase >= 2) {
      spawnVoidShrinkRing(currentPhase, ctx);
    }
  }

  e.angle += dt * (1.4 + currentPhase * 0.45);

  tickNamelessAuxTimers(e, aux, player, currentPhase, callbacks, dt);

  if (e.bossPattern === 'spiral') {
    const cx = WORLD.ROOM_WIDTH / 2 + Math.cos(e.bossSpiralAngle * 0.5) * 145;
    const cy = WORLD.ROOM_HEIGHT / 2 + Math.sin(e.bossSpiralAngle * 0.5) * 80;
    e.vx += ((cx - e.x) * 1.5 - e.vx) * Math.min(1, 3 * dt);
    e.vy += ((cy - e.y) * 1.5 - e.vy) * Math.min(1, 3 * dt);
    e.bossSpiralAngle += dt * (1.7 + currentPhase * 0.35);

    e.attackCooldown -= dt;
    if (e.attackCooldown <= 0) {
      const arms = currentPhase >= 3 ? 6 : currentPhase === 2 ? 5 : 4;
      const spd = 215 + currentPhase * 14;
      for (let arm = 0; arm < arms; arm++) {
        const ang = e.bossSpiralAngle + (arm * Math.PI * 2) / arms;
        callbacks.spawnProjectile({
          fromPlayer: false,
          x: e.x + Math.cos(ang) * (e.radius + 6),
          y: e.y + Math.sin(ang) * (e.radius + 6),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 5.5,
          damage: 1,
          color: COLORS.NAMELESS,
          bouncesLeft: 0,
          pierceLeft: 0,
          homingStrength: 0,
          life: 3.1,
          maxLife: 3.1,
          trailX: e.x,
          trailY: e.y,
        });
      }
      e.attackCooldown = currentPhase >= 4 ? 0.3 : 0.38;
    }

    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      e.bossPattern = 'fan_sweep';
      e.bossPatternStep = 0;
      e.telegraphDuration = 0.68;
      e.telegraphTimer = 0.68;
      // Open a pair of portals and lock one as teleport destination
      aux.rifts = [];
      for (const side of [-1, 1]) {
        const spot = ctx.findMinionSpot(
          WORLD.ROOM_WIDTH * 0.5 + side * 220,
          WORLD.ROOM_HEIGHT * 0.5 - side * 95,
          e.radius + 4,
          obstacles
        );
        aux.rifts.push({ x: spot.x, y: spot.y, fireTimer: 0.9, life: 5.4, armed: false, armTimer: 0.72 });
        callbacks.spawnCombatZone?.({
          id: nextZoneId(),
          kind: 'boss_portal_rift',
          x: spot.x,
          y: spot.y,
          radius: 28,
          timer: 5.4,
          maxTimer: 5.4,
          armDelay: 0.72,
          damage: 0,
          color: COLORS.NAMELESS,
          hitPlayerCooldown: 0,
        });
      }
      if (aux.rifts.length > 0) {
        e.telegraphTargetX = aux.rifts[0].x;
        e.telegraphTargetY = aux.rifts[0].y;
      }
      callbacks.onSniperTelegraph();
    }
    return;
  }

  if (e.bossPattern === 'fan_sweep') {
    e.vx *= Math.exp(-8 * dt);
    e.vy *= Math.exp(-8 * dt);
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        if (e.telegraphTargetX !== undefined && e.telegraphTargetY !== undefined) {
          callbacks.particles.burst(e.x, e.y, COLORS.NAMELESS, 14, 70, 220, 3, 6, 0.2, 0.4, 'diamond');
          e.x = e.telegraphTargetX;
          e.y = e.telegraphTargetY;
          e.telegraphTargetX = undefined;
          e.telegraphTargetY = undefined;
          callbacks.particles.ring(e.x, e.y, COLORS.NAMELESS, e.radius + 14, 0.4);
        }
        const fanCount = currentPhase >= 3 ? 9 : 7;
        const mid = (fanCount - 1) * 0.5;
        const baseAim = Math.atan2(player.y - e.y, player.x - e.x);
        for (let f = 0; f < fanCount; f++) {
          const ang = baseAim + (f - mid) * 0.16;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 6),
            y: e.y + Math.sin(ang) * (e.radius + 6),
            vx: Math.cos(ang) * 265,
            vy: Math.sin(ang) * 265,
            radius: 5.5,
            damage: 1,
            color: '#f472b6',
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 2.7,
            maxLife: 2.7,
            trailX: e.x,
            trailY: e.y,
          });
        }
        e.bossPatternStep++;
        if (e.bossPatternStep < 2 && aux.rifts.length > 1) {
          e.telegraphDuration = 0.62;
          e.telegraphTimer = 0.62;
          e.telegraphTargetX = aux.rifts[1].x;
          e.telegraphTargetY = aux.rifts[1].y;
          callbacks.onSniperTelegraph();
        } else {
          e.bossPattern = 'summon';
          e.bossPatternStep = 0;
          e.telegraphDuration = 0.65;
          e.telegraphTimer = 0.65;
        }
      }
      return;
    }
    e.bossPattern = 'summon';
    e.telegraphTimer = 0.65;
    return;
  }

  // bossPattern === 'summon' (False clones + optional void shrink reinforcement)
  e.vx *= Math.exp(-7 * dt);
  e.vy *= Math.exp(-7 * dt);
  if (e.telegraphTimer > 0) {
    e.telegraphTimer -= dt;
    if (e.telegraphTimer <= 0) {
      if (!e.bossClones) e.bossClones = [];
      const targetClones = currentPhase >= 4 ? 3 : currentPhase >= 3 ? 2 : 1;
      while (e.bossClones.length < targetClones) {
        const idx = e.bossClones.length + 1;
        const ang = (idx / (targetClones + 1)) * Math.PI * 2 + e.angle;
        const spot = ctx.findMinionSpot(
          WORLD.ROOM_WIDTH * 0.5 + Math.cos(ang) * 190,
          WORLD.ROOM_HEIGHT * 0.5 + Math.sin(ang) * 125,
          36,
          obstacles
        );
        e.bossClones.push({
          id: e.id * 100 + idx + e.bossPatternStep,
          x: spot.x,
          y: spot.y,
          radius: 34,
          hp: 95 + currentPhase * 15,
          maxHp: 95 + currentPhase * 15,
          angle: ang,
          attackCooldown: 1.15 + idx * 0.25,
          life: 9.5,
          hitFlash: 0,
        });
        callbacks.particles.ring(spot.x, spot.y, COLORS.NAMELESS, 24, 0.42);
      }

      if (currentPhase >= 2 && dist(player.x, player.y, WORLD.ROOM_WIDTH * 0.5, WORLD.ROOM_HEIGHT * 0.5) < 380) {
        spawnVoidShrinkRing(currentPhase, ctx);
      }

      e.bossPattern = 'spiral';
      e.bossPatternStep = 0;
      e.stateTimer = 2.6;
      e.attackCooldown = 0.4;
    }
  } else {
    e.bossPattern = 'spiral';
    e.stateTimer = 2.4;
  }
}

function spawnCrucibleMagmaLanes(
  phase: number,
  vertical: boolean,
  ctx: EnemyAIFrameContext
): void {
  const { callbacks, nextZoneId } = ctx;
  const wt = WORLD.WALL_THICKNESS;
  const laneCount = phase >= 3 ? 3 : 2;
  const armDelay = 1.05;
  const duration = 3.65;

  if (vertical) {
    const laneW = laneCount === 3 ? 88 : 96;
    const xCoords = laneCount === 3 ? [180, 496, 812] : [220, 764];
    for (let i = 0; i < xCoords.length; i++) {
      callbacks.spawnCombatZone?.({
        id: nextZoneId(),
        kind: 'magma_lane',
        x: xCoords[i],
        y: wt,
        w: laneW,
        h: WORLD.ROOM_HEIGHT - wt * 2,
        radius: laneW * 0.5,
        orientation: 'vertical',
        timer: duration,
        maxTimer: duration,
        armDelay,
        damage: 1,
        color: COLORS.FORJADOR,
        hitPlayerCooldown: 0,
      });
    }
  } else {
    const laneH = laneCount === 3 ? 72 : 84;
    const yCoords = laneCount === 3 ? [92, 294, 496] : [135, 441];
    for (let i = 0; i < yCoords.length; i++) {
      callbacks.spawnCombatZone?.({
        id: nextZoneId(),
        kind: 'magma_lane',
        x: wt,
        y: yCoords[i],
        w: WORLD.ROOM_WIDTH - wt * 2,
        h: laneH,
        radius: laneH * 0.5,
        orientation: 'horizontal',
        timer: duration,
        maxTimer: duration,
        armDelay,
        damage: 1,
        color: COLORS.FORJADOR,
        hitPlayerCooldown: 0,
      });
    }
  }
}

function updateCrucibleAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  const { enemies, obstacles, dt, dirToPlayerX, dirToPlayerY, angleToPlayer, callbacks, nextZoneId } = ctx;
  const gateTriggered = advanceBossPhaseGates(e, 'crucible', 12, 5.8, callbacks, dt);
  if (gateTriggered) {
    e.telegraphTimer = 0;
    e.bossPatternStep = 0;
    e.attackCooldown = 0.45;
    callbacks.clearCombatZonesByKind?.('magma_lane');
    callbacks.clearCombatZonesByKind?.('seismic_ring');
  }

  const currentPhase = e.bossPhase ?? 1;
  e.aimAngle = angleToPlayer;
  e.angle = angleToPlayer;

  if (e.attackCooldown > 0) {
    e.attackCooldown -= dt;
  }

  // Slow inexorable repositioning toward mid-arena or player
  if (e.telegraphTimer <= 0) {
    const moveFactor = e.bossPattern === 'spiral' ? 0.52 : 0.72;
    const steered = ctx.steerAround(
      e,
      dirToPlayerX * e.speed * moveFactor,
      dirToPlayerY * e.speed * moveFactor,
      obstacles,
      dt
    );
    e.vx += (steered.vx - e.vx) * Math.min(1, 4.2 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 4.2 * dt);
  } else {
    e.vx *= Math.exp(-8 * dt);
    e.vy *= Math.exp(-8 * dt);
  }

  // 1) Martillazo sísmico: expanding shockwave ring with clear dash window
  if (e.bossPattern === 'charge') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        callbacks.onBossChargeImpact(e.x, e.y);
        callbacks.spawnCombatZone?.({
          id: nextZoneId(),
          kind: 'seismic_ring',
          x: e.x,
          y: e.y,
          radius: 44,
          w: currentPhase >= 3 ? 430 : 350,
          h: 38,
          timer: 2.35,
          maxTimer: 2.35,
          armDelay: 0.35,
          damage: 1,
          color: COLORS.CRUCIBLE,
          hitPlayerCooldown: 0,
        });
        callbacks.particles.burst(e.x, e.y, COLORS.BRASA, 20, 80, 260, 3, 6.5, 0.2, 0.5, 'diamond');
        e.bossPattern = 'fan_sweep';
        e.bossPatternStep = (e.bossPatternStep + 1) % 2;
        e.attackCooldown = 1.05;
      }
      return;
    }
    if (e.attackCooldown <= 0) {
      e.telegraphDuration = 0.85;
      e.telegraphTimer = 0.85;
      e.telegraphTargetX = e.x;
      e.telegraphTargetY = e.y;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  // 2) Franjas de magma: 2-3 parallel molten corridors leaving generous safe walkways
  if (e.bossPattern === 'fan_sweep') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const vertical = Math.round(e.bossSpiralAngle) % 2 === 1;
        e.bossSpiralAngle = (Math.round(e.bossSpiralAngle) + 1) % 2;
        spawnCrucibleMagmaLanes(currentPhase, vertical, ctx);
        callbacks.particles.ring(e.x, e.y, COLORS.FORJADOR, e.radius + 18, 0.45);
        e.bossPattern = 'spiral';
        e.bossPatternStep = 0;
        e.attackCooldown = 1.15;
      }
      return;
    }
    if (e.attackCooldown <= 0) {
      e.telegraphDuration = 0.72;
      e.telegraphTimer = 0.72;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  // 3) Ondas radiales de escoria controladas: spaced slow molten orbs
  if (e.bossPattern === 'spiral') {
    if (e.attackCooldown <= 0) {
      const count = currentPhase >= 3 ? 8 : 6;
      const spd = 185 + currentPhase * 6;
      const stepOffset = e.bossPatternStep * (Math.PI / count);
      for (let i = 0; i < count; i++) {
        const ang = stepOffset + (i * Math.PI * 2) / count;
        callbacks.spawnProjectile({
          fromPlayer: false,
          x: e.x + Math.cos(ang) * (e.radius + 6),
          y: e.y + Math.sin(ang) * (e.radius + 6),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 6,
          damage: 1,
          color: COLORS.PIROCLASTO,
          bouncesLeft: 0,
          pierceLeft: 0,
          homingStrength: 0,
          life: 3.2,
          maxLife: 3.2,
          trailX: e.x,
          trailY: e.y,
        });
      }
      callbacks.particles.ring(e.x, e.y, COLORS.CRUCIBLE, e.radius + 10, 0.36);
      e.bossPatternStep++;
      if (e.bossPatternStep >= 2) {
        e.bossPattern = currentPhase >= 2 ? 'summon' : 'charge';
        e.bossPatternStep = 0;
        e.attackCooldown = 0.95;
      } else {
        e.attackCooldown = 1.25;
      }
    }
    return;
  }

  // 4) Invocación puntual de brasa con tope estricto (1 en P1-P2, 2 en P3-P4)
  if (e.bossPattern === 'summon') {
    const aliveBrasas = enemies.filter((en) => !en.dying && en.kind === 'brasa').length;
    const cap = currentPhase >= 3 ? 2 : 1;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const toSpawn = Math.max(0, cap - aliveBrasas);
        for (let i = 0; i < toSpawn; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const spot = ctx.findMinionSpot(
            e.x + side * 110,
            e.y + 44,
            18,
            obstacles
          );
          callbacks.spawnMinion('brasa', spot.x, spot.y);
          callbacks.particles.ring(spot.x, spot.y, COLORS.BRASA, 22, 0.4);
        }
        e.bossPattern = 'charge';
        e.attackCooldown = 1.05;
      }
      return;
    }
    if (aliveBrasas >= cap) {
      e.bossPattern = 'charge';
      e.attackCooldown = 0.55;
      return;
    }
    if (e.attackCooldown <= 0) {
      e.telegraphDuration = 0.7;
      e.telegraphTimer = 0.7;
      callbacks.onSniperTelegraph();
    }
  }
}

function updateCryoSeraphAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  const { enemies, player, obstacles, dt, dirToPlayerX, dirToPlayerY, angleToPlayer, callbacks, nextZoneId } = ctx;
  const aux = getBossAuxState(e);
  if (aux.prismBeamTimer > 0) {
    aux.prismBeamTimer = Math.max(0, aux.prismBeamTimer - dt);
  }
  const gateTriggered = advanceBossPhaseGates(e, 'cryo_seraph', 15, 5.2, callbacks, dt);
  if (gateTriggered) {
    e.telegraphTimer = 0;
    e.bossPatternStep = 0;
    e.attackCooldown = 0.45;
    aux.prismBeamTimer = 0;
    callbacks.clearCombatZonesByKind?.('prism_beam');
    callbacks.clearCombatZonesByKind?.('star_fall');
    callbacks.clearCombatZonesByKind?.('frost_zone');
  }

  const currentPhase = e.bossPhase ?? 1;
  e.aimAngle = angleToPlayer;
  e.angle = angleToPlayer;

  if (e.attackCooldown > 0) {
    e.attackCooldown -= dt;
  }

  // Keep Cryo-Seraph anchored at beam origin while rotating prism beams are active
  const cx = WORLD.ROOM_WIDTH * 0.5;
  const cy = WORLD.ROOM_HEIGHT * 0.5;
  if (aux.prismBeamTimer > 0) {
    e.vx = 0;
    e.vy = 0;
  } else if (e.bossPattern === 'fan_sweep') {
    const dxC = cx - e.x;
    const dyC = cy - e.y;
    const distC = Math.hypot(dxC, dyC) || 1;
    if (distC > 14 && e.telegraphTimer <= 0) {
      e.vx += ((dxC / distC) * e.speed * 1.1 - e.vx) * Math.min(1, 5 * dt);
      e.vy += ((dyC / distC) * e.speed * 1.1 - e.vy) * Math.min(1, 5 * dt);
    } else {
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
    }
  } else if (e.telegraphTimer <= 0) {
    const steered = ctx.steerAround(
      e,
      dirToPlayerX * e.speed * 0.45,
      dirToPlayerY * e.speed * 0.45,
      obstacles,
      dt
    );
    e.vx += (steered.vx - e.vx) * Math.min(1, 4.0 * dt);
    e.vy += (steered.vy - e.vy) * Math.min(1, 4.0 * dt);
  } else {
    e.vx *= Math.exp(-8 * dt);
    e.vy *= Math.exp(-8 * dt);
  }

  // 1) Rosas estelares: symmetric slow geometric petal pairs with wide dodging lanes
  if (e.bossPattern === 'spiral') {
    if (e.attackCooldown <= 0) {
      const petals = currentPhase >= 3 ? 8 : 6;
      const spd = 165 + currentPhase * 4;
      const rot = e.bossSpiralAngle;
      for (let i = 0; i < petals; i++) {
        const base = rot + (i * Math.PI * 2) / petals;
        for (const offset of [-0.09, 0.09]) {
          const ang = base + offset;
          callbacks.spawnProjectile({
            fromPlayer: false,
            x: e.x + Math.cos(ang) * (e.radius + 6),
            y: e.y + Math.sin(ang) * (e.radius + 6),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 5.5,
            damage: 1,
            color: i % 2 === 0 ? COLORS.PRISMA : COLORS.SERAFIN,
            bouncesLeft: 0,
            pierceLeft: 0,
            homingStrength: 0,
            life: 3.4,
            maxLife: 3.4,
            trailX: e.x,
            trailY: e.y,
          });
        }
      }
      e.bossSpiralAngle += Math.PI / (petals * 2);
      callbacks.particles.ring(e.x, e.y, COLORS.CRYO_SERAPH, e.radius + 12, 0.36);
      e.bossPatternStep++;
      if (e.bossPatternStep >= 2) {
        e.bossPattern = 'fan_sweep';
        e.bossPatternStep = 0;
        e.attackCooldown = 0.85;
      } else {
        e.attackCooldown = 1.05;
      }
    }
    return;
  }

  // 2) Rayos prismáticos giratorios: 2-4 telegraphed rotating beams
  if (e.bossPattern === 'fan_sweep') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        callbacks.clearCombatZonesByKind?.('prism_beam');
        const beamCount = currentPhase >= 5 ? 4 : currentPhase >= 3 ? 3 : 2;
        const rotDir = Math.round(e.bossSpiralAngle * 10) % 2 === 0 ? 1 : -1;
        const angVel = rotDir * (0.44 + Math.min(0.14, (currentPhase - 1) * 0.03));
        const startBase = e.aimAngle;
        for (let b = 0; b < beamCount; b++) {
          callbacks.spawnCombatZone?.({
            id: nextZoneId(),
            kind: 'prism_beam',
            x: e.x,
            y: e.y,
            vx: startBase + (b * Math.PI * 2) / beamCount,
            vy: angVel,
            w: 540,
            h: 10,
            radius: 540,
            timer: 3.7,
            maxTimer: 3.7,
            armDelay: 0.9,
            damage: 1,
            color: COLORS.PRISMA,
            hitPlayerCooldown: 0,
          });
        }
        aux.prismBeamTimer = 3.7;
        e.vx = 0;
        e.vy = 0;
        callbacks.particles.ring(e.x, e.y, COLORS.SERAFIN, e.radius + 16, 0.44);
        e.bossPattern = 'charge';
        e.bossPatternStep = 0;
        e.attackCooldown = 1.15;
      }
      return;
    }
    if (e.attackCooldown <= 0) {
      e.telegraphDuration = 0.72;
      e.telegraphTimer = 0.72;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  // 3) Lluvia estelar / escarcha: safe-gap telegraphed impact circles + optional frost zone
  if (e.bossPattern === 'charge') {
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        const count = currentPhase >= 3 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const ang = e.bossSpiralAngle + (i * Math.PI * 2) / count;
          const rDist = i === 0 ? 0 : 195;
          const tx = clampArena(
            i === 0 ? player.x + player.vx * 0.12 : cx + Math.cos(ang) * rDist,
            82,
            WORLD.ROOM_WIDTH
          );
          const ty = clampArena(
            i === 0 ? player.y + player.vy * 0.12 : cy + Math.sin(ang) * rDist,
            82,
            WORLD.ROOM_HEIGHT
          );
          callbacks.spawnCombatZone?.({
            id: nextZoneId(),
            kind: 'star_fall',
            x: tx,
            y: ty,
            radius: 62,
            timer: 1.25,
            maxTimer: 1.25,
            armDelay: 0.95,
            damage: 1,
            color: COLORS.SERAFIN,
            hitPlayerCooldown: 0,
          });
        }
        if (currentPhase >= 3) {
          callbacks.spawnCombatZone?.({
            id: nextZoneId(),
            kind: 'frost_zone',
            x: clampArena(player.x, 90, WORLD.ROOM_WIDTH),
            y: clampArena(player.y, 90, WORLD.ROOM_HEIGHT),
            radius: 78,
            timer: 4.2,
            maxTimer: 4.2,
            armDelay: 0.85,
            damage: 0,
            color: COLORS.GLACIAR,
            hitPlayerCooldown: 0,
          });
        }
        callbacks.onBossChargeImpact(e.x, e.y);
        e.bossPattern = currentPhase >= 2 ? 'summon' : 'spiral';
        e.bossPatternStep = 0;
        e.attackCooldown = 0.95;
      }
      return;
    }
    if (e.attackCooldown <= 0) {
      e.telegraphDuration = 0.72;
      e.telegraphTimer = 0.72;
      callbacks.onSniperTelegraph();
    }
    return;
  }

  // 4) Invocación puntual de prisma/serafin con tope estricto (máx. 2 simultáneos)
  if (e.bossPattern === 'summon') {
    const alive = enemies.filter(
      (en) => !en.dying && (en.kind === 'prisma' || en.kind === 'serafin')
    ).length;
    const cap = 2;
    if (e.telegraphTimer > 0) {
      e.telegraphTimer -= dt;
      if (e.telegraphTimer <= 0) {
        if (alive < cap) {
          const kind = alive % 2 === 0 ? 'prisma' : 'serafin';
          const spot = ctx.findMinionSpot(e.x + (alive === 0 ? -120 : 120), e.y + 52, 22, obstacles);
          callbacks.spawnMinion(kind, spot.x, spot.y);
          callbacks.particles.ring(spot.x, spot.y, COLORS.PRISMA, 24, 0.42);
        }
        e.bossPattern = 'spiral';
        e.attackCooldown = 0.95;
      }
      return;
    }
    if (alive >= cap) {
      e.bossPattern = 'spiral';
      e.attackCooldown = 0.45;
      return;
    }
    if (e.attackCooldown <= 0) {
      e.telegraphDuration = 0.68;
      e.telegraphTimer = 0.68;
      callbacks.onSniperTelegraph();
    }
  }
}

export function updateFloorBossAI(e: EnemyEntity, ctx: EnemyAIFrameContext): void {
  if (e.bossId === 'ibera_lord') {
    updateIberaLordAI(e, ctx);
    return;
  }
  if (e.bossId === 'nameless') {
    updateNamelessAI(e, ctx);
    return;
  }
  if (e.bossId === 'crucible') {
    updateCrucibleAI(e, ctx);
    return;
  }
  if (e.bossId === 'cryo_seraph') {
    updateCryoSeraphAI(e, ctx);
  }
}
