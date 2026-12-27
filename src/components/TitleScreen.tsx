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
  onOpenResume?: () => void;
  hasSavedRuns?: boolean;
  onOpenSettings: () => void;
  onOpenArmory: () => void;
  onOpenBestiary?: () => void;
  onOpenAchievements?: () => void;
  onOpenCosmetics?: () => void;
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

function PixelMenuIcon({ kind }: { kind: 'play' | 'resume' | 'shop' | 'armory' | 'bestiary' | 'achievements' | 'settings' | 'quit' }) {
  if (kind === 'resume') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M2 2h9l3 3v9H2V2zm2 2v8h8V6l-2-2H4zm2 1h3v2H6V5zm0 4h4v3H6V9z" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'shop') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M2 6h12v8H2V6zm-1-4h14v3H1V2zm4 7h6v2H5V9z" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'achievements') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M1 12h14v2H1v-2zm0-7h2v2h2v1h2V5h2v3h2V7h2V5h2v6H1V5z" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'play') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M4 2h2v1h2v1h2v1h2v2h1v2h-1v2h-2v1H8v1H6v1H4V2z" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'armory') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <path
          d="M2 2h3v2h2v2H5v2H3V6H2V2zm9 0h3v4h-1v2h-2V6H9V4h2V2zM6 8h4v2H9v4H7v-4H6V8zm-3 3h2v3H3v-3zm8 0h2v3h-2v-3z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (kind === 'bestiary') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <path
          d="M4 2h8v1h1v2h1v5h-1v1h-2v3H9v-2H7v2H5v-3H3v-1H2V5h1V3h1V2zm1 4v3h2V6H5zm4 0v3h2V6H9z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (kind === 'settings') {
    return (
      <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
        <path
          d="M6 1h4v2h2l1-1 2 2-1 1v2h2v4h-2v2l1 1-2 2-1-1h-2v2H6v-2H4l-1 1-2-2 1-1v-2H0V6h2V4L1 3l2-2 1 1h2V1zm0 5v4h4V6H6z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4 shrink-0" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M2 2h7v2H4v8h5v2H2V2zm8 3h2v2h3v2h-3v2h-2V9H7V7h3V5z" fill="currentColor" />
    </svg>
  );
}

/** Stacked NEON (cream) + CRYPT (crimson) pixel logo with cyan-violet orbital swoosh */
function NeonCryptLogo() {
  return (
    <div className="retro-logo-float relative flex flex-col items-start select-none mb-3 sm:mb-4">
      <svg
        viewBox="0 0 260 66"
        className="w-[210px] sm:w-[258px] h-auto overflow-visible -mb-3 sm:-mb-4 pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="nc-orbit" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="60%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#e879f9" />
          </linearGradient>
        </defs>
        <ellipse
          cx="128"
          cy="44"
          rx="116"
          ry="20"
          transform="rotate(-11 128 44)"
          fill="none"
          stroke="url(#nc-orbit)"
          strokeWidth="4.5"
          opacity="0.88"
        />
      </svg>
      <div
        className="relative z-10 text-4xl sm:text-[54px] font-bold leading-[0.88] tracking-[0.04em] text-[#f8f2e2] uppercase -rotate-2"
        style={{
          fontFamily: 'var(--font-pixel)',
          textShadow: '4px 4px 0 #0b0516, -2px -2px 0 #0b0516, 2px -2px 0 #0b0516, -2px 2px 0 #0b0516, 0 7px 0 #261842',
        }}
      >
        NEON
      </div>
      <div
        className="relative z-10 text-4xl sm:text-[52px] font-bold leading-[0.9] tracking-[0.03em] text-[#ef4444] uppercase rotate-1 ml-1"
        style={{
          fontFamily: 'var(--font-pixel)',
          textShadow: '4px 4px 0 #0b0516, -2px -2px 0 #0b0516, 2px -2px 0 #0b0516, -2px 2px 0 #0b0516, 0 7px 0 #5b091d',
        }}
      >
        CRYPT
      </div>
    </div>
  );
}

