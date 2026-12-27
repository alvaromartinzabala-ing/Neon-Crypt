import React, { useEffect, useState } from 'react';
import { getStrings } from '../game/i18n';
import {
  buildGitHubIssueUrl,
  formatEnvironmentLabel,
  getAppVersion,
  IssueCategory,
} from '../game/issueReport';
import { GameSettings } from '../game/settings';
import type { DesktopSystemInfo } from '../types/desktop';

interface ReportIssueModalProps {
  open: boolean;
  settings: GameSettings;
  onClose: () => void;
  onPlayHover: () => void;
  onPlayClick: () => void;
}

const CATEGORIES: readonly IssueCategory[] = ['bug', 'balance', 'controls', 'performance', 'other'];

export function ReportIssueModal({
  open,
  settings,
  onClose,
  onPlayHover,
  onPlayClick,
}: ReportIssueModalProps) {
  const [category, setCategory] = useState<IssueCategory>('bug');
  const [summary, setSummary] = useState('');
  const [steps, setSteps] = useState('');
  const [validationError, setValidationError] = useState(false);
  const [desktopInfo, setDesktopInfo] = useState<DesktopSystemInfo | null>(null);

  useEffect(() => {
    if (!open) return;
    setValidationError(false);

    if (window.neonCryptDesktop?.isDesktop) {
      void window.neonCryptDesktop
        .getSystemInfo()
        .then((info) => setDesktopInfo(info))
        .catch(() => setDesktopInfo(null));
    } else {
      setDesktopInfo(null);
    }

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

  const t = getStrings(settings.language).reportModal;
  const appVersion = desktopInfo?.appVersion || getAppVersion();
  const envLabel = formatEnvironmentLabel(
    desktopInfo,
    typeof navigator !== 'undefined'
      ? { userAgent: navigator.userAgent, platform: navigator.platform }
      : undefined
  );
  const viewportSize =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '1280x720';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) {
      setValidationError(true);
      onPlayClick();
      return;
    }

    onPlayClick();
    const issueUrl = buildGitHubIssueUrl({
      category,
      summary,
      steps,
      appVersion,
      environmentLabel: envLabel,
      resolution: settings.resolution,
      viewportSize,
      language: settings.language,
      fpsLimit: settings.fpsLimit,
      particleIntensity: settings.particleIntensity,
    });
    window.open(issueUrl, '_blank', 'noopener,noreferrer');
    setSummary('');
    setSteps('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 retro-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-issue-title"
    >
      <form
        onSubmit={handleSubmit}
        className="cyber-panel w-full max-w-lg max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-md overflow-hidden text-[#f5eedc]"
      >
        <div className="retro-header-bar flex items-center justify-between px-6 py-4">
          <div>
            <h2
              id="report-issue-title"
              className="text-xl font-bold tracking-wider uppercase text-[#f5eedc] hud-text-shadow"
            >
              {t.title}
            </h2>
            <p className="text-xs text-[#c4b8d9] mt-0.5">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="retro-btn retro-btn-stone w-9 h-9 rounded flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.cancel}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M6 18L18 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#fbbf24]">
              {t.categoryLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onMouseEnter={onPlayHover}
                    onClick={() => {
                      onPlayClick();
                      setCategory(cat);
                    }}
                    className={`retro-btn py-1.5 px-2.5 rounded text-xs font-bold cursor-pointer ${
                      active ? 'retro-btn-primary' : 'retro-btn-stone'
                    }`}
                  >
                    {active ? `► ${t.categories[cat]}` : t.categories[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-summary-input"
              className="block text-xs font-bold uppercase tracking-wider text-[#fbbf24]"
            >
              {t.summaryLabel}
            </label>
            <input
              id="report-summary-input"
              type="text"
              maxLength={120}
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                if (validationError) setValidationError(false);
              }}
              placeholder={t.summaryPlaceholder}
              className="retro-input w-full rounded px-3 py-2 text-sm placeholder:text-[#6f628c]"
            />
            {validationError && (
              <div className="text-xs text-[#fb7185] font-bold">{t.missingSummary}</div>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="report-steps-input"
              className="block text-xs font-bold uppercase tracking-wider text-[#fbbf24]"
            >
              {t.stepsLabel}
            </label>
            <textarea
              id="report-steps-input"
              rows={3}
              maxLength={1200}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              placeholder={t.stepsPlaceholder}
              className="retro-input w-full rounded px-3 py-2 text-xs placeholder:text-[#6f628c] resize-none"
            />
          </div>

          <div className="retro-subcard rounded px-3 py-2 text-[11px] text-[#c4b8d9] space-y-0.5">
            <div className="text-[#fbbf24] uppercase tracking-wider text-[10px] font-bold">{t.envLabel}</div>
            <div className="truncate">v{appVersion} · {envLabel}</div>
            <div>{settings.resolution} ({viewportSize}) · {settings.language.toUpperCase()}</div>
          </div>
        </div>

        <div className="retro-footer-bar flex items-center justify-end gap-3 px-6 py-4">
          <button
            type="button"
            onMouseEnter={onPlayHover}
            onClick={() => {
              onPlayClick();
              onClose();
            }}
            className="retro-btn retro-btn-stone py-2 px-4 rounded text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            onMouseEnter={onPlayHover}
            className="retro-btn retro-btn-primary py-2 px-5 rounded text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            {t.openGithub}
          </button>
        </div>
      </form>
    </div>
  );
}
