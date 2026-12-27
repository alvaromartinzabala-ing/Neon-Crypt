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
  onSelectWeapon?: (index: number) => void;
  onUpgradeWeapon?: () => void;
  onToggleDamageNumbers?: () => void;
  onToggleMinimap?: () => void;
  onDismissItemReveal?: () => void;
}

function PixelBossSkull({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-hidden="true">
      <path d="M4 2h8v1h1v2h1v5h-1v1h-2v3H9v-2H7v2H5v-3H3v-1H2V5h1V3h1V2z" fill="#f5eedc" />
      <rect x="4" y="6" width="3" height="3" fill="#140d24" />
      <rect x="9" y="6" width="3" height="3" fill="#140d24" />
      <rect x="5" y="7" width="1" height="1" fill="#f43f5e" />
      <rect x="10" y="7" width="1" height="1" fill="#f43f5e" />
      <rect x="7" y="9" width="2" height="1" fill="#140d24" />
    </svg>
  );
}

function PixelRoomGlyph({ kind }: { kind: 'boss' | 'treasure' | 'shop' | 'challenge' | 'start' }) {
  if (kind === 'boss') {
    return (
      <svg viewBox="0 0 12 12" className="w-[68%] h-[68%]" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M3 1h6v1h1v5H9v2H7V8H5v1H3V7H2V2h1V1z" fill="#ffe4e6" />
        <rect x="3" y="4" width="2" height="2" fill="#7f1d1d" />
        <rect x="7" y="4" width="2" height="2" fill="#7f1d1d" />
      </svg>
    );
  }
  if (kind === 'treasure') {
    return (
      <svg viewBox="0 0 12 12" className="w-[68%] h-[68%]" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="1" y="3" width="10" height="7" fill="#fef08a" />
        <rect x="1" y="5" width="10" height="1" fill="#78350f" />
        <rect x="5" y="4" width="2" height="3" fill="#f43f5e" />
      </svg>
    );
  }
  if (kind === 'shop') {
    return (
      <svg viewBox="0 0 12 12" className="w-[66%] h-[66%]" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="3" y="2" width="6" height="8" fill="#fef08a" />
        <rect x="2" y="3" width="8" height="6" fill="#fde047" />
        <rect x="5" y="4" width="2" height="4" fill="#92400e" />
      </svg>
    );
  }
  if (kind === 'challenge') {
    return (
      <svg viewBox="0 0 12 12" className="w-[68%] h-[68%]" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M7 1L2 7h4l-1 4 5-6H6l1-4z" fill="#fef08a" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 12 12" className="w-[56%] h-[56%]" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="2" width="8" height="8" fill="#dbeafe" />
      <rect x="4" y="4" width="4" height="4" fill="#1d4ed8" />
    </svg>
  );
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

  const gapPx = 5;
  const compactTargets: Record<MinimapSize, number> = { small: 18, medium: 22, large: 26 };
  const expandedTargets: Record<MinimapSize, number> = { small: 22, medium: 26, large: 30 };
  const compactMaxBoard: Record<MinimapSize, number> = { small: 156, medium: 192, large: 228 };
  const expandedMaxBoard: Record<MinimapSize, number> = { small: 184, medium: 224, large: 264 };
  const targetCell = (minimapExpanded ? expandedTargets : compactTargets)[settings.minimapSize];
  const rawMaxBoard = (minimapExpanded ? expandedMaxBoard : compactMaxBoard)[settings.minimapSize];
  const maxBoardPx = compactMobile && !minimapExpanded ? Math.min(rawMaxBoard, 118) : rawMaxBoard;
  const maxSpan = Math.min(Math.max(cols, rows, 1), gridSize);
  const minCell = compactMobile && !minimapExpanded ? 10 : 14;
  const cellSize = Math.max(
    minCell,
    Math.min(targetCell, Math.floor((maxBoardPx - gapPx * (maxSpan - 1)) / maxSpan)),
  );

  const themeAccent: string = {
    crypt: 'text-[#fda4af]',
    reactor: 'text-[#67e8f9]',
    void: 'text-[#e879f9]',
    foundry: 'text-[#fb923c]',
    cryo: 'text-[#bae6fd]',
  }[floorTheme];

  const gyRange = Array.from({ length: rows }, (_, i) => minY + i);
  const gxRange = Array.from({ length: cols }, (_, i) => minX + i);

  return (
    <div
      data-testid="hud-minimap"
      className="relative z-30 cyber-hud-cluster rounded-md p-2.5 pointer-events-auto flex flex-col items-center border-2 border-[#6e5c94]"
      style={{ opacity: settings.minimapOpacity }}
      aria-label={strings.minimapLabel}
    >
      <div className="flex items-center justify-between gap-3 w-full mb-2 pb-1.5 border-b-2 border-[#3a2f52]">
        {settings.minimapShowFloorNumber && (
          <span className={`text-xs font-bold tracking-wide whitespace-nowrap ${themeAccent}`}>
            {strings.floorShort}{floorNumber}/{totalFloors} · {getLocalizedFloor(floorNumber, language).name}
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
          className="text-[11px] font-bold whitespace-nowrap px-2 py-0.5 rounded bg-[#241b38] border-2 border-[#5c4d7f] text-[#f5eedc] hover:border-[#fbbf24] hover:text-[#fde68a] transition-colors cursor-pointer"
        >
          {compactMobile ? '' : '[Tab] '}
          {minimapExpanded ? strings.minimapExpanded : strings.minimapSimple}
        </button>
      </div>

      <div
        className="p-2 rounded bg-[#090512] border-2 border-[#463663] shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]"
      >
        <div
          className="grid gap-[5px]"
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

              let bg: string;
              if (!minimapExpanded && cell.type !== 'boss') {
                bg = 'bg-[#362b4d] border-[#665588]';
              } else if (cell.type === 'boss') {
                bg = 'bg-[#be123c] border-[#fda4af] shadow-[0_0_8px_rgba(244,63,94,0.45)]';
              } else if (cell.type === 'challenge') {
                bg = 'bg-[#c2410c] border-[#fbbf24] shadow-[0_0_8px_rgba(251,191,36,0.35)]';
              } else if (cell.type === 'treasure') {
                bg = settings.minimapShowTreasure
                  ? 'bg-[#b45309] border-[#fde68a] shadow-[0_0_8px_rgba(253,224,71,0.35)]'
                  : 'bg-[#362b4d] border-[#665588]';
              } else if (cell.type === 'shop') {
                bg = settings.minimapShowShop
                  ? 'bg-[#047857] border-[#6ee7b7] shadow-[0_0_8px_rgba(52,211,153,0.3)]'
                  : 'bg-[#362b4d] border-[#665588]';
              } else if (cell.type === 'start') {
                bg = 'bg-[#1d4ed8] border-[#93c5fd]';
              } else if (cell.cleared) {
                bg = 'bg-[#544675] border-[#9c8cb8]';
              } else if (cell.visited) {
                bg = 'bg-[#715f98] border-[#d6c9ed]';
              } else {
                bg = 'bg-[#211833] border-[#4b3e66]';
              }

              const label = getLocalizedRoomLabel(cell.type, language);
              const connectors = (
                <>
                  {cell.doors.north && (
                    <span className="pointer-events-none absolute -top-[6px] left-1/2 -translate-x-1/2 w-[6px] h-[5px] bg-[#b5a3db] border-x border-[#0a0514]" />
                  )}
                  {cell.doors.south && (
                    <span className="pointer-events-none absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-[6px] h-[5px] bg-[#b5a3db] border-x border-[#0a0514]" />
                  )}
                  {cell.doors.west && (
                    <span className="pointer-events-none absolute -left-[6px] top-1/2 -translate-y-1/2 w-[5px] h-[6px] bg-[#b5a3db] border-y border-[#0a0514]" />
                  )}
                  {cell.doors.east && (
                    <span className="pointer-events-none absolute -right-[6px] top-1/2 -translate-y-1/2 w-[5px] h-[6px] bg-[#b5a3db] border-y border-[#0a0514]" />
                  )}
                </>
              );

              const innerGlyph = cell.isCurrent ? (
                <span className="w-[50%] h-[50%] min-w-[7px] min-h-[7px] bg-[#fff8eb] border-2 border-[#0a0514] shadow-[0_0_8px_#fff8eb] animate-minimap-current" />
              ) : cell.type === 'boss' ? (
                <PixelRoomGlyph kind="boss" />
              ) : minimapExpanded && cell.type === 'challenge' ? (
                <PixelRoomGlyph kind="challenge" />
              ) : minimapExpanded && cell.type === 'shop' && settings.minimapShowShop ? (
                <PixelRoomGlyph kind="shop" />
              ) : minimapExpanded && cell.type === 'treasure' && settings.minimapShowTreasure ? (
                <PixelRoomGlyph kind="treasure" />
              ) : minimapExpanded && cell.type === 'start' ? (
                <PixelRoomGlyph kind="start" />
              ) : null;

              const baseClasses = `relative rounded-[3px] border-2 ${bg} flex items-center justify-center`;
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
                    className={`${baseClasses} cursor-pointer hover:ring-2 hover:ring-[#fde68a] hover:z-10 transition-transform hover:scale-110`}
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
      </div>

      {minimapExpanded && settings.minimapShowLegend && (
        <div className="mt-2 flex flex-wrap items-center justify-center text-[11px] font-bold text-[#dcd1ed] px-1 leading-none gap-x-2.5 gap-y-1.5">
          {settings.minimapShowTreasure && (
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#f59e0b] border border-[#fde68a]" />
              {strings.minimapLegendTreasure}
            </span>
          )}
          {settings.minimapShowShop && (
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 bg-[#10b981] border border-[#6ee7b7]" />
              {strings.minimapLegendShop}
            </span>
          )}
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 bg-[#f97316] border border-[#fbbf24]" />
            {strings.minimapLegendChallenge}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 bg-[#ef4444] border border-[#fda4af]" />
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
  onSelectWeapon,
  onUpgradeWeapon,
  language,
  compact = false,
}: {
  weapons: WeaponHudSlot[];
  offhandRelic: OffhandHudSlot | null;
  aegisActiveRemaining: number;
  useOffhandKey: string;
  onUseOffhand: () => void;
  onSelectWeapon?: (index: number) => void;
  onUpgradeWeapon?: () => void;
  language: 'es' | 'en';
  compact?: boolean;
}) {
  const strings = getStrings(language).hud;
  const activeSlot = weapons.find((w) => w.active) ?? weapons[0];
  const offhandKeyLabel = formatKeyCode(useOffhandKey, language);

  return (
    <div
      data-testid="hud-weapon-dock"
      className="relative z-30 flex items-end gap-2 pointer-events-auto"
      aria-label={strings.weaponInventoryLabel}
    >
      <div className="flex flex-col gap-1.5 items-start">
        {weapons.length > 1 && (
          <div className="flex items-center gap-1.5">
            {weapons.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                tabIndex={-1}
                data-weapon-slot={idx}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectWeapon?.(idx);
                }}
                title={`${w.name} LV.${w.level} [${idx + 1}]`}
                className={`retro-btn px-2 py-1 rounded flex items-center gap-1.5 cursor-pointer border-2 ${
                  w.active ? 'bg-[#251b3d]' : 'bg-[#120b20] opacity-75 hover:opacity-100'
                }`}
                style={{ borderColor: w.active ? w.accent : '#463663' }}
              >
                <span className="text-[10px] font-bold text-[#9d8dbe]">{idx + 1}</span>
                <WeaponIcon id={w.id} color={w.accent} className="w-4 h-4" />
                {!compact && <span className="text-[10px] font-bold text-[#f5eedc]">L{w.level}</span>}
              </button>
            ))}
          </div>
        )}

        {activeSlot && (() => {
          const magRatio = Math.max(0, Math.min(1, activeSlot.magAmmo / activeSlot.magSize));
          const isMagEmpty = activeSlot.magAmmo <= 0;
          return (
            <div
              data-weapon-slot={weapons.length > 1 ? undefined : 0}
              className={`cyber-hud-cluster rounded-md border-2 text-left ${
                compact ? 'px-2.5 py-1.5 min-w-[132px] min-h-[50px] flex flex-col justify-center' : 'px-3.5 py-2.5 min-w-[252px]'
              }`}
              style={{ borderColor: activeSlot.empowered ? '#fbbf24' : activeSlot.accent }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`${compact ? 'w-6 h-6' : 'w-8 h-8'} rounded bg-[#0c0716] border-2 border-[#524670] flex items-center justify-center shrink-0`}>
                    <WeaponIcon id={activeSlot.id} color={activeSlot.empowered ? '#fde047' : activeSlot.accent} className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
                  </div>
                  <div className="min-w-0">
                    <div className={`${compact ? 'text-xs max-w-[74px]' : 'text-sm'} font-bold text-[#f5eedc] truncate leading-none flex items-center gap-1`}>
                      {activeSlot.empowered && (
                        <span className="text-[#fbbf24]" aria-hidden="true" title={strings.empoweredShotsTitle}>
                          ✦
                        </span>
                      )}
                      <span className="truncate">{activeSlot.name}</span>
                      <span className="text-[10px] font-bold px-1 rounded bg-[#0c0716] text-[#fde047] shrink-0">
                        L{activeSlot.level}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {activeSlot.upgradeCost !== null && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="hud-weapon-upgrade-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onUpgradeWeapon?.();
                      }}
                      title={`[U] +LV (${activeSlot.upgradeCost} ◆)`}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition-colors ${
                        activeSlot.canUpgrade
                          ? 'bg-[#f59e0b] border-[#fef08a] text-[#1a0d04] hover:bg-[#fbbf24]'
                          : 'bg-[#1c142e] border-[#463663] text-[#9483b5]'
                      }`}
                    >
                      +U {activeSlot.upgradeCost}◆
                    </button>
                  )}
                  <span
                    className={`${compact ? 'text-xs' : 'text-sm'} font-bold tabular-nums`}
                    style={{ color: isMagEmpty ? '#fb7185' : activeSlot.empowered ? '#fde047' : '#f5eedc' }}
                  >
                    {activeSlot.magAmmo}/{activeSlot.magSize}
                  </span>
                </div>
              </div>

              <div className="mt-2 h-2.5 w-full bg-[#0b0614] border border-[#32274a] overflow-hidden">
                <div
                  className="h-full origin-left transition-transform duration-100"
                  style={{
                    backgroundColor: isMagEmpty ? '#ef4444' : activeSlot.empowered ? '#fbbf24' : activeSlot.accent,
                    transform: `scaleX(${magRatio})`,
                  }}
                />
              </div>
            </div>
          );
        })()}
      </div>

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
          className={`retro-btn rounded-md border-2 bg-[#181129] hover:bg-[#24193d] text-left cursor-pointer ${
            compact ? 'px-2.5 py-1.5 min-w-[110px] min-h-[50px] flex flex-col justify-center' : 'px-3.5 py-2.5 min-w-[214px]'
          }`}
          style={{ borderColor: offhandRelic.accent }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`${compact ? 'w-6 h-6' : 'w-8 h-8'} rounded bg-[#0c0716] border-2 flex items-center justify-center shrink-0`}
                style={{ borderColor: offhandRelic.accent }}
              >
                <RelicIcon id={offhandRelic.id} color={offhandRelic.accent} className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
              </div>
              <span className={`${compact ? 'text-xs max-w-[68px]' : 'text-sm'} font-bold text-[#f5eedc] truncate`}>
                {offhandRelic.name}
              </span>
            </div>
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0c0716] border shrink-0"
              style={{ color: offhandRelic.accent, borderColor: offhandRelic.accent }}
            >
              {offhandRelic.mode === 'passive_auto' ? strings.autoBadge : offhandKeyLabel}
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full bg-[#0b0614] border border-[#32274a] overflow-hidden">
            <div className="h-full w-full" style={{ backgroundColor: offhandRelic.accent }} />
          </div>
        </button>
      ) : !compact ? (
        <div
          data-testid="hud-offhand-slot"
          className="cyber-hud-cluster rounded-md px-3.5 py-2.5 min-w-[180px] opacity-65 border-2 border-dashed border-[#524670]"
        >
          <div className="text-xs font-bold text-[#9b8db8] truncate">
            [{offhandKeyLabel}] {strings.offhandLabel}: {strings.emptySlot}
          </div>
          <div className="mt-2.5 h-2.5 w-full bg-[#0b0614] border border-[#2a203e]" />
        </div>
      ) : null}

      {aegisActiveRemaining > 0 && (
        <div
          data-testid="hud-aegis-badge"
          className="cyber-hud-cluster rounded px-2.5 py-1.5 border-[#38bdf8] bg-[#0d283d] text-xs font-bold text-[#bae6fd] tabular-nums"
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
  onSelectWeapon,
  onUpgradeWeapon,
  onToggleDamageNumbers,
  onToggleMinimap,
  onDismissItemReveal,
}: GameHudProps) {
  const strings = getStrings(hud.settings.language).hud;

  if (hud.phase === 'title') {
    if (!hud.settings.showFps) return null;
    let fpsColorClass = 'text-emerald-300 border-emerald-500';
    if (hud.fps < 30) {
      fpsColorClass = 'text-rose-300 border-rose-500';
    } else if (hud.fps < 55) {
      fpsColorClass = 'text-amber-300 border-amber-500';
    }
    return (
      <div className="fixed top-3 left-3 z-50 pointer-events-none">
        <div className={`cyber-hud-cluster px-2.5 py-1 rounded text-xs font-bold tabular-nums flex items-center gap-1.5 ${fpsColorClass}`}>
          <span className="w-2 h-2 bg-current animate-pulse" />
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

  let fpsColorClass = 'text-emerald-300 border-emerald-500';
  if (hud.fps < 30) {
    fpsColorClass = 'text-rose-300 border-rose-500';
  } else if (hud.fps < 55) {
    fpsColorClass = 'text-amber-300 border-amber-500';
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
      {/* Top Row: Left Stats Cluster | Center Boss Bar | Right Controls + Minimap */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="relative z-10 flex flex-col gap-1.5 items-start">
          {hud.settings.showFps && (
            <div className={`cyber-hud-cluster px-2.5 py-0.5 rounded text-[11px] font-bold tabular-nums flex items-center gap-1.5 ${fpsColorClass}`}>
              <span className="w-1.5 h-1.5 bg-current animate-pulse" />
              <span>{strings.fpsLabel}: {Math.round(hud.fps)}</span>
            </div>
          )}

          {/* Primary Vitality & Resource Plaque (bigger & bolder arcade readout!) */}
          <div
            className={`cyber-hud-cluster rounded-md border-2 border-[#6e5c94] ${
              touchUiActive
                ? 'px-3 py-2 min-w-[205px] sm:min-w-[248px]'
                : 'px-4 py-2.5 min-w-[296px]'
            }`}
          >
            {/* Hearts + Shields row */}
            <div className="flex items-center justify-between gap-2.5">
              <div
                data-testid="hud-hearts"
                className={`flex flex-wrap items-center ${
                  compactHearts
                    ? 'gap-0.5 max-w-[138px]'
                    : touchUiActive
                      ? 'gap-1 max-w-[168px]'
                      : 'gap-1 max-w-[206px]'
                }`}
                aria-label={`${strings.hpLabel} ${hud.hp} / ${hud.maxHp}`}
              >
                {hearts.map((state, idx) => (
                  <HeartSocketIcon
                    key={idx}
                    state={state}
                    className={compactHearts ? 'w-[18px] h-[18px] shrink-0 drop-shadow-[0_2px_0_#070310]' : 'w-7 h-7 shrink-0 drop-shadow-[0_2px_0_#070310]'}
                  />
                ))}
                {hud.shield > 0 && (
                  <div
                    className="ml-0.5 pl-1.5 border-l-2 border-[#3f345c] flex items-center gap-0.5"
                    aria-label={`${strings.shieldLabel} ${hud.shield} / ${hud.maxShield}`}
                  >
                    {Array.from({ length: hud.shield }).map((_, idx) => (
                      <ShieldSocketIcon
                        key={`sh-${idx}`}
                        active
                        className={compactHearts ? 'w-5 h-5 shrink-0' : 'w-6 h-6 shrink-0'}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Shards badge */}
              <div
                className="flex items-center gap-1 pl-2 pr-2 py-1 border-l-2 border-[#3f345c] rounded-r bg-[#0c0716]/85 shrink-0"
                aria-label={`${hud.shards} ${strings.shardsLabel}`}
                title={strings.shardsLabel}
              >
                <ShardIcon className="w-5 h-5" />
                <span
                  data-testid="shards-count"
                  className="text-base font-bold tabular-nums text-[#fde68a]"
                >
                  {hud.shards}
                </span>
              </div>
            </div>

            {/* Crisp arcade Dash bar */}
            <div className="mt-2.5 flex items-center gap-2.5">
              <span className="text-xs font-bold tracking-wide text-[#dcd1ed] w-11 uppercase">
                {strings.dash}
              </span>
              <div className="h-2.5 flex-1 bg-[#0b0614] border border-[#3e3159] overflow-hidden">
                <div
                  className={`h-full transition-transform duration-75 origin-left ${
                    dashPct >= 100 ? 'bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]' : 'bg-[#7c6a9e]'
                  }`}
                  style={{ transform: `scaleX(${hud.dashReadyRatio})` }}
                />
              </div>
              <span className={`text-xs font-bold tabular-nums w-11 text-right ${dashPct >= 100 ? 'text-[#67e8f9]' : 'text-[#9d8dbe]'}`}>
                {dashPct >= 100 ? strings.dashReady : `${dashPct}%`}
              </span>
            </div>

            {/* Compact room & encounter status strip */}
            <div className="mt-2 pt-1.5 border-t border-[#3a2f52] flex items-center justify-between gap-2 text-xs font-bold tabular-nums text-[#f5eedc]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate">{getLocalizedRoomLabel(hud.currentRoomType, hud.settings.language)}</span>
                <span className="text-[#635584]">·</span>
                <span className="text-[#fbbf24]">
                  {strings.floorShort}{hud.floorNumber}/{hud.totalFloors}
                </span>
                <span className="text-[#635584]">·</span>
                <span className="text-[#c4b8d9]">
                  {hud.roomsCleared}/{hud.totalRooms}
                </span>
              </div>
              <span className={hud.enemiesRemaining > 0 ? 'text-[#fb7185] shrink-0' : 'text-emerald-300 shrink-0'}>
                {hud.enemiesRemaining > 0 ? `${hud.enemiesRemaining} ${strings.hostiles}` : strings.clear}
              </span>
            </div>
          </div>

          {/* Active Upgrades as bold square pixel relic medallions */}
          {hud.activeUpgrades.length > 0 && (
            <div
              className={`flex flex-wrap items-center gap-1.5 ${
                touchUiActive ? 'max-w-[248px]' : 'max-w-[300px]'
              }`}
              aria-label={strings.activeUpgradesLabel}
            >
              {hud.activeUpgrades.map((u) => (
                <div
                  key={u.id}
                  title={`${u.name}${u.stacks > 1 ? ` (×${u.stacks})` : ''}`}
                  className="cyber-hud-cluster rounded px-2 py-1 flex items-center gap-1 border-2"
                  style={{ borderColor: u.accent }}
                >
                  <UpgradeIcon id={u.id} color={u.accent} className="w-5 h-5" />
                  {u.stacks > 1 && (
                    <span className="text-xs font-bold tabular-nums text-[#f5eedc]">
                      ×{u.stacks}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Center Boss Bar & Reward/Room Banners */}
        <div className={`relative z-10 flex-1 flex flex-col items-center mx-auto min-w-0 ${touchUiActive ? 'max-w-[215px] sm:max-w-sm' : 'max-w-lg'}`}>
          {hud.boss && (
            <div className={`w-full cyber-hud-cluster rounded border-[#f43f5e] ${touchUiActive ? 'px-2.5 py-1.5' : 'px-4 py-2'}`}>
              <div className={`flex items-center justify-between gap-2 ${touchUiActive ? 'mb-1' : 'mb-1.5'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded bg-[#2b0b18] border-2 border-[#f43f5e] flex items-center justify-center shrink-0">
                    <PixelBossSkull className="w-4 h-4" />
                  </div>
                  <div className="flex items-baseline flex-wrap gap-x-2 min-w-0">
                    <span
                      className={`${touchUiActive ? 'text-sm leading-tight' : 'text-lg leading-none'} font-bold tracking-wider uppercase hud-text-shadow truncate ${
                        hud.boss.bossId === 'ibera_lord'
                          ? 'text-cyan-300'
                          : hud.boss.bossId === 'nameless'
                            ? 'text-fuchsia-300'
                            : hud.boss.bossId === 'crucible'
                              ? 'text-orange-300'
                              : hud.boss.bossId === 'cryo_seraph'
                                ? 'text-sky-100'
                                : 'text-[#ffe4e6]'
                      }`}
                    >
                      {hud.boss.name || strings.bossName}
                    </span>
                    {(hud.boss.maxPhases ?? 2) > 2 ? (
                      <span className="text-[11px] font-bold text-[#fbbf24]">
                        {strings.bossPhaseFmt
                          .replace('{phase}', String(hud.boss.phase ?? 1))
                          .replace('{max}', String(hud.boss.maxPhases ?? 3))}
                      </span>
                    ) : (
                      hud.boss.enraged && (
                        <span className="text-[11px] font-bold text-[#fbbf24]">
                          {strings.bossPhase2}
                        </span>
                      )
                    )}
                    {hud.boss.invulnerable && (
                      <span className="px-1.5 py-0.5 text-[10px] rounded bg-[#0c2d42] border border-[#38bdf8] font-bold text-[#bae6fd] tracking-wider">
                        {strings.bossInvulnerable}
                      </span>
                    )}
                  </div>
                </div>
                <span className={`${touchUiActive ? 'text-[10px]' : 'text-xs'} font-bold tabular-nums text-[#f5eedc] whitespace-nowrap`}>
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>

              {/* Bold segmented arcade Boss HP meter */}
              <div className="relative h-3.5 w-full bg-[#120714] rounded-[2px] overflow-hidden border-2 border-[#0a0514] shadow-[inset_0_2px_0_rgba(0,0,0,0.65)]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#fde047]/70 origin-left"
                  style={{ width: `${Math.max(0, (hud.boss.ghostHp / hud.boss.maxHp) * 100)}%` }}
                />
                <div
                  className={`absolute inset-y-0 left-0 origin-left ${
                    hud.boss.invulnerable
                      ? 'bg-[#38bdf8]'
                      : hud.boss.enraged
                        ? 'bg-[#f59e0b]'
                        : hud.boss.bossId === 'ibera_lord'
                          ? 'bg-[#06b6d4]'
                          : hud.boss.bossId === 'nameless'
                            ? 'bg-[#d946ef]'
                            : hud.boss.bossId === 'crucible'
                              ? 'bg-[#f97316]'
                              : hud.boss.bossId === 'cryo_seraph'
                                ? 'bg-[#bae6fd]'
                                : 'bg-[#ef4444]'
                  }`}
                  style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
                />
                {/* Gloss top strip */}
                <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-white/25" />
                {(hud.boss.maxPhases ?? 2) > 1 &&
                  Array.from({ length: (hud.boss.maxPhases ?? 2) - 1 }).map((_, segIdx) => {
                    const maxP = hud.boss?.maxPhases ?? 2;
                    return (
                      <span
                        key={segIdx}
                        aria-hidden="true"
                        className="absolute inset-y-0 w-[2px] bg-[#0a0514]/90"
                        style={{ left: `${((segIdx + 1) / maxP) * 100}%` }}
                      />
                    );
                  })}
              </div>
            </div>
          )}

          {hud.bannerText && !hud.boss && (
            <div
              className={`mt-2 px-4 py-1.5 rounded border-2 text-xs sm:text-sm font-bold tracking-wider uppercase hud-text-shadow shadow-[3px_3px_0_#070310] ${
                hud.bannerTone === 'danger'
                  ? 'text-[#ffe4e6] border-[#f43f5e] bg-[#2f0d1b]'
                  : hud.bannerTone === 'gold'
                    ? 'text-[#fff8eb] border-[#fbbf24] retro-sunburst-rare'
                    : 'text-[#f5eedc] border-[#635584] bg-[#1a132c]'
              }`}
            >
              {hud.bannerText}
            </div>
          )}
        </div>

        {/* Right Controls & Minimap */}
        <div className="relative z-30 flex items-start gap-2">
          <div className={`flex gap-1.5 pointer-events-auto ${touchUiActive ? 'flex-row items-center' : 'flex-col'}`}>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={hud.muted ? strings.unmute : strings.mute}
              title={hud.muted ? `${strings.unmute} [M]` : `${strings.mute} [M]`}
              className={`retro-btn retro-btn-stone rounded flex items-center justify-center cursor-pointer ${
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
              className={`retro-btn retro-btn-stone rounded flex items-center justify-center cursor-pointer ${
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
                className={`retro-btn retro-btn-stone w-9 h-9 rounded flex items-center justify-center cursor-pointer ${
                  hud.showDamageNumbers ? '' : 'opacity-45'
                }`}
              >
                <span className="text-[11px] font-bold text-[#fde047] leading-none">12</span>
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

      {/* Bottom Row: Weapon & Relic Dock | Active Reload Gauge */}
      <div className={`flex items-end gap-2 sm:gap-3 ${touchUiActive ? 'justify-center pb-0.5' : 'justify-between'}`}>
        <WeaponDock
          weapons={hud.weapons}
          offhandRelic={hud.offhandRelic}
          aegisActiveRemaining={hud.aegisActiveRemaining}
          useOffhandKey={hud.settings.keybinds.useOffhand}
          onUseOffhand={onUseOffhand}
          onSelectWeapon={onSelectWeapon}
          onUpgradeWeapon={onUpgradeWeapon}
          language={hud.settings.language}
          compact={touchUiActive}
        />
        {hud.reloadProgress !== null && (
          <div className={`cyber-hud-cluster rounded px-2.5 py-1.5 flex flex-col items-end gap-1 ${touchUiActive ? 'w-[138px]' : 'w-[216px]'}`}>
            <span className={`text-[11px] font-bold tabular-nums uppercase ${hud.activeReloadLocked ? 'text-[#fb7185]' : 'text-[#fde68a]'}`}>
              {hud.activeReloadLocked
                ? strings.reloadLocked
                : `${strings.reloading} ${Math.round(hud.reloadProgress * 100)}%`}
            </span>
            <div className="relative h-2.5 w-full bg-[#0b0614] overflow-hidden border-2 border-[#362b4d]">
              {!hud.activeReloadLocked && (
                <span
                  className="absolute inset-y-0 bg-[#fbbf24]/45 border-x-2 border-[#fde68a]"
                  style={{
                    left: `${Math.max(0, Math.min(1, hud.reloadWindowStart)) * 100}%`,
                    width: `${Math.max(0, Math.min(1, hud.reloadWindowEnd - hud.reloadWindowStart)) * 100}%`,
                  }}
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative h-full origin-left transition-transform duration-75 ${
                  hud.activeReloadLocked ? 'bg-[#ef4444]' : 'bg-[#38bdf8]'
                }`}
                style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.reloadProgress))})` }}
              />
            </div>
          </div>
        )}
        {!touchUiActive && <div />}
      </div>

      {hud.itemReveal && hud.phase === 'playing' && (
        <div
          data-testid="hud-item-reveal"
          className="fixed left-4 bottom-24 z-30 pointer-events-auto"
          style={{ opacity: Math.max(0.15, Math.min(1, hud.itemReveal.alpha)) }}
        >
          <div className="cyber-panel retro-sunburst-rare rounded-md border-[#fbbf24] p-3.5 w-[218px] text-center flex flex-col items-center gap-2">
            <div className="text-xs font-bold tracking-wider text-[#fde68a] uppercase hud-text-shadow">
              {hud.itemReveal.title}
            </div>
            <div
              className="w-14 h-14 rounded-md bg-[#120b24] border-[3px] flex items-center justify-center shadow-[0_4px_0_#070310]"
              style={{ borderColor: hud.itemReveal.accent }}
            >
              {hud.itemReveal.weaponId ? (
                <WeaponIcon id={hud.itemReveal.weaponId} color={hud.itemReveal.accent} className="w-10 h-10" />
              ) : hud.itemReveal.relicId ? (
                <RelicIcon id={hud.itemReveal.relicId} color={hud.itemReveal.accent} className="w-9 h-9" />
              ) : hud.itemReveal.upgradeId ? (
                <UpgradeIcon id={hud.itemReveal.upgradeId} color={hud.itemReveal.accent} className="w-9 h-9" />
              ) : null}
            </div>
            <div className="retro-parchment w-full rounded px-2.5 py-1.5 text-center">
              <div className="text-xs font-bold uppercase text-[#1c1329] leading-tight">
                {hud.itemReveal.name}
              </div>
              <div className="text-[10px] text-[#44363c] mt-0.5 leading-snug">
                {hud.itemReveal.subtitle}
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onDismissItemReveal?.();
              }}
              className="retro-btn retro-btn-stone w-full py-1 px-2 rounded text-[10px] font-bold uppercase cursor-pointer"
            >
              {getStrings(hud.settings.language).feedback.continueBtn}
            </button>
          </div>
        </div>
      )}

      {hud.bossIntro && hud.phase === 'playing' && (
        <div
          className="fixed inset-x-0 bottom-24 z-20 flex justify-center pointer-events-none px-4"
          style={{ opacity: hud.bossIntro.alpha }}
        >
          <div
            className="retro-stamp-tilt px-8 py-3.5 rounded bg-[#140d24]/95 border-[3px] text-center retro-foil-sheen"
            style={{ borderColor: hud.bossIntro.accent }}
          >
            <div
              className="text-2xl sm:text-3xl font-bold tracking-[0.12em] uppercase hud-text-shadow"
              style={{ color: hud.bossIntro.accent }}
            >
              {hud.bossIntro.name}
            </div>
            <div className="mt-1 text-xs font-bold tracking-widest text-[#f5eedc] uppercase">
              {hud.bossIntro.subtitle}
            </div>
          </div>
        </div>
      )}
    </div>

    {hud.floorTransition && (
      <div
        className="fixed inset-0 z-40 flex flex-col items-center justify-center pointer-events-auto px-4"
        style={{ backgroundColor: `rgba(8, 5, 18, ${Math.max(0, Math.min(1, hud.floorTransition.alpha))})` }}
      >
        {hud.floorTransition.stage === 'title_hold' && (
          <div className="text-center">
            <div className="retro-title-hero text-3xl sm:text-5xl font-bold tracking-[0.08em] text-[#f5eedc] uppercase">
              {getLocalizedFloor(hud.floorTransition.floorNumber, hud.settings.language).banner}
            </div>
            <div className="mt-3 text-xs sm:text-sm font-bold tracking-widest text-[#fbbf24] uppercase">
              {getLocalizedFloor(hud.floorTransition.floorNumber, hud.settings.language).subtitle}
            </div>
          </div>
        )}
      </div>
    )}
    </>
  );
}
