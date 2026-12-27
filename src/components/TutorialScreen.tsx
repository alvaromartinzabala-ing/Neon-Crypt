import { useEffect, useRef, useState } from 'react';
import { createExplosion, drawExplosions, ExplosionEffect, pushExplosion, updateExplosions } from '../game/explosions';
import { getStrings } from '../game/i18n';
import { Language } from '../game/settings';
import { drawSpriteAsset, getAnimationFrameIndex, getSpriteFrameAsset, getSpriteSpec, shouldFlipSpriteX } from '../game/sprites';

export interface TutorialScreenProps {
  language: Language;
  onComplete: () => void;
}

interface TutBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface TutChecklist {
  moved: boolean;
  shot: boolean;
  dashed: boolean;
  reloaded: boolean;
  interacted: boolean;
}

const ARENA_W = 640;
const ARENA_H = 340;

export function TutorialScreen({ language, onComplete }: TutorialScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strings = getStrings(language).tutorial;
  const [checks, setChecks] = useState<TutChecklist>({
    moved: false,
    shot: false,
    dashed: false,
    reloaded: false,
    interacted: false,
  });

  const checksRef = useRef<TutChecklist>(checks);
  checksRef.current = checks;

  const markCheck = (key: keyof TutChecklist) => {
    if (checksRef.current[key]) return;
    const next = { ...checksRef.current, [key]: true };
    checksRef.current = next;
    setChecks(next);
  };

  const allDone =
    checks.moved && checks.shot && checks.dashed && checks.reloaded && checks.interacted;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let px = 140;
    let py = ARENA_H / 2;
    let aimAngle = 0;
    let dashTimer = 0;
    let dashCd = 0;
    let dashDx = 1;
    let dashDy = 0;
    let mag = 6;
    let reloadTimer = 0;
    let distMoved = 0;
    let targetHp = 60;
    let targetRespawn = 0;
    let mouseDown = false;
    let fireCd = 0;
    let relicTaken = false;
    const keys = new Set<string>();
    const bullets: TutBullet[] = [];
    const explosions: ExplosionEffect[] = [];
    const tx = 480;
    const ty = 135;
    const rx = 480;
    const ry = 245;
    const playerSpec = getSpriteSpec('player');

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      keys.add(e.code);
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (dashCd <= 0 && dashTimer <= 0) {
          let mx = 0;
          let my = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
          const len = Math.hypot(mx, my);
          dashDx = len > 0 ? mx / len : Math.cos(aimAngle);
          dashDy = len > 0 ? my / len : Math.sin(aimAngle);
          dashTimer = 0.16;
          dashCd = 0.7;
          markCheck('dashed');
        }
      } else if (e.code === 'KeyR') {
        reloadTimer = 0.65;
        markCheck('reloaded');
      } else if (e.code === 'KeyF' || e.code === 'KeyQ') {
        if (Math.hypot(px - rx, py - ry) < 110 || !relicTaken) {
          relicTaken = true;
          pushExplosion(explosions, createExplosion(rx, ry, 52, 'cryo', 0.55));
          markCheck('interacted');
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const wx = ((e.clientX - rect.left) / rect.width) * ARENA_W;
      const wy = ((e.clientY - rect.top) / rect.height) * ARENA_H;
      aimAngle = Math.atan2(wy - py, wx - px);
    };
    const onMouseDown = () => {
      mouseDown = true;
    };
    const onMouseUp = () => {
      mouseDown = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    let raf = 0;
    let time = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      time += dt;

      if (dashCd > 0) dashCd -= dt;
      if (fireCd > 0) fireCd -= dt;
      if (reloadTimer > 0) {
        reloadTimer -= dt;
        if (reloadTimer <= 0) mag = 6;
      }
      if (targetRespawn > 0) {
        targetRespawn -= dt;
        if (targetRespawn <= 0) targetHp = 60;
      }

      if (dashTimer > 0) {
        dashTimer -= dt;
        px = Math.max(46, Math.min(ARENA_W - 46, px + dashDx * 560 * dt));
        py = Math.max(46, Math.min(ARENA_H - 46, py + dashDy * 560 * dt));
      } else {
        let mx = 0;
        let my = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
        const len = Math.hypot(mx, my);
        if (len > 0) {
          const stepX = (mx / len) * 210 * dt;
          const stepY = (my / len) * 210 * dt;
          px = Math.max(46, Math.min(ARENA_W - 46, px + stepX));
          py = Math.max(46, Math.min(ARENA_H - 46, py + stepY));
          distMoved += Math.hypot(stepX, stepY);
          if (distMoved > 65) markCheck('moved');
        }
      }

      if (mouseDown && fireCd <= 0 && reloadTimer <= 0) {
        if (mag > 0) {
          mag -= 1;
          fireCd = 0.2;
          bullets.push({
            x: px + Math.cos(aimAngle) * 18,
            y: py + Math.sin(aimAngle) * 18,
            vx: Math.cos(aimAngle) * 520,
            vy: Math.sin(aimAngle) * 520,
            life: 1.4,
          });
          markCheck('shot');
        } else {
          reloadTimer = 0.65;
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (targetHp > 0 && Math.hypot(b.x - tx, b.y - ty) < 28) {
          targetHp -= 20;
          bullets.splice(i, 1);
          if (targetHp <= 0) {
            targetRespawn = 1.6;
            pushExplosion(explosions, createExplosion(tx, ty, 66, 'fire', 0.65));
          }
          continue;
        }
        if (b.life <= 0 || b.x < 28 || b.x > ARENA_W - 28 || b.y < 28 || b.y > ARENA_H - 28) {
          bullets.splice(i, 1);
        }
      }
      updateExplosions(explosions, dt);

      // Draw pixel-styled mini Crypt room
      ctx.fillStyle = '#1b1126';
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      for (let y = 28; y < ARENA_H - 28; y += 44) {
        for (let x = 28; x < ARENA_W - 28; x += 44) {
          ctx.fillStyle = ((x + y) / 44) % 2 === 0 ? '#2b1e38' : '#241830';
          ctx.fillRect(x + 1, y + 1, 42, 42);
        }
      }
      ctx.strokeStyle = '#6e5c94';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 24, ARENA_W - 48, ARENA_H - 48);

      // Practice target dummy
      if (targetHp > 0) {
        ctx.fillStyle = '#0a0514';
        ctx.fillRect(tx - 20, ty - 22, 40, 44);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(tx - 16, ty - 18, 32, 36);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(tx - 9, ty - 10, 18, 18);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(tx - 4, ty - 5, 8, 8);
        ctx.fillStyle = '#0a0514';
        ctx.fillRect(tx - 22, ty - 34, 44, 6);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(tx - 20, ty - 32, 40 * (targetHp / 60), 2);
      }
      ctx.font = '700 11px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(strings.dummyLabel, tx, ty + 38);

      // Relic pedestal
      const pulse = Math.sin(time * 4) * 2.5;
      ctx.fillStyle = '#0c0716';
      ctx.strokeStyle = relicTaken ? '#34d399' : '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const relicAsset = getSpriteFrameAsset('relic:aegis_core', 0);
      if (relicAsset && !relicTaken) {
        drawSpriteAsset(ctx, relicAsset, rx, ry - 4 + pulse, 30, 30);
      }
      ctx.fillStyle = relicTaken ? '#6ee7b7' : '#bae6fd';
      ctx.fillText(relicTaken ? '✓' : '[F / Q]', rx, ry + 36);

      // Bullets
      for (let i = 0; i < bullets.length; i++) {
        const b = bullets[i];
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player hunter sprite
      const frame = getAnimationFrameIndex(time, playerSpec.fps * 0.65, playerSpec.frameCount);
      const pAsset = getSpriteFrameAsset('player', frame);
      if (dashTimer > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pAsset) {
        drawSpriteAsset(ctx, pAsset, px, py, 52, 52, { flipX: shouldFlipSpriteX(aimAngle) });
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      drawExplosions(ctx, explosions);

      // Tiny ammo readout inside sandbox
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.font = '700 12px "Pixelify Sans", monospace';
      ctx.fillText(reloadTimer > 0 ? strings.reloadingLabel : `AMMO ${mag}/6`, 38, 46);

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [strings.dummyLabel, strings.reloadingLabel]);

  const tasks: ReadonlyArray<{ key: keyof TutChecklist; label: string; hint: string }> = [
    { key: 'moved', label: strings.stepMove, hint: 'WASD / ↑↓←→' },
    { key: 'shot', label: strings.stepShoot, hint: 'Click' },
    { key: 'dashed', label: strings.stepDash, hint: 'Space / Shift' },
    { key: 'reloaded', label: strings.stepReload, hint: 'R' },
    { key: 'interacted', label: strings.stepRelic, hint: 'F / Q' },
  ];

  return (
    <div
      data-testid="tutorial-screen"
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6 bg-[#070410] text-[#f5eedc] overflow-y-auto select-none"
    >
      <div className="cyber-panel w-full max-w-4xl rounded-lg border-4 border-[#6e5c94] bg-[#160f26] p-4 sm:p-6 shadow-[0_12px_0_#05020a] flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#3c2d5c] pb-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#fde047] uppercase hud-text-shadow">
              {strings.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#cbbfe3] mt-0.5">{strings.subtitle}</p>
          </div>
          <button
            type="button"
            data-testid="tutorial-skip-btn"
            onClick={onComplete}
            className="retro-btn retro-btn-stone px-3 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
          >
            {allDone ? strings.continueBtn : strings.skipBtn}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_260px] gap-4 items-start">
          <div className="rounded-md overflow-hidden border-4 border-[#3c2d5c] bg-[#090512] shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]">
            <canvas
              ref={canvasRef}
              width={ARENA_W}
              height={ARENA_H}
              className="w-full h-auto block cursor-crosshair"
              style={{ imageRendering: 'pixelated' }}
            />
          </div>

          <div className="flex flex-col gap-2">
            {tasks.map((t) => {
              const done = checks[t.key];
              return (
                <div
                  key={t.key}
                  className={`px-3 py-2 rounded border-2 flex items-center justify-between gap-2 ${
                    done
                      ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                      : 'bg-[#1d1430] border-[#463663] text-[#f5eedc]'
                  }`}
                >
                  <div className="text-xs font-bold">
                    <span className="mr-1.5">{done ? '✓' : '○'}</span>
                    {t.label}
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#0c0716] border border-[#524670] text-[#fde047] shrink-0">
                    {t.hint}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mechanics summary row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="p-2.5 rounded bg-[#1d1430] border-2 border-[#3c2d5c]">
            <div className="font-bold text-[#38bdf8] uppercase">{strings.tipWeaponsTitle}</div>
            <p className="text-[#cbbfe3] mt-0.5 leading-snug">{strings.tipWeaponsDesc}</p>
          </div>
          <div className="p-2.5 rounded bg-[#1d1430] border-2 border-[#3c2d5c]">
            <div className="font-bold text-[#fbbf24] uppercase">{strings.tipShopTitle}</div>
            <p className="text-[#cbbfe3] mt-0.5 leading-snug">{strings.tipShopDesc}</p>
          </div>
          <div className="p-2.5 rounded bg-[#1d1430] border-2 border-[#3c2d5c]">
            <div className="font-bold text-[#fb7185] uppercase">{strings.tipSaveTitle}</div>
            <p className="text-[#cbbfe3] mt-0.5 leading-snug">{strings.tipSaveDesc}</p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            data-testid="tutorial-finish-btn"
            onClick={onComplete}
            className={`retro-btn px-6 py-2 rounded text-sm font-bold uppercase cursor-pointer ${
              allDone ? 'retro-btn-primary' : 'retro-btn-stone'
            }`}
          >
            {allDone ? strings.continueBtn : strings.startMenuBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
