export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'not-available'
  | 'unavailable'
  | 'error';

export type UpdateUnavailableReason = 'dev' | 'not-appimage' | 'unsupported';

export interface UpdateStateSnapshot {
  revision: number;
  status: UpdateStatus;
  currentVersion: string;
  targetVersion: string | null;
  progress: number | null;
  reason: UpdateUnavailableReason | null;
  errorMessage: string | null;
  checkedAt: number | null;
}

export const DEFAULT_APP_VERSION = '2.0.0';

const VALID_STATUSES: ReadonlySet<string> = new Set<UpdateStatus>([
  'idle',
  'checking',
  'available',
  'downloading',
  'downloaded',
  'not-available',
  'unavailable',
  'error',
]);

const VALID_UNAVAILABLE_REASONS: ReadonlySet<string> = new Set<UpdateUnavailableReason>([
  'dev',
  'not-appimage',
  'unsupported',
]);

function normalizeVersionToken(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/^[vV]+/, '');
  return trimmed.length > 0 ? trimmed.slice(0, 40) : null;
}

/** Formats an app version with a single lowercase `v` prefix. */
export function formatAppVersion(version?: string | null): string {
  const normalized = normalizeVersionToken(version) ?? DEFAULT_APP_VERSION;
  return `v${normalized}`;
}

/** Clamps a finite numeric progress value into `[0, 100]` integer bounds. */
export function clampUpdateProgress(progress: unknown): number | null {
  if (typeof progress !== 'number' || !Number.isFinite(progress)) return null;
  return Math.min(100, Math.max(0, Math.round(progress)));
}

