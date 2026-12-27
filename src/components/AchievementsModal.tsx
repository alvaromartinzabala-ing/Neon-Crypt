import { useEffect } from 'react';
import {
  ACHIEVEMENT_CATALOG,
  ACHIEVEMENT_IDS,
  AchievementDefinition,
  AchievementId,
  syncAchievementsFromRecords,
} from '../game/achievements';
import { getStrings } from '../game/i18n';
import { Language, PlayerRecords } from '../game/settings';

interface AchievementsModalProps {
  open: boolean;
  language: Language;
  records: PlayerRecords;
  onClose: () => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
}

function PixelAchievementIcon({
  kind,
  color,
}: {
  kind: AchievementDefinition['icon'];
  color: string;
}) {
  if (kind === 'crown') {
    return (
      <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M1 12h14v2H1v-2zm0-7h2v2h2v1h2V5h2v3h2V7h2V5h2v6H1V5z" fill={color} />
      </svg>
    );
  }
  if (kind === 'skull') {
    return (
      <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M4 2h8v1h1v2h1v5h-1v1h-2v3H9v-2H7v2H5v-3H3v-1H2V5h1V3h1V2zm1 4v3h2V6H5zm4 0v3h2V6H9z" fill={color} />
      </svg>
    );
  }
  if (kind === 'bolt') {
    return (
      <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M9 1h2v5h3v2h-2v2h-2v2H8v3H6V9H3V7h2V5h2V3h2V1z" fill={color} />
      </svg>
    );
  }
  if (kind === 'shield') {
    return (
      <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M3 2h10v6h-1v2h-1v2H9v2H7v-2H5v-2H4V8H3V2zm2 2v4h1v2h1v1h2v-1h1V8h1V4H5z" fill={color} />
      </svg>
    );
  }
  if (kind === 'flame') {
    return (
      <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M7 1h2v2h1v2h2v2h1v4h-1v2h-2v1H6v-1H4v-2H3V8h1V6h2V3h1V1zm0 8v3h2V9H7z" fill={color} />
      </svg>
    );
  }
  if (kind === 'gem') {
    return (
      <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M6 2h4v2h2v2h2v4h-2v2h-2v2H6v-2H4v-2H2V6h2V4h2V2zm1 3v6h2V5H7z" fill={color} />
      </svg>
    );
  }
  if (kind === 'sword') {
    return (
      <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M12 1h3v3h-1v1h-1v1h-1v1h-1v1h-1v1H8v2H6v1H5v2H3v-2H1v-2h2V9h1V8h2V6h2V5h1V4h1V3h1V2h1V1z" fill={color} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="w-6 h-6" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M7 1h2v4h4v2h-2v2h1v4H9v-2H7v2H4V9h1V7H3V5h4V1z" fill={color} />
    </svg>
  );
}

export function AchievementsModal({
  open,
  language,
  records,
  onClose,
  onPlayHover,
  onPlayClick,
}: AchievementsModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onPlayClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [open, onPlayClick, onClose]);

  if (!open) return null;

  const t = getStrings(language).achievements;
  const unlocked = syncAchievementsFromRecords(records);
  const unlockedCount = unlocked.size;
  const totalCount = ACHIEVEMENT_IDS.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 retro-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="achievements-modal-title"
    >
      <div className="cyber-panel w-full max-w-3xl max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-md overflow-hidden text-[#f5eedc]">
        <div className="retro-header-bar flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 bg-[#fbbf24] border border-[#0a0514]" aria-hidden="true" />
            <h2
              id="achievements-modal-title"
              className="text-2xl font-bold tracking-wider uppercase text-[#f5eedc] hud-text-shadow"
            >
              {t.title}
            </h2>
            <span className="retro-badge px-2 py-0.5 rounded bg-[#0e091a] border-[#fbbf24] text-[11px] font-bold text-[#fde68a]">
              {unlockedCount} / {totalCount}
            </span>
          </div>
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="retro-btn retro-btn-stone w-9 h-9 rounded flex items-center justify-center cursor-pointer"
            aria-label={t.close}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M6 18L18 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {ACHIEVEMENT_IDS.map((id: AchievementId) => {
              const def = ACHIEVEMENT_CATALOG[id];
              const loc = t.items[id];
              const isUnlocked = unlocked.has(id);
              return (
                <div
                  key={id}
                  data-achievement-card={id}
                  data-unlocked={isUnlocked ? 'true' : 'false'}
                  className={`p-3.5 rounded flex items-center gap-3.5 border-2 shadow-[3px_3px_0_#070310] ${
                    isUnlocked
                      ? 'retro-parchment'
                      : 'bg-[#120c21] border-[#3d3257] opacity-75'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded flex items-center justify-center border-2 shrink-0 ${
                      isUnlocked ? 'bg-[#171127]' : 'bg-[#0b0714] border-[#3a2f52]'
                    }`}
                    style={isUnlocked ? { borderColor: def.accent } : undefined}
                  >
                    <PixelAchievementIcon
                      kind={def.icon}
                      color={isUnlocked ? def.accent : '#5c5078'}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`text-sm font-bold uppercase truncate ${
                          isUnlocked ? 'text-[#1c1329]' : 'text-[#9d8dbe]'
                        }`}
                      >
                        {loc.name}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 uppercase ${
                          isUnlocked
                            ? 'bg-[#362c4f] border-[#1a1228] text-[#fde68a]'
                            : 'bg-[#0e091a] border-[#3a2f52] text-[#7b6e99]'
                        }`}
                      >
                        {isUnlocked ? t.unlocked : t.locked}
                      </span>
                    </div>
                    <div
                      className={`text-xs mt-1 leading-snug ${
                        isUnlocked ? 'text-[#44363c]' : 'text-[#7b6e99]'
                      }`}
                    >
                      {loc.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="retro-footer-bar flex items-center justify-end px-6 py-4">
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="retro-btn retro-btn-primary py-2 px-6 rounded text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
