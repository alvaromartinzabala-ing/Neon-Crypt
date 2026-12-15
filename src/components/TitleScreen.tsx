import { useState, useEffect, useMemo } from 'react';
import { GameSettings, PlayerRecords } from '../game/settings';
import { getStrings } from '../game/i18n';
import { GITHUB_REPO_URL, isDesktopApp } from '../game/issueReport';
import type { FloorNumber } from '../game/types';

export interface TitleScreenProps {
  onStartRun: () => void;
  onStartDevFloor?: (floor: FloorNumber) => void;
  onOpenSettings: () => void;
  onOpenArmory: () => void;
  onOpenReportIssue: () => void;
  onQuitDesktop?: () => void;
  settings: GameSettings;
  records: PlayerRecords;
  modalOpen: boolean;
  onToggleLanguage: () => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
}

export function TitleScreen({
  onStartRun,
  onStartDevFloor,
  onOpenSettings,
  onOpenArmory,
  onOpenReportIssue,
  onQuitDesktop,
  settings,
  records,
  modalOpen,
  onToggleLanguage,
  onPlayHover,
  onPlayClick,
}: TitleScreenProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const strings = getStrings(settings.language).title;
  const showDesktopQuit = isDesktopApp();

  const actions = useMemo(() => {
    const list = [
      () => {
        onPlayClick();
        onStartRun();
      },
      () => {
        onPlayClick();
        onOpenSettings();
      },
      () => {
        onPlayClick();
        onOpenArmory();
      },
    ];
    if (showDesktopQuit) {
      list.push(() => {
        onPlayClick();
        if (onQuitDesktop) {
          onQuitDesktop();
        } else {
          void window.neonCryptDesktop?.quit();
        }
      });
    }
    return list;
  }, [showDesktopQuit, onPlayClick, onStartRun, onOpenSettings, onOpenArmory, onQuitDesktop]);

  useEffect(() => {
    if (modalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.key === 'ArrowUp' || e.key === 'KeyW' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        onPlayHover();
        setSelectedIndex((prev) => (prev - 1 + actions.length) % actions.length);
      } else if (e.key === 'ArrowDown' || e.key === 'KeyS' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        onPlayHover();
        setSelectedIndex((prev) => (prev + 1) % actions.length);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const target = e.target instanceof HTMLElement ? e.target : null;
        if (target?.dataset.langToggle === 'true') {
          e.preventDefault();
          onPlayClick();
          onToggleLanguage();
          return;
        }
        if (
          target &&
          (target.tagName === 'BUTTON' || target.tagName === 'A') &&
          target.dataset.titleAction !== 'true'
        ) {
          return;
        }
        e.preventDefault();
        actions[selectedIndex]();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, selectedIndex, actions, onPlayHover, onPlayClick, onToggleLanguage]);

  const buttonLabels = showDesktopQuit
    ? [strings.play, strings.settings, strings.armory, strings.quit]
    : [strings.play, strings.settings, strings.armory];

  const totalRuns =
    records.bestFloor > 0 ||
    records.bestRoomsCleared > 0 ||
    records.victories > 0 ||
    records.bestEnemiesDefeated > 0 ||
    Boolean(records.completed);

  const bestFloorDisplay =
    records.completed || (records.bestFloor >= 3 && records.victories > 0)
      ? strings.completed
      : records.bestFloor > 0
        ? String(records.bestFloor)
        : '—';

  return (
    <div className="h-full w-full flex flex-col items-center justify-center absolute inset-0 z-20 select-none text-slate-100 overflow-y-auto px-4 py-14">
      {/* Background ambient glow effects */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-[120px]" />
        <div className="w-[400px] h-[400px] bg-teal-500/10 rounded-full blur-[100px] absolute translate-x-32 translate-y-32" />
      </div>

      {/* Top-Right Language Toggle */}
      <div className="absolute top-5 right-6 z-30">
        <button
          type="button"
          data-lang-toggle="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onPlayClick();
            onToggleLanguage();
          }}
          onMouseEnter={onPlayHover}
          className="px-3 py-1.5 rounded bg-slate-900/80 border border-slate-700/60 hover:border-cyan-500/50 text-xs font-mono font-bold transition-all cursor-pointer shadow-lg flex items-center gap-1.5"
        >
          <span className={settings.language === 'es' ? 'text-cyan-400 font-extrabold drop-shadow-[0_0_6px_rgba(34,211,238,0.6)]' : 'text-slate-400'}>
            ES
          </span>
          <span className="text-slate-600">|</span>
          <span className={settings.language === 'en' ? 'text-cyan-400 font-extrabold drop-shadow-[0_0_6px_rgba(34,211,238,0.6)]' : 'text-slate-400'}>
            EN
          </span>
        </button>
      </div>

      {/* Central Content */}
      <div className="relative z-20 flex flex-col items-center max-w-xl w-full text-center">
        {/* Hero Title & Subtle Divider */}
        <h1 className="text-5xl sm:text-7xl font-extrabold tracking-widest font-display text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-cyan-200 drop-shadow-[0_0_25px_rgba(6,182,212,0.5)] uppercase">
          NEON CRYPT
        </h1>
        <div className="w-36 h-[2px] bg-gradient-to-r from-transparent via-cyan-500/70 to-transparent my-6" />

        {/* Vertical Stack of 3 Centered Menu Buttons */}
        <div className="flex flex-col items-center gap-3.5 w-full max-w-xs mt-2">
          {buttonLabels.map((label, index) => {
            const isSelected = selectedIndex === index;
            const isPrimary = index === 0;
            const isQuit = showDesktopQuit && index === buttonLabels.length - 1;

            let buttonStyles = 'w-full py-3.5 px-6 rounded-lg font-display text-lg tracking-wider transition-all duration-200 cursor-pointer flex items-center justify-center ';

            if (isPrimary) {
              buttonStyles += isSelected
                ? 'bg-cyan-500 text-slate-950 font-black scale-105 shadow-[0_0_30px_rgba(6,182,212,0.8)] border-2 border-cyan-200 ring-2 ring-cyan-400/50'
                : 'bg-cyan-500/20 text-cyan-300 font-extrabold hover:bg-cyan-500/30 border-2 border-cyan-400/70 shadow-[0_0_15px_rgba(6,182,212,0.4)]';
            } else if (isQuit) {
              buttonStyles += isSelected
                ? 'bg-rose-950/80 text-rose-200 font-bold scale-105 border border-rose-400/70 shadow-[0_0_18px_rgba(244,63,94,0.3)]'
                : 'bg-slate-900/70 text-rose-300/90 font-semibold hover:bg-rose-950/50 border border-rose-500/35 hover:border-rose-400/60';
            } else {
              buttonStyles += isSelected
                ? 'bg-slate-800 text-cyan-300 font-bold scale-105 border border-cyan-400/60 shadow-[0_0_20px_rgba(34,211,238,0.3)]'
                : 'bg-slate-900/70 text-slate-300 font-semibold hover:bg-slate-800/80 border border-slate-700/60 hover:border-slate-500';
            }

            return (
              <button
                key={index}
                type="button"
                data-title-action="true"
                data-testid={isQuit ? 'quit-desktop-btn' : undefined}
                onClick={actions[index]}
                onMouseEnter={() => {
                  if (selectedIndex !== index) {
                    setSelectedIndex(index);
                    onPlayHover();
                  }
                }}
                className={buttonStyles}
              >
                {label}
              </button>
            );
          })}
          {import.meta.env.DEV && onStartDevFloor && (
            <div className="flex items-center gap-2 w-full pt-2">
              {([2, 3] as FloorNumber[]).map((devFloor) => (
                <button
                  key={devFloor}
                  type="button"
                  data-dev-floor={devFloor}
                  onClick={() => {
                    onPlayClick();
                    onStartDevFloor(devFloor);
                  }}
                  className="flex-1 py-2 px-3 rounded border border-amber-500/45 bg-amber-950/40 hover:bg-amber-900/50 text-amber-200 text-xs font-mono font-bold tracking-wide transition-colors cursor-pointer"
                >
                  {strings.devStartFloor} {devFloor}
                </button>
              ))}
            </div>
          )}

          {/* Secondary Utility Links */}
          <div className="flex items-center justify-center gap-4 pt-3 text-xs font-mono text-slate-400">
            <button
              type="button"
              data-testid="report-issue-btn"
              onMouseEnter={onPlayHover}
              onClick={() => {
                onPlayClick();
                onOpenReportIssue();
              }}
              className="hover:text-cyan-300 transition-colors cursor-pointer underline underline-offset-4 decoration-slate-700 hover:decoration-cyan-400/70"
            >
              {strings.reportIssue}
            </button>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="github-repo-link"
              onMouseEnter={onPlayHover}
              onClick={() => onPlayClick()}
              className="hover:text-cyan-300 transition-colors underline underline-offset-4 decoration-slate-700 hover:decoration-cyan-400/70"
            >
              {strings.githubRepo}
            </a>
          </div>
        </div>
      </div>

      {/* Bottom-Left Studio Signature */}
      <div
        data-testid="studio-signature"
        className="absolute bottom-5 left-6 z-20 pointer-events-none select-none font-mono text-[11px] tracking-[0.22em] text-slate-500/80 uppercase"
      >
        {strings.studioSignature}
      </div>

      {/* Bottom-Right Records Card */}
      <div className="absolute bottom-5 right-6 z-30 pointer-events-none">
        <div className="px-4 py-2.5 rounded-lg bg-slate-900/60 backdrop-blur-md border border-slate-800/80 shadow-lg text-[11px] font-mono text-slate-400 flex flex-col gap-1 items-end">
          {!totalRuns ? (
            <span className="text-slate-400 italic">{strings.noRecord}</span>
          ) : (
            <>
              <div className="flex items-center gap-2" data-testid="record-best-floor">
                <span className="text-slate-500">{strings.bestFloor}:</span>
                <span className="text-cyan-300 font-bold">{bestFloorDisplay}</span>
              </div>
              <div className="flex items-center gap-2" data-testid="record-best-rooms">
                <span className="text-slate-500">{strings.bestRoomsCleared}:</span>
                <span className="text-sky-300 font-bold">{records.bestRoomsCleared}</span>
              </div>
              <div className="flex items-center gap-2" data-testid="record-best-kills">
                <span className="text-slate-500">{strings.enemiesDefeated}:</span>
                <span className="text-teal-300 font-bold">{records.bestEnemiesDefeated}</span>
              </div>
              <div className="flex items-center gap-2" data-testid="record-victories">
                <span className="text-slate-500">{strings.victories}:</span>
                <span className="text-emerald-300 font-bold">{records.victories}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
