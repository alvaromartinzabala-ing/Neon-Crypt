import type { HudSnapshot, FloorNumber, FloorTheme, MinimapRoomCell, OffhandHudSlot, WeaponHudSlot } from '../game/types';
import { getLocalizedFloor, getLocalizedRoomLabel, getStrings } from '../game/i18n';
import { formatKeyCode, GameSettings, Language, MinimapSize } from '../game/settings';
import {
  HeartSocketIcon,
  PauseIcon,
  RelicIcon,
  ShardIcon,
  ShieldSocketIcon,
  SoundIcon,
  UpgradeIcon,
  WeaponIcon,
} from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  touchUiActive?: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onTeleportRoom: (roomKey: string) => void;
  onUseOffhand: () => void;
  onToggleDamageNumbers?: () => void;
  onToggleMinimap?: () => void;
}

function Minimap({
  cells,
  gridSize,
  onTeleportRoom,
  onToggleMinimap,
  language,
  minimapExpanded,
  floorNumber,
  totalFloors,
  floorTheme,
  settings,
  compactMobile = false,
}: {
  cells: MinimapRoomCell[];
  gridSize: number;
  onTeleportRoom: (roomKey: string) => void;
  onToggleMinimap?: () => void;
  language: Language;
  minimapExpanded: boolean;
  floorNumber: FloorNumber;
  totalFloors: number;
  floorTheme: FloorTheme;
  settings: GameSettings;
  compactMobile?: boolean;
}) {
  const strings = getStrings(language).hud;
  const cellMap = new Map<string, MinimapRoomCell>();
  for (const c of cells) {
    cellMap.set(`${c.gx},${c.gy}`, c);
  }

  const discovered = cells.filter((c) => c.discovered);
  if (discovered.length === 0) {
    return null;
  }

  let minX = discovered[0].gx;
  let maxX = discovered[0].gx;
  let minY = discovered[0].gy;
  let maxY = discovered[0].gy;
  for (const c of discovered) {
    if (c.gx < minX) minX = c.gx;
    if (c.gx > maxX) maxX = c.gx;
    if (c.gy < minY) minY = c.gy;
    if (c.gy > maxY) maxY = c.gy;
  }
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;

  const gapPx = 3;
  const compactTargets: Record<MinimapSize, number> = { small: 14, medium: 17, large: 20 };
  const expandedTargets: Record<MinimapSize, number> = { small: 18, medium: 22, large: 26 };
  const compactMaxBoard: Record<MinimapSize, number> = { small: 120, medium: 144, large: 168 };
  const expandedMaxBoard: Record<MinimapSize, number> = { small: 144, medium: 172, large: 198 };
  const targetCell = (minimapExpanded ? expandedTargets : compactTargets)[settings.minimapSize];
  const rawMaxBoard = (minimapExpanded ? expandedMaxBoard : compactMaxBoard)[settings.minimapSize];
  const maxBoardPx = compactMobile && !minimapExpanded ? Math.min(rawMaxBoard, 98) : rawMaxBoard;
  // gridSize keeps the caller-facing prop meaningful and bounds the span.
  const maxSpan = Math.min(Math.max(cols, rows, 1), gridSize);
  const minCell = compactMobile && !minimapExpanded ? 8 : 11;
  const cellSize = Math.max(
    minCell,
    Math.min(targetCell, Math.floor((maxBoardPx - gapPx * (maxSpan - 1)) / maxSpan)),
  );

  const themeAccent: string = {
    crypt: 'text-cyan-400',
    reactor: 'text-amber-400',
    void: 'text-fuchsia-400',
    foundry: 'text-orange-400',
    cryo: 'text-sky-200',
  }[floorTheme];

  const gyRange = Array.from({ length: rows }, (_, i) => minY + i);
  const gxRange = Array.from({ length: cols }, (_, i) => minX + i);

  return (
    <div
      data-testid="hud-minimap"
      className="relative z-30 cyber-hud-cluster rounded-md p-1.5 pointer-events-auto flex flex-col items-center"
      style={{ opacity: settings.minimapOpacity }}
      aria-label={strings.minimapLabel}
    >
      <div className="flex items-center justify-between gap-2.5 w-full mb-1 px-0.5">
        {settings.minimapShowFloorNumber && (
          <span
            className={`text-[10px] font-mono text-slate-400 whitespace-nowrap ${themeAccent}`}
          >
            {strings.floorShort}{floorNumber}/{totalFloors} ·{' '}
            {getLocalizedFloor(floorNumber, language).name}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMinimap?.();
          }}
          aria-label={strings.minimapToggleHint}
          title={strings.minimapToggleHint}
          className="text-[10px] font-mono whitespace-nowrap text-sky-400 underline underline-offset-2 decoration-sky-400/40 hover:text-sky-300 hover:decoration-sky-300 transition-colors"
        >
          {compactMobile ? '' : '[Tab] '}
          {minimapExpanded ? strings.minimapExpanded : strings.minimapSimple}
        </button>
      </div>

      <div
        className="grid gap-[3px]"
        style={{
          gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
        }}
      >
        {gyRange.map((gy) =>
          gxRange.map((gx) => {
            const cell = cellMap.get(`${gx},${gy}`);
            if (!cell) {
              return (
                <div key={`${gx},${gy}`} aria-hidden="true" style={{ width: cellSize, height: cellSize }} />
              );
            }

            // Modo simple: estilo uniforme para salas normales/tienda/tesoro
            // sin revelar sus iconos ni colores. Solo el jefe se distingue.
            let bg: string;
            if (!minimapExpanded && cell.type !== 'boss') {
              bg = 'bg-slate-700/70 border-slate-500/70';
            } else if (cell.type === 'boss') {
              bg = 'bg-rose-600/90 border-rose-300';
            } else if (cell.type === 'treasure') {
              bg = settings.minimapShowTreasure
                ? 'bg-amber-400/90 border-amber-200'
                : 'bg-slate-700/70 border-slate-500/70';
            } else if (cell.type === 'shop') {
              bg = settings.minimapShowShop
                ? 'bg-emerald-500/85 border-emerald-200'
                : 'bg-slate-700/70 border-slate-500/70';
            } else if (cell.type === 'start') {
              bg = 'bg-teal-500/80 border-teal-200';
            } else if (cell.cleared) {
              bg = 'bg-sky-500/55 border-sky-300/80';
            } else if (cell.visited) {
              bg = 'bg-slate-600/90 border-slate-300/80';
            } else {
              bg = 'bg-slate-800/85 border-slate-500/70';
            }

            const label = getLocalizedRoomLabel(cell.type, language);
            const connectors = (
              <>
                {cell.doors.north && (
                  <span className="pointer-events-none absolute -top-[4px] left-1/2 -translate-x-1/2 w-[4px] h-[3px] bg-teal-300/65" />
                )}
                {cell.doors.south && (
                  <span className="pointer-events-none absolute -bottom-[4px] left-1/2 -translate-x-1/2 w-[4px] h-[3px] bg-teal-300/65" />
                )}
                {cell.doors.west && (
                  <span className="pointer-events-none absolute -left-[4px] top-1/2 -translate-y-1/2 w-[3px] h-[4px] bg-teal-300/65" />
                )}
                {cell.doors.east && (
                  <span className="pointer-events-none absolute -right-[4px] top-1/2 -translate-y-1/2 w-[3px] h-[4px] bg-teal-300/65" />
                )}
              </>
            );

            const innerGlyph = cell.isCurrent ? (
              <span className="w-[42%] h-[42%] min-w-[6px] min-h-[6px] rounded-[1px] bg-white animate-minimap-current" />
            ) : cell.type === 'boss' ? (
              <span className="w-[36%] h-[36%] min-w-[5px] min-h-[5px] rotate-45 bg-rose-200" />
            ) : minimapExpanded && cell.type === 'shop' && settings.minimapShowShop ? (
              <span className="w-[36%] h-[36%] min-w-[5px] min-h-[5px] rotate-45 bg-amber-200" />
            ) : minimapExpanded && cell.type === 'treasure' && settings.minimapShowTreasure ? (
              <span className="w-[36%] h-[36%] min-w-[5px] min-h-[5px] bg-amber-300" />
            ) : null;

            const baseClasses = `relative rounded-[2px] border ${bg} flex items-center justify-center`;
            const cellStyle = { width: cellSize, height: cellSize };

            if (minimapExpanded && cell.canFastTravel) {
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
                  aria-label={`${strings.fastTravelHint} ${label}`}
                  title={`${label} · ${strings.fastTravelHint}`}
                  style={cellStyle}
                  className={`${baseClasses} cursor-pointer hover:ring-2 hover:ring-sky-300 hover:z-10 transition-transform hover:scale-110`}
                >
                  {connectors}
                  {innerGlyph}
                </button>
              );
            }

            return (
              <div
                key={`${gx},${gy}`}
                style={cellStyle}
                className={baseClasses}
                title={
                  !minimapExpanded && cell.type !== 'boss'
                    ? getLocalizedRoomLabel('combat', language)
                    : label
                }
              >
                {connectors}
                {innerGlyph}
              </div>
            );
          })
        )}
      </div>

      {minimapExpanded && settings.minimapShowLegend && (
        <div className="mt-1.5 flex items-center justify-between text-[9px] font-mono text-slate-400 px-0.5 leading-none gap-1.5">
          {settings.minimapShowTreasure && (
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-[1px] bg-amber-400" />
              {strings.minimapLegendTreasure}
            </span>
          )}
          {settings.minimapShowShop && (
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-[1px] bg-emerald-400" />
              {strings.minimapLegendShop}
            </span>
          )}
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-rose-500" />
            {strings.minimapLegendBoss}
          </span>
        </div>
      )}
    </div>
  );
}

