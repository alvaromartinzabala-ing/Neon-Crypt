import type { RunStats } from '../game/types';
import type { Language } from '../game/settings';
import { getStrings } from '../game/i18n';

interface EndModalProps {
  language: Language;
  victory: boolean;
  stats: RunStats;
  onNewRun: () => void;
  onTitle: () => void;
  onPlayHover?: () => void;
  onPlayClick?: () => void;
}

function formatTime(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function PixelCrownIcon() {
  return (
    <svg viewBox="0 0 24 18" className="w-16 h-12 drop-shadow-[0_3px_0_#070310]" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M2 14h20v3H2v-3z" fill="#92400e" />
      <path d="M2 5h2v2h2v2h2V6h2V3h4v3h2v3h2V7h2V5h2v9H2V5z" fill="#fbbf24" />
      <path d="M4 6h1v3h2v1h2V6h2V4h2v2h2v4h2V9h2V6h1v6H4V6z" fill="#fde047" />
      <rect x="11" y="7" width="2" height="2" fill="#e11d48" />
      <rect x="6" y="10" width="2" height="2" fill="#38bdf8" />
      <rect x="16" y="10" width="2" height="2" fill="#38bdf8" />
      <path d="M2 14h20v1H2v-1z" fill="#fef08a" />
    </svg>
  );
}

function PixelBrokenSkullIcon() {
  return (
    <svg viewBox="0 0 20 20" className="w-14 h-14 drop-shadow-[0_3px_0_#070310]" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M5 2h10v1h2v2h1v8h-1v1h-2v4h-3v-2h-4v2H5v-4H3v-1H2V5h1V3h2V2z" fill="#d6c8bc" />
      <path d="M5 3h10v2h2v7h-2v2H5v-2H3V5h2V3z" fill="#f5eedc" />
      <rect x="5" y="7" width="4" height="4" fill="#171127" />
      <rect x="11" y="7" width="4" height="4" fill="#171127" />
      <rect x="6" y="8" width="2" height="2" fill="#ef4444" />
      <rect x="12" y="8" width="2" height="2" fill="#ef4444" />
      <rect x="9" y="12" width="2" height="2" fill="#171127" />
      <path d="M12 2h1v3h-1v2h-1v2h-1V6h1V4h1V2z" fill="#4c0519" />
    </svg>
  );
}

export function EndModal({
  language,
  victory,
  stats,
  onNewRun,
  onTitle,
  onPlayHover,
  onPlayClick,
}: EndModalProps) {
  const t = getStrings(language).end;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center retro-modal-backdrop p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-modal-title"
    >
      <div
        data-testid="end-modal-panel"
        className={`w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-hidden flex flex-col cyber-panel rounded-md ${
          victory ? 'border-[#fbbf24]' : 'border-[#ef4444]'
        }`}
      >
        {/* Dramatic arcade header banner */}
        <div
          className={`px-6 py-5 flex items-center justify-between gap-4 border-b-[3px] border-[#0a0514] ${
            victory ? 'retro-sunburst-gold bg-[#261a3b]' : 'bg-[#2a0e1d]'
          }`}
        >
          <div>
            <h2
              id="end-modal-title"
              className={`text-3xl sm:text-4xl font-bold tracking-wider uppercase hud-text-shadow leading-none ${
                victory ? 'text-[#fde047]' : 'text-[#fb7185]'
              }`}
            >
              {victory ? t.victoryTitle : t.defeatTitle}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#f5eedc]/90 leading-snug">
              {victory ? t.victoryDesc : t.defeatDesc}
            </p>
          </div>
          <div
            className={`w-20 h-20 rounded-md border-[3px] flex items-center justify-center shrink-0 shadow-[0_4px_0_#070310] ${
              victory ? 'bg-[#1c132d] border-[#fbbf24]' : 'bg-[#140712] border-[#f43f5e]'
            }`}
          >
            {victory ? <PixelCrownIcon /> : <PixelBrokenSkullIcon />}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Stats plaque: warm parchment on victory, charred crimson-plum stone on defeat */}
          <div
            className={`rounded-md p-3.5 grid grid-cols-2 gap-3 ${
              victory
                ? 'retro-parchment'
                : 'bg-[#140a1a] border-2 border-[#7f1d38] shadow-[inset_0_2px_0_rgba(244,63,94,0.16)]'
            }`}
          >
            <div className={`p-2.5 rounded border-2 ${victory ? 'bg-[#e6dccb] border-[#a89279]' : 'bg-[#1d0f22] border-[#4c2435]'}`}>
              <div className={`text-[11px] font-bold uppercase ${victory ? 'text-[#614d3d]' : 'text-[#d4a5b5]'}`}>
                {t.enemies}
              </div>
              <div className={`mt-0.5 text-2xl sm:text-3xl font-bold tabular-nums leading-tight ${victory ? 'text-[#1c1329]' : 'text-[#f5eedc]'}`}>
                {stats.enemiesDefeated}
              </div>
            </div>

            <div className={`p-2.5 rounded border-2 ${victory ? 'bg-[#e6dccb] border-[#a89279]' : 'bg-[#1d0f22] border-[#4c2435]'}`}>
              <div className={`text-[11px] font-bold uppercase ${victory ? 'text-[#614d3d]' : 'text-[#d4a5b5]'}`}>
                {t.rooms}
              </div>
              <div className={`mt-0.5 text-2xl sm:text-3xl font-bold tabular-nums leading-tight ${victory ? 'text-[#1c1329]' : 'text-[#f5eedc]'}`}>
                {stats.roomsCleared} / {stats.totalCombatRooms}
              </div>
            </div>

            <div className={`p-2.5 rounded border-2 ${victory ? 'bg-[#e6dccb] border-[#a89279]' : 'bg-[#1d0f22] border-[#4c2435]'}`}>
              <div className={`text-[11px] font-bold uppercase ${victory ? 'text-[#614d3d]' : 'text-[#d4a5b5]'}`}>
                {t.time}
              </div>
              <div className={`mt-0.5 text-2xl sm:text-3xl font-bold tabular-nums leading-tight ${victory ? 'text-[#1d4ed8]' : 'text-[#67e8f9]'}`}>
                {formatTime(stats.elapsedSeconds)}
              </div>
            </div>

            <div className={`p-2.5 rounded border-2 ${victory ? 'bg-[#e6dccb] border-[#a89279]' : 'bg-[#1d0f22] border-[#4c2435]'}`}>
              <div className={`text-[11px] font-bold uppercase ${victory ? 'text-[#614d3d]' : 'text-[#d4a5b5]'}`}>
                {t.upgrades}
              </div>
              <div className={`mt-0.5 text-2xl sm:text-3xl font-bold tabular-nums leading-tight ${victory ? 'text-[#b45309]' : 'text-[#fbbf24]'}`}>
                {stats.upgradesCollected}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-bold text-[#c4b8d9] tabular-nums px-1">
            <span>
              {t.shards} · <strong className="text-[#fde68a]">{stats.shardsCollected} ◆</strong>
            </span>
            <span className="px-2 py-0.5 rounded bg-[#0e091a] border border-[#443860] text-[#9b8db8]">
              #{stats.seed}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="retro-footer-bar px-5 sm:px-6 py-4 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onNewRun();
            }}
            className="retro-btn retro-btn-primary flex-1 py-3 px-5 rounded text-base sm:text-lg font-bold tracking-wider uppercase cursor-pointer whitespace-nowrap"
          >
            {t.newRun}
          </button>

          <button
            type="button"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onTitle();
            }}
            className="retro-btn retro-btn-stone py-3 px-5 rounded text-sm sm:text-base font-bold uppercase cursor-pointer whitespace-nowrap"
          >
            {t.menu}
          </button>
        </div>
      </div>
    </div>
  );
}
