import {
  BeamEffect,
  COLORS,
  Direction,
  EnemyEntity,
  FloatingText,
  Obstacle,
  Particle,
  Pedestal,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  RoomData,
  WORLD,
} from './types';
import { getDoorRect } from './physics';
import { WEAPON_CATALOG } from './weapons';

export interface RenderState {
  room: RoomData;
  doorsLocked: boolean;
  player: PlayerEntity;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  beams: BeamEffect[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  mouseWorldX: number;
  mouseWorldY: number;
  showReticle: boolean;
  shakeOffsetX: number;
  shakeOffsetY: number;
  time: number;
  roomTransitionAlpha: number;
  lowHpPulse: number;
}

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export function computeViewportTransform(
  canvasWidth: number,
  canvasHeight: number
): ViewportTransform {
  const padX = 20;
  const padTop = Math.min(118, Math.max(88, Math.round(canvasHeight * 0.132)));
  const padBottom = Math.min(72, Math.max(54, Math.round(canvasHeight * 0.08)));
  const availW = Math.max(320, canvasWidth - padX * 2);
  const availH = Math.max(240, canvasHeight - padTop - padBottom);
  const scale = Math.min(availW / WORLD.ROOM_WIDTH, availH / WORLD.ROOM_HEIGHT);
  const offsetX = (canvasWidth - WORLD.ROOM_WIDTH * scale) / 2;
  const offsetY = padTop + (availH - WORLD.ROOM_HEIGHT * scale) / 2;
  return { scale, offsetX, offsetY, width: canvasWidth, height: canvasHeight };
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation: number
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const ang = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(ang) * radius;
    const py = y + Math.sin(ang) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawFloorAndWalls(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  doorsLocked: boolean,
  time: number
): void {
  const W = WORLD.ROOM_WIDTH;
  const H = WORLD.ROOM_HEIGHT;
  const wt = WORLD.WALL_THICKNESS;

  const wallAccent =
    room.type === 'boss'
      ? COLORS.WALL_EDGE_BOSS
      : room.type === 'treasure'
        ? COLORS.WALL_EDGE_TREASURE
        : room.type === 'shop'
          ? COLORS.WALL_EDGE_SHOP
          : COLORS.WALL_EDGE;

  ctx.fillStyle = COLORS.WALL_FILL;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = COLORS.FLOOR;
  ctx.fillRect(wt, wt, W - wt * 2, H - wt * 2);

  // Subtle geometric cyber grid (#121622)
  ctx.strokeStyle = COLORS.GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = wt; x <= W - wt; x += WORLD.TILE_SIZE) {
    ctx.moveTo(x, wt);
    ctx.lineTo(x, H - wt);
  }
  for (let y = wt; y <= H - wt; y += WORLD.TILE_SIZE) {
    ctx.moveTo(wt, y);
    ctx.lineTo(W - wt, y);
  }
  ctx.stroke();

  // Floor corner brackets
  ctx.strokeStyle =
    room.type === 'boss'
      ? 'rgba(244, 63, 94, 0.22)'
      : room.type === 'treasure'
        ? 'rgba(245, 158, 11, 0.24)'
        : room.type === 'shop'
          ? 'rgba(16, 185, 129, 0.24)'
          : 'rgba(45, 212, 191, 0.16)';
  ctx.lineWidth = 2;
  const bLen = 28;
  const corners = [
    [wt + 12, wt + 12, 1, 1],
    [W - wt - 12, wt + 12, -1, 1],
    [wt + 12, H - wt - 12, 1, -1],
    [W - wt - 12, H - wt - 12, -1, -1],
  ];
  ctx.beginPath();
  for (const [cx, cy, sx, sy] of corners) {
    ctx.moveTo(cx + sx * bLen, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * bLen);
  }
  ctx.stroke();

  if (room.type === 'start') {
    drawStartRoomFloorGuide(ctx);
  } else if (room.type === 'boss') {
    drawBossFloorEmblem(ctx, time);
  } else if (room.type === 'treasure') {
    drawTreasureFloorEmblem(ctx, time);
  } else if (room.type === 'shop') {
    drawShopFloorEmblem(ctx);
  }

  // Inner wall glowing border (fast 2-pass neon glow)
  ctx.save();
  ctx.strokeStyle = wallAccent;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 8;
  ctx.strokeRect(wt, wt, W - wt * 2, H - wt * 2);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(wt, wt, W - wt * 2, H - wt * 2);
  ctx.restore();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  const dirs: Direction[] = ['north', 'south', 'east', 'west'];
  for (const dir of dirs) {
    if (!room.doors[dir]) continue;
    const rect = getDoorRect(dir);
    const horizontal = dir === 'north' || dir === 'south';

    ctx.fillStyle = doorsLocked ? '#1c0d16' : '#0a1820';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    ctx.fillStyle = '#1e293b';
    if (horizontal) {
      ctx.fillRect(rect.x - 6, rect.y, 8, rect.h);
      ctx.fillRect(rect.x + rect.w - 2, rect.y, 8, rect.h);
    } else {
      ctx.fillRect(rect.x, rect.y - 6, rect.w, 8);
      ctx.fillRect(rect.x, rect.y + rect.h - 2, rect.w, 8);
    }

    if (doorsLocked) {
      const pulse = 0.72 + Math.sin(time * 9) * 0.25;
      ctx.save();
      ctx.strokeStyle = COLORS.DOOR_LOCKED;
      ctx.beginPath();
      if (horizontal) {
        const y1 = rect.y + rect.h * 0.35;
        const y2 = rect.y + rect.h * 0.72;
        ctx.moveTo(rect.x + 2, y1);
        ctx.lineTo(rect.x + rect.w - 2, y1);
        ctx.moveTo(rect.x + 2, y2);
        ctx.lineTo(rect.x + rect.w - 2, y2);
      } else {
        const x1 = rect.x + rect.w * 0.35;
        const x2 = rect.x + rect.w * 0.72;
        ctx.moveTo(x1, rect.y + 2);
        ctx.lineTo(x1, rect.y + rect.h - 2);
        ctx.moveTo(x2, rect.y + 2);
        ctx.lineTo(x2, rect.y + rect.h - 2);
      }
      ctx.globalAlpha = pulse * 0.3;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = COLORS.DOOR_OPEN;
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      const drift = Math.sin(time * 4) * 3;

      ctx.beginPath();
      if (dir === 'north') {
        ctx.moveTo(cx - 12, cy + 6 + drift);
        ctx.lineTo(cx, cy - 6 + drift);
        ctx.lineTo(cx + 12, cy + 6 + drift);
      } else if (dir === 'south') {
        ctx.moveTo(cx - 12, cy - 6 - drift);
        ctx.lineTo(cx, cy + 6 - drift);
        ctx.lineTo(cx + 12, cy - 6 - drift);
      } else if (dir === 'west') {
        ctx.moveTo(cx + 6 + drift, cy - 12);
        ctx.lineTo(cx - 6 + drift, cy);
        ctx.lineTo(cx + 6 + drift, cy + 12);
      } else {
        ctx.moveTo(cx - 6 - drift, cy - 12);
        ctx.lineTo(cx + 6 - drift, cy);
        ctx.lineTo(cx - 6 - drift, cy + 12);
      }
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawStartRoomFloorGuide(ctx: CanvasRenderingContext2D): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.stroke();

  const wx = cx - 230;
  const wy = cy;
  const drawKey = (x: number, y: number, label: string, w = 32) => {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.fillStyle = 'rgba(18, 22, 34, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 15, w, 30, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText(label, x, y + 1);
  };

  drawKey(wx, wy - 20, 'W');
  drawKey(wx - 36, wy + 16, 'A');
  drawKey(wx, wy + 16, 'S');
  drawKey(wx + 36, wy + 16, 'D');

  ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.fillText('MOVER', wx, wy + 52);

  const rx = cx + 230;
  const ry = cy;
  drawKey(rx, ry - 26, 'CLIC IZQ', 94);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.fillText('DISPARAR', rx, ry + 2);

  drawKey(rx, ry + 32, 'ESPACIO / SHIFT', 132);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.44)';
  ctx.fillText('DASH (INVULNERABLE)', rx, ry + 58);

  drawKey(rx, ry + 86, 'Q / E · RUEDA', 118);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
  ctx.fillText('CAMBIAR ARMA', rx, ry + 112);

  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.font = '600 12px "DM Sans", sans-serif';
  ctx.fillText('CRUZA UNA PUERTA ILUMINADA O USA EL MINIMAPA PARA VIAJAR', cx, WORLD.ROOM_HEIGHT - 84);

  ctx.restore();
}

function drawBossFloorEmblem(ctx: CanvasRenderingContext2D, time: number): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.16)';
  ctx.lineWidth = 2;
  drawPolygon(ctx, cx, cy, 130, 8, time * 0.12);
  ctx.stroke();
  drawPolygon(ctx, cx, cy, 92, 8, -time * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawTreasureFloorEmblem(ctx: CanvasRenderingContext2D, time: number): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  const cy = WORLD.ROOM_HEIGHT / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.2)';
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, cx, cy, 96, 6, time * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawShopFloorEmblem(ctx: CanvasRenderingContext2D): void {
  const cx = WORLD.ROOM_WIDTH / 2;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText('MERCADO DE DATOS — PÁRATE SOBRE UN PEDESTAL O PULSA [F] PARA COMPRAR', cx, 110);

  ctx.strokeStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 330, WORLD.ROOM_HEIGHT / 2 - 110, 660, 145);
  ctx.restore();
}

