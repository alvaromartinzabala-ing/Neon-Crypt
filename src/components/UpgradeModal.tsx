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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090514]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div
        data-testid="upgrade-modal-panel"
        className="w-full max-w-3xl max-h-[calc(100dvh-1.5rem)] overflow-hidden flex flex-col cyber-panel rounded-md"
      >
        <div className="retro-header-bar px-5 sm:px-7 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2
              id="upgrade-modal-title"
              className="text-2xl sm:text-3xl font-bold tracking-wider text-[#f5eedc] uppercase hud-text-shadow leading-none"
            >
              {t.title}
            </h2>
            <p className="mt-1 text-xs text-[#c4b8d9]">{t.subtitle}</p>
          </div>
          <span className="retro-badge px-2.5 py-1 rounded bg-[#0e091a] border-[#635584] text-[11px] font-bold text-[#fde68a] shrink-0">
            [1] · [2] · [3]
          </span>
        </div>

        {/* Reward Cards matching the reference boards: warm parchment COMÚN vs sunburst violet-gold RARA */}
        <div className="p-4 sm:p-7 overflow-y-auto grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          {choices.map((upgrade, index) => {
            const isRare = (upgrade.minFloor ?? 1) >= 3;
            return (
              <button
                key={upgrade.id}
                type="button"
                onMouseEnter={() => onPlayHover?.()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPlayClick?.();
                  onSelect(upgrade.id);
                }}
                style={{
                  borderColor: isRare ? '#fbbf24' : '#7b6b5c',
                }}
                className={`group retro-upgrade-card relative rounded-md p-4 flex flex-col justify-between text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fbbf24] ${
                  isRare
                    ? 'retro-sunburst-rare retro-foil-sheen text-[#fff8eb]'
                    : 'retro-parchment text-[#1a1228]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-2">
                    <span className={isRare ? 'text-[#fde68a]' : 'text-[#5b4c42]'}>
                      [{index + 1}]
                    </span>
                    {isRare && (
                      <span
                        data-testid={`upgrade-tier2-badge-${upgrade.id}`}
                        className="px-1.5 py-0.5 rounded bg-[#140a24] border border-[#fbbf24] text-[#fde68a] text-[9px] uppercase tracking-wider"
                        style={{ fontFamily: 'var(--font-pixel)' }}
                      >
                        {t.tier2Badge}
                      </span>
                    )}
                  </div>

                  {/* Centered Framed Relic Icon Medallion */}
                  <div className="mx-auto w-16 h-16 rounded-md flex items-center justify-center bg-[#181129] border-[3px] shadow-[0_4px_0_#070310]"
                    style={{ borderColor: isRare ? '#fde68a' : upgrade.accent }}
                  >
                    <UpgradeIcon id={upgrade.id} color={upgrade.accent} className="w-9 h-9" />
                  </div>

                  <h3
                    className={`mt-4 text-xl font-extrabold tracking-wide uppercase leading-tight ${
                      isRare ? 'text-[#fff8eb] hud-text-shadow' : 'text-[#1c1329]'
                    }`}
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {upgrade.name}
                  </h3>
                  <p
                    className={`mt-1.5 text-xs leading-snug ${
                      isRare ? 'text-[#f3e8ff]' : 'text-[#44363c]'
                    }`}
                  >
                    {upgrade.description}
                  </p>
                  <p
                    className={`mt-2 text-[11px] font-mono font-bold ${
                      isRare ? 'text-[#fde68a]' : 'text-[#2b2042]'
                    }`}
                  >
                    {upgrade.effectText}
                  </p>
                </div>

                {/* Bottom Rarity Stamp Ribbon (COMÚN / RARA) */}
                <div
                  className={`mt-4 py-1 px-3 rounded border-2 text-[10px] font-bold uppercase tracking-widest mx-auto shadow-[2px_2px_0_#070310] ${
                    isRare
                      ? 'bg-[#6d28d9] border-[#fde68a] text-[#fff8eb]'
                      : 'bg-[#362c4f] border-[#1a1228] text-[#f5eedc]'
                  }`}
                  style={{ fontFamily: 'var(--font-pixel)' }}
                >
                  {isRare ? t.rareBadge : t.commonBadge}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
