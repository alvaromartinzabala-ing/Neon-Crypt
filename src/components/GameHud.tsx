import { getRoomTypeLabel } from '../game/dungeon';
import type { HudSnapshot, MinimapRoomCell } from '../game/types';
import { HeartSocketIcon, PauseIcon, SoundIcon, UpgradeIcon } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
}

function Minimap({ cells, gridSize }: { cells: MinimapRoomCell[]; gridSize: number }) {
  const cellMap = new Map<string, MinimapRoomCell>();
  for (const c of cells) {
    cellMap.set(`${c.gx},${c.gy}`, c);
  }

  const rows: number[] = [];
  for (let y = 0; y < gridSize; y++) rows.push(y);

  return (
    <div
      className="cyber-hud-cluster rounded-md p-1.5"
      aria-label="Minimapa del piso"
    >
      <div
        className="grid gap-[2px]"
        style={{
          gridTemplateColumns: `repeat(${gridSize}, 11px)`,
          gridTemplateRows: `repeat(${gridSize}, 11px)`,
        }}
      >
        {rows.map((gy) =>
          rows.map((gx) => {
            const cell = cellMap.get(`${gx},${gy}`);
            if (!cell) {
              return (
                <div
                  key={`${gx},${gy}`}
                  className="w-[11px] h-[11px] rounded-[1px] bg-slate-900/45"
                />
              );
            }

            let bg = 'bg-slate-700/70 border-slate-500/70';
            if (cell.type === 'boss') {
              bg = 'bg-rose-600/90 border-rose-300';
            } else if (cell.type === 'treasure') {
              bg = 'bg-amber-400/90 border-amber-200';
            } else if (cell.type === 'start') {
              bg = 'bg-teal-500/80 border-teal-200';
            } else if (cell.cleared) {
              bg = 'bg-sky-500/55 border-sky-300/80';
            } else if (cell.visited) {
              bg = 'bg-slate-600/90 border-slate-300/80';
            } else {
              bg = 'bg-slate-800/85 border-slate-500/70';
            }

            return (
              <div
                key={`${gx},${gy}`}
                className={`relative w-[11px] h-[11px] rounded-[2px] border ${bg} flex items-center justify-center`}
                title={getRoomTypeLabel(cell.type)}
              >
                {cell.isCurrent && (
                  <span className="w-[5px] h-[5px] rounded-[1px] bg-white animate-minimap-current" />
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Compact legend without pill boxes */}
      <div className="mt-1 flex items-center justify-between text-[9px] font-mono text-slate-400 px-0.5 leading-none">
        <span className="text-amber-300">Tesoro</span>
        <span aria-hidden="true">·</span>
        <span className="text-rose-400">Jefe</span>
      </div>
    </div>
  );
}

export function GameHud({ hud, onToggleMute, onTogglePause }: GameHudProps) {
  const heartSlots = Math.ceil(hud.maxHp / 2);
  const hearts: Array<'full' | 'half' | 'empty'> = [];
  for (let i = 0; i < heartSlots; i++) {
    const remaining = hud.hp - i * 2;
    if (remaining >= 2) hearts.push('full');
    else if (remaining === 1) hearts.push('half');
    else hearts.push('empty');
  }

  const dashPct = Math.round(hud.dashReadyRatio * 100);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-3">
      {/* Top Row: Left Cluster | Center Boss Bar | Right Utility + Minimap */}
      <div className="flex items-start justify-between gap-4">
        {/* TOP-LEFT: Hearts + Dash + Room/Enemy counter + Active Upgrades */}
        <div className="flex items-start gap-2">
          <div className="cyber-hud-cluster rounded-md px-3 py-2 min-w-[235px]">
            {/* Vitality Hearts */}
            <div className="flex items-center gap-1" aria-label={`Vida ${hud.hp} de ${hud.maxHp}`}>
              {hearts.map((state, idx) => (
                <HeartSocketIcon key={idx} state={state} />
              ))}
            </div>

            {/* Dash cooldown gauge */}
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-[10px] font-mono tracking-wider text-slate-400 w-9">
                DASH
              </span>
              <div className="h-1.5 flex-1 bg-slate-800 rounded-[2px] overflow-hidden">
                <div
                  className={`h-full transition-transform duration-75 origin-left ${
                    dashPct >= 100 ? 'bg-sky-400' : 'bg-sky-500/60'
                  }`}
                  style={{ transform: `scaleX(${hud.dashReadyRatio})` }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-sky-300 w-9 text-right">
                {dashPct >= 100 ? 'LISTO' : `${dashPct}%`}
              </span>
            </div>

            {/* Room status + remaining enemies (unboxed clean metadata) */}
            <div className="mt-1.5 pt-1.5 border-t border-slate-700/60 flex items-center gap-2 text-[11px] font-mono text-slate-300 tabular-nums">
              <span className="truncate text-slate-200">
                {getRoomTypeLabel(hud.currentRoomType)}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span>
                {hud.roomsCleared}/{hud.totalRooms}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className={hud.enemiesRemaining > 0 ? 'text-rose-400 font-semibold' : 'text-teal-300'}>
                {hud.enemiesRemaining > 0 ? `${hud.enemiesRemaining} hostiles` : 'Despejada'}
              </span>
            </div>
          </div>

          {/* Active upgrades in current run */}
          {hud.activeUpgrades.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-1.5 max-w-[180px]"
              aria-label="Mejoras activas"
            >
              {hud.activeUpgrades.map((u) => (
                <div
                  key={u.id}
                  title={`${u.name}${u.stacks > 1 ? ` (x${u.stacks})` : ''}`}
                  className="cyber-hud-cluster rounded-[4px] px-1.5 py-1 flex items-center gap-1"
                >
                  <UpgradeIcon id={u.id} color={u.accent} className="w-4 h-4" />
                  {u.stacks > 1 && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-200">
                      ×{u.stacks}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* TOP-CENTER: Boss Health Bar (only in Boss fight) or transient Room Banner */}
        <div className="flex-1 flex flex-col items-center max-w-md mx-auto">
          {hud.boss && (
            <div className="w-full cyber-hud-cluster rounded-md px-4 py-2 border-rose-500/50">
              <div className="flex items-baseline justify-between gap-3 mb-1">
                <div className="flex items-center gap-2">
                  <span
                    className="text-lg font-extrabold tracking-wider text-rose-400"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {hud.boss.name}
                  </span>
                  {hud.boss.enraged && (
                    <span className="text-[11px] font-mono text-amber-300 font-semibold">
                      · FASE II ENFURECIDO
                    </span>
                  )}
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-300">
                  {hud.boss.hp} / {hud.boss.maxHp}
                </span>
              </div>
              <div className="relative h-2.5 w-full bg-slate-900 rounded-[2px] overflow-hidden border border-rose-950">
                {/* Trailing damage ghost bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-amber-300/70 origin-left"
                  style={{
                    width: `${Math.max(0, (hud.boss.ghostHp / hud.boss.maxHp) * 100)}%`,
                  }}
                />
                {/* Live HP bar */}
                <div
                  className={`absolute inset-y-0 left-0 origin-left ${
                    hud.boss.enraged ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{
                    width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.bannerText && !hud.boss && (
            <div
              className={`mt-2 px-3 py-1 text-xs font-mono tracking-wider hud-text-shadow ${
                hud.bannerTone === 'danger'
                  ? 'text-rose-400'
                  : hud.bannerTone === 'gold'
                    ? 'text-amber-300'
                    : 'text-teal-300'
              }`}
            >
              {hud.bannerText}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Inline Utility Buttons + Compact 7x7 Minimap */}
        <div className="flex items-start gap-2">
          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? 'Activar sonido' : 'Silenciar sonido'}
              title={hud.muted ? 'Activar sonido [M]' : 'Silenciar sonido [M]'}
              className="cyber-hud-cluster w-9 h-9 rounded-md flex items-center justify-center text-slate-200 hover:text-sky-300 hover:border-sky-400/60 transition-colors cursor-pointer"
            >
              <SoundIcon muted={hud.muted} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label="Pausar partida"
              title="Pausa [P / Esc]"
              className="cyber-hud-cluster w-9 h-9 rounded-md flex items-center justify-center text-slate-200 hover:text-sky-300 hover:border-sky-400/60 transition-colors cursor-pointer"
            >
              <PauseIcon />
            </button>
          </div>

          <Minimap cells={hud.minimap} gridSize={hud.gridSize} />
        </div>
      </div>

      {/* Bottom safe empty strip to keep >=85% viewport unobstructed */}
      <div />
    </div>
  );
}