function drawObstacles(ctx: CanvasRenderingContext2D, obstacles: Obstacle[], time: number): void {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    ctx.save();
    if (o.kind === 'barrel') {
      // Explosive cyber hazard canister
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2;
      const r = Math.min(o.w, o.h) / 2;
      const pulse = 0.65 + Math.sin(time * 7) * 0.35;

      // Warning halo
      ctx.fillStyle = `rgba(249, 115, 22, ${0.1 * pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = o.hitFlash > 0 ? '#fef3c7' : '#2a130b';
      ctx.strokeStyle = o.hitFlash > 0 ? '#ffffff' : COLORS.BARREL;
      ctx.lineWidth = 2.4;
      drawPolygon(ctx, cx, cy, r, 8, Math.PI / 8);
      ctx.fill();
      ctx.stroke();

      // Inner hazard ring
      ctx.strokeStyle = COLORS.BARREL_CORE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing explosive core
      ctx.fillStyle = o.hitFlash > 0 ? '#ffffff' : `rgba(239, 68, 68, ${0.7 + pulse * 0.3})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === 'crate') {
      ctx.fillStyle = o.hitFlash > 0 ? '#94a3b8' : '#1e293b';
      ctx.strokeStyle = o.hitFlash > 0 ? '#f8fafc' : '#64748b';
      ctx.lineWidth = 2;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(o.x + 7, o.y + 7);
      ctx.lineTo(o.x + o.w - 7, o.y + o.h - 7);
      ctx.moveTo(o.x + o.w - 7, o.y + 7);
      ctx.lineTo(o.x + 7, o.y + o.h - 7);
      ctx.stroke();

      const ratio = o.hp / o.maxHp;
      if (ratio < 0.7) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(o.x + o.w * 0.3, o.y + 4);
        ctx.lineTo(o.x + o.w * 0.55, o.y + o.h * 0.45);
        ctx.lineTo(o.x + o.w * 0.4, o.y + o.h - 4);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = COLORS.PILLAR;
      ctx.strokeStyle = COLORS.PILLAR_EDGE;
      ctx.lineWidth = 2;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(o.x + 10, o.y + 10, o.w - 20, o.h - 20);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(o.x + 10, o.y + 10, o.w - 20, o.h - 20);
    }
    ctx.restore();
  }
}

