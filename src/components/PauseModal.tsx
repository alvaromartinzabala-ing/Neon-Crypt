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
      className="fixed inset-0 z-30 flex items-center justify-center retro-modal-backdrop p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div
        data-testid="pause-modal-panel"
        className="w-full max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-hidden flex flex-col cyber-panel rounded-md"
      >
        <div className="retro-header-bar px-6 py-4 flex items-center justify-between gap-3">
          <h2
            id="pause-modal-title"
            className="text-2xl sm:text-3xl font-bold tracking-wider text-[#f5eedc] uppercase hud-text-shadow"
          >
            {t.title}
          </h2>
          <span className="retro-badge px-2 py-0.5 rounded bg-[#0e091a] border-[#635584] text-[11px] font-bold text-[#fda4af]">
            {formatKeyCode(pauseKeyCode, language)} / ESC
          </span>
        </div>

        <div className="p-5 sm:p-6 flex flex-col gap-3">
          <button
            type="button"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onResume();
            }}
            className="retro-btn retro-btn-primary w-full py-3 px-4 rounded font-bold text-base uppercase tracking-wider cursor-pointer whitespace-nowrap"
          >
            ► {t.resume}
          </button>

          <button
            type="button"
            onMouseEnter={() => onPlayHover?.()}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick?.();
              onOpenSettings();
            }}
            className="retro-btn retro-btn-stone w-full py-2.5 px-4 rounded font-bold text-sm uppercase tracking-wide cursor-pointer whitespace-nowrap"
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
            className="retro-btn retro-btn-stone w-full py-2.5 px-4 rounded border-[#fbbf24]/80 text-[#fde68a] font-bold text-sm uppercase tracking-wide cursor-pointer whitespace-nowrap"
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
            className="retro-btn w-full py-2.5 px-4 rounded bg-[#231024] hover:bg-[#331632] border-[#f43f5e]/70 text-[#fda4af] font-bold text-sm uppercase tracking-wide cursor-pointer whitespace-nowrap"
          >
            {t.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
}
