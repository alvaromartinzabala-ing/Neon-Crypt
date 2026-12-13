interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div className="w-full max-w-sm cyber-panel rounded-lg p-6 sm:p-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="pause-modal-title"
            className="text-3xl font-extrabold tracking-wider text-slate-100"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            PAUSA
          </h2>
          <span className="text-xs font-mono text-slate-400">[P / Esc]</span>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full py-2.5 px-4 rounded-md bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Reanudar
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-full py-2.5 px-4 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Reiniciar Run
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="w-full py-2.5 px-4 rounded-md bg-transparent hover:bg-slate-800/70 text-slate-300 font-medium text-sm border border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            Menú Principal
          </button>
        </div>
      </div>
    </div>
  );
}
