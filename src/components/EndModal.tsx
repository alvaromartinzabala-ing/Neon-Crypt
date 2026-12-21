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
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-modal-title"
    >
      <div
        data-testid="end-modal-panel"
        className={`w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto cyber-panel rounded-lg p-5 sm:p-8 ${
          victory ? 'border-amber-400/50' : 'border-rose-500/50'
        }`}
      >
        <h2
          id="end-modal-title"
          className={`text-4xl font-extrabold tracking-wider ${
            victory ? 'text-amber-300' : 'text-rose-400'
          }`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {victory ? t.victoryTitle : t.defeatTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          {victory ? t.victoryDesc : t.defeatDesc}
        </p>

        <div className="mt-4 sm:mt-5 grid grid-cols-2 gap-3 border-y border-slate-800 py-3 sm:py-5">
          <div>
            <div className="text-xs font-mono text-slate-400">{t.enemies}</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-100">
              {stats.enemiesDefeated}
            </div>
          </div>
          <div>
            <div className="text-xs font-mono text-slate-400">{t.rooms}</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-100">
              {stats.roomsCleared} / {stats.totalCombatRooms}
            </div>
          </div>
          <div>
            <div className="text-xs font-mono text-slate-400">{t.time}</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-sky-300">
              {formatTime(stats.elapsedSeconds)}
            </div>
          </div>
          <div>
            <div className="text-xs font-mono text-slate-400">{t.upgrades}</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-amber-300">
              {stats.upgradesCollected}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
          <span>
            {t.shards} · <strong className="text-emerald-300">{stats.shardsCollected}</strong>
          </span>
          <span className="text-slate-500">#{stats.seed}</span>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onNewRun();
            }}
            className={`flex-1 py-3 px-5 rounded-md font-display text-xl font-extrabold tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              victory
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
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
            className="py-3 px-4 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.menu}
          </button>
        </div>
      </div>
    </div>
  );
}