function getPedestalAccent(ped: Pedestal): string {
  switch (ped.kind) {
    case 'shop_heal':
      return '#ff2a5f';
    case 'shop_shield':
      return COLORS.PLAYER_SHIELD;
    case 'shop_reroll':
      return COLORS.SHOP;
    case 'weapon_free':
    case 'shop_weapon':
      return ped.weaponId ? WEAPON_CATALOG[ped.weaponId].accent : '#38bdf8';
    default:
      return COLORS.TREASURE;
  }
}

function drawPedestals(
  ctx: CanvasRenderingContext2D,
  pedestals: Pedestal[],
  playerShards: number,
  time: number
): void {
  for (let i = 0; i < pedestals.length; i++) {
    const ped = pedestals[i];
    const { x, y, collected } = ped;
    const accent = getPedestalAccent(ped);
    const canAfford = ped.cost === 0 || playerShards >= ped.cost;

    ctx.save();

    // Base octagon
    ctx.fillStyle = '#141926';
    ctx.strokeStyle = collected ? '#334155' : accent;
    ctx.lineWidth = 2;
    drawPolygon(ctx, x, y, 27, 8, Math.PI / 8);
    ctx.fill();
    ctx.stroke();

    if (!collected) {
      const bob = Math.sin(time * 4 + ped.pulse) * 3.5;

      // Soft ambient aura
      ctx.fillStyle = `${accent}1c`;
      ctx.beginPath();
      ctx.arc(x, y, 39, 0, Math.PI * 2);
      ctx.fill();

      // Stand-to-buy radial progress ring
      if (ped.chargeProgress > 0.01) {
        ctx.strokeStyle = canAfford ? '#34d399' : '#fb7185';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(
          x,
          y,
          35,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * ped.chargeProgress
        );
        ctx.stroke();
      }

      // Floating center emblem matched to item type
      ctx.save();
      ctx.translate(x, y - 5 + bob);
      ctx.strokeStyle = accent;
      ctx.fillStyle = '#090b10';
      ctx.lineWidth = 2;

      if (ped.kind === 'shop_heal') {
        // Plus heart symbol
        ctx.fillStyle = accent;
        ctx.fillRect(-3.5, -10, 7, 20);
        ctx.fillRect(-10, -3.5, 20, 7);
      } else if (ped.kind === 'shop_shield') {
        drawPolygon(ctx, 0, 0, 12, 6, Math.PI / 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = accent;
        drawPolygon(ctx, 0, 0, 5.5, 6, Math.PI / 6);
        ctx.fill();
      } else if (ped.kind === 'shop_reroll') {
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0.3, Math.PI * 1.75);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(10, -5);
        ctx.lineTo(14, 2);
        ctx.lineTo(6, 2);
        ctx.closePath();
        ctx.fill();
      } else if (ped.kind === 'weapon_free' || ped.kind === 'shop_weapon') {
        // Stylized horizontal weapon silhouette
        ctx.fillStyle = accent;
        ctx.fillRect(-13, -4, 26, 7);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-5, -2, 16, 3);
        ctx.fillStyle = accent;
        ctx.fillRect(-9, 3, 6, 6);
      } else {
        ctx.fillStyle = '#fef08a';
        drawPolygon(ctx, 0, 0, 12, 4, time * 1.5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Item title & price readout
      ctx.textAlign = 'center';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(ped.label, x, y + 43);

      if (ped.cost > 0) {
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = canAfford ? COLORS.SHARD : '#fb7185';
        ctx.fillText(`${ped.cost} ◆`, x, y + 59);
      } else if (ped.sublabel) {
        ctx.font = '600 10px "DM Sans", sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(ped.sublabel, x, y + 58);
      }
    } else {
      ctx.textAlign = 'center';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText('AGOTADO', x, y + 42);
    }

    ctx.restore();
  }
}

function drawPickups(ctx: CanvasRenderingContext2D, pickups: PickupEntity[], time: number): void {
  for (let i = 0; i < pickups.length; i++) {
    const item = pickups[i];
    const bob = Math.sin(time * 6 + item.id) * 2.5;
    ctx.save();
    ctx.translate(item.x, item.y + bob);

    if (item.kind === 'shard') {
      // Glowing emerald Data Shard crystal
      ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(Math.sin(time * 4 + item.id) * 0.25);
      ctx.fillStyle = '#a7f3d0';
      ctx.strokeStyle = COLORS.SHARD;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5.5, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-5.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Half-heart pickup
      ctx.fillStyle = 'rgba(255, 42, 95, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff2a5f';
      ctx.strokeStyle = '#fecdd3';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(-7, 0);
      ctx.arc(-3.5, -2.5, 3.8, Math.PI, 0, false);
      ctx.arc(3.5, -2.5, 3.8, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawBeams(ctx: CanvasRenderingContext2D, beams: BeamEffect[]): void {
  for (let i = 0; i < beams.length; i++) {
    const b = beams[i];
    const alpha = Math.max(0, b.life / b.maxLife);
    ctx.save();
    ctx.lineCap = 'round';

    // Wide translucent outer beam
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = alpha * 0.35;
    ctx.lineWidth = b.width * 2.6 * alpha;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();

    // Bright cyan mid-beam
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = b.width * alpha;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();

    // White hot core
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.5, b.width * 0.42 * alpha);
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();

    ctx.restore();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, player: PlayerEntity, time: number): void {
  for (let i = 0; i < player.afterimages.length; i++) {
    const img = player.afterimages[i];
    ctx.save();
    ctx.translate(img.x, img.y);
    ctx.rotate(img.angle);
    ctx.globalAlpha = img.alpha * 0.55;
    ctx.fillStyle = '#38bdf8';
    drawPolygon(ctx, 0, 0, player.radius, 6, 0);
    ctx.fill();
    ctx.restore();
  }

  const isDashing = player.dashTimer > 0;
  const blinkSkip = !isDashing && player.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0;
  if (blinkSkip) return;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Energy Shield orbiting hexagon when active
  if (player.shield > 0) {
    ctx.save();
    ctx.strokeStyle = COLORS.PLAYER_SHIELD;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
    ctx.lineWidth = player.shield >= 2 ? 2.4 : 1.7;
    drawPolygon(ctx, 0, 0, player.radius + 12, 6, time * 1.1);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Dash cooldown arc beneath player
  const readyRatio =
    player.dashCooldown <= 0 ? 1 : 1 - player.dashCooldown / player.dashMaxCooldown;
  if (readyRatio < 1) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius + 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      player.radius + 8,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * readyRatio
    );
    ctx.stroke();
  }

  ctx.fillStyle = isDashing ? 'rgba(125, 211, 252, 0.22)' : 'rgba(56, 189, 248, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, player.radius + (isDashing ? 10 : 6), 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(player.aimAngle);
  if (isDashing) {
    ctx.scale(1.24, 0.82);
  }

  // Gun barrel tinted by currently equipped weapon
  const activeW = player.weapons[player.activeWeaponIndex] ?? player.weapons[0];
  const weaponAccent = WEAPON_CATALOG[activeW.id].accent;
  const recoil = player.recoilOffset;
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = player.hitFlash > 0 ? '#ffffff' : weaponAccent;
  ctx.lineWidth = 2;
  const barrelLen = activeW.id === 'railgun' ? 22 : activeW.id === 'scatter_blaster' ? 14 : 17;
  const barrelH = activeW.id === 'plasma_launcher' ? 11 : 9;
  ctx.fillRect(6 - recoil, -barrelH / 2, barrelLen, barrelH);
  ctx.strokeRect(6 - recoil, -barrelH / 2, barrelLen, barrelH);

  // Player chassis
  ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#0c4a6e';
  ctx.strokeStyle = player.hitFlash > 0 ? '#ffffff' : COLORS.PLAYER;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(player.radius + 2, 0);
  ctx.lineTo(3, -player.radius + 1);
  ctx.lineTo(-player.radius, -player.radius * 0.62);
  ctx.lineTo(-player.radius + 4, 0);
  ctx.lineTo(-player.radius, player.radius * 0.62);
  ctx.lineTo(3, player.radius - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.beginPath();
  ctx.arc(2, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.PLAYER_CORE;
  ctx.beginPath();
  ctx.arc(2, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEnemies(ctx: CanvasRenderingContext2D, enemies: EnemyEntity[], time: number): void {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    ctx.save();

    if (!e.dying && e.telegraphTimer > 0) {
      const progress = 1 - e.telegraphTimer / Math.max(0.01, e.telegraphDuration);
      if (e.kind === 'sniper') {
        const len = 1100;
        ctx.save();
        ctx.strokeStyle = progress > 0.72 ? '#f8fafc' : COLORS.SNIPER;
        ctx.globalAlpha = 0.35 + progress * 0.6;
        ctx.lineWidth = 1.5 + progress * 2.2;
        ctx.setLineDash(progress > 0.72 ? [] : [8, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.aimAngle) * len, e.y + Math.sin(e.aimAngle) * len);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'orbiter') {
        ctx.save();
        ctx.strokeStyle = COLORS.ORBITER;
        ctx.globalAlpha = 0.25 + progress * 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 10 + (1 - progress) * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'boss' && e.bossPattern === 'charge') {
        const len = 950;
        ctx.save();
        ctx.strokeStyle = COLORS.BOSS_ACCENT;
        ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
        ctx.translate(e.x, e.y);
        ctx.rotate(e.aimAngle);
        ctx.fillRect(0, -e.radius * 0.72, len, e.radius * 1.44);
        ctx.globalAlpha = 0.45 + progress * 0.5;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(0, -e.radius * 0.72);
        ctx.lineTo(len, -e.radius * 0.72);
        ctx.moveTo(0, e.radius * 0.72);
        ctx.lineTo(len, e.radius * 0.72);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'boss' && e.bossPattern === 'summon') {
        ctx.save();
        ctx.strokeStyle = COLORS.RUSHER;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.4 + progress * 0.5;
        ctx.beginPath();
        ctx.arc(e.x - 82, e.y + 42, 24 * (1 - progress * 0.4), 0, Math.PI * 2);
        ctx.arc(e.x + 82, e.y + 42, 24 * (1 - progress * 0.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (e.dying) {
      const t = Math.min(1, e.deathTimer / e.deathDuration);
      ctx.globalAlpha = 1 - t;
      ctx.translate(e.x, e.y);
      ctx.scale(1 + t * 0.35, 1 + t * 0.35);
      ctx.translate(-e.x, -e.y);
    }

    const flash = e.hitFlash > 0;

    if (e.kind === 'rusher') {
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : '#3b0718';
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.RUSHER;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(e.radius + 4, 0);
      ctx.lineTo(0, -e.radius + 2);
      ctx.lineTo(-e.radius, 0);
      ctx.lineTo(0, e.radius - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = flash ? '#ffffff' : COLORS.RUSHER;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'sniper') {
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : '#261142';
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.SNIPER;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(e.radius + 5, 0);
      ctx.lineTo(-e.radius + 2, -e.radius * 0.88);
      ctx.lineTo(-e.radius + 7, 0);
      ctx.lineTo(-e.radius + 2, e.radius * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : '#d8b4fe';
      ctx.beginPath();
      ctx.arc(3, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'shotgunner') {
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : '#3d1906';
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.SHOTGUNNER;
      ctx.lineWidth = 2.4;
      drawPolygon(ctx, 0, 0, e.radius, 6, 0);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = e.telegraphTimer > 0 ? '#ffffff' : '#fdba74';
      ctx.lineWidth = 1.6;
      drawPolygon(ctx, 0, 0, e.radius * 0.5, 6, Math.PI / 6);
      ctx.stroke();
    } else if (e.kind === 'orbiter') {
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : '#082c38';
      ctx.strokeStyle = flash ? '#ffffff' : COLORS.ORBITER;
      ctx.lineWidth = 2.8;
      drawPolygon(ctx, 0, 0, e.radius, 8, Math.PI / 8);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.6;
      drawPolygon(ctx, 0, 0, e.radius * 0.58, 4, -e.angle * 1.5);
      ctx.stroke();

      ctx.fillStyle = e.telegraphTimer > 0 ? '#ffffff' : COLORS.ORBITER;
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'boss') {
      const primary = e.bossEnraged ? '#fbbf24' : COLORS.BOSS;
      const secondary = e.bossEnraged ? '#f43f5e' : '#fbbf24';
      const pulse = 1 + Math.sin(time * (e.bossEnraged ? 11 : 5)) * 0.04;

      ctx.translate(e.x, e.y);
      ctx.scale(pulse, pulse);

      ctx.strokeStyle = primary;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 12;
      drawPolygon(ctx, 0, 0, e.radius, 8, e.angle);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = flash ? '#ffffff' : '#260814';
      ctx.strokeStyle = flash ? '#ffffff' : primary;
      ctx.lineWidth = 3.5;
      drawPolygon(ctx, 0, 0, e.radius, 8, e.angle);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : secondary;
      ctx.lineWidth = 2.5;
      drawPolygon(ctx, 0, 0, e.radius * 0.68, 4, -e.angle * 1.4);
      ctx.stroke();
      drawPolygon(ctx, 0, 0, e.radius * 0.68, 4, -e.angle * 1.4 + Math.PI / 4);
      ctx.stroke();

      ctx.fillStyle = 'rgba(251, 191, 36, 0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : secondary;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    if (!e.dying && e.kind !== 'boss' && e.hp < e.maxHp) {
      const bw = Math.max(28, e.radius * 1.9);
      const bh = 4;
      const bx = e.x - bw / 2;
      const by = e.y - e.radius - 12;
      const ratio = Math.max(0, e.hp / e.maxHp);

      ctx.fillStyle = 'rgba(9, 11, 16, 0.85)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#ff2a5f';
      ctx.fillRect(bx, by, bw * ratio, bh);
    }
  }
}

function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: ProjectileEntity[]): void {
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i];
    ctx.save();

    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = Math.max(2, p.radius * 1.15);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.trailX, p.trailY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    ctx.globalAlpha = 0.32;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = p.fromPlayer ? '#e0f2fe' : '#fff1f2';
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'diamond') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.72, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size * 0.72, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'spark') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 1.4, -1.5, p.size * 2.8, 3);
    } else {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    }

    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
    ctx.globalAlpha = alpha;
    const fontSize = Math.round(14 * t.scale);
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#090b10';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();
}

function drawReticle(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8;

  const r = 10 + Math.sin(time * 8) * 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  const gap = 5;
  const len = 15;
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.lineTo(-gap, 0);
  ctx.moveTo(gap, 0);
  ctx.lineTo(len, 0);
  ctx.moveTo(0, -len);
  ctx.lineTo(0, -gap);
  ctx.moveTo(0, gap);
  ctx.lineTo(0, len);
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  vp: ViewportTransform,
  state: RenderState
): void {
  ctx.save();
  ctx.fillStyle = COLORS.BG;
  ctx.fillRect(0, 0, vp.width, vp.height);

  ctx.translate(
    vp.offsetX + state.shakeOffsetX * vp.scale,
    vp.offsetY + state.shakeOffsetY * vp.scale
  );
  ctx.scale(vp.scale, vp.scale);

  drawFloorAndWalls(ctx, state.room, state.doorsLocked, state.time);
  drawObstacles(ctx, state.room.obstacles, state.time);
  if (state.room.pedestals.length > 0) {
    drawPedestals(ctx, state.room.pedestals, state.player.shards, state.time);
  }
  if (state.room.pickups.length > 0) {
    drawPickups(ctx, state.room.pickups, state.time);
  }
  drawParticles(ctx, state.particles);
  drawBeams(ctx, state.beams);
  drawEnemies(ctx, state.enemies, state.time);
  drawPlayer(ctx, state.player, state.time);
  drawProjectiles(ctx, state.projectiles);
  drawFloatingTexts(ctx, state.floatingTexts);

  if (state.showReticle) {
    drawReticle(ctx, state.mouseWorldX, state.mouseWorldY, state.time);
  }

  if (state.roomTransitionAlpha > 0.01) {
    ctx.fillStyle = `rgba(9, 11, 16, ${state.roomTransitionAlpha})`;
    ctx.fillRect(0, 0, WORLD.ROOM_WIDTH, WORLD.ROOM_HEIGHT);
  }

  ctx.restore();

  if (state.lowHpPulse > 0.01) {
    const grad = ctx.createRadialGradient(
      vp.width / 2,
      vp.height / 2,
      Math.min(vp.width, vp.height) * 0.34,
      vp.width / 2,
      vp.height / 2,
      Math.max(vp.width, vp.height) * 0.68
    );
    grad.addColorStop(0, 'rgba(244, 63, 94, 0)');
    grad.addColorStop(1, `rgba(244, 63, 94, ${state.lowHpPulse * 0.28})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vp.width, vp.height);
  }
}

export function renderTitleBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  pointerNormX: number,
  pointerNormY: number
): void {
  ctx.save();
  ctx.fillStyle = COLORS.BG;
  ctx.fillRect(0, 0, width, height);

  const panX = ((time * 16) % 64) + (pointerNormX - 0.5) * -18;
  const panY = ((time * 10) % 64) + (pointerNormY - 0.5) * -14;

  ctx.strokeStyle = COLORS.GRID;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = -64 + panX; x < width + 64; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = -64 + panY; y < height + 64; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const cx = width * 0.72 + (pointerNormX - 0.5) * 24;
  const cy = height * 0.52 + (pointerNormY - 0.5) * 18;
  const scale = Math.min(width, height) / 760;

  ctx.fillStyle = 'rgba(244, 63, 94, 0.05)';
  ctx.beginPath();
  ctx.arc(cx, cy, 240 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
  ctx.beginPath();
  ctx.arc(cx, cy, 175 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.strokeStyle = 'rgba(45, 212, 191, 0.24)';
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, 0, 0, 178, 8, time * 0.18);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 134, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const satellites = [
    { ang: time * 0.7, dist: 148, color: COLORS.ORBITER, sides: 8, r: 12 },
    { ang: time * 0.7 + 2.1, dist: 148, color: COLORS.SNIPER, sides: 3, r: 12 },
    { ang: time * 0.7 + 4.2, dist: 148, color: COLORS.SHOTGUNNER, sides: 6, r: 12 },
  ];
  for (const sat of satellites) {
    const sx = Math.cos(sat.ang) * sat.dist;
    const sy = Math.sin(sat.ang) * sat.dist;
    ctx.save();
    ctx.fillStyle = '#0d111a';
    ctx.strokeStyle = sat.color;
    ctx.lineWidth = 2;
    drawPolygon(ctx, sx, sy, sat.r, sat.sides, sat.ang * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#1d0812';
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.lineWidth = 10;
  drawPolygon(ctx, 0, 0, 62, 8, time * 0.35);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = COLORS.BOSS;
  ctx.lineWidth = 3;
  drawPolygon(ctx, 0, 0, 62, 8, time * 0.35);
  ctx.stroke();

  ctx.strokeStyle = COLORS.BOSS_ACCENT;
  ctx.lineWidth = 2;
  drawPolygon(ctx, 0, 0, 42, 4, -time * 0.6);
  ctx.stroke();
  drawPolygon(ctx, 0, 0, 42, 4, -time * 0.6 + Math.PI / 4);
  ctx.stroke();

  ctx.fillStyle = COLORS.BOSS_ACCENT;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const leftScrim = ctx.createLinearGradient(0, 0, width * 0.62, 0);
  leftScrim.addColorStop(0, 'rgba(9, 11, 16, 0.92)');
  leftScrim.addColorStop(0.68, 'rgba(9, 11, 16, 0.56)');
  leftScrim.addColorStop(1, 'rgba(9, 11, 16, 0)');
  ctx.fillStyle = leftScrim;
  ctx.fillRect(0, 0, width * 0.62, height);

  ctx.restore();
}
