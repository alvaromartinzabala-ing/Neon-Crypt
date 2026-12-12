import { getRoomTypeLabel } from '../game/dungeon';
import type { HudSnapshot, MinimapRoomCell, WeaponHudSlot } from '../game/types';
import {
  HeartSocketIcon,
  PauseIcon,
  ShardIcon,
  ShieldSocketIcon,
  SoundIcon,
  UpgradeIcon,
  WeaponIcon,
} from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onTeleportRoom: (roomKey: string) => void;
  onSelectWeapon: (slotIndex: number) => void;
}

function Minimap({
  cells,
  gridSize,
  canFastTravelNow,
  onTeleportRoom,
}: {
  cells: MinimapRoomCell[];
  gridSize: number;
  canFastTravelNow: boolean;
  onTeleportRoom: (roomKey: string) => void;
}) {
  const cellMap = new Map<string, MinimapRoomCell>();
  let hasFastTravelTarget = false;
  for (const c of cells) {
    cellMap.set(`${c.gx},${c.gy}`, c);
    if (c.canFastTravel) hasFastTravelTarget = true;
  }

  const rows: number[] = [];
  for (let y = 0; y < gridSize; y++) rows.push(y);

  return (
    <div
      className="cyber-hud-cluster rounded-md p-1.5 pointer-events-auto"
      aria-label="Minimapa del piso"
    >
      <div
        className="grid gap-[2px]"
        style={{
          gridTemplateColumns: `repeat(${gridSize}, 13px)`,
          gridTemplateRows: `repeat(${gridSize}, 13px)`,
        }}
      >
        {rows.map((gy) =>
          rows.map((gx) => {
            const cell = cellMap.get(`${gx},${gy}`);
            if (!cell) {
              return (
                <div
                  key={`${gx},${gy}`}
                  className="w-[13px] h-[13px] rounded-[1px] bg-slate-900/45"
                />
              );
            }

            let bg = 'bg-slate-700/70 border-slate-500/70';
            if (cell.type === 'boss') {
              bg = 'bg-rose-600/90 border-rose-300';
            } else if (cell.type === 'treasure') {
              bg = 'bg-amber-400/90 border-amber-200';
            } else if (cell.type === 'shop') {
              bg = 'bg-emerald-500/85 border-emerald-200';
            } else if (cell.type === 'start') {
              bg = 'bg-teal-500/80 border-teal-200';
            } else if (cell.cleared) {
              bg = 'bg-sky-500/55 border-sky-300/80';
            } else if (cell.visited) {
              bg = 'bg-slate-600/90 border-slate-300/80';
            } else {
              bg = 'bg-slate-800/85 border-slate-500/70';
            }

            const label = getRoomTypeLabel(cell.type);
            const innerGlyph = cell.isCurrent ? (
              <span className="w-[5px] h-[5px] rounded-[1px] bg-white animate-minimap-current" />
            ) : cell.type === 'shop' ? (
              <span className="w-[4px] h-[4px] rotate-45 bg-amber-200" />
            ) : null;

            if (cell.canFastTravel) {
              return (
                <button
                  key={`${gx},${gy}`}
                  type="button"
                  tabIndex={-1}
                  data-fast-travel={cell.key}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTeleportRoom(cell.key);
                  }}
                  aria-label={`Teletransportar a ${label}`}
                  title={`${label} — Clic para teletransportar`}
                  className={`relative w-[13px] h-[13px] rounded-[2px] border ${bg} flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-sky-300 hover:z-10 transition-transform hover:scale-110`}
                >
                  {innerGlyph}
                </button>
              );
            }

            return (
              <div
                key={`${gx},${gy}`}
                className={`relative w-[13px] h-[13px] rounded-[2px] border ${bg} flex items-center justify-center`}
                title={label}
              >
                {innerGlyph}
              </div>
            );
          })
        )}
      </div>

      {/* Compact legend without pill boxes */}
      <div className="mt-1 flex items-center justify-between text-[9px] font-mono text-slate-400 px-0.5 leading-none gap-1">
        <span className="text-amber-300">Tesoro</span>
        <span aria-hidden="true">·</span>
        <span className="text-emerald-300">Tienda</span>
        <span aria-hidden="true">·</span>
        <span className="text-rose-400">Jefe</span>
      </div>
      {canFastTravelNow && hasFastTravelTarget && (
        <div className="mt-0.5 text-center text-[8px] font-mono text-sky-300/90 leading-tight">
          Clic sala: teletransporte
        </div>
      )}
    </div>
  );
}

