import { TitleEmblemSvg } from './Icons';

interface TitleScreenProps {
  onStart: () => void;
}

export function TitleScreen({ onStart }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 pointer-events-none">
      <div className="h-4" />

      <main className="max-w-xl pointer-events-auto">
        <TitleEmblemSvg />

        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-slate-300 hud-text-shadow">
          Explora cámaras procedurales, esquiva con dash y destruye a{' '}
          <span className="text-rose-400 font-semibold">The Warden</span>.
        </p>

        <div className="mt-7 flex items-center gap-5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-9 py-3.5 rounded-md bg-sky-400 hover:bg-sky-300 active:translate-y-[1px] text-slate-950 font-display text-2xl font-extrabold tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            JUGAR
          </button>

          <span className="text-xs font-mono text-slate-400 tracking-wide">
            [Enter / Espacio]
          </span>
        </div>
      </main>

      <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-400 hud-text-shadow">
        <span>
          <strong className="text-slate-200">WASD</strong> Mover
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="text-slate-200">Mouse</strong> Apuntar y Disparar
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="text-sky-300">Espacio / Shift</strong> Dash
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="text-emerald-300">Q / E · Rueda</strong> Arma
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="text-slate-200">R</strong> Recarga
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="text-slate-200">P / Esc</strong> Pausa
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="text-slate-200">M</strong> Audio
        </span>
      </footer>
    </div>
  );
}
