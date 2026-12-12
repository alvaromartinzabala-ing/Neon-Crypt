import type { RunStats } from '../game/types';

interface EndModalProps {
  victory: boolean;
  stats: RunStats;
  onNewRun: () => void;
  onTitle: () => void;
}

function formatTime(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function EndModal({ victory, stats, onNewRun, onTitle }: EndModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-modal-title"
    >
      <div
        className={`w-full max-w-md cyber-panel rounded-lg p-6 sm:p-8 ${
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
          {victory ? 'VICTORIA — SECTOR LIBERADO' : 'SISTEMA CAÍDO'}
        </h2>
        <p className="mt-1.5 text-sm text-slate-300">
          {victory
            ? 'Has derrotado a The Warden y limpiado el piso procedural.'
            : 'Tu unidad fue neutralizada. Inicia una nueva semilla para reintentar.'}
        </p>

        {/* Clean 2x2 tabular stats grid */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-y border-slate-800 py-5">
          <div>
            <div className="text-xs font-mono text-slate-400">Enemigos derrotados</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-100">
              {stats.enemiesDefeated}
            </div>
          </div>
          <div>
            <div className="text-xs font-mono text-slate-400">Salas limpiadas</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-100">
              {stats.roomsCleared} / {stats.totalCombatRooms}
            </div>
          </div>
          <div>
            <div className="text-xs font-mono text-slate-400">Tiempo de incursión</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-sky-300">
              {formatTime(stats.elapsedSeconds)}
            </div>
          </div>
          <div>
            <div className="text-xs font-mono text-slate-400">Mejoras obtenidas</div>
            <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-amber-300">
              {stats.upgradesCollected}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
          <span>
            Data Shards · <strong className="text-emerald-300">{stats.shardsCollected}</strong>
          </span>
          <span className="text-slate-500">Semilla · #{stats.seed}</span>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onNewRun();
            }}
            className={`flex-1 py-3 px-5 rounded-md font-display text-xl font-extrabold tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              victory
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
            }`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            NUEVA RUN
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="py-3 px-4 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Menú
          </button>
        </div>
      </div>
    </div>
  );
}
