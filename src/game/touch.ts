import { isDesktopApp } from './issueReport';
import { WORLD } from './types';

export interface TouchStickVector {
  x: number;
  y: number;
  magnitude: number;
  angle: number;
  active: boolean;
}

/** Computes a normalized `[0..1]` virtual stick vector with deadzone and radial clamp. */
export function computeStickVector(
  originX: number,
  originY: number,
  currentX: number,
  currentY: number,
  maxRadius: number,
  deadzone = 0.15
): TouchStickVector {
  if (
    !Number.isFinite(originX) ||
    !Number.isFinite(originY) ||
    !Number.isFinite(currentX) ||
    !Number.isFinite(currentY) ||
    !Number.isFinite(maxRadius) ||
    maxRadius <= 0
  ) {
    return { x: 0, y: 0, magnitude: 0, angle: 0, active: false };
  }

  const safeDeadzone = Number.isFinite(deadzone)
    ? Math.max(0, Math.min(0.95, deadzone))
    : 0.15;
  const dx = currentX - originX;
  const dy = currentY - originY;
  const rawDist = Math.hypot(dx, dy);
  const normalizedRaw = Math.min(1, rawDist / maxRadius);

  if (normalizedRaw <= safeDeadzone || rawDist <= 1e-6) {
    return { x: 0, y: 0, magnitude: 0, angle: 0, active: false };
  }

  const magnitude = Math.min(1, (normalizedRaw - safeDeadzone) / (1 - safeDeadzone));
  const ux = dx / rawDist;
  const uy = dy / rawDist;
  return {
    x: ux * magnitude,
    y: uy * magnitude,
    magnitude,
    angle: Math.atan2(uy, ux),
    active: true,
  };
}

/** Returns true when right-stick displacement passes the automatic firing threshold. */
export function shouldAutoFireFromStick(magnitude: number, fireThreshold = 0.22): boolean {
  return Number.isFinite(magnitude) && magnitude >= fireThreshold;
}

/** Projects a directional stick angle from the player into clamped room world coordinates. */
export function projectTouchAimToWorld(params: {
  playerX: number;
  playerY: number;
  aimAngle: number;
  aimDistance?: number;
}): { worldX: number; worldY: number } {
  const safePlayerX = Number.isFinite(params.playerX) ? params.playerX : WORLD.ROOM_WIDTH / 2;
  const safePlayerY = Number.isFinite(params.playerY) ? params.playerY : WORLD.ROOM_HEIGHT / 2;
  const safeAngle = Number.isFinite(params.aimAngle) ? params.aimAngle : 0;
  const safeDistance =
    typeof params.aimDistance === 'number' && Number.isFinite(params.aimDistance) && params.aimDistance > 0
      ? params.aimDistance
      : 170;

  const minX = 8;
  const maxX = WORLD.ROOM_WIDTH - 8;
  const minY = 8;
  const maxY = WORLD.ROOM_HEIGHT - 8;
  const dirX = Math.cos(safeAngle);
  const dirY = Math.sin(safeAngle);

  let maxRay = safeDistance;
  if (safePlayerX >= minX && safePlayerX <= maxX && safePlayerY >= minY && safePlayerY <= maxY) {
    if (dirX > 1e-6) maxRay = Math.min(maxRay, (maxX - safePlayerX) / dirX);
    else if (dirX < -1e-6) maxRay = Math.min(maxRay, (minX - safePlayerX) / dirX);
    if (dirY > 1e-6) maxRay = Math.min(maxRay, (maxY - safePlayerY) / dirY);
    else if (dirY < -1e-6) maxRay = Math.min(maxRay, (minY - safePlayerY) / dirY);
    maxRay = Math.max(0, maxRay);
  }

  const worldX = Math.min(maxX, Math.max(minX, safePlayerX + dirX * maxRay));
  const worldY = Math.min(maxY, Math.max(minY, safePlayerY + dirY * maxRay));
  return { worldX, worldY };
}

/** Detects coarse-pointer touch environments while strictly excluding Electron desktop. */
export function isTouchDeviceEnvironment(
  win:
    | {
        neonCryptDesktop?: { isDesktop?: boolean };
        matchMedia?: (query: string) => { matches: boolean };
      }
    | undefined = typeof window !== 'undefined' ? window : undefined
): boolean {
  if (!win || isDesktopApp(win)) return false;
  return win.matchMedia?.('(pointer: coarse)').matches === true;
}
