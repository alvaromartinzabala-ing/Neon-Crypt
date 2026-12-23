import React from 'react';
import {
  DEFAULT_KEYBINDS,
  formatKeyCode,
  FpsLimit,
  GameSettings,
  KEY_ACTION_ORDER,
  KeyAction,
  MinimapSize,
  ParticleIntensity,
  rebindKeyAction,
  RESOLUTION_PRESETS,
  ResolutionPreset,
  RETICLE_COLORS,
  ReticleColorId,
  ReticleShape,
  ScreenShakePreset,
  VisualQuality,
} from '../game/settings';
import { getStrings } from '../game/i18n';
import { getAppVersion } from '../game/issueReport';
import {
  formatAppVersion,
  resolveUpdaterPresentation,
  shouldShowDesktopUpdater,
  UpdateStateSnapshot,
} from '../game/updater';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  appVersion?: string;
  updateState?: UpdateStateSnapshot;
  inActiveRun?: boolean;
  onCheckUpdates?: () => void;
  onInstallUpdate?: () => void;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onToggleFullscreen?: (next: boolean) => void;
  onReset: () => void;
  onClose: () => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
  onPlaySample: () => void;
}

export function SettingsModal({
  open,
  settings,
  appVersion,
  updateState,
  inActiveRun = false,
  onCheckUpdates,
  onInstallUpdate,
  onUpdate,
  onToggleFullscreen,
  onReset,
  onClose,
  onPlayHover,
  onPlayClick,
  onPlaySample,
}: SettingsModalProps) {
  const [listeningAction, setListeningAction] = React.useState<KeyAction | null>(null);
  const [bindNotice, setBindNotice] = React.useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const [confirmInstall, setConfirmInstall] = React.useState(false);
  const confirmBoxRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open || !inActiveRun || updateState?.status !== 'downloaded') {
      setConfirmInstall(false);
    }
  }, [open, inActiveRun, updateState?.status]);

  React.useEffect(() => {
    if (confirmInstall) {
      confirmBoxRef.current?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
    }
  }, [confirmInstall]);

  React.useEffect(() => {
    if (!open) {
      setListeningAction(null);
      setBindNotice(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (listeningAction) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        if (e.code === 'Escape') {
          setListeningAction(null);
          onPlayClick();
          return;
        }
        const strings = getStrings(settings.language).settings;
        const result = rebindKeyAction(settings.keybinds, listeningAction, e.code);
        if (!result.ok) {
          setBindNotice({ tone: 'error', text: strings.reservedKeyError });
          return;
        }
        onPlayClick();
        onUpdate({ keybinds: result.keybinds });
        if (result.swappedWith) {
          setBindNotice({
            tone: 'info',
            text: strings.swappedNoticeFmt.replace('{action}', strings.keyActions[result.swappedWith]),
          });
        } else {
          setBindNotice(null);
        }
        setListeningAction(null);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onPlayClick();
        onClose();
      }
    };
    const handlePointerCancel = (e: PointerEvent) => {
      if (!listeningAction) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target?.closest('[data-keybind-action]')) {
        setListeningAction(null);
        setBindNotice(null);
      }
    };
    const handleBlurCancel = () => {
      if (listeningAction) {
        setListeningAction(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('pointerdown', handlePointerCancel, true);
    window.addEventListener('blur', handleBlurCancel);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerCancel, true);
      window.removeEventListener('blur', handleBlurCancel);
    };
  }, [open, listeningAction, settings.language, settings.keybinds, onUpdate, onPlayClick, onClose]);

  if (!open) return null;

  const fullStrings = getStrings(settings.language);
  const t = fullStrings.settings;
  const updaterStrings = fullStrings.updater;
  const resolvedVersion = formatAppVersion(
    appVersion ?? updateState?.currentVersion ?? getAppVersion()
  );
  const showDesktopUpdater = shouldShowDesktopUpdater() && updateState !== undefined;
  const updaterUi =
    showDesktopUpdater && updateState
      ? resolveUpdaterPresentation(updateState, updaterStrings, false)
      : null;

  const handleMasterChange = (val: number) => {
    onUpdate({ masterVolume: val });
  };

  const handleSfxChange = (val: number) => {
    onUpdate({ sfxVolume: val });
  };

  const handleUiVolumeChange = (val: number) => {
    onUpdate({ uiVolume: val });
  };

  const renderReticleSvg = (shape: ReticleShape, colorHex: string) => {
    switch (shape) {
      case 'crosshair':
        return (
          <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="3" stroke={colorHex} strokeWidth="1.8" />
            <path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke={colorHex} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
      case 'ring':
        return (
          <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8" stroke={colorHex} strokeWidth="2" strokeDasharray="3 3" />
            <circle cx="12" cy="12" r="2" fill={colorHex} />
          </svg>
        );
      case 'dot':
        return (
          <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="3.5" fill={colorHex} />
            <circle cx="12" cy="12" r="7" stroke={colorHex} strokeWidth="1.2" opacity="0.6" />
          </svg>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="cyber-panel w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-lg overflow-hidden border border-sky-500/30 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-sky-500/20 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
            <h2 className="text-xl font-bold tracking-wider font-display uppercase text-sky-400">
              {t.title}
            </h2>
            <span
              data-testid="settings-version-badge"
              className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700/70 font-mono text-[11px] font-bold text-cyan-300"
            >
              {resolvedVersion}
            </span>
          </div>
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="p-1.5 rounded-md text-slate-400 hover:text-sky-300 hover:bg-sky-500/10 transition-colors"
            title={t.close}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M6 18L18 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto touch-pan-y px-6 py-5 space-y-6 custom-scrollbar">
          {/* Language Section */}
          <div className="space-y-3">
            <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
              {t.language}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ language: 'es' });
                }}
                className={`flex-1 py-2 px-4 rounded font-medium text-sm transition-all border ${
                  settings.language === 'es'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {t.langEs}
              </button>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ language: 'en' });
                }}
                className={`flex-1 py-2 px-4 rounded font-medium text-sm transition-all border ${
                  settings.language === 'en'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {t.langEn}
              </button>
            </div>
          </div>

          {/* Audio Section */}
          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
              {t.audioSection}
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">{t.masterVolume}</span>
                <span className="font-mono text-sky-400">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={settings.masterVolume}
                onChange={(e) => handleMasterChange(parseFloat(e.target.value))}
                onMouseUp={onPlaySample}
                onTouchEnd={onPlaySample}
                className="w-full accent-sky-400 bg-slate-800 h-2 rounded cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">{t.sfxVolume}</span>
                <span className="font-mono text-sky-400">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={settings.sfxVolume}
                onChange={(e) => handleSfxChange(parseFloat(e.target.value))}
                onMouseUp={onPlaySample}
                onTouchEnd={onPlaySample}
                className="w-full accent-sky-400 bg-slate-800 h-2 rounded cursor-pointer"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">{t.uiVolume}</span>
                <span className="font-mono text-sky-400">{Math.round(settings.uiVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                aria-label={t.uiVolume}
                value={settings.uiVolume}
                onChange={(e) => handleUiVolumeChange(parseFloat(e.target.value))}
                onMouseUp={onPlaySample}
                onTouchEnd={onPlaySample}
                className="w-full accent-sky-400 bg-slate-800 h-2 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-sm text-slate-300">{t.muteAll}</span>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ muted: !settings.muted });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.muted
                    ? 'bg-rose-500/20 border-rose-500 text-rose-300 shadow-sm shadow-rose-500/20'
                    : 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-sm shadow-emerald-500/20'
                }`}
              >
                {settings.muted ? t.on : t.off}
              </button>
            </div>
          </div>

          {/* Display Section */}
          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
              {t.displaySection}
            </div>

            <div className="space-y-2">
              <div className="text-sm text-slate-300">{t.resolution}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {RESOLUTION_PRESETS.map((preset: ResolutionPreset) => {
                  const active = settings.resolution === preset;
                  const label = preset === 'auto' ? t.resolutionAuto : preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      data-resolution-preset={preset}
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ resolution: preset });
                      }}
                      className={`py-2 px-2 rounded text-xs font-mono font-medium transition-all border ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                          : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">{t.fullscreen}</span>
              <button
                type="button"
                data-testid="toggle-fullscreen-btn"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  const next = !settings.fullscreen;
                  if (onToggleFullscreen) {
                    onToggleFullscreen(next);
                  } else {
                    onUpdate({ fullscreen: next });
                  }
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.fullscreen
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.fullscreen ? t.on : t.off}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">{t.brightness}</span>
                <span className="font-mono text-sky-400">{Math.round(settings.brightness * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.3"
                step="0.05"
                aria-label={t.brightness}
                value={settings.brightness}
                onChange={(e) => onUpdate({ brightness: parseFloat(e.target.value) })}
                className="w-full accent-sky-400 bg-slate-800 h-2 rounded cursor-pointer"
              />
            </div>
          </div>

          {/* Performance & Particles Section */}
          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
              {t.performanceSection}
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-slate-300">{t.showFps}</div>
                <div className="text-xs text-slate-500 font-mono mt-0.5">{t.showFpsHint}</div>
              </div>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ showFps: !settings.showFps });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.showFps
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.showFps ? t.on : t.off}
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-sm text-slate-300">{t.fpsLimit}</div>
              <div className="grid grid-cols-4 gap-2">
                {([30, 60, 120, 0] as FpsLimit[]).map((limit) => {
                  const active = settings.fpsLimit === limit;
                  return (
                    <button
                      key={limit}
                      type="button"
                      data-fps-limit={limit}
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ fpsLimit: limit });
                      }}
                      className={`py-2 px-2 rounded text-xs font-mono font-medium transition-all border ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                          : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {limit === 0 ? t.fpsUnlimited : `${limit} FPS`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm text-slate-300">{t.particleIntensity}</div>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'off' as ParticleIntensity, label: t.particlesOff },
                    { id: 'low' as ParticleIntensity, label: t.particlesLow },
                    { id: 'medium' as ParticleIntensity, label: t.particlesMedium },
                    { id: 'high' as ParticleIntensity, label: t.particlesHigh },
                  ]
                ).map((item) => {
                  const active = settings.particleIntensity === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-particle-level={item.id}
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ particleIntensity: item.id });
                      }}
                      className={`py-2 px-2 rounded text-xs font-medium transition-all border ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                          : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm text-slate-300">{t.visualQuality}</div>
                <div className="text-[11px] font-mono text-slate-500 text-right">{t.qualityHint}</div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'low' as VisualQuality, label: t.qualityLow },
                    { id: 'medium' as VisualQuality, label: t.qualityMedium },
                    { id: 'high' as VisualQuality, label: t.qualityHigh },
                  ]
                ).map((item) => {
                  const active = settings.visualQuality === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-visual-quality={item.id}
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ visualQuality: item.id });
                      }}
                      className={`py-2 px-3 rounded text-xs font-medium transition-all border ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                          : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Game Feel & Accessibility Section */}
          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
              {t.gameFeelSection}
            </div>

            <div className="space-y-2">
              <div className="text-sm text-slate-300">{t.screenShake}</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { preset: 1 as ScreenShakePreset, label: t.shake100 },
                  { preset: 0.5 as ScreenShakePreset, label: t.shake50 },
                  { preset: 0 as ScreenShakePreset, label: t.shake0 },
                ].map((item) => (
                  <button
                    key={item.preset}
                    type="button"
                    onMouseEnter={onPlayHover}
                    onClick={() => {
                      onPlayClick();
                      onUpdate({ screenShakeScale: item.preset });
                    }}
                    className={`py-2 px-3 rounded text-xs font-medium transition-all border ${
                      settings.screenShakeScale === item.preset
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                        : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">{t.damageNumbers}</span>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ showDamageNumbers: !settings.showDamageNumbers });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.showDamageNumbers
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.showDamageNumbers ? t.on : t.off}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">{t.autoReload}</span>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ autoReload: !settings.autoReload });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.autoReload
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.autoReload ? t.on : t.off}
              </button>
            </div>
          </div>

          {/* Custom Canvas Reticle Section */}
          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
              {t.reticleSection}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Reticle Shape Selector & Live Preview */}
              <div className="space-y-2">
                <div className="text-xs text-slate-400">{t.reticleShape}</div>
                <div className="flex gap-2">
                  {[
                    { shape: 'crosshair' as ReticleShape, label: t.shapeCrosshair },
                    { shape: 'ring' as ReticleShape, label: t.shapeRing },
                    { shape: 'dot' as ReticleShape, label: t.shapeDot },
                  ].map((item) => (
                    <button
                      key={item.shape}
                      type="button"
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        onUpdate({ reticleShape: item.shape });
                      }}
                      className={`flex-1 py-1.5 px-2 rounded text-xs font-medium transition-all border ${
                        settings.reticleShape === item.shape
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                          : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reticle Color Swatches */}
              <div className="space-y-2">
                <div className="text-xs text-slate-400">{t.reticleColor}</div>
                <div className="flex items-center gap-3">
                  {(
                    [
                      { id: 'cyan' as ReticleColorId, label: t.colorCyan },
                      { id: 'neon_green' as ReticleColorId, label: t.colorGreen },
                      { id: 'amber' as ReticleColorId, label: t.colorAmber },
                      { id: 'white' as ReticleColorId, label: t.colorWhite },
                    ] as const
                  ).map((col) => {
                    const hex = RETICLE_COLORS[col.id];
                    const isSelected = settings.reticleColor === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onMouseEnter={onPlayHover}
                        onClick={() => {
                          onPlayClick();
                          onUpdate({ reticleColor: col.id });
                        }}
                        className={`w-7 h-7 rounded-full transition-transform flex items-center justify-center border-2 ${
                          isSelected ? 'scale-110 border-white shadow-md' : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                        title={col.label}
                      >
                        {isSelected && <span className="w-2 h-2 rounded-full bg-slate-950" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Live Inline SVG Preview Box */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/80 border border-slate-800">
              <span className="text-xs text-slate-400 font-mono">{t.livePreview}</span>
              <div className="w-14 h-14 flex items-center justify-center rounded bg-slate-900 border border-slate-800 shadow-inner">
                {renderReticleSvg(settings.reticleShape, RETICLE_COLORS[settings.reticleColor])}
              </div>
            </div>
          </div>

          {/* Minimap Section */}
          <div className="space-y-4 pt-2 border-t border-slate-800/80">
            <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
              {t.minimapSection}
            </div>

            <div className="space-y-2">
              <div className="text-xs text-slate-400">{t.minimapSize}</div>
              <div className="flex gap-2">
                {[
                  { size: 'small' as MinimapSize, label: t.minimapSmall },
                  { size: 'medium' as MinimapSize, label: t.minimapMedium },
                  { size: 'large' as MinimapSize, label: t.minimapLarge },
                ].map((item) => (
                  <button
                    key={item.size}
                    type="button"
                    onMouseEnter={onPlayHover}
                    onClick={() => {
                      onPlayClick();
                      onUpdate({ minimapSize: item.size });
                    }}
                    className={`flex-1 py-2 px-3 rounded text-xs font-medium transition-all border ${
                      settings.minimapSize === item.size
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                        : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">{t.minimapOpacity}</span>
                <span className="font-mono text-sky-400">
                  {Math.round(settings.minimapOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.3"
                max="1"
                step="0.05"
                value={settings.minimapOpacity}
                onChange={(e) => {
                  onUpdate({ minimapOpacity: parseFloat(e.target.value) });
                }}
                onMouseUp={onPlaySample}
                onTouchEnd={onPlaySample}
                className="w-full accent-sky-400 bg-slate-800 h-2 rounded cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">{t.minimapShowLegend}</span>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ minimapShowLegend: !settings.minimapShowLegend });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.minimapShowLegend
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.minimapShowLegend ? t.on : t.off}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">{t.minimapShowShop}</span>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ minimapShowShop: !settings.minimapShowShop });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.minimapShowShop
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.minimapShowShop ? t.on : t.off}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">{t.minimapShowTreasure}</span>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ minimapShowTreasure: !settings.minimapShowTreasure });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.minimapShowTreasure
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.minimapShowTreasure ? t.on : t.off}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">{t.minimapShowFloorNumber}</span>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  onUpdate({ minimapShowFloorNumber: !settings.minimapShowFloorNumber });
                }}
                className={`py-1.5 px-5 rounded font-mono text-xs font-bold transition-all border ${
                  settings.minimapShowFloorNumber
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/20'
                    : 'bg-slate-900/60 border-slate-700/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {settings.minimapShowFloorNumber ? t.on : t.off}
              </button>
            </div>
          </div>

          {/* Keybinds Section */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80" data-testid="settings-keybinds-section">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
                {t.controlsSection}
              </div>
              <button
                type="button"
                onMouseEnter={onPlayHover}
                onClick={() => {
                  onPlayClick();
                  setListeningAction(null);
                  setBindNotice(null);
                  onUpdate({ keybinds: { ...DEFAULT_KEYBINDS } });
                }}
                className="py-1 px-3 rounded text-[11px] font-mono uppercase tracking-wider text-slate-300 bg-slate-900 border border-slate-700 hover:border-sky-400/60 hover:text-sky-200 transition-colors"
              >
                {t.resetControls}
              </button>
            </div>
            <div className="text-xs text-slate-500 leading-relaxed">{t.controlsHint}</div>
            {bindNotice && (
              <div
                className={`px-3 py-2 rounded text-xs font-mono border ${
                  bindNotice.tone === 'error'
                    ? 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                    : 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                }`}
              >
                {bindNotice.text}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {KEY_ACTION_ORDER.map((action) => {
                const isListening = listeningAction === action;
                return (
                  <button
                    key={action}
                    type="button"
                    data-keybind-action={action}
                    onMouseEnter={onPlayHover}
                    onClick={() => {
                      onPlayClick();
                      setBindNotice(null);
                      setListeningAction((prev) => (prev === action ? null : action));
                    }}
                    className={`flex items-center justify-between px-3 py-2 rounded border text-xs transition-all cursor-pointer ${
                      isListening
                        ? 'bg-sky-500/20 border-sky-400 text-sky-100 ring-1 ring-sky-400/50'
                        : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-medium truncate mr-2">{t.keyActions[action]}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 font-mono text-[11px] text-cyan-300 shrink-0">
                      {isListening
                        ? t.pressKeyHint
                        : formatKeyCode(settings.keybinds[action], settings.language)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {showDesktopUpdater && updaterUi && (
            <div
              className="space-y-3 pt-2 border-t border-slate-800/80"
              data-testid="settings-updates-section"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold tracking-wide text-sky-300 uppercase">
                  {updaterStrings.sectionTitle}
                </div>
                <span className="font-mono text-xs text-slate-400">
                  {updaterStrings.currentVersionLabel}:{' '}
                  <strong className="text-cyan-300">{resolvedVersion}</strong>
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-mono">
                    {updaterUi.statusText ? (
                      <span
                        data-testid="settings-updater-status"
                        className={
                          updaterUi.tone === 'error'
                            ? 'text-rose-300'
                            : updaterUi.tone === 'ready' || updaterUi.tone === 'uptodate'
                              ? 'text-emerald-300'
                              : updaterUi.tone === 'unavailable'
                                ? 'text-slate-400'
                                : 'text-sky-200'
                        }
                      >
                        {updaterUi.statusText}
                      </span>
                    ) : (
                      <span className="text-slate-400">{resolvedVersion}</span>
                    )}
                  </div>

                  {updaterUi.actionKind === 'check' && (
                    <button
                      type="button"
                      data-testid="settings-updater-check-btn"
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        onCheckUpdates?.();
                      }}
                      className="py-1.5 px-3.5 rounded text-xs font-mono font-semibold text-cyan-200 bg-cyan-500/15 border border-cyan-500/40 hover:bg-cyan-500/25 hover:border-cyan-400 transition-all cursor-pointer"
                    >
                      {updaterUi.actionLabel}
                    </button>
                  )}

                  {updaterUi.actionKind === 'install' && (
                    <button
                      type="button"
                      data-testid="settings-updater-install-btn"
                      onMouseEnter={onPlayHover}
                      onClick={() => {
                        onPlayClick();
                        if (inActiveRun) {
                          setConfirmInstall(true);
                        } else {
                          onInstallUpdate?.();
                        }
                      }}
                      className="py-1.5 px-4 rounded text-xs font-mono font-bold text-emerald-100 bg-emerald-500/25 border border-emerald-400/70 hover:bg-emerald-500/35 shadow-[0_0_14px_rgba(16,185,129,0.25)] transition-all cursor-pointer"
                    >
                      {updaterUi.actionLabel}
                    </button>
                  )}
                </div>

                {updaterUi.progressPct !== null && updaterUi.tone === 'downloading' && (
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={updaterUi.progressPct}
                    className="w-full h-2 rounded-full bg-slate-800 overflow-hidden"
                  >
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                      style={{ width: `${updaterUi.progressPct}%` }}
                    />
                  </div>
                )}

                {confirmInstall && inActiveRun && updaterUi.actionKind === 'install' && (
                  <div
                    ref={confirmBoxRef}
                    data-testid="settings-updater-confirm"
                    className="p-2.5 rounded border border-amber-500/50 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="text-xs text-amber-200 font-medium">
                      {updaterStrings.confirmRunWarning}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onMouseEnter={onPlayHover}
                        onClick={() => {
                          onPlayClick();
                          setConfirmInstall(false);
                        }}
                        className="py-1 px-2.5 rounded text-[11px] font-mono text-slate-300 bg-slate-900 border border-slate-700 hover:border-slate-500 transition-colors cursor-pointer"
                      >
                        {updaterStrings.cancelConfirm}
                      </button>
                      <button
                        type="button"
                        data-testid="settings-updater-confirm-btn"
                        onMouseEnter={onPlayHover}
                        onClick={() => {
                          onPlayClick();
                          onInstallUpdate?.();
                        }}
                        className="py-1 px-3 rounded text-[11px] font-mono font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors cursor-pointer"
                      >
                        {updaterStrings.confirmRestart}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-sky-500/20 bg-slate-950/80">
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onReset();
            }}
            className="py-2 px-4 rounded text-xs font-semibold uppercase tracking-wider text-rose-400 bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/20 hover:border-rose-500/50 transition-all"
          >
            {t.resetDefaults}
          </button>
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="py-2 px-6 rounded text-xs font-bold uppercase tracking-wider text-slate-950 bg-sky-400 hover:bg-sky-300 transition-all shadow-lg shadow-sky-400/20"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