function WeaponDock({
  weapons,
  onSelectWeapon,
}: {
  weapons: WeaponHudSlot[];
  onSelectWeapon: (slotIndex: number) => void;
}) {
  const slot1 = weapons[0];
  const slot2 = weapons[1] ?? null;

  return (
    <div
      className="flex items-end gap-2 pointer-events-auto"
      aria-label="Inventario de armas"
    >
      {[slot1, slot2].map((slot, idx) => {
        if (!slot) {
          return (
            <div
              key={`empty-${idx}`}
              className="cyber-hud-cluster rounded-md px-2.5 py-1.5 w-[172px] opacity-60 border-dashed border-slate-700/80"
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>[{idx + 1}] RANURA VACÍA</span>
              </div>
              <div className="mt-1 text-[10px] font-mono text-slate-500 truncate">
                Tesoro o Tienda
              </div>
            </div>
          );
        }

        const isInfinite = slot.maxAmmo === null;
        const ammoRatio =
          isInfinite || !slot.maxAmmo
            ? 1
            : Math.max(0, Math.min(1, (slot.ammo ?? 0) / slot.maxAmmo));

        return (
          <button
            key={`${slot.id}-${idx}`}
            type="button"
            tabIndex={-1}
            data-weapon-slot={idx}
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectWeapon(idx);
            }}
            aria-label={`Equipar ${slot.name}`}
            className={`cyber-hud-cluster rounded-md px-2.5 py-1.5 min-w-[202px] text-left transition-colors cursor-pointer ${
              slot.active
                ? 'border-sky-300/90 bg-slate-900/95'
                : 'border-slate-700/70 opacity-75 hover:opacity-100 hover:border-slate-500'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`text-[10px] font-mono ${
                    slot.active ? 'text-sky-300 font-bold' : 'text-slate-500'
                  }`}
                >
                  [{idx + 1}]
                </span>
                <WeaponIcon id={slot.id} color={slot.accent} className="w-4 h-4 shrink-0" />
                <span className="text-[11px] font-mono font-semibold text-slate-100 truncate">
                  {slot.name}
                </span>
              </div>
              <span
                className="text-[11px] font-mono tabular-nums font-bold shrink-0"
                style={{ color: slot.accent }}
              >
                {isInfinite ? '∞' : `${slot.ammo ?? 0}/${slot.maxAmmo}`}
              </span>
            </div>

            {/* Dedicated ammo bar */}
            <div className="mt-1.5 h-1 w-full bg-slate-800 rounded-[1px] overflow-hidden">
              <div
                className="h-full origin-left transition-transform duration-100"
                style={{
                  backgroundColor: slot.accent,
                  transform: `scaleX(${ammoRatio})`,
                }}
              />
            </div>
          </button>
        );
      })}

      <span className="hidden sm:inline-block pb-1 text-[10px] font-mono text-slate-400 hud-text-shadow">
        [Q/E · Rueda]
      </span>
    </div>
  );
}

export function GameHud({
  hud,
  onToggleMute,
  onTogglePause,
  onTeleportRoom,
  onSelectWeapon,
}: GameHudProps) {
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
        {/* TOP-LEFT: Hearts + Shield + Shards + Dash + Room/Enemy counter + Active Upgrades */}
        <div className="flex items-start gap-2">
          <div className="cyber-hud-cluster rounded-md px-3 py-2 min-w-[258px]">
            {/* Vitality Hearts + Energy Shield + Data Shards */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1" aria-label={`Vida ${hud.hp} de ${hud.maxHp}`}>
                {hearts.map((state, idx) => (
                  <HeartSocketIcon key={idx} state={state} />
                ))}
                {hud.shield > 0 && (
                  <div
                    className="ml-1 pl-1.5 border-l border-slate-700/80 flex items-center gap-0.5"
                    aria-label={`Escudo de energía ${hud.shield} de ${hud.maxShield}`}
                  >
                    {Array.from({ length: hud.shield }).map((_, idx) => (
                      <ShieldSocketIcon key={`sh-${idx}`} active />
                    ))}
                  </div>
                )}
              </div>

              <div
                className="flex items-center gap-1 pl-2 border-l border-slate-700/70"
                aria-label={`${hud.shards} Data Shards`}
                title="Data Shards"
              >
                <ShardIcon className="w-4 h-4" />
                <span
                  data-testid="shards-count"
                  className="text-xs font-mono font-bold tabular-nums text-emerald-300"
                >
                  {hud.shards}
                </span>
              </div>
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

        {/* TOP-RIGHT: Inline Utility Buttons + Interactive 7x7 Minimap */}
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

          <Minimap
            cells={hud.minimap}
            gridSize={hud.gridSize}
            canFastTravelNow={hud.canFastTravelNow}
            onTeleportRoom={onTeleportRoom}
          />
        </div>
      </div>

      {/* Bottom-Left Compact 2-Slot Weapon Dock */}
      <div className="flex items-end justify-between">
        <WeaponDock weapons={hud.weapons} onSelectWeapon={onSelectWeapon} />
        <div />
      </div>
    </div>
  );
}