function WeaponDock({
  weapons,
  offhandRelic,
  aegisActiveRemaining,
  useOffhandKey,
  onUseOffhand,
  language,
  compact = false,
}: {
  weapons: WeaponHudSlot[];
  offhandRelic: OffhandHudSlot | null;
  aegisActiveRemaining: number;
  useOffhandKey: string;
  onUseOffhand: () => void;
  language: 'es' | 'en';
  compact?: boolean;
}) {
  const strings = getStrings(language).hud;
  const slot1 = weapons[0];
  const offhandKeyLabel = formatKeyCode(useOffhandKey, language);

  return (
    <div
      data-testid="hud-weapon-dock"
      className="relative z-30 flex items-end gap-1.5 sm:gap-2 pointer-events-auto"
      aria-label={strings.weaponInventoryLabel}
    >
      {slot1 && (() => {
        const magRatio = Math.max(0, Math.min(1, slot1.magAmmo / slot1.magSize));
        const isMagEmpty = slot1.magAmmo <= 0;
        return (
          <div
            data-weapon-slot={0}
            className={`cyber-hud-cluster rounded-md text-left border-sky-300/90 bg-slate-900/95 ${
              compact ? 'px-2 py-1 min-w-[108px] min-h-[44px] flex flex-col justify-center' : 'px-2.5 py-1.5 min-w-[178px]'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                {slot1.empowered && (
                  <span
                    className="text-amber-400"
                    aria-hidden="true"
                    title={strings.empoweredShotsTitle}
                  >
                    ✦
                  </span>
                )}
                <WeaponIcon id={slot1.id} color={slot1.accent} className="w-4 h-4 shrink-0" />
                <span className={`${compact ? 'text-[10px] max-w-[66px]' : 'text-[11px]'} font-mono font-semibold text-slate-100 truncate`}>
                  {slot1.name}
                </span>
              </div>
              <div className="flex items-baseline gap-1 text-right shrink-0">
                <span
                  className="text-[11px] font-mono tabular-nums font-bold"
                  style={{ color: isMagEmpty ? '#fb7185' : slot1.accent }}
                >
                  {slot1.magAmmo}/{slot1.magSize}
                </span>
                {!compact && (
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    · ∞
                  </span>
                )}
              </div>
            </div>

            <div className="mt-1 h-1 w-full bg-slate-800 rounded-[1px] overflow-hidden">
              <div
                className="h-full origin-left transition-transform duration-100"
                style={{
                  backgroundColor: isMagEmpty ? '#fb7185' : slot1.accent,
                  transform: `scaleX(${magRatio})`,
                }}
              />
            </div>
          </div>
        );
      })()}

      {offhandRelic ? (
        <button
          type="button"
          tabIndex={-1}
          data-testid="hud-offhand-slot"
          onClick={(e) => {
            e.currentTarget.blur();
            onUseOffhand();
          }}
          aria-label={offhandRelic.name}
          className={`cyber-hud-cluster rounded-md text-left transition-colors cursor-pointer bg-slate-900/95 ${
            compact ? 'px-2 py-1 min-w-[92px] min-h-[44px] flex flex-col justify-center' : 'px-2.5 py-1.5 min-w-[168px]'
          }`}
          style={{
            borderColor: `${offhandRelic.accent}cc`,
            boxShadow: `0 0 12px ${offhandRelic.accent}24`,
          }}
        >
          <div className="flex items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {!compact && (
                <span
                  className="text-[10px] font-mono font-bold shrink-0"
                  style={{ color: offhandRelic.accent }}
                >
                  {offhandRelic.mode === 'passive_auto' ? strings.autoBadge : `[${offhandKeyLabel}]`}
                </span>
              )}
              <RelicIcon id={offhandRelic.id} color={offhandRelic.accent} className="w-4 h-4 shrink-0" />
              <span className={`${compact ? 'text-[10px] max-w-[60px]' : 'text-[11px]'} font-mono font-semibold text-slate-100 truncate`}>
                {offhandRelic.name}
              </span>
            </div>
            {offhandRelic.mode === 'passive_auto' && compact && (
              <span className="text-[9px] font-mono font-bold px-1 rounded bg-amber-500/20 text-amber-300 border border-amber-400/50">
                {strings.autoBadge}
              </span>
            )}
          </div>
          <div className="mt-1 h-1 w-full bg-slate-800 rounded-[1px] overflow-hidden">
            <div
              className="h-full w-full"
              style={{ backgroundColor: offhandRelic.accent }}
            />
          </div>
        </button>
      ) : !compact ? (
        <div
          data-testid="hud-offhand-slot"
          className="cyber-hud-cluster rounded-md px-2.5 py-1.5 min-w-[144px] opacity-55 border-dashed border-slate-700/80"
        >
          <div className="text-[10px] font-mono text-slate-500 truncate">
            [{offhandKeyLabel}] {strings.offhandLabel}: {strings.emptySlot}
          </div>
          <div className="mt-1.5 h-1 w-full bg-slate-800/70 rounded-[1px]" />
        </div>
      ) : null}

      {aegisActiveRemaining > 0 && (
        <div
          data-testid="hud-aegis-badge"
          className="cyber-hud-cluster rounded-md px-2 py-1 border-cyan-300/85 bg-cyan-950/75 text-[10px] font-mono font-bold text-cyan-200 tabular-nums"
        >
          {strings.aegisActiveLabel} {aegisActiveRemaining.toFixed(1)}s
        </div>
      )}
    </div>
  );
}

export function GameHud({
  hud,
  touchUiActive = false,
  onToggleMute,
  onTogglePause,
  onTeleportRoom,
  onUseOffhand,
  onToggleDamageNumbers,
  onToggleMinimap,
}: GameHudProps) {
  const strings = getStrings(hud.settings.language).hud;

  if (hud.phase === 'title') {
    if (!hud.settings.showFps) return null;
    let fpsColorClass = 'text-emerald-300 border-emerald-500/40 bg-slate-900/80';
    if (hud.fps < 30) {
      fpsColorClass = 'text-rose-400 border-rose-500/40 bg-slate-900/80';
    } else if (hud.fps < 55) {
      fpsColorClass = 'text-amber-300 border-amber-500/40 bg-slate-900/80';
    }
    return (
      <div className="fixed top-3 left-3 z-50 pointer-events-none">
        <div className={`cyber-hud-cluster px-2 py-1 rounded border text-[11px] font-mono tabular-nums flex items-center gap-1.5 ${fpsColorClass}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
          <span>{strings.fpsLabel}: {Math.round(hud.fps)}</span>
        </div>
      </div>
    );
  }

  const heartSlots = Math.ceil(hud.maxHp / 2);
  const compactHearts = touchUiActive && heartSlots > 5;
  const hearts: Array<'full' | 'half' | 'empty'> = [];
  for (let i = 0; i < heartSlots; i++) {
    const remaining = hud.hp - i * 2;
    if (remaining >= 2) hearts.push('full');
    else if (remaining === 1) hearts.push('half');
    else hearts.push('empty');
  }

  const dashPct = Math.round(hud.dashReadyRatio * 100);

  let fpsColorClass = 'text-emerald-300 border-emerald-500/40 bg-slate-900/80';
  if (hud.fps < 30) {
    fpsColorClass = 'text-rose-400 border-rose-500/40 bg-slate-900/80';
  } else if (hud.fps < 55) {
    fpsColorClass = 'text-amber-300 border-amber-500/40 bg-slate-900/80';
  }

  return (
    <>
    <div
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-2 sm:p-3"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
      }}
    >
      {/* Top Row: Left Cluster | Center Boss Bar | Right Utility + Minimap */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div
          className={`relative z-10 flex items-start ${
            touchUiActive ? 'flex-col gap-1.5' : 'gap-2'
          }`}
        >
          <div className="flex flex-col gap-1.5 sm:gap-2 items-start">
            {hud.settings.showFps && (
              <div className={`cyber-hud-cluster px-2 py-1 rounded border text-[11px] font-mono tabular-nums flex items-center gap-1.5 ${fpsColorClass}`}>
                <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                <span>{strings.fpsLabel}: {Math.round(hud.fps)}</span>
              </div>
            )}
            <div
              className={`cyber-hud-cluster rounded-md ${
                touchUiActive
                  ? 'px-2 py-1.5 min-w-[172px] sm:min-w-[210px]'
                  : 'px-3 py-2 min-w-[238px]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  data-testid="hud-hearts"
                  className={`flex flex-wrap items-center ${
                    compactHearts
                      ? 'gap-0.5 max-w-[116px]'
                      : touchUiActive
                        ? 'gap-0.5 max-w-[144px]'
                        : 'gap-1 max-w-[168px]'
                  }`}
                  aria-label={`${strings.hpLabel} ${hud.hp} / ${hud.maxHp}`}
                >
                  {hearts.map((state, idx) => (
                    <HeartSocketIcon
                      key={idx}
                      state={state}
                      className={compactHearts ? 'w-[18px] h-[18px] shrink-0' : 'w-6 h-6 shrink-0'}
                    />
                  ))}
                  {hud.shield > 0 && (
                    <div
                      className="ml-0.5 pl-1.5 border-l border-slate-700/80 flex items-center gap-0.5"
                      aria-label={`${strings.shieldLabel} ${hud.shield} / ${hud.maxShield}`}
                    >
                      {Array.from({ length: hud.shield }).map((_, idx) => (
                        <ShieldSocketIcon
                          key={`sh-${idx}`}
                          active
                          className={compactHearts ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div
                  className="flex items-center gap-1 pl-2 border-l border-slate-700/70 shrink-0"
                  aria-label={`${hud.shards} ${strings.shardsLabel}`}
                  title={strings.shardsLabel}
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

              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-[10px] font-mono tracking-wider text-slate-400 w-9">
                  {strings.dash}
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
                  {dashPct >= 100 ? strings.dashReady : `${dashPct}%`}
                </span>
              </div>

              <div className="mt-1.5 pt-1.5 border-t border-slate-700/60 flex items-center gap-2 text-[11px] font-mono text-slate-300 tabular-nums">
                <span className="truncate text-slate-200">
                  {getLocalizedRoomLabel(hud.currentRoomType, hud.settings.language)}
                </span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="text-slate-200">
                  {strings.floorShort}{hud.floorNumber}/{hud.totalFloors}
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
                  {hud.enemiesRemaining > 0 ? `${hud.enemiesRemaining} ${strings.hostiles}` : strings.clear}
                </span>
              </div>
            </div>
          </div>

          {hud.activeUpgrades.length > 0 && (
            <div
              className={`flex flex-wrap items-center gap-1 ${
                touchUiActive ? 'max-w-[231px]' : 'max-w-[180px] gap-1.5'
              }`}
              aria-label={strings.activeUpgradesLabel}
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

        <div className={`relative z-10 flex-1 flex flex-col items-center mx-auto min-w-0 ${touchUiActive ? 'max-w-[210px] sm:max-w-sm' : 'max-w-md'}`}>
          {hud.boss && (
            <div className={`w-full cyber-hud-cluster rounded-md border-rose-500/50 ${touchUiActive ? 'px-2 py-1' : 'px-4 py-2'}`}>
              <div className={`flex items-baseline justify-between gap-2 ${touchUiActive ? 'mb-0.5' : 'gap-3 mb-1'}`}>
                <div className={`flex items-center flex-wrap ${touchUiActive ? 'gap-1' : 'gap-2'}`}>
                  <span
                    className={`${touchUiActive ? 'text-sm leading-tight' : 'text-lg'} font-extrabold tracking-wider ${
                      hud.boss.bossId === 'ibera_lord'
                        ? 'text-cyan-300'
                        : hud.boss.bossId === 'nameless'
                          ? 'text-fuchsia-300'
                          : hud.boss.bossId === 'crucible'
                            ? 'text-orange-300'
                            : hud.boss.bossId === 'cryo_seraph'
                              ? 'text-sky-100'
                              : 'text-rose-400'
                    }`}
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {hud.boss.name || strings.bossName}
                  </span>
                  {(hud.boss.maxPhases ?? 2) > 2 ? (
                    <span className={`${touchUiActive ? 'text-[9px]' : 'text-[11px]'} font-mono text-amber-300 font-semibold`}>
                      ·{' '}
                      {strings.bossPhaseFmt
                        .replace('{phase}', String(hud.boss.phase ?? 1))
                        .replace('{max}', String(hud.boss.maxPhases ?? 3))}
                    </span>
                  ) : (
                    hud.boss.enraged && (
                      <span className={`${touchUiActive ? 'text-[9px]' : 'text-[11px]'} font-mono text-amber-300 font-semibold`}>
                        · {strings.bossPhase2}
                      </span>
                    )
                  )}
                  {hud.boss.invulnerable && (
                    <span className={`${touchUiActive ? 'px-1 py-0 text-[8px]' : 'px-1.5 py-0.5 text-[10px]'} rounded bg-cyan-500/20 border border-cyan-300/60 font-mono text-cyan-200 font-bold tracking-wider`}>
                      {strings.bossInvulnerable}
                    </span>
                  )}
                </div>
                <span className={`${touchUiActive ? 'text-[10px]' : 'text-xs'} font-mono tabular-nums text-slate-300 whitespace-nowrap`}>
                  {hud.boss.hp} / {hud.boss.maxHp}
                </span>
              </div>
              <div className="relative h-2.5 w-full bg-slate-900 rounded-[2px] overflow-hidden border border-rose-950">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-300/70 origin-left"
                  style={{
                    width: `${Math.max(0, (hud.boss.ghostHp / hud.boss.maxHp) * 100)}%`,
                  }}
                />
                <div
                  className={`absolute inset-y-0 left-0 origin-left ${
                    hud.boss.invulnerable
                      ? 'bg-cyan-400'
                      : hud.boss.enraged
                        ? 'bg-amber-400'
                        : hud.boss.bossId === 'ibera_lord'
                          ? 'bg-cyan-500'
                          : hud.boss.bossId === 'nameless'
                            ? 'bg-fuchsia-500'
                            : hud.boss.bossId === 'crucible'
                              ? 'bg-orange-500'
                              : hud.boss.bossId === 'cryo_seraph'
                                ? 'bg-sky-200'
                                : 'bg-rose-500'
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
              className={`mt-2 px-3 py-1 rounded-md border bg-slate-900/80 text-xs font-mono tracking-wider hud-text-shadow cyber-hud-cluster ${
                hud.bannerTone === 'danger'
                  ? 'text-rose-400 border-rose-500/30'
                  : hud.bannerTone === 'gold'
                    ? 'text-amber-300 border-amber-500/30'
                    : 'text-teal-300 border-teal-500/30'
              }`}
            >
              {hud.bannerText}
            </div>
          )}
        </div>

        <div className="relative z-30 flex items-start gap-1.5 sm:gap-2">
          <div
            className={`flex gap-1.5 pointer-events-auto ${
              touchUiActive ? 'flex-row items-center' : 'flex-col'
            }`}
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? strings.unmute : strings.mute}
              title={hud.muted ? `${strings.unmute} [M]` : `${strings.mute} [M]`}
              className={`cyber-hud-cluster rounded-md flex items-center justify-center text-slate-200 hover:text-sky-300 hover:border-sky-400/60 transition-colors cursor-pointer ${
                touchUiActive ? 'w-11 h-11' : 'w-9 h-9'
              }`}
            >
              <SoundIcon muted={hud.muted} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-pause-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              aria-label={strings.pause}
              title={`${strings.pause} [${formatKeyCode(hud.settings.keybinds.pause, hud.settings.language)} / Esc]`}
              className={`cyber-hud-cluster rounded-md flex items-center justify-center text-slate-200 hover:text-sky-300 hover:border-sky-400/60 transition-colors cursor-pointer ${
                touchUiActive ? 'w-11 h-11' : 'w-9 h-9'
              }`}
            >
              <PauseIcon />
            </button>
            {onToggleDamageNumbers && !touchUiActive && (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleDamageNumbers();
                }}
                aria-label={strings.dmgNumbersToggle}
                title={strings.dmgNumbersToggle}
                className={`cyber-hud-cluster w-9 h-9 rounded-md flex items-center justify-center text-slate-200 hover:text-sky-300 hover:border-sky-400/60 transition-colors cursor-pointer ${
                  hud.showDamageNumbers ? '' : 'opacity-45'
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4"
                  fill="none"
                  aria-hidden="true"
                >
                  <text
                    x="12"
                    y="16"
                    fontFamily="monospace"
                    fontWeight="bold"
                    fontSize="11"
                    fill="#facc15"
                    textAnchor="middle"
                  >
                    12
                  </text>
                  <path
                    d="M9 8l-2 2M15 8l2 2M9 16l-2-2M15 16l2-2"
                    stroke="#facc15"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}
          </div>

          <Minimap
            cells={hud.minimap}
            gridSize={hud.gridSize}
            onTeleportRoom={onTeleportRoom}
            onToggleMinimap={onToggleMinimap}
            language={hud.settings.language}
            minimapExpanded={hud.minimapExpanded}
            floorNumber={hud.floorNumber}
            totalFloors={hud.totalFloors}
            floorTheme={hud.floorTheme}
            settings={hud.settings}
            compactMobile={touchUiActive}
          />
        </div>
      </div>

      <div
        className={`flex items-end gap-2 sm:gap-3 ${
          touchUiActive ? 'justify-center pb-0.5' : 'justify-between'
        }`}
      >
        <WeaponDock
          weapons={hud.weapons}
          offhandRelic={hud.offhandRelic}
          aegisActiveRemaining={hud.aegisActiveRemaining}
          useOffhandKey={hud.settings.keybinds.useOffhand}
          onUseOffhand={onUseOffhand}
          language={hud.settings.language}
          compact={touchUiActive}
        />
        {hud.reloadProgress !== null && (
          <div className={`flex flex-col items-end gap-1 ${touchUiActive ? 'w-[130px]' : 'w-[200px]'}`}>
            <span className="text-[10px] font-mono tabular-nums">
              {hud.activeReloadLocked
                ? strings.reloadLocked
                : `${strings.reloading} ${Math.round(hud.reloadProgress * 100)}%`}
            </span>
            <div
              className="relative h-2 w-full bg-slate-800 rounded-[2px] overflow-hidden border border-slate-600/80"
            >
              {!hud.activeReloadLocked && (
                <span
                  className="absolute inset-y-0 bg-amber-400/35 border-x border-amber-300/90"
                  style={{
                    left: `${Math.max(0, Math.min(1, hud.reloadWindowStart)) * 100}%`,
                    width: `${Math.max(0, Math.min(1, hud.reloadWindowEnd - hud.reloadWindowStart)) * 100}%`,
                  }}
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative h-full origin-left transition-transform duration-75 ${
                  hud.activeReloadLocked ? 'bg-rose-500' : 'bg-sky-400'
                }`}
                style={{
                  transform: `scaleX(${Math.max(0, Math.min(1, hud.reloadProgress))})`,
                }}
              />
            </div>
          </div>
        )}
        {!touchUiActive && <div />}
      </div>

      {hud.bossIntro && hud.phase === 'playing' && (
        <div
          className="fixed inset-x-0 bottom-24 z-20 flex justify-center pointer-events-none px-4"
          style={{ opacity: hud.bossIntro.alpha }}
        >
          <div
            className="px-7 py-3 rounded-lg bg-slate-950/90 backdrop-blur-md border-2 text-center shadow-2xl"
            style={{ borderColor: hud.bossIntro.accent }}
          >
            <div
              className="text-2xl sm:text-3xl font-black tracking-[0.22em] uppercase"
              style={{ color: hud.bossIntro.accent, fontFamily: 'var(--font-display)' }}
            >
              {hud.bossIntro.name}
            </div>
            <div className="mt-1 text-xs font-mono tracking-widest text-slate-300 uppercase">
              {hud.bossIntro.subtitle}
            </div>
          </div>
        </div>
      )}
    </div>

    {hud.floorTransition && (
      <div
        className="fixed inset-0 z-40 flex flex-col items-center justify-center pointer-events-auto px-4"
        style={{
          backgroundColor: `rgba(9, 11, 16, ${Math.max(0, Math.min(1, hud.floorTransition.alpha))})`,
        }}
      >
        {hud.floorTransition.stage === 'title_hold' && (
          <div className="text-center">
            <div
              className="text-4xl sm:text-5xl font-black tracking-[0.24em] text-cyan-300 drop-shadow-[0_0_24px_rgba(34,211,238,0.5)] uppercase"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {getLocalizedFloor(hud.floorTransition.floorNumber, hud.settings.language).banner}
            </div>
            <div className="mt-2 text-sm font-mono tracking-wider text-slate-300">
              {getLocalizedFloor(hud.floorTransition.floorNumber, hud.settings.language).subtitle}
            </div>
          </div>
        )}
      </div>
    )}
    </>
  );
}
