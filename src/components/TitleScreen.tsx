import { useState, useEffect, useMemo } from 'react';
import { GameSettings, PlayerRecords } from '../game/settings';
import { getStrings } from '../game/i18n';
import { getAppVersion, GITHUB_REPO_URL, isDesktopApp } from '../game/issueReport';
import {
  formatAppVersion,
  resolveUpdaterPresentation,
  shouldShowDesktopUpdater,
  UpdateStateSnapshot,
} from '../game/updater';
import { WORLD, type FloorNumber } from '../game/types';

export interface TitleScreenProps {
  onStartRun: () => void;
  onStartDevFloor?: (floor: FloorNumber) => void;
  onOpenSettings: () => void;
  onOpenArmory: () => void;
  onOpenReportIssue: () => void;
  onQuitDesktop?: () => void;
  appVersion?: string;
  updateState?: UpdateStateSnapshot;
  onCheckUpdates?: () => void;
  onInstallUpdate?: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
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
  appVersion,
  updateState,
  onCheckUpdates,
  onInstallUpdate,
  canInstallPwa = false,
  onInstallPwa,
  settings,
  records,
  modalOpen,
  onToggleLanguage,
  onPlayHover,
  onPlayClick,
}: TitleScreenProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const fullStrings = getStrings(settings.language);
  const strings = fullStrings.title;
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

  const completedFloors = records.completedFloors ?? 0;
  const bestFloorDisplay =
    completedFloors >= WORLD.TOTAL_FLOORS ||
    (records.bestFloor >= WORLD.TOTAL_FLOORS && records.victories > 0)
      ? strings.completed
      : records.bestFloor > 0
        ? String(records.bestFloor)
        : '—';

  const resolvedVersion = formatAppVersion(
    appVersion ?? updateState?.currentVersion ?? getAppVersion()
  );
  const showDesktopUpdater = shouldShowDesktopUpdater() && updateState !== undefined;
  const updaterUi =
    showDesktopUpdater && updateState
      ? resolveUpdaterPresentation(updateState, fullStrings.updater, true)
      : null;

  return (
    <div className="h-full w-full flex flex-col items-center absolute inset-0 z-20 select-none text-slate-100 overflow-y-auto px-4 py-14 title-screen-wrap">
      {/* Background ambient glow effects */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        <div className="w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-[120px]" />
        <div className="w-[400px] h-[400px] bg-teal-500/10 rounded-full blur-[100px] absolute translate-x-32 translate-y-32" />
      </div>

      {/* Top-Left Version Badge & Discord-style Desktop Updater / Web Install */}
      <div
        data-testid="title-top-left"
        className="absolute z-30 flex flex-col items-start gap-2 max-w-[270px]"
        style={{
          top: 'max(0.75rem, env(safe-area-inset-top))',
          left: 'max(0.75rem, env(safe-area-inset-left))',
        }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            data-testid="title-version-badge"
            className="px-3 py-1.5 rounded bg-slate-900/80 border border-slate-700/60 text-xs font-mono font-bold text-cyan-300 shadow-lg tracking-wider"
          >
            {resolvedVersion}
          </div>

          <div
            data-testid="title-beta-badge"
            className="px-2.5 py-1.5 rounded bg-amber-500/15 border border-amber-400/60 text-[11px] font-mono font-extrabold text-amber-300 shadow-lg tracking-widest uppercase"
          >
            {strings.betaBadge}
          </div>

          {!isDesktopApp() && canInstallPwa && (
            <button
              type="button"
              data-testid="pwa-install-btn"
              onMouseEnter={onPlayHover}
              onClick={(e) => {
                e.currentTarget.blur();
                onPlayClick();
                onInstallPwa?.();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/60 text-cyan-200 text-[11px] font-mono font-semibold shadow-lg transition-all cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
                <path
                  d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{strings.installApp}</span>
            </button>
          )}
        </div>

        {showDesktopUpdater && updaterUi && (
          <div
            data-testid="desktop-updater-panel"
            className="flex flex-col items-start gap-1.5 w-full"
          >
            {updaterUi.actionKind === 'install' && (
              <button
                type="button"
                data-testid="updater-install-btn"
                onMouseEnter={onPlayHover}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPlayClick();
                  onInstallUpdate?.();
                }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/80 text-emerald-200 text-xs font-mono font-bold shadow-[0_0_16px_rgba(16,185,129,0.35)] transition-all cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
                  <path
                    d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>{updaterUi.actionLabel}</span>
              </button>
            )}

            {updaterUi.actionKind === 'check' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="updater-check-btn"
                  onMouseEnter={onPlayHover}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPlayClick();
                    onCheckUpdates?.();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900/85 hover:bg-slate-800/90 border border-slate-700/70 hover:border-cyan-400/60 text-slate-200 hover:text-cyan-200 text-[11px] font-mono font-semibold shadow-lg transition-all cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 text-cyan-400" fill="none" aria-hidden="true">
                    <path
                      d="M4 4v5h5M20 20v-5h-5M5.6 9A7.5 7.5 0 0119 7.3M18.4 15A7.5 7.5 0 015 16.7"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>{updaterUi.actionLabel}</span>
                </button>
                {updaterUi.statusText && (
                  <span
                    data-testid="updater-status-text"
                    className={`px-2 py-1 rounded text-[11px] font-mono border backdrop-blur-sm ${
                      updaterUi.tone === 'error'
                        ? 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                        : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    }`}
                  >
                    {updaterUi.statusText}
                  </span>
                )}
              </div>
            )}

            {updaterUi.tone === 'checking' && updaterUi.statusText && (
              <div
                data-testid="updater-status-text"
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded bg-slate-900/85 border border-sky-500/40 text-sky-200 text-[11px] font-mono shadow-lg"
              >
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                <span>{updaterUi.statusText}</span>
              </div>
            )}

            {updaterUi.tone === 'downloading' && updaterUi.statusText && (
              <div
                data-testid="updater-progress-card"
                className="w-56 px-2.5 py-2 rounded bg-slate-900/90 border border-emerald-500/40 shadow-lg space-y-1.5"
              >
                <div
                  data-testid="updater-status-text"
                  className="text-[11px] font-mono font-semibold text-emerald-200 truncate"
                >
                  {updaterUi.statusText}
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={updaterUi.progressPct ?? 0}
                  className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden"
                >
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                    style={{ width: `${updaterUi.progressPct ?? 0}%` }}
                  />
                </div>
              </div>
            )}

            {(updaterUi.tone === 'ready' || updaterUi.tone === 'unavailable') &&
              updaterUi.statusText && (
                <div
                  data-testid="updater-status-text"
                  className={`px-2.5 py-1 rounded text-[11px] font-mono border ${
                    updaterUi.tone === 'ready'
                      ? 'bg-emerald-950/55 border-emerald-500/35 text-emerald-300'
                      : 'bg-slate-900/70 border-slate-800/80 text-slate-400'
                  }`}
                >
                  {updaterUi.statusText}
                </div>
              )}
          </div>
        )}
      </div>

      {/* Top-Right Language Toggle */}
      <div
        className="absolute z-30"
        style={{
          top: 'max(0.75rem, env(safe-area-inset-top))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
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
      <div className="relative z-20 my-auto flex flex-col items-center max-w-xl w-full text-center">
        {/* Hero Title & Subtle Divider */}
        <h1 className="title-hero-heading text-5xl sm:text-7xl font-extrabold tracking-widest font-display text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-cyan-200 drop-shadow-[0_0_25px_rgba(6,182,212,0.5)] uppercase">
          NEON CRYPT
        </h1>
        <p
          data-testid="title-beta-notice"
          className="mt-2 px-3 text-[11px] sm:text-xs font-mono text-amber-200/85 tracking-wide"
        >
          {strings.betaNotice}
        </p>
        <div className="title-hero-divider w-36 h-[2px] bg-gradient-to-r from-transparent via-cyan-500/70 to-transparent my-4 sm:my-5" />

        {/* Vertical Stack of 3 Centered Menu Buttons */}
        <div className="title-menu-stack flex flex-col items-center gap-3.5 w-full max-w-xs mt-2">
          {buttonLabels.map((label, index) => {
            const isSelected = selectedIndex === index;
            const isPrimary = index === 0;
            const isQuit = showDesktopQuit && index === buttonLabels.length - 1;

            let buttonStyles = 'title-menu-btn w-full py-3.5 px-6 rounded-lg font-display text-lg tracking-wider transition-all duration-200 cursor-pointer flex items-center justify-center ';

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
            <div className="grid grid-cols-2 gap-2 w-full pt-2">
              {([2, 3, 4, 5] as FloorNumber[]).map((devFloor) => (
                <button
                  key={devFloor}
                  type="button"
                  data-dev-floor={devFloor}
                  onClick={() => {
                    onPlayClick();
                    onStartDevFloor(devFloor);
                  }}
                  className="py-2 px-2 rounded border border-amber-500/45 bg-amber-950/40 hover:bg-amber-900/50 text-amber-200 text-xs font-mono font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap text-center"
                >
                  {strings.devStartFloor} {devFloor}
                </button>
              ))}
            </div>
          )}

          {/* Secondary Utility Links */}
          <div className="title-links-row flex items-center justify-center gap-4 pt-3 text-xs font-mono text-slate-400 w-max whitespace-nowrap">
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
        className="absolute z-20 pointer-events-none select-none font-mono text-[11px] tracking-[0.22em] text-slate-500/80 uppercase"
        style={{
          bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          left: 'max(0.75rem, env(safe-area-inset-left))',
        }}
      >
        {strings.studioSignature}
      </div>

      {/* Bottom-Right Records Card */}
      <div
        className="absolute z-30 pointer-events-none"
        style={{
          bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div className="title-records-card px-4 py-2.5 rounded-lg bg-slate-900/60 backdrop-blur-md border border-slate-800/80 shadow-lg text-[11px] font-mono text-slate-400 flex flex-col gap-1 items-end">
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
