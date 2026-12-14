import { Direction, Obstacle, Rect, Vec2, WORLD } from './types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** O(1) removal for unordered arrays to avoid splice shifting overhead. */
export function swapRemove<T>(items: T[], index: number): void {
  const last = items.length - 1;
  if (index !== last) {
    items[index] = items[last];
  }
  items.pop();
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function steerVelocityToward(
  vx: number,
  vy: number,
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
  maxTurnRate: number,
  dt: number
): Vec2 {
  const speed = Math.hypot(vx, vy);
  if (speed <= 0.0001 || maxTurnRate <= 0) {
    return { x: vx, y: vy };
  }
  const currentAngle = Math.atan2(vy, vx);
  const desiredAngle = Math.atan2(targetY - fromY, targetX - fromX);
  const diff = normalizeAngle(desiredAngle - currentAngle);
  const maxStep = maxTurnRate * dt;
  const applied = clamp(diff, -maxStep, maxStep);
  const nextAngle = currentAngle + applied;
  return {
    x: Math.cos(nextAngle) * speed,
    y: Math.sin(nextAngle) * speed,
  };
}

export interface CircleRectHit {
  collided: boolean;
  pushX: number;
  pushY: number;
  normalX: number;
  normalY: number;
}

export function resolveCircleRect(
  cx: number,
  cy: number,
  radius: number,
  rect: Rect
): CircleRectHit {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const dSq = dx * dx + dy * dy;

  if (dSq >= radius * radius) {
    return { collided: false, pushX: 0, pushY: 0, normalX: 0, normalY: 0 };
  }

  if (dSq > 0.00001) {
    const d = Math.sqrt(dSq);
    const nx = dx / d;
    const ny = dy / d;
    const overlap = radius - d;
    return {
      collided: true,
      pushX: nx * overlap,
      pushY: ny * overlap,
      normalX: nx,
      normalY: ny,
    };
  }

  // Circle center is inside the rectangle; push out along shallowest axis
  const leftPen = cx - rect.x;
  const rightPen = rect.x + rect.w - cx;
  const topPen = cy - rect.y;
  const bottomPen = rect.y + rect.h - cy;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) {
    return { collided: true, pushX: -(leftPen + radius), pushY: 0, normalX: -1, normalY: 0 };
  }
  if (minPen === rightPen) {
    return { collided: true, pushX: rightPen + radius, pushY: 0, normalX: 1, normalY: 0 };
  }
  if (minPen === topPen) {
    return { collided: true, pushX: 0, pushY: -(topPen + radius), normalX: 0, normalY: -1 };
  }
  return { collided: true, pushX: 0, pushY: bottomPen + radius, normalX: 0, normalY: 1 };
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect
): boolean {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

export function rectIntersectsRect(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export interface SweepCircleRectHit {
  collided: boolean;
  t: number;
  x: number;
  y: number;
  normalX: number;
  normalY: number;
}

/**
 * Continuous swept circle-vs-AABB collision test along segment (x1, y1) -> (x2, y2).
 * Prevents high-speed projectiles from tunneling through thin crates or pillar corners.
 */
export function sweepCircleRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  radius: number,
  rect: Rect
): SweepCircleRectHit {
  const startHit = resolveCircleRect(x1, y1, radius, rect);
  if (startHit.collided) {
    return {
      collided: true,
      t: 0,
      x: x1 + startHit.pushX,
      y: y1 + startHit.pushY,
      normalX: startHit.normalX,
      normalY: startHit.normalY,
    };
  }

  const minX = rect.x - radius;
  const maxX = rect.x + rect.w + radius;
  const minY = rect.y - radius;
  const maxY = rect.y + rect.h + radius;
  const dx = x2 - x1;
  const dy = y2 - y1;

  let tMin = 0;
  let tMax = 1;
  let nx = 0;
  let ny = 0;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) {
      return { collided: false, t: 1, x: x2, y: y2, normalX: 0, normalY: 0 };
    }
  } else {
    const invDx = 1 / dx;
    let t1 = (minX - x1) * invDx;
    let t2 = (maxX - x1) * invDx;
    let s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = s;
      ny = 0;
    }
    if (t2 < tMax) {
      tMax = t2;
    }
    if (tMin > tMax) {
      return { collided: false, t: 1, x: x2, y: y2, normalX: 0, normalY: 0 };
    }
  }

  if (Math.abs(dy) < 1e-8) {
    if (y1 < minY || y1 > maxY) {
      return { collided: false, t: 1, x: x2, y: y2, normalX: 0, normalY: 0 };
    }
  } else {
    const invDy = 1 / dy;
    let t1 = (minY - y1) * invDy;
    let t2 = (maxY - y1) * invDy;
    let s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = 0;
      ny = s;
    }
    if (t2 < tMax) {
      tMax = t2;
    }
    if (tMin > tMax) {
      return { collided: false, t: 1, x: x2, y: y2, normalX: 0, normalY: 0 };
    }
  }

  // If the segment started inside the expanded AABB corner dead-zone, test the endpoint
  if (nx === 0 && ny === 0) {
    const endHit = resolveCircleRect(x2, y2, radius, rect);
    if (!endHit.collided) {
      return { collided: false, t: 1, x: x2, y: y2, normalX: 0, normalY: 0 };
    }
    return {
      collided: true,
      t: 1,
      x: x2 + endHit.pushX,
      y: y2 + endHit.pushY,
      normalX: endHit.normalX,
      normalY: endHit.normalY,
    };
  }

  const hx = x1 + dx * tMin;
  const hy = y1 + dy * tMin;

  // Verify rounded rectangle corners so grazing past a corner doesn't false-trigger
  const outsideX = hx < rect.x || hx > rect.x + rect.w;
  const outsideY = hy < rect.y || hy > rect.y + rect.h;
  if (outsideX && outsideY) {
    const cornerX = hx < rect.x ? rect.x : rect.x + rect.w;
    const cornerY = hy < rect.y ? rect.y : rect.y + rect.h;
    if (distancePointToSegment(cornerX, cornerY, x1, y1, x2, y2) > radius) {
      return { collided: false, t: 1, x: x2, y: y2, normalX: 0, normalY: 0 };
    }
    const cd = Math.hypot(hx - cornerX, hy - cornerY) || 1;
    nx = (hx - cornerX) / cd;
    ny = (hy - cornerY) / cd;
  }

  return {
    collided: true,
    t: tMin,
    x: hx,
    y: hy,
    normalX: nx,
    normalY: ny,
  };
}

