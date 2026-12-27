import { useEffect, useState } from 'react';
import { getLocalizedFloor, getLocalizedWeapon, getStrings } from '../game/i18n';
import { formatPlayTime, formatSaveTimestamp, SavedRunSummary } from '../game/saveFile';
import { Language } from '../game/settings';
import { HeartSocketIcon, ShardIcon, ShieldSocketIcon, WeaponIcon } from './Icons';

export interface LoadRunModalProps {
  open: boolean;
  language: Language;
  runs: SavedRunSummary[];
  onResume: (slotId: string) => void;
  onDelete: (slotId: string) => void;
  onClose: () => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
}

export function LoadRunModal({
  open,
  language,
  runs,
  onResume,
  onDelete,
  onClose,
  onPlayHover,
  onPlayClick,
}: LoadRunModalProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const strings = getStrings(language).saves;

  useEffect(() => {
    if (!open) {
      setConfirmDeleteId(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onPlayClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onPlayClick]);

  if (!open) return null;

  return (
    <div
      data-testid="load-run-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#06030d]/85 backdrop-blur-sm select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onPlayClick();
          onClose();
        }
      }}
    >
      <div className="cyber-panel w-full max-w-3xl max-h-[86vh] flex flex-col rounded-lg border-4 border-[#6e5c94] bg-[#160f26] text-[#f5eedc] overflow-hidden shadow-[0_12px_0_#06030d]">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#201636] border-b-4 border-[#3c2d5c]">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-wider text-[#fde047] hud-text-shadow uppercase">
              {strings.title}
            </h2>
            <p className="text-xs text-[#cbbfe3] mt-0.5">{strings.subtitle}</p>
          </div>
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="retro-btn retro-btn-stone px-3 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
          >
            {strings.close}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
          {runs.length === 0 ? (
            <div className="text-center py-10 text-sm text-[#9c8db8]">{strings.empty}</div>
          ) : (
            runs.map((run, idx) => {
              const floorLoc = getLocalizedFloor(run.floorNumber, language);
              const weaponLoc = getLocalizedWeapon(run.primaryWeaponId, language);
              const isConfirming = confirmDeleteId === run.id;
              return (
                <div
                  key={run.id}
                  data-testid={`save-slot-${idx}`}
                  className="p-3.5 rounded-md bg-[#1e1533] border-2 border-[#5b4d7c] hover:border-[#fde047] transition-colors shadow-[0_4px_0_#090512] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-1.5 min-w-0">
                    {/* Top BotW-style badge bar: floor, started date/time, elapsed play time */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#0c0716] border border-[#fbbf24] text-xs font-bold text-[#fde047] uppercase">
                        P{run.floorNumber} · {floorLoc.name}
                      </span>
                      <span className="text-xs font-bold text-[#f8f2e2] tabular-nums">
                        {strings.playTime}: {formatPlayTime(run.elapsedSeconds)}
                      </span>
                      <span className="text-[11px] text-[#b4a6cf]">
                        {strings.startedAt}: {formatSaveTimestamp(run.startedAt, language)}
                      </span>
                    </div>

                    {/* Resource strip */}
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1">
                        <HeartSocketIcon state="full" className="w-4 h-4" />
                        <span className="font-bold tabular-nums">{run.hp}/{run.maxHp}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ShieldSocketIcon active={run.shield > 0} className="w-4 h-4" />
                        <span className="font-bold tabular-nums">{run.shield}/{run.maxShield}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#6ee7b7]">
                        <ShardIcon className="w-4 h-4" />
                        <span className="font-bold tabular-nums">{run.shards}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#7dd3fc]">
                        <WeaponIcon id={run.primaryWeaponId} color="#7dd3fc" className="w-4 h-4" />
                        <span className="font-bold">
                          {weaponLoc.name} L{run.primaryWeaponLevel}
                        </span>
                      </span>
                      <span className="text-[#cbbfe3]">
                        {strings.roomsFmt
                          .replace('{cleared}', String(run.roomsCleared))
                          .replace('{total}', String(run.totalRooms))}
                      </span>
                      <span className="text-[#fca5a5]">
                        {strings.killsFmt.replace('{count}', String(run.enemiesDefeated))}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onMouseEnter={onPlayHover}
                          onClick={() => {
                            onPlayClick();
                            setConfirmDeleteId(null);
                            onDelete(run.id);
                          }}
                          className="retro-btn px-3 py-1.5 rounded bg-rose-700 border-rose-300 text-white text-xs font-bold uppercase cursor-pointer"
                        >
                          {strings.confirmDelete}
                        </button>
                        <button
                          type="button"
                          onMouseEnter={onPlayHover}
                          onClick={() => {
                            onPlayClick();
                            setConfirmDeleteId(null);
                          }}
                          className="retro-btn retro-btn-stone px-2.5 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
                        >
                          ✕
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onMouseEnter={onPlayHover}
                        onClick={() => {
                          onPlayClick();
                          setConfirmDeleteId(run.id);
                        }}
                        className="retro-btn retro-btn-stone px-3 py-1.5 rounded text-xs font-bold uppercase cursor-pointer text-rose-300 hover:border-rose-400"
                      >
                        {strings.delete}
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`resume-slot-btn-${idx}`}
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        onResume(run.id);
                      }}
                      className="retro-btn retro-btn-primary px-4 py-1.5 rounded text-xs sm:text-sm font-bold uppercase cursor-pointer"
                    >
                      {strings.resume}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
