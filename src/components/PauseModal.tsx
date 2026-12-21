import { DEFAULT_KEYBINDS, formatKeyCode, Language } from '../game/settings';
import { getStrings } from '../game/i18n';

interface PauseModalProps {
  language: Language;
  pauseKeyCode?: string;
  onResume: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onQuitToTitle?: () => void;
  onReturnToTitle?: () => void;
  onPlayHover?: () => void;
  onPlayClick?: () => void;
}

export function PauseModal({
  language,
  pauseKeyCode = DEFAULT_KEYBINDS.pause,
  onResume,
  onOpenSettings,
  onRestart,
  onQuitToTitle,
  onReturnToTitle,
  onPlayHover,
  onPlayClick,
}: PauseModalProps) {
  const t = getStrings(language).pause;
  const handleTitle = onQuitToTitle || onReturnToTitle || (() => {});

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div
        data-testid="pause-modal-panel"
        className="w-full max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-y-auto cyber-panel rounded-lg p-5 sm:p-7"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="pause-modal-title"
            className="text-3xl font-extrabold tracking-wider text-slate-100"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {t.title}
          </h2>
          <span className="text-xs font-mono text-slate-400">
            [{formatKeyCode(pauseKeyCode, language)} / Esc]
          </span>
        </div>

        <div className="mt-4 sm:mt-6 flex flex-col gap-2.5 sm:gap-3">
          <button
            type="button"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onResume();
            }}
            className="w-full py-2.5 px-4 rounded-md bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.resume}
          </button>

          <button
            type="button"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onOpenSettings();
            }}
            className="w-full py-2.5 px-4 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.settings}
          </button>

          <button
            type="button"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onRestart();
            }}
            className="w-full py-2.5 px-4 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.restart}
          </button>

          <button
            type="button"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              handleTitle();
            }}
            className="w-full py-2.5 px-4 rounded-md bg-transparent hover:bg-slate-800/70 text-slate-300 font-medium text-sm border border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
}