export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  return distancePointToSegment(cx, cy, x1, y1, x2, y2) <= radius;
}

export interface SlideResolutionResult {
  x: number;
  y: number;
  vx: number;
  vy: number;
  collided: boolean;
}

/**
 * Smooth multi-pass circle vs obstacle + wall resolution with tangential velocity sliding
 * and gentle corner-nudging so the player glides cleanly past pillar edges and doorways.
 */
export function resolveEntitySlidingCollisions(
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  obstacles: Rect[],
  doors: Record<Direction, boolean>,
  doorsLocked: boolean
): SlideResolutionResult {
  let px = x;
  let py = y;
  let nvx = vx;
  let nvy = vy;
  let collided = false;
  const wt = WORLD.WALL_THICKNESS;

  // 3 passes handle tight corners and wall-adjacent obstacles without leaving overlaps
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const rect = obstacles[i];
      const hit = resolveCircleRect(px, py, radius, rect);
      if (!hit.collided) continue;
      collided = true;

      let pushX = hit.pushX;
      let pushY = hit.pushY;

      // Avoid pushing into outer room walls when pinched between a wall and an obstacle
      const atLeftWall = px - radius <= wt + 0.5 && pushX < 0;
      const atRightWall = px + radius >= WORLD.ROOM_WIDTH - wt - 0.5 && pushX > 0;
      const atTopWall = py - radius <= wt + 0.5 && pushY < 0;
      const atBottomWall = py + radius >= WORLD.ROOM_HEIGHT - wt - 0.5 && pushY > 0;

      if (atLeftWall || atRightWall) {
        const upClear = py - (rect.y - radius);
        const downClear = rect.y + rect.h + radius - py;
        pushX = 0;
        if (Math.abs(pushY) < 0.01) {
          pushY =
            upClear <= downClear && rect.y - radius - 0.05 >= wt
              ? -(upClear + 0.05)
              : downClear + 0.05;
        }
      }
      if (atTopWall || atBottomWall) {
        const leftClear = px - (rect.x - radius);
        const rightClear = rect.x + rect.w + radius - px;
        pushY = 0;
        if (Math.abs(pushX) < 0.01) {
          pushX =
            leftClear <= rightClear && rect.x - radius - 0.05 >= wt
              ? -(leftClear + 0.05)
              : rightClear + 0.05;
        }
      }

      px += pushX;
      py += pushY;

      const vn = nvx * hit.normalX + nvy * hit.normalY;
      if (vn < 0) {
        nvx -= vn * hit.normalX;
        nvy -= vn * hit.normalY;
      }

      // Corner nudge only when actively moving tangentially past a corner
      const isCornerNormal =
        Math.abs(hit.normalX) > 0.2 && Math.abs(hit.normalY) > 0.2;
      if (isCornerNormal) {
        const tx = -hit.normalY;
        const ty = hit.normalX;
        const vt = vx * tx + vy * ty;
        if (Math.abs(vt) > 1) {
          const sign = vt > 0 ? 1 : -1;
          px += tx * sign * 0.65;
          py += ty * sign * 0.65;
        }
      }
    }

    const clamped = clampEntityToRoom(px, py, radius, doors, doorsLocked);
    if (clamped.x !== px) {
      collided = true;
      if (!doorsLocked) {
        const cy = WORLD.ROOM_HEIGHT / 2;
        const nearEast = doors.east && px > WORLD.ROOM_WIDTH / 2;
        const nearWest = doors.west && px < WORLD.ROOM_WIDTH / 2;
        if ((nearEast || nearWest) && Math.abs(py - cy) < WORLD.DOOR_WIDTH * 0.72) {
          py += Math.sign(cy - py) * Math.min(2.2, Math.abs(cy - py));
        }
      }
      if ((clamped.x < px && nvx > 0) || (clamped.x > px && nvx < 0)) {
        nvx = 0;
      }
      px = clamped.x;
    }
    if (clamped.y !== py) {
      collided = true;
      if (!doorsLocked) {
        const cx = WORLD.ROOM_WIDTH / 2;
        const nearNorth = doors.north && py < WORLD.ROOM_HEIGHT / 2;
        const nearSouth = doors.south && py > WORLD.ROOM_HEIGHT / 2;
        if ((nearNorth || nearSouth) && Math.abs(px - cx) < WORLD.DOOR_WIDTH * 0.72) {
          px += Math.sign(cx - px) * Math.min(2.2, Math.abs(cx - px));
        }
      }
      if ((clamped.y < py && nvy > 0) || (clamped.y > py && nvy < 0)) {
        nvy = 0;
      }
      py = clamped.y;
    }
  }

  return { x: px, y: py, vx: nvx, vy: nvy, collided };
}