export function TitleScreen({
  onStartRun,
  onStartDevFloor,
  onOpenResume,
  hasSavedRuns = false,
  onOpenSettings,
  onOpenArmory,
  onOpenBestiary,
  onOpenAchievements,
  onOpenCosmetics,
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

  const menuItems = useMemo(() => {
    const list: Array<{
      kind: 'play' | 'resume' | 'shop' | 'armory' | 'bestiary' | 'achievements' | 'settings' | 'quit';
      label: string;
      action: () => void;
    }> = [
      {
        kind: 'play',
        label: strings.play,
        action: () => {
          onPlayClick();
          onStartRun();
        },
      },
    ];
    if (hasSavedRuns) {
      list.push({
        kind: 'resume',
        label: strings.resume,
        action: () => {
          onPlayClick();
          onOpenResume?.();
        },
      });
    }
    list.push(
      {
        kind: 'shop',
        label: strings.shop,
        action: () => {
          onPlayClick();
          onOpenCosmetics?.();
        },
      },
      {
        kind: 'armory',
        label: strings.armory,
        action: () => {
          onPlayClick();
          onOpenArmory();
        },
      },
      {
        kind: 'bestiary',
        label: strings.bestiary,
        action: () => {
          onPlayClick();
          if (onOpenBestiary) onOpenBestiary();
          else onOpenArmory();
        },
      },
      {
        kind: 'achievements',
        label: strings.achievements,
        action: () => {
          onPlayClick();
          onOpenAchievements?.();
        },
      },
      {
        kind: 'settings',
        label: strings.settings,
        action: () => {
          onPlayClick();
          onOpenSettings();
        },
      }
    );
    if (showDesktopQuit) {
      list.push({
        kind: 'quit',
        label: strings.quit,
        action: () => {
          onPlayClick();
          if (onQuitDesktop) onQuitDesktop();
          else void window.neonCryptDesktop?.quit();
        },
      });
    }
    return list;
  }, [
    showDesktopQuit,
    hasSavedRuns,
    strings.play,
    strings.resume,
    strings.armory,
    strings.bestiary,
    strings.achievements,
    strings.shop,
    strings.settings,
    strings.quit,
    onPlayClick,
    onStartRun,
    onOpenResume,
    onOpenArmory,
    onOpenBestiary,
    onOpenAchievements,
    onOpenCosmetics,
    onOpenSettings,
    onQuitDesktop,
  ]);

  useEffect(() => {
    if (modalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.key === 'ArrowUp' || e.key === 'KeyW' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        onPlayHover();
        setSelectedIndex((prev) => (prev - 1 + menuItems.length) % menuItems.length);
      } else if (e.key === 'ArrowDown' || e.key === 'KeyS' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        onPlayHover();
        setSelectedIndex((prev) => (prev + 1) % menuItems.length);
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
        menuItems[selectedIndex]?.action();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, selectedIndex, menuItems, onPlayHover, onPlayClick, onToggleLanguage]);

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
    <div className="h-full w-full absolute inset-0 z-20 select-none text-[#f5eedc] overflow-y-auto title-screen-wrap">
      {/* Top-Right Stamp: Version, BETA, Language Toggle & Desktop Updater */}
      <div
        data-testid="title-top-left"
        className="absolute z-30 flex flex-col items-end gap-2 max-w-[270px]"
        style={{
          top: 'max(0.75rem, env(safe-area-inset-top))',
          right: 'max(0.75rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            data-lang-toggle="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayClick();
              onToggleLanguage();
            }}
            onMouseEnter={onPlayHover}
            className="retro-btn px-2.5 py-1.5 rounded bg-[#1d1530] border-[#635584] hover:border-rose-400 text-[11px] font-mono font-bold cursor-pointer flex items-center gap-1.5"
          >
            <span className={settings.language === 'es' ? 'text-[#f8f2e2] font-extrabold' : 'text-slate-500'}>
              ES
            </span>
            <span className="text-slate-600">|</span>
            <span className={settings.language === 'en' ? 'text-[#f8f2e2] font-extrabold' : 'text-slate-500'}>
              EN
            </span>
          </button>

          <div
            className="retro-badge px-2.5 py-1.5 rounded bg-[#171127] border-[#635584] flex items-center gap-2 text-[10px]"
          >
            <span data-testid="title-version-badge" className="text-[#f5eedc] tracking-wider">
              {resolvedVersion}
            </span>
            <span className="w-[2px] h-3 bg-slate-600" aria-hidden="true" />
            <span data-testid="title-beta-badge" className="text-[#fb7185] tracking-widest uppercase">
              {strings.betaBadge}
            </span>
          </div>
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
            className="retro-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#1e1538] border-sky-400 text-sky-200 text-[11px] font-mono font-semibold cursor-pointer"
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

        {showDesktopUpdater && updaterUi && (
          <div
            data-testid="desktop-updater-panel"
            className="flex flex-col items-end gap-1.5 w-full"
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
                className="retro-btn inline-flex items-center gap-2 px-3 py-1.5 rounded bg-emerald-600 border-emerald-200 text-[#fff8eb] text-xs font-mono font-bold cursor-pointer"
              >
                <span>{updaterUi.actionLabel}</span>
              </button>
            )}

            {updaterUi.actionKind === 'check' && (
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  data-testid="updater-check-btn"
                  onMouseEnter={onPlayHover}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPlayClick();
                    onCheckUpdates?.();
                  }}
                  className="retro-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1b1430] border-[#5b4d7c] hover:border-amber-400 text-[#e8dfce] text-[10px] font-mono font-semibold cursor-pointer"
                >
                  <span>{updaterUi.actionLabel}</span>
                </button>
                {updaterUi.statusText && (
                  <span
                    data-testid="updater-status-text"
                    className={`px-2 py-1 rounded text-[10px] font-mono border-2 ${
                      updaterUi.tone === 'error'
                        ? 'bg-rose-950/90 border-rose-500 text-rose-200'
                        : 'bg-emerald-950/90 border-emerald-500 text-emerald-200'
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
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#171127] border-2 border-sky-400 text-sky-200 text-[10px] font-mono"
              >
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                <span>{updaterUi.statusText}</span>
              </div>
            )}

            {updaterUi.tone === 'downloading' && updaterUi.statusText && (
              <div
                data-testid="updater-progress-card"
                className="w-52 px-2.5 py-1.5 rounded bg-[#171127] border-2 border-emerald-400 space-y-1 shadow-[3px_3px_0_#070310]"
              >
                <div
                  data-testid="updater-status-text"
                  className="text-[10px] font-mono font-semibold text-emerald-200 truncate"
                >
                  {updaterUi.statusText}
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={updaterUi.progressPct ?? 0}
                  className="w-full h-1.5 bg-[#0b0714] overflow-hidden"
                >
                  <div
                    className="h-full bg-emerald-400 transition-all duration-200"
                    style={{ width: `${updaterUi.progressPct ?? 0}%` }}
                  />
                </div>
              </div>
            )}

            {(updaterUi.tone === 'ready' || updaterUi.tone === 'unavailable') &&
              updaterUi.statusText && (
                <div
                  data-testid="updater-status-text"
                  className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                    updaterUi.tone === 'ready'
                      ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
                      : 'bg-[#171127]/90 border-[#3f3559] text-slate-400'
                  }`}
                >
                  {updaterUi.statusText}
                </div>
              )}
          </div>
        )}
      </div>

      {/* Left-Anchored Arcade Column (matching `Tablero pixel art de Neon Crypt.png`) */}
      <div
        className="relative z-20 flex flex-col justify-between min-h-full px-5 sm:px-10 py-6 sm:py-8 max-w-[340px]"
        style={{
          paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
          paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
          paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="my-auto flex flex-col items-start">
          <NeonCryptLogo />

          {/* Stacked Chunky Arcade Buttons */}
          <div className="title-menu-stack flex flex-col gap-2.5 w-[228px] sm:w-[258px]">
            {menuItems.map((item, index) => {
              const isSelected = selectedIndex === index;
              const isPrimary = item.kind === 'play';

              const buttonClasses = isPrimary
                ? `title-menu-btn retro-btn retro-btn-primary w-full py-3 px-4 rounded text-lg sm:text-xl font-bold tracking-[0.08em] uppercase cursor-pointer flex items-center gap-3 ${
                    isSelected ? 'ring-2 ring-[#fde68a] -translate-y-[1px]' : ''
                  }`
                : `title-menu-btn retro-btn retro-btn-stone w-full py-2 px-4 rounded text-sm sm:text-[15px] font-bold tracking-[0.06em] uppercase cursor-pointer flex items-center gap-3 ${
                    isSelected ? 'retro-btn-stone-active' : ''
                  }`;

              return (
                <button
                  key={item.kind}
                  type="button"
                  data-title-action="true"
                  data-testid={item.kind === 'quit' ? 'quit-desktop-btn' : `title-btn-${item.kind}`}
                  onClick={item.action}
                  onMouseEnter={() => {
                    if (selectedIndex !== index) {
                      setSelectedIndex(index);
                      onPlayHover();
                    }
                  }}
                  style={{ fontFamily: 'var(--font-pixel)' }}
                  className={buttonClasses}
                >
                  <PixelMenuIcon kind={item.kind} />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {import.meta.env.DEV && onStartDevFloor && (
              <div className="grid grid-cols-2 gap-1.5 w-full pt-1.5">
                {([2, 3, 4, 5] as FloorNumber[]).map((devFloor) => (
                  <button
                    key={devFloor}
                    type="button"
                    data-dev-floor={devFloor}
                    onClick={() => {
                      onPlayClick();
                      onStartDevFloor(devFloor);
                    }}
                    className="retro-btn py-1.5 px-2 rounded bg-[#2a1a0e] hover:bg-[#3f2513] border-amber-500/80 text-amber-200 text-[10px] font-mono font-bold tracking-wide cursor-pointer whitespace-nowrap text-center"
                  >
                    {strings.devStartFloor} {devFloor}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Left Utility Links & Signature */}
        <div className="title-links-row flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-[11px] font-mono text-[#c4b8d9]/85">
          <button
            type="button"
            data-testid="report-issue-btn"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onOpenReportIssue();
            }}
            className="hover:text-[#fda4af] transition-colors cursor-pointer underline underline-offset-4 decoration-[#524670] hover:decoration-rose-400"
          >
            {strings.reportIssue}
          </button>
          <span className="text-[#524670]" aria-hidden="true">·</span>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="github-repo-link"
            onMouseEnter={onPlayHover}
            onClick={() => onPlayClick()}
            className="hover:text-[#fda4af] transition-colors underline underline-offset-4 decoration-[#524670] hover:decoration-rose-400"
          >
            {strings.githubRepo}
          </a>
          <span className="text-[#524670]" aria-hidden="true">·</span>
          <span
            data-testid="studio-signature"
            className="tracking-[0.18em] text-[#a79bc2]/80 uppercase"
          >
            {strings.studioSignature}
          </span>
        </div>
      </div>

      {/* Bottom-Center Lore / Beta Speech Plaque (matching Board 2) */}
      <div
        className="hidden md:flex absolute z-20 pointer-events-none justify-center left-[320px] right-[260px]"
        style={{
          bottom: 'max(1rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="px-4 py-2 rounded bg-[#140d24]/95 border-2 border-[#554873] shadow-[4px_4px_0_#070310] max-w-md text-center">
          <p className="text-xs font-mono text-[#f5eedc] leading-snug">{strings.loreLine}</p>
          <p data-testid="title-beta-notice" className="mt-0.5 text-[10px] font-mono text-[#fbbf24]/90">
            {strings.betaNotice}
          </p>
        </div>
      </div>

      {/* Bottom-Right Records Panel (real PlayerRecords only!) */}
      <div
        className="hidden sm:block absolute z-30 pointer-events-none"
        style={{
          bottom: 'max(1rem, env(safe-area-inset-bottom))',
          right: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className="title-records-card px-4 py-2.5 rounded bg-[#140d24]/95 border-2 border-[#635584] shadow-[4px_4px_0_#070310] text-[11px] font-mono text-[#c4b8d9] flex flex-col gap-1 items-end">
          {!totalRuns ? (
            <span className="text-[#a79bc2] italic">{strings.noRecord}</span>
          ) : (
            <>
              <div className="flex items-center gap-2" data-testid="record-best-floor">
                <span className="text-[#9b8db8]">{strings.bestFloor}:</span>
                <span className="text-[#fbbf24] font-bold">{bestFloorDisplay}</span>
              </div>
              <div className="flex items-center gap-2" data-testid="record-best-rooms">
                <span className="text-[#9b8db8]">{strings.bestRoomsCleared}:</span>
                <span className="text-[#f5eedc] font-bold">{records.bestRoomsCleared}</span>
              </div>
              <div className="flex items-center gap-2" data-testid="record-best-kills">
                <span className="text-[#9b8db8]">{strings.enemiesDefeated}:</span>
                <span className="text-[#fb7185] font-bold">{records.bestEnemiesDefeated}</span>
              </div>
              <div className="flex items-center gap-2" data-testid="record-victories">
                <span className="text-[#9b8db8]">{strings.victories}:</span>
                <span className="text-emerald-300 font-bold">{records.victories}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