/** Extracts a concise single-line updater error message safe for UI badges. */
export function sanitizeUpdateErrorMessage(message: unknown, maxLength = 120): string | null {
  if (typeof message !== 'string') return null;
  const firstLine = message.split(/\r?\n/, 1)[0]?.replace(/\s+/g, ' ').trim() ?? '';
  if (firstLine.length === 0) return null;
  if (firstLine.length <= maxLength) return firstLine;
  return `${firstLine.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

/** Builds a clean initial updater snapshot for a given app version. */
export function createInitialUpdateState(currentVersion: string = DEFAULT_APP_VERSION): UpdateStateSnapshot {
  return {
    revision: 0,
    status: 'idle',
    currentVersion: normalizeVersionToken(currentVersion) ?? DEFAULT_APP_VERSION,
    targetVersion: null,
    progress: null,
    reason: null,
    errorMessage: null,
    checkedAt: null,
  };
}

/** Normalizes untrusted IPC payloads into a guaranteed-valid updater snapshot. */
export function sanitizeUpdateSnapshot(
  raw: unknown,
  fallbackVersion: string = DEFAULT_APP_VERSION
): UpdateStateSnapshot {
  const safeFallback = normalizeVersionToken(fallbackVersion) ?? DEFAULT_APP_VERSION;
  if (typeof raw !== 'object' || raw === null) {
    return createInitialUpdateState(safeFallback);
  }

  const record = raw as Record<string, unknown>;
  const revision =
    typeof record.revision === 'number' && Number.isFinite(record.revision) && record.revision >= 0
      ? Math.floor(record.revision)
      : 0;
  const rawStatus = typeof record.status === 'string' ? record.status : '';
  const status: UpdateStatus = VALID_STATUSES.has(rawStatus)
    ? (rawStatus as UpdateStatus)
    : 'idle';

  const currentVersion = normalizeVersionToken(record.currentVersion) ?? safeFallback;
  const targetVersion = normalizeVersionToken(record.targetVersion);

  let progress = clampUpdateProgress(record.progress);
  if (status === 'downloading' && progress === null) {
    progress = 0;
  } else if (status === 'downloaded') {
    progress = 100;
  } else if (status !== 'downloading' && status !== 'available') {
    progress = null;
  }

  const rawReason = typeof record.reason === 'string' ? record.reason : '';
  const reason: UpdateUnavailableReason | null =
    status === 'unavailable'
      ? VALID_UNAVAILABLE_REASONS.has(rawReason)
        ? (rawReason as UpdateUnavailableReason)
        : 'unsupported'
      : null;

  const errorMessage = status === 'error' ? sanitizeUpdateErrorMessage(record.errorMessage) : null;
  const checkedAt =
    typeof record.checkedAt === 'number' && Number.isFinite(record.checkedAt) && record.checkedAt > 0
      ? record.checkedAt
      : null;

  return {
    revision,
    status,
    currentVersion,
    targetVersion,
    progress,
    reason,
    errorMessage,
    checkedAt,
  };
}

/** Discards out-of-order IPC snapshots whose monotonic revision precedes current state. */
export function shouldApplyUpdateSnapshot(
  current: UpdateStateSnapshot,
  incoming: UpdateStateSnapshot
): boolean {
  return incoming.revision >= current.revision;
}

/** Returns true only when running inside the Electron desktop preload bridge. */
export function shouldShowDesktopUpdater(
  win: { neonCryptDesktop?: { isDesktop?: boolean } } | undefined =
    typeof window !== 'undefined' ? window : undefined
): boolean {
  return win?.neonCryptDesktop?.isDesktop === true;
}

/** Returns true when the user can trigger a manual update check. */
export function canCheckForUpdates(state: UpdateStateSnapshot): boolean {
  return state.status === 'idle' || state.status === 'not-available' || state.status === 'error';
}

/** Returns true only after an update package finished downloading. */
export function canInstallUpdate(state: UpdateStateSnapshot): boolean {
  return state.status === 'downloaded';
}

/** Resolves why automatic updates are unavailable in the current runtime environment. */
export function resolveUpdaterUnavailableReason(env: {
  isPackaged: boolean;
  platform: string;
  envAppImage?: string | null;
}): UpdateUnavailableReason | null {
  if (!env.isPackaged) return 'dev';
  if (env.platform === 'linux' && (!env.envAppImage || env.envAppImage.trim().length === 0)) {
    return 'not-appimage';
  }
  return null;
}

export interface UpdaterCopy {
  checkButton: string;
  retryButton: string;
  checking: string;
  checkingShort: string;
  upToDate: string;
  downloadingFmt: string;
  availableFmt: string;
  updateButtonFmt: string;
  restartButton: string;
  readyNote: string;
  unavailableDev: string;
  unavailableNotAppImage: string;
  unavailableUnsupported: string;
  errorFallback: string;
}

export type UpdaterTone =
  | 'neutral'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'uptodate'
  | 'error'
  | 'unavailable';

export interface UpdaterPresentation {
  tone: UpdaterTone;
  statusText: string | null;
  progressPct: number | null;
  actionKind: 'check' | 'install' | 'none';
  actionLabel: string | null;
}

/** Maps an update snapshot to localized UI labels, progress, and primary action. */
export function resolveUpdaterPresentation(
  state: UpdateStateSnapshot,
  copy: UpdaterCopy,
  compact = false
): UpdaterPresentation {
  const versionLabel = state.targetVersion ? formatAppVersion(state.targetVersion) : null;
  const actionKind: 'check' | 'install' | 'none' = canInstallUpdate(state)
    ? 'install'
    : canCheckForUpdates(state)
      ? 'check'
      : 'none';

  let actionLabel: string | null = null;
  if (actionKind === 'check') {
    actionLabel = state.status === 'error' ? copy.retryButton : copy.checkButton;
  } else if (actionKind === 'install') {
    actionLabel = versionLabel
      ? copy.updateButtonFmt.replace('{version}', versionLabel)
      : copy.restartButton;
  }

  switch (state.status) {
    case 'checking':
      return {
        tone: 'checking',
        statusText: compact ? copy.checkingShort : copy.checking,
        progressPct: null,
        actionKind,
        actionLabel,
      };
    case 'available':
      return {
        tone: 'downloading',
        statusText: copy.availableFmt.replace('{version}', versionLabel ?? ''),
        progressPct: state.progress ?? 0,
        actionKind,
        actionLabel,
      };
    case 'downloading': {
      const pct = clampUpdateProgress(state.progress) ?? 0;
      return {
        tone: 'downloading',
        statusText: copy.downloadingFmt
          .replace('{version}', versionLabel ?? '')
          .replace('{pct}', String(pct)),
        progressPct: pct,
        actionKind,
        actionLabel,
      };
    }
    case 'downloaded':
      return {
        tone: 'ready',
        statusText: copy.readyNote,
        progressPct: 100,
        actionKind,
        actionLabel,
      };
    case 'not-available':
      return {
        tone: 'uptodate',
        statusText: copy.upToDate,
        progressPct: null,
        actionKind,
        actionLabel,
      };
    case 'unavailable': {
      const reasonText =
        state.reason === 'dev'
          ? copy.unavailableDev
          : state.reason === 'not-appimage'
            ? copy.unavailableNotAppImage
            : copy.unavailableUnsupported;
      return {
        tone: 'unavailable',
        statusText: reasonText,
        progressPct: null,
        actionKind,
        actionLabel,
      };
    }
    case 'error':
      return {
        tone: 'error',
        statusText: state.errorMessage ?? copy.errorFallback,
        progressPct: null,
        actionKind,
        actionLabel,
      };
    case 'idle':
    default:
      return {
        tone: 'neutral',
        statusText: null,
        progressPct: null,
        actionKind,
        actionLabel,
      };
  }
}