export function reflectVelocity(vx: number, vy: number, nx: number, ny: number): Vec2 {
  const dot = vx * nx + vy * ny;
  return {
    x: vx - 2 * dot * nx,
    y: vy - 2 * dot * ny,
  };
}

export function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: Rect
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;

  const p = [-dx, dx, -dy, dy];
  const q = [
    x1 - rect.x,
    rect.x + rect.w - x1,
    y1 - rect.y,
    rect.y + rect.h - y1,
  ];

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-8) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

export function distancePointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function raycastRoomEndpoint(
  startX: number,
  startY: number,
  angle: number,
  obstacles: Obstacle[]
): { x: number; y: number; hitObstacle: Obstacle | null } {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const wt = WORLD.WALL_THICKNESS;
  const minX = wt;
  const maxX = WORLD.ROOM_WIDTH - wt;
  const minY = wt;
  const maxY = WORLD.ROOM_HEIGHT - wt;

  let bestT = 1400;
  if (dx > 1e-6) bestT = Math.min(bestT, (maxX - startX) / dx);
  else if (dx < -1e-6) bestT = Math.min(bestT, (minX - startX) / dx);
  if (dy > 1e-6) bestT = Math.min(bestT, (maxY - startY) / dy);
  else if (dy < -1e-6) bestT = Math.min(bestT, (minY - startY) / dy);

  let hitObstacle: Obstacle | null = null;

  // Indestructible pillars stop the railgun beam; crates/barrels are pierced & damaged
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.destructible) continue;
    let tmin = 0;
    let tmax = bestT;

    if (Math.abs(dx) < 1e-8) {
      if (startX < o.x || startX > o.x + o.w) continue;
    } else {
      const tx1 = (o.x - startX) / dx;
      const tx2 = (o.x + o.w - startX) / dx;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    }

    if (Math.abs(dy) < 1e-8) {
      if (startY < o.y || startY > o.y + o.h) continue;
    } else {
      const ty1 = (o.y - startY) / dy;
      const ty2 = (o.y + o.h - startY) / dy;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    }

    if (tmax >= tmin && tmin >= 0 && tmin < bestT) {
      bestT = tmin;
      hitObstacle = o;
    }
  }

  return {
    x: startX + dx * bestT,
    y: startY + dy * bestT,
    hitObstacle,
  };
}

