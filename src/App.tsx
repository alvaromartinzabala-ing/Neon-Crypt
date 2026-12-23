import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { EndModal } from './components/EndModal';
import { GameHud } from './components/GameHud';
import { PauseModal } from './components/PauseModal';
import { ReportIssueModal } from './components/ReportIssueModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { UpgradeModal } from './components/UpgradeModal';
import { GameEngine } from './game/engine';
import { getStrings } from './game/i18n';
import { getAppVersion, isDesktopApp } from './game/issueReport';
import {
  BeforeInstallPromptEvent,
  isStandaloneDisplayMode,
  shouldShowInstallButton,
} from './game/pwa';
import { DEFAULT_RECORDS, DEFAULT_SETTINGS, GameSettings, parseResolutionPreset } from './game/settings';
import { isTouchDeviceEnvironment } from './game/touch';
import {
  canCheckForUpdates,
  createInitialUpdateState,
  sanitizeUpdateSnapshot,
  shouldApplyUpdateSnapshot,
  UpdateStateSnapshot,
} from './game/updater';
import type { FloorNumber, HudSnapshot, UpgradeId } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [pointerKind, setPointerKind] = useState<'mouse' | 'touch'>(() =>
    isTouchDeviceEnvironment() ? 'touch' : 'mouse'
  );
  const [isCoarseDevice, setIsCoarseDevice] = useState<boolean>(() => isTouchDeviceEnvironment());
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(() => isStandaloneDisplayMode());
  const [viewportDims, setViewportDims] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1280, h: 720 }
  );
  const [updateState, setUpdateState] = useState<UpdateStateSnapshot>(() =>
    createInitialUpdateState(getAppVersion())
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
      },
      (kind) => {
        setPointerKind(kind);
      }
    );
    engineRef.current = engine;
    engine.startLoop();

    // Support ?autostart=1 for automated testing and quick launch
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const seedParam = params.get('seed');
      const parsedSeed = seedParam ? Number(seedParam) : undefined;
      const validSeed = Number.isFinite(parsedSeed) ? parsedSeed : undefined;
      if (import.meta.env.DEV) {
        const floorParam = Number(params.get('floor'));
        if (floorParam === 2 || floorParam === 3) {
          engine.startDevFloorRun(floorParam as FloorNumber, validSeed);
        } else {
          engine.startNewRun(validSeed);
        }
      } else {
        engine.startNewRun(validSeed);
      }
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setModalOpen(settingsOpen || armoryOpen || reportOpen);
  }, [settingsOpen, armoryOpen, reportOpen]);

  useEffect(() => {
    const desktop = window.neonCryptDesktop;
    if (desktop?.isDesktop) {
      const saved = engineRef.current?.getSettings();
      if (saved?.fullscreen) {
        void desktop.setFullscreen(true);
      } else {
        const res = saved ? parseResolutionPreset(saved.resolution) : null;
        if (res) {
          void desktop.setWindowResolution(res.width, res.height);
        }
        void desktop.getFullscreen().then((fs) => {
          const cur = engineRef.current?.getSettings();
          if (cur && cur.fullscreen !== fs) {
            engineRef.current?.updateSettings({ fullscreen: fs });
          }
        });
      }
      return desktop.onFullscreenChange((fs) => {
        const cur = engineRef.current?.getSettings();
        if (cur && cur.fullscreen !== fs) {
          engineRef.current?.updateSettings({ fullscreen: fs });
        }
        if (!fs && cur) {
          const targetRes = parseResolutionPreset(cur.resolution);
          if (targetRes) {
            void desktop.setWindowResolution(targetRes.width, targetRes.height);
          }
        }
      });
    }

    const handleWebFullscreenChange = () => {
      const fs = Boolean(document.fullscreenElement);
      const cur = engineRef.current?.getSettings();
      if (cur && cur.fullscreen !== fs) {
        engineRef.current?.updateSettings({ fullscreen: fs });
      }
    };
    document.addEventListener('fullscreenchange', handleWebFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleWebFullscreenChange);
    };
  }, []);

  useEffect(() => {
    const desktop = window.neonCryptDesktop;
    if (!desktop?.isDesktop) return;
    let active = true;
    const fallbackVersion = getAppVersion();

    const unsubscribe =
      typeof desktop.onUpdateStateChange === 'function'
        ? desktop.onUpdateStateChange((snap) => {
            if (!active) return;
            const next = sanitizeUpdateSnapshot(snap, fallbackVersion);
            setUpdateState((prev) => (shouldApplyUpdateSnapshot(prev, next) ? next : prev));
          })
        : undefined;

    if (typeof desktop.getUpdateState === 'function') {
      void desktop
        .getUpdateState()
        .then((snap) => {
          if (!active) return;
          const next = sanitizeUpdateSnapshot(snap, fallbackVersion);
          setUpdateState((prev) => (shouldApplyUpdateSnapshot(prev, next) ? next : prev));
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const desktop = isDesktopApp();
    const updateMedia = () => {
      setIsCoarseDevice(isTouchDeviceEnvironment());
      setIsStandalonePwa(isStandaloneDisplayMode());
    };
    const handleResize = () => {
      setViewportDims({ w: window.innerWidth, h: window.innerHeight });
      updateMedia();
    };
    let orientTimer: ReturnType<typeof setTimeout> | null = null;
    const handleOrientationChange = () => {
      handleResize();
      if (orientTimer !== null) clearTimeout(orientTimer);
      orientTimer = setTimeout(() => {
        handleResize();
      }, 160);
    };
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      if (!desktop) {
        setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
      }
    };
    const handleAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsStandalonePwa(true);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientationChange);
    if (!desktop) {
      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.addEventListener('appinstalled', handleAppInstalled);
    }
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
      if (orientTimer !== null) clearTimeout(orientTimer);
      if (!desktop) {
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.removeEventListener('appinstalled', handleAppInstalled);
      }
    };
  }, []);

  const handleStartNewRun = useCallback(() => {
    setSettingsOpen(false);
    setArmoryOpen(false);
    setReportOpen(false);
    engineRef.current?.startNewRun();
  }, []);

  const handleStartDevFloor = useCallback((floor: FloorNumber) => {
    if (!import.meta.env.DEV) return;
    setSettingsOpen(false);
    setArmoryOpen(false);
    setReportOpen(false);
    engineRef.current?.startDevFloorRun(floor);
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    setSettingsOpen(false);
    setArmoryOpen(false);
    setReportOpen(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleSelectUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.selectUpgrade(id);
  }, []);

  const handleTeleportRoom = useCallback((roomKey: string) => {
    engineRef.current?.teleportToRoom(roomKey);
  }, []);

  const handleSelectWeapon = useCallback((slotIndex: number) => {
    engineRef.current?.selectWeaponSlot(slotIndex);
  }, []);

  const handleToggleDamageNumbers = useCallback(() => {
    engineRef.current?.toggleDamageNumbers();
  }, []);

  const handleOpenSettings = useCallback(() => {
    engineRef.current?.playUiClick();
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const handleOpenArmory = useCallback(() => {
    engineRef.current?.playUiClick();
    setArmoryOpen(true);
  }, []);

  const handleCloseArmory = useCallback(() => {
    setArmoryOpen(false);
  }, []);

  const handleOpenReportIssue = useCallback(() => {
    setReportOpen(true);
  }, []);

  const handleCloseReportIssue = useCallback(() => {
    setReportOpen(false);
  }, []);

  const handleQuitDesktop = useCallback(() => {
    void window.neonCryptDesktop?.quit();
  }, []);

  const handleCheckUpdates = useCallback(() => {
    const desktop = window.neonCryptDesktop;
    if (!desktop?.isDesktop || typeof desktop.checkForUpdates !== 'function') return;
    const fallbackVersion = getAppVersion();
    setUpdateState((prev) =>
      canCheckForUpdates(prev) ? { ...prev, status: 'checking', errorMessage: null } : prev
    );
    void desktop
      .checkForUpdates()
      .then((snap) => {
        const next = sanitizeUpdateSnapshot(snap, fallbackVersion);
        setUpdateState((prev) => (shouldApplyUpdateSnapshot(prev, next) ? next : prev));
      })
      .catch(() => {});
  }, []);

  const handleInstallUpdate = useCallback(() => {
    const desktop = window.neonCryptDesktop;
    if (!desktop?.isDesktop || typeof desktop.installUpdate !== 'function') return;
    void desktop.installUpdate().catch(() => false);
  }, []);

  const applyFullscreenChange = useCallback((next: boolean) => {
    const updated = engineRef.current?.updateSettings({ fullscreen: next });
    const desktop = window.neonCryptDesktop;
    if (desktop?.isDesktop) {
      void desktop.setFullscreen(next).then((effectiveFs) => {
        if (!effectiveFs && updated) {
          const target = parseResolutionPreset(updated.resolution);
          if (target) {
            void desktop.setWindowResolution(target.width, target.height);
          }
        }
      });
      return;
    }
    if (next) {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } else if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleUpdateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      const updated = engineRef.current?.updateSettings(partial);
      if (partial.resolution !== undefined && window.neonCryptDesktop?.isDesktop) {
        const parsed = parseResolutionPreset(partial.resolution);
        const target = parsed ?? { width: 1280, height: 720 };
        if (!(updated?.fullscreen ?? false)) {
          void window.neonCryptDesktop.setWindowResolution(target.width, target.height);
        }
      }
    },
    []
  );

  const handleResetSettings = useCallback(() => {
    const updated = engineRef.current?.resetSettingsToDefault();
    if (window.neonCryptDesktop?.isDesktop) {
      void window.neonCryptDesktop.setFullscreen(false);
      void window.neonCryptDesktop.setWindowResolution(1280, 720);
    } else if (document.fullscreenElement && !(updated?.fullscreen ?? false)) {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handlePlayHover = useCallback(() => {
    engineRef.current?.playUiHover();
  }, []);

  const handlePlayClick = useCallback(() => {
    engineRef.current?.playUiClick();
  }, []);

  const handlePlaySample = useCallback(() => {
    engineRef.current?.playSettingsSample();
  }, []);

  const handleToggleLanguage = useCallback(() => {
    const current = engineRef.current?.getSettings().language ?? DEFAULT_SETTINGS.language;
    engineRef.current?.updateSettings({ language: current === 'es' ? 'en' : 'es' });
  }, []);

  const handleToggleMinimap = useCallback(() => {
    engineRef.current?.toggleMinimapExpanded();
  }, []);

  const handleInstallPwa = useCallback(() => {
    const promptEv = deferredInstallPrompt;
    if (!promptEv) return;
    void promptEv
      .prompt()
      .then(() => promptEv.userChoice)
      .then((choice) => {
        if (choice?.outcome === 'accepted') {
          setIsStandalonePwa(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        setDeferredInstallPrompt(null);
      });
  }, [deferredInstallPrompt]);

  const handleUnlockAudio = useCallback(() => {
    engineRef.current?.unlockAudio();
  }, []);

  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchAim = useCallback((angle: number, active: boolean, firing: boolean) => {
    engineRef.current?.setTouchAim(angle, active, firing);
  }, []);

  const handleTouchDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleTouchReload = useCallback(() => {
    engineRef.current?.triggerReload();
  }, []);

  const handleTouchSwitchWeapon = useCallback(() => {
    engineRef.current?.triggerSwitchWeapon(1);
  }, []);

  const handleTouchInteract = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const isPlaying = hud?.phase === 'playing';
  const inActiveRun =
    hud !== null && (hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'upgrade');
  const desktopMode = isDesktopApp();
  const touchUiActive = !desktopMode && (isCoarseDevice || pointerKind === 'touch');
  const isPortraitTouch = touchUiActive && viewportDims.h > viewportDims.w;
  const canInstallPwa = shouldShowInstallButton({
    isDesktop: desktopMode,
    isStandalone: isStandalonePwa,
    hasDeferredPrompt: deferredInstallPrompt !== null,
    isTouchDevice: touchUiActive,
  });

  useEffect(() => {
    engineRef.current?.setTouchMode(touchUiActive);
  }, [touchUiActive]);

  useEffect(() => {
    engineRef.current?.setPortraitBlocked(isPortraitTouch);
    if (isPortraitTouch && hud?.phase === 'playing') {
      engineRef.current?.pauseIfPlaying();
    }
  }, [isPortraitTouch, hud?.phase]);

  const displayAppVersion = desktopMode ? updateState.currentVersion : getAppVersion();
  const settings = hud?.settings ?? DEFAULT_SETTINGS;
  const records = hud?.records ?? DEFAULT_RECORDS;
  const mobileStrings = getStrings(settings.language).mobile;
  const hasFixedWebRes = !desktopMode && settings.resolution !== 'auto';
  const canvasFilter =
    Math.abs(settings.brightness - 1) > 0.005 ? `brightness(${settings.brightness})` : undefined;
  const canvasStyle: React.CSSProperties | undefined = hasFixedWebRes
    ? {
        width: 'min(100vw, calc(100vh * 16 / 9))',
        height: 'min(100vh, calc(100vw * 9 / 16))',
        filter: canvasFilter,
      }
    : canvasFilter
      ? { filter: canvasFilter }
      : undefined;

  return (
    <div className="relative w-screen h-dvh-fallback overflow-hidden bg-[#000000]">
      {/* Isolated Canvas mount */}
      <div
        className={`w-full h-full flex items-center justify-center game-touch-surface ${
          isPlaying && !touchUiActive ? 'cursor-none' : 'cursor-default'
        }`}
      >
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          style={canvasStyle}
          className={hasFixedWebRes ? 'block shadow-2xl' : 'block w-full h-full'}
        />
      </div>

      {/* Title Screen */}
      {hud?.phase === 'title' && (
        <TitleScreen
          onStartRun={handleStartNewRun}
          onStartDevFloor={import.meta.env.DEV ? handleStartDevFloor : undefined}
          onOpenSettings={handleOpenSettings}
          onOpenArmory={handleOpenArmory}
          onOpenReportIssue={handleOpenReportIssue}
          onQuitDesktop={handleQuitDesktop}
          appVersion={displayAppVersion}
          updateState={desktopMode ? updateState : undefined}
          onCheckUpdates={desktopMode ? handleCheckUpdates : undefined}
          onInstallUpdate={desktopMode ? handleInstallUpdate : undefined}
          canInstallPwa={canInstallPwa}
          onInstallPwa={handleInstallPwa}
          settings={settings}
          records={records}
          modalOpen={settingsOpen || armoryOpen || reportOpen}
          onToggleLanguage={handleToggleLanguage}
          onPlayHover={handlePlayHover}
          onPlayClick={handlePlayClick}
        />
      )}

      {/* Game HUD (rendered whenever hud !== null) */}
      {hud !== null && (
        <GameHud
          hud={hud}
          touchUiActive={touchUiActive}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onTeleportRoom={handleTeleportRoom}
          onSelectWeapon={handleSelectWeapon}
          onToggleDamageNumbers={handleToggleDamageNumbers}
          onToggleMinimap={handleToggleMinimap}
        />
      )}

      {/* Twin-Stick Mobile Touch Controls (playing + touch device only) */}
      {touchUiActive &&
        hud !== null &&
        hud.phase === 'playing' &&
        !isPortraitTouch &&
        !settingsOpen &&
        !armoryOpen &&
        !reportOpen && (
          <TouchControls
            hud={hud}
            onUnlockAudio={handleUnlockAudio}
            onTouchMove={handleTouchMove}
            onTouchAim={handleTouchAim}
            onDash={handleTouchDash}
            onReload={handleTouchReload}
            onSwitchWeapon={handleTouchSwitchWeapon}
            onInteract={handleTouchInteract}
          />
        )}

      {/* Portrait Orientation Prompt (touch devices only) */}
      {isPortraitTouch && (
        <div
          data-testid="rotate-device-overlay"
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center p-6 bg-slate-950/95 backdrop-blur-md text-center select-none"
        >
          <div className="w-16 h-16 rounded-2xl border-2 border-cyan-400/70 bg-cyan-500/10 flex items-center justify-center text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.25)] mb-4">
            <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" aria-hidden="true">
              <rect
                x="6"
                y="3"
                width="12"
                height="18"
                rx="2"
                stroke="currentColor"
                strokeWidth="1.8"
                transform="rotate(-90 12 12)"
              />
              <path
                d="M17 4l2.5 2.5L17 9M19.5 6.5H15a4 4 0 00-4 4"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h2
            className="text-2xl font-extrabold tracking-wider uppercase text-cyan-300"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {mobileStrings.rotateTitle}
          </h2>
          <p className="mt-2 text-sm text-slate-300 max-w-xs">{mobileStrings.rotateSubtitle}</p>
        </div>
      )}

      {/* Pause Modal */}
      {hud?.phase === 'paused' && (
        <PauseModal
          language={settings.language}
          pauseKeyCode={settings.keybinds.pause}
          onResume={handleTogglePause}
          onOpenSettings={handleOpenSettings}
          onRestart={handleStartNewRun}
          onQuitToTitle={handleReturnToTitle}
          onPlayHover={handlePlayHover}
          onPlayClick={handlePlayClick}
        />
      )}

      {/* Upgrade Selection Modal */}
      {hud?.phase === 'upgrade' && hud.upgradeChoices.length > 0 && (
        <UpgradeModal
          language={settings.language}
          choices={hud.upgradeChoices}
          onSelect={handleSelectUpgrade}
          onPlayHover={handlePlayHover}
          onPlayClick={handlePlayClick}
        />
      )}

      {/* Game Over / Victory Modal */}
      {hud && (hud.phase === 'gameover' || hud.phase === 'victory') && (
        <EndModal
          language={settings.language}
          victory={hud.phase === 'victory'}
          stats={hud.runStats}
          onNewRun={handleStartNewRun}
          onTitle={handleReturnToTitle}
          onPlayHover={handlePlayHover}
          onPlayClick={handlePlayClick}
        />
      )}

      {/* Mount SettingsModal, ArmoryModal, and ReportIssueModal AFTER phase modals */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        appVersion={displayAppVersion}
        updateState={desktopMode ? updateState : undefined}
        inActiveRun={inActiveRun}
        onCheckUpdates={desktopMode ? handleCheckUpdates : undefined}
        onInstallUpdate={desktopMode ? handleInstallUpdate : undefined}
        onUpdate={handleUpdateSettings}
        onToggleFullscreen={applyFullscreenChange}
        onReset={handleResetSettings}
        onClose={handleCloseSettings}
        onPlayHover={handlePlayHover}
        onPlayClick={handlePlayClick}
        onPlaySample={handlePlaySample}
      />

      <ArmoryModal
        open={armoryOpen}
        language={settings.language}
        keybinds={settings.keybinds}
        onClose={handleCloseArmory}
        onPlayHover={handlePlayHover}
        onPlayClick={handlePlayClick}
      />

      <ReportIssueModal
        open={reportOpen}
        settings={settings}
        onClose={handleCloseReportIssue}
        onPlayHover={handlePlayHover}
        onPlayClick={handlePlayClick}
      />
    </div>
  );
}
