import React from 'react';
import { GameSettings, RETICLE_COLORS, ScreenShakePreset, ReticleShape, ReticleColorId, MinimapSize } from '../game/settings';
import { getStrings } from '../game/i18n';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onReset: () => void;
  onClose: () => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
  onPlaySample: () => void;
}

export function SettingsModal({
  open,
  settings,
  onUpdate,
  onReset,
  onClose,
  onPlayHover,
  onPlayClick,
  onPlaySample,
}: SettingsModalProps) {
  React.useEffect(() => {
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
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onPlayClick, onClose]);

  if (!open) return null;

  const t = getStrings(settings.language).settings;

  const handleMasterChange = (val: number) => {
    onUpdate({ masterVolume: val });
  };

  const handleSfxChange = (val: number) => {
    onUpdate({ sfxVolume: val });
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
      <div className="cyber-panel w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg overflow-hidden border border-sky-500/30 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-sky-500/20 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
            <h2 className="text-xl font-bold tracking-wider font-display uppercase text-sky-400">
              {t.title}
            </h2>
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
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 custom-scrollbar">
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

          {/* Performance / Telemetry Section */}
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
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