export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  obstacles: Obstacle[]
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    if (segmentIntersectsRect(x1, y1, x2, y2, obstacles[i])) {
      return false;
    }
  }
  return true;
}

export function findCoverPosition(
  enemyX: number,
  enemyY: number,
  enemyRadius: number,
  playerX: number,
  playerY: number,
  obstacles: Obstacle[],
  maxSearchDist = 260
): Vec2 | null {
  const margin = WORLD.WALL_THICKNESS + enemyRadius + 8;
  const minX = margin;
  const maxX = WORLD.ROOM_WIDTH - margin;
  const minY = margin;
  const maxY = WORLD.ROOM_HEIGHT - margin;

  let best: Vec2 | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < obstacles.length; i++) {
    const obstacle = obstacles[i];
    if (
      obstacle.kind !== 'pillar' &&
      obstacle.kind !== 'crate' &&
      obstacle.kind !== 'low_cover'
    ) {
      continue;
    }

    const ox = obstacle.x + obstacle.w / 2;
    const oy = obstacle.y + obstacle.h / 2;
    let dirX = ox - playerX;
    let dirY = oy - playerY;
    const len = Math.hypot(dirX, dirY);
    if (len < 0.0001) continue;
    dirX /= len;
    dirY /= len;

    // Project the cover obstacle's extent along the player -> obstacle axis
    const extent = (Math.abs(dirX) * obstacle.w + Math.abs(dirY) * obstacle.h) / 2;
    const rawX = ox + dirX * (extent + enemyRadius + 6);
    const rawY = oy + dirY * (extent + enemyRadius + 6);

    const x = clamp(rawX, minX, maxX);
    const y = clamp(rawY, minY, maxY);

    const enemyDist = Math.hypot(x - enemyX, y - enemyY);
    if (enemyDist > maxSearchDist) continue;
    if (enemyDist >= bestDist) continue;

    let clear = true;
    for (let j = 0; j < obstacles.length; j++) {
      if (circleIntersectsRect(x, y, enemyRadius + 2, obstacles[j])) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;

    // The point must actually be shielded from the player by some obstacle.
    if (hasLineOfSight(playerX, playerY, x, y, obstacles)) continue;

    bestDist = enemyDist;
    best = { x, y };
  }

  return best;
}

