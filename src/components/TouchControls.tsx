import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getStrings } from '../game/i18n';
import { computeStickVector, shouldAutoFireFromStick } from '../game/touch';
import type { HudSnapshot } from '../game/types';
import { RelicIcon } from './Icons';

interface StickVisual {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

const STICK_RADIUS = 46;
const EMPTY_STICK: StickVisual = { active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 };

export interface TouchControlsProps {
  hud: HudSnapshot;
  onUnlockAudio: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchAim: (angle: number, active: boolean, firing: boolean) => void;
  onDash: () => void;
  onReload: () => void;
  onUseOffhand: () => void;
  onInteract: () => void;
}

function clampVisualDelta(
  originX: number,
  originY: number,
  clientX: number,
  clientY: number,
  maxRadius: number
): { knobX: number; knobY: number } {
  const dx = clientX - originX;
  const dy = clientY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxRadius || dist <= 1e-6) {
    return { knobX: dx, knobY: dy };
  }
  const scale = maxRadius / dist;
  return { knobX: dx * scale, knobY: dy * scale };
}

function safeReleasePointer(el: HTMLElement, pointerId: number): void {
  try {
    if (el.hasPointerCapture?.(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
  } catch {
    // Browser may already have released capture
  }
}

export function TouchControls({
  hud,
  onUnlockAudio,
  onTouchMove,
  onTouchAim,
  onDash,
  onReload,
  onUseOffhand,
  onInteract,
}: TouchControlsProps) {
  const [leftStick, setLeftStick] = useState<StickVisual>(EMPTY_STICK);
  const [rightStick, setRightStick] = useState<StickVisual>(EMPTY_STICK);

  const leftPointerIdRef = useRef<number | null>(null);
  const rightPointerIdRef = useRef<number | null>(null);
  const leftOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rightOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const resetAllSticks = useCallback(() => {
    leftPointerIdRef.current = null;
    rightPointerIdRef.current = null;
    setLeftStick(EMPTY_STICK);
    setRightStick(EMPTY_STICK);
    onTouchMove(0, 0);
    onTouchAim(0, false, false);
  }, [onTouchMove, onTouchAim]);

  useEffect(() => {
    const handleGlobalPointerEnd = (e: PointerEvent) => {
      if (e.pointerId === leftPointerIdRef.current) {
        leftPointerIdRef.current = null;
        setLeftStick(EMPTY_STICK);
        onTouchMove(0, 0);
      }
      if (e.pointerId === rightPointerIdRef.current) {
        rightPointerIdRef.current = null;
        setRightStick(EMPTY_STICK);
        onTouchAim(0, false, false);
      }
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        resetAllSticks();
      }
    };

    window.addEventListener('blur', resetAllSticks);
    window.addEventListener('pointerup', handleGlobalPointerEnd);
    window.addEventListener('pointercancel', handleGlobalPointerEnd);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', resetAllSticks);
      window.removeEventListener('pointerup', handleGlobalPointerEnd);
      window.removeEventListener('pointercancel', handleGlobalPointerEnd);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resetAllSticks();
    };
  }, [resetAllSticks, onTouchMove, onTouchAim]);

  const handleLeftPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || leftPointerIdRef.current !== null) return;
    e.preventDefault();
    onUnlockAudio();
    leftPointerIdRef.current = e.pointerId;
    leftOriginRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    setLeftStick({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
    });
    onTouchMove(0, 0);
  };

  const handleLeftPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== leftPointerIdRef.current) return;
    e.preventDefault();
    const origin = leftOriginRef.current;
    const vec = computeStickVector(origin.x, origin.y, e.clientX, e.clientY, STICK_RADIUS, 0.14);
    const visual = clampVisualDelta(origin.x, origin.y, e.clientX, e.clientY, STICK_RADIUS);
    setLeftStick({
      active: true,
      originX: origin.x,
      originY: origin.y,
      knobX: visual.knobX,
      knobY: visual.knobY,
    });
    onTouchMove(vec.x, vec.y);
  };

  const handleLeftPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== leftPointerIdRef.current) return;
    safeReleasePointer(e.currentTarget, e.pointerId);
    leftPointerIdRef.current = null;
    setLeftStick(EMPTY_STICK);
    onTouchMove(0, 0);
  };

  const handleRightPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || rightPointerIdRef.current !== null) return;
    e.preventDefault();
    onUnlockAudio();
    rightPointerIdRef.current = e.pointerId;
    rightOriginRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    setRightStick({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
    });
    onTouchAim(0, false, false);
  };

  const handleRightPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== rightPointerIdRef.current) return;
    e.preventDefault();
    const origin = rightOriginRef.current;
    const vec = computeStickVector(origin.x, origin.y, e.clientX, e.clientY, STICK_RADIUS, 0.15);
    const visual = clampVisualDelta(origin.x, origin.y, e.clientX, e.clientY, STICK_RADIUS);
    setRightStick({
      active: true,
      originX: origin.x,
      originY: origin.y,
      knobX: visual.knobX,
      knobY: visual.knobY,
    });
    const autoFire = vec.active && shouldAutoFireFromStick(vec.magnitude, 0.22);
    onTouchAim(vec.angle, vec.active, autoFire);
  };

  const handleRightPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== rightPointerIdRef.current) return;
    safeReleasePointer(e.currentTarget, e.pointerId);
    rightPointerIdRef.current = null;
    setRightStick(EMPTY_STICK);
    onTouchAim(0, false, false);
  };

  const t = getStrings(hud.settings.language).mobile;
  const dashReady = hud.dashReadyRatio >= 0.999;
  const offhand = hud.offhandRelic;
  const isTotem = offhand?.id === 'immortality_totem';
  const isReloading = hud.reloadProgress !== null;
  const inActiveReloadWindow =
    hud.reloadProgress !== null &&
    !hud.activeReloadLocked &&
    hud.reloadProgress >= hud.reloadWindowStart &&
    hud.reloadProgress <= hud.reloadWindowEnd;

  return (
    <div
      data-testid="touch-controls"
      className="fixed inset-0 z-20 pointer-events-none select-none touch-none"
    >
      {/* Left Floating Movement Joystick Zone */}
      <div
        data-testid="touch-move-zone"
        aria-label={t.movePadAria}
        onPointerDown={handleLeftPointerDown}
        onPointerMove={handleLeftPointerMove}
        onPointerUp={handleLeftPointerEnd}
        onPointerCancel={handleLeftPointerEnd}
        onLostPointerCapture={handleLeftPointerEnd}
        className="fixed left-0 top-[82px] bottom-0 w-[44%] pointer-events-auto touch-none"
      />

      {/* Right Floating Aim & Auto-Fire Joystick Zone */}
      <div
        data-testid="touch-aim-zone"
        aria-label={t.aimPadAria}
        onPointerDown={handleRightPointerDown}
        onPointerMove={handleRightPointerMove}
        onPointerUp={handleRightPointerEnd}
        onPointerCancel={handleRightPointerEnd}
        onLostPointerCapture={handleRightPointerEnd}
        className="fixed right-0 top-[82px] bottom-0 w-[44%] pointer-events-auto touch-none"
      />

      {/* Resting Left Stick Guide */}
      {!leftStick.active && (
        <div
          aria-hidden="true"
          className="fixed w-24 h-24 rounded-full border border-cyan-400/20 bg-slate-950/25 flex items-center justify-center pointer-events-none"
          style={{
            left: 'max(1.25rem, env(safe-area-inset-left))',
            bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="w-9 h-9 rounded-full border border-cyan-300/35 bg-cyan-400/15" />
        </div>
      )}

      {/* Active Floating Left Stick */}
      {leftStick.active && (
        <div
          aria-hidden="true"
          className="fixed w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-cyan-400/55 bg-cyan-950/30 backdrop-blur-[1px] pointer-events-none"
          style={{ left: leftStick.originX, top: leftStick.originY }}
        >
          <div
            className="w-10 h-10 rounded-full border border-cyan-200/90 bg-cyan-400/45 shadow-[0_0_16px_rgba(34,211,238,0.45)] absolute left-1/2 top-1/2 -ml-5 -mt-5"
            style={{ transform: `translate(${leftStick.knobX}px, ${leftStick.knobY}px)` }}
          />
        </div>
      )}

      {/* Resting Right Aim Stick Guide */}
      {!rightStick.active && (
        <div
          aria-hidden="true"
          className="fixed w-24 h-24 rounded-full border border-rose-400/20 bg-slate-950/25 flex items-center justify-center pointer-events-none"
          style={{
            right: 'max(1.25rem, env(safe-area-inset-right))',
            bottom: 'max(1.25rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="w-9 h-9 rounded-full border border-rose-300/35 bg-rose-400/15" />
        </div>
      )}

      {/* Active Floating Right Aim Stick */}
      {rightStick.active && (
        <div
          aria-hidden="true"
          className="fixed w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-rose-400/60 bg-rose-950/30 backdrop-blur-[1px] pointer-events-none"
          style={{ left: rightStick.originX, top: rightStick.originY }}
        >
          <div
            className="w-10 h-10 rounded-full border border-rose-200/90 bg-rose-400/50 shadow-[0_0_16px_rgba(244,63,94,0.45)] absolute left-1/2 top-1/2 -ml-5 -mt-5"
            style={{ transform: `translate(${rightStick.knobX}px, ${rightStick.knobY}px)` }}
          />
        </div>
      )}

      {/* Ergonomic Action Buttons (>=48x48 px, above right aim stick, clear of minimap) */}
      <div
        className="fixed z-30 flex items-center gap-2 pointer-events-auto touch-none"
        style={{
          right: 'max(0.75rem, env(safe-area-inset-right))',
          bottom: 'calc(max(1rem, env(safe-area-inset-bottom)) + 114px)',
        }}
      >
        {hud.canInteract && (
          <button
            type="button"
            data-testid="touch-interact-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onUnlockAudio();
              onInteract();
            }}
            className="min-w-[52px] h-12 px-3 rounded-full bg-emerald-500/35 border-2 border-emerald-300 text-emerald-100 font-mono text-[11px] font-bold shadow-[0_0_16px_rgba(16,185,129,0.5)] active:scale-95 transition-transform animate-pulse"
          >
            {t.interact}
          </button>
        )}

        {offhand && (
          <button
            type="button"
            data-testid="touch-offhand-btn"
            aria-label={offhand.name}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onUnlockAudio();
              onUseOffhand();
            }}
            className="relative w-12 h-12 rounded-md bg-[#171127]/90 border-2 flex items-center justify-center shadow-[2px_2px_0_#070310] active:translate-y-[1px] transition-transform"
            style={{
              borderColor: offhand.accent,
              boxShadow: `0 0 14px ${offhand.accent}45`,
            }}
          >
            <RelicIcon id={offhand.id} color={offhand.accent} className="w-6 h-6" />
            {isTotem && (
              <span className="absolute -bottom-1.5 px-1 rounded bg-amber-500 text-slate-950 font-mono text-[8px] font-extrabold leading-tight">
                {t.autoBadge}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          data-testid="touch-reload-btn"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUnlockAudio();
            onReload();
          }}
          className={`min-w-[52px] h-12 px-2.5 rounded-full font-mono text-[10px] font-bold flex items-center justify-center shadow-lg active:scale-95 transition-all border ${
            inActiveReloadWindow
              ? 'bg-amber-400/35 border-amber-300 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.65)] scale-105'
              : isReloading
                ? 'bg-sky-900/70 border-sky-400/60 text-sky-200'
                : 'bg-[#1d1532]/90 border-[#524670] text-[#f5eedc]'
          }`}
        >
          {inActiveReloadWindow ? t.activeReload : t.reload}
        </button>

        <button
          type="button"
          data-testid="touch-dash-btn"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onUnlockAudio();
            onDash();
          }}
          className={`w-[54px] h-[54px] rounded-full font-mono text-[11px] font-extrabold flex items-center justify-center shadow-lg active:scale-95 transition-all border-2 ${
            dashReady
              ? 'bg-cyan-500/30 border-cyan-300 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.4)]'
              : 'bg-[#140e24]/85 border-[#443860] text-[#9d8dbe] opacity-75'
          }`}
        >
          {t.dash}
        </button>
      </div>
    </div>
  );
}
