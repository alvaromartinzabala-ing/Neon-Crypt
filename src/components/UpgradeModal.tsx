import type { UpgradeDefinition, UpgradeId } from '../game/types';
import type { Language } from '../game/settings';
import { getStrings } from '../game/i18n';
import { UpgradeIcon } from './Icons';

interface UpgradeModalProps {
  language: Language;
  choices: UpgradeDefinition[];
  onSelect: (id: UpgradeId) => void;
  onPlayHover?: () => void;
  onPlayClick?: () => void;
}

export function UpgradeModal({
  language,
  choices,
  onSelect,
  onPlayHover,
  onPlayClick,
}: UpgradeModalProps) {
  const t = getStrings(language).upgrade;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div
        data-testid="upgrade-modal-panel"
        className="w-full max-w-3xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto cyber-panel rounded-lg p-4 sm:p-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 sm:pb-4 border-b border-slate-800">
          <h2
            id="upgrade-modal-title"
            className="text-2xl sm:text-4xl font-extrabold tracking-wide text-amber-300"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {t.title}
          </h2>
          <span className="text-xs font-mono text-slate-400">
            [1] · [2] · [3]
          </span>
        </div>

        <div className="mt-4 sm:mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          {choices.map((upgrade, index) => (
            <button
              key={upgrade.id}
              type="button"
              onMouseEnter={() => onPlayHover?.()}
              onClick={(e) => {
                e.currentTarget.blur();
                onPlayClick?.();
                onSelect(upgrade.id);
              }}
              className="group text-left rounded-md bg-[#111726] hover:bg-[#162033] border border-slate-700/80 hover:border-sky-400/80 p-5 flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div
                    className="w-10 h-10 rounded-md flex items-center justify-center bg-[#090b10] border border-slate-700/80"
                    style={{ borderColor: `${upgrade.accent}55` }}
                  >
                    <UpgradeIcon id={upgrade.id} color={upgrade.accent} className="w-6 h-6" />
                  </div>
                  <div className="flex items-center gap-2">
                    {(upgrade.minFloor ?? 1) >= 3 && (
                      <span
                        data-testid={`upgrade-tier2-badge-${upgrade.id}`}
                        className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold uppercase tracking-wider border"
                        style={{
                          color: upgrade.accent,
                          borderColor: `${upgrade.accent}66`,
                          backgroundColor: `${upgrade.accent}18`,
                        }}
                      >
                        {t.tier2Badge}
                      </span>
                    )}
                    <span className="text-xs font-mono text-slate-400 group-hover:text-sky-300">
                      [{index + 1}]
                    </span>
                  </div>
                </div>

                <h3
                  className="mt-4 text-xl font-bold tracking-wide text-slate-100"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {upgrade.name}
                </h3>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  {upgrade.description}
                </p>
              </div>

              <div
                className="mt-4 pt-3 border-t border-slate-800 text-xs font-mono font-semibold"
                style={{ color: upgrade.accent }}
              >
                {upgrade.effectText}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