const DOOR_RECTS: Record<Direction, Rect> = {
  north: {
    x: WORLD.ROOM_WIDTH / 2 - WORLD.DOOR_WIDTH / 2,
    y: 0,
    w: WORLD.DOOR_WIDTH,
    h: WORLD.WALL_THICKNESS,
  },
  south: {
    x: WORLD.ROOM_WIDTH / 2 - WORLD.DOOR_WIDTH / 2,
    y: WORLD.ROOM_HEIGHT - WORLD.WALL_THICKNESS,
    w: WORLD.DOOR_WIDTH,
    h: WORLD.WALL_THICKNESS,
  },
  west: {
    x: 0,
    y: WORLD.ROOM_HEIGHT / 2 - WORLD.DOOR_WIDTH / 2,
    w: WORLD.WALL_THICKNESS,
    h: WORLD.DOOR_WIDTH,
  },
  east: {
    x: WORLD.ROOM_WIDTH - WORLD.WALL_THICKNESS,
    y: WORLD.ROOM_HEIGHT / 2 - WORLD.DOOR_WIDTH / 2,
    w: WORLD.WALL_THICKNESS,
    h: WORLD.DOOR_WIDTH,
  },
};

export function getDoorRect(dir: Direction): Rect {
  return DOOR_RECTS[dir];
}

export function getOppositeDirection(dir: Direction): Direction {
  switch (dir) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'east':
      return 'west';
    case 'west':
      return 'east';
  }
}

export function getEntryPositionForDoor(fromDir: Direction): Vec2 {
  const entryWall = getOppositeDirection(fromDir);
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const inset = WORLD.WALL_THICKNESS + 44;

  switch (entryWall) {
    case 'north':
      return { x: cx, y: inset };
    case 'south':
      return { x: cx, y: WORLD.ROOM_HEIGHT - inset };
    case 'west':
      return { x: inset, y: cy };
    case 'east':
      return { x: WORLD.ROOM_WIDTH - inset, y: cy };
  }
}

export function checkDoorTransition(
  x: number,
  y: number,
  radius: number,
  doors: Record<Direction, boolean>,
  doorsLocked: boolean
): Direction | null {
  if (doorsLocked) return null;

  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const halfDoor = WORLD.DOOR_WIDTH / 2 - radius * 0.4;
  const wt = WORLD.WALL_THICKNESS;

  if (doors.north && Math.abs(x - cx) < halfDoor && y - radius <= wt + 4) {
    return 'north';
  }
  if (
    doors.south &&
    Math.abs(x - cx) < halfDoor &&
    y + radius >= WORLD.ROOM_HEIGHT - wt - 4
  ) {
    return 'south';
  }
  if (doors.west && Math.abs(y - cy) < halfDoor && x - radius <= wt + 4) {
    return 'west';
  }
  if (
    doors.east &&
    Math.abs(y - cy) < halfDoor &&
    x + radius >= WORLD.ROOM_WIDTH - wt - 4
  ) {
    return 'east';
  }
  return null;
}

export function clampEntityToRoom(
  x: number,
  y: number,
  radius: number,
  doors: Record<Direction, boolean>,
  doorsLocked: boolean
): Vec2 {
  const wt = WORLD.WALL_THICKNESS;
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  const halfDoor = WORLD.DOOR_WIDTH / 2 - radius * 0.4;

  const inVerticalDoorCorridor = Math.abs(x - cx) < halfDoor;
  const inHorizontalDoorCorridor = Math.abs(y - cy) < halfDoor;

  let minX = wt + radius;
  let maxX = WORLD.ROOM_WIDTH - wt - radius;
  let minY = wt + radius;
  let maxY = WORLD.ROOM_HEIGHT - wt - radius;

  if (!doorsLocked) {
    if (doors.north && inVerticalDoorCorridor) minY = wt - 12;
    if (doors.south && inVerticalDoorCorridor) maxY = WORLD.ROOM_HEIGHT - wt + 12;
    if (doors.west && inHorizontalDoorCorridor) minX = wt - 12;
    if (doors.east && inHorizontalDoorCorridor) maxX = WORLD.ROOM_WIDTH - wt + 12;
  }

  return {
    x: clamp(x, minX, maxX),
    y: clamp(y, minY, maxY),
  };
}
