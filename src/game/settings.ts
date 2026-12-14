export type Language = 'es' | 'en';
export type ScreenShakePreset = 1 | 0.5 | 0;
export type ReticleShape = 'crosshair' | 'ring' | 'dot';
export type ReticleColorId = 'cyan' | 'neon_green' | 'amber' | 'white';
export type MinimapSize = 'small' | 'medium' | 'large';

export interface GameSettings {
  language: Language;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  showFps: boolean;
  screenShakeScale: ScreenShakePreset;
  showDamageNumbers: boolean;
  reticleShape: ReticleShape;
  reticleColor: ReticleColorId;
  autoReload: boolean;
  minimapSize: MinimapSize;
  minimapOpacity: number; // 0.3..1
  minimapShowLegend: boolean;
  minimapShowShop: boolean;
  minimapShowTreasure: boolean;
  minimapShowFloorNumber: boolean;
}

export interface PlayerRecords {
  bestFloor: number;
  bestRoomsCleared: number;
  bestEnemiesDefeated: number;
  victories: number;
  completed?: boolean;
}

export const SETTINGS_STORAGE_KEY = 'neon_crypt_settings_v1';
export const RECORDS_STORAGE_KEY = 'neon_crypt_records_v1';
const LEGACY_MUTED_KEY = 'neon_crypt_muted_v1';

export const RETICLE_COLORS: Record<ReticleColorId, string> = {
  cyan: '#38bdf8',
  neon_green: '#34d399',
  amber: '#fbbf24',
  white: '#f8fafc',
};

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'es',
  masterVolume: 0.85,
  sfxVolume: 0.85,
  muted: false,
  showFps: false,
  screenShakeScale: 1,
  showDamageNumbers: true,
  reticleShape: 'crosshair',
  reticleColor: 'cyan',
  autoReload: true,
  minimapSize: 'medium',
  minimapOpacity: 0.9,
  minimapShowLegend: true,
  minimapShowShop: true,
  minimapShowTreasure: true,
  minimapShowFloorNumber: true,
};

export const DEFAULT_RECORDS: PlayerRecords = {
  bestFloor: 0,
  bestRoomsCleared: 0,
  bestEnemiesDefeated: 0,
  victories: 0,
  completed: false,
};

export function clampUnit(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function clampMinimapOpacity(n: number): number {
  if (!Number.isFinite(n)) return 0.9;
  return Math.max(0.3, Math.min(1, n));
}

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage might be blocked
  }
  return null;
}

export function loadSettings(storage?: Storage): GameSettings {
  const s = getSafeStorage(storage);
  if (!s) return { ...DEFAULT_SETTINGS };

  const raw = s.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) {
    const settings = { ...DEFAULT_SETTINGS };
    // Fallback to legacy muted key
    const legacyMuted = s.getItem(LEGACY_MUTED_KEY);
    if (legacyMuted !== null) {
      settings.muted = legacyMuted === '1' || legacyMuted === 'true';
    }
    return settings;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const settings: GameSettings = { ...DEFAULT_SETTINGS };

    if (parsed.language === 'es' || parsed.language === 'en') {
      settings.language = parsed.language;
    }
    if (typeof parsed.masterVolume === 'number') {
      settings.masterVolume = clampUnit(parsed.masterVolume);
    }
    if (typeof parsed.sfxVolume === 'number') {
      settings.sfxVolume = clampUnit(parsed.sfxVolume);
    }
    if (typeof parsed.muted === 'boolean') {
      settings.muted = parsed.muted;
    }
    if (typeof parsed.showFps === 'boolean') {
      settings.showFps = parsed.showFps;
    }
    if (parsed.screenShakeScale === 1 || parsed.screenShakeScale === 0.5 || parsed.screenShakeScale === 0) {
      settings.screenShakeScale = parsed.screenShakeScale;
    }
    if (typeof parsed.showDamageNumbers === 'boolean') {
      settings.showDamageNumbers = parsed.showDamageNumbers;
    }
    if (parsed.reticleShape === 'crosshair' || parsed.reticleShape === 'ring' || parsed.reticleShape === 'dot') {
      settings.reticleShape = parsed.reticleShape;
    }
    if (parsed.reticleColor === 'cyan' || parsed.reticleColor === 'neon_green' || parsed.reticleColor === 'amber' || parsed.reticleColor === 'white') {
      settings.reticleColor = parsed.reticleColor;
    }
    if (typeof parsed.autoReload === 'boolean') {
      settings.autoReload = parsed.autoReload;
    }
    if (parsed.minimapSize === 'small' || parsed.minimapSize === 'medium' || parsed.minimapSize === 'large') {
      settings.minimapSize = parsed.minimapSize;
    }
    if (typeof parsed.minimapOpacity === 'number') {
      settings.minimapOpacity = clampMinimapOpacity(parsed.minimapOpacity);
    }
    if (typeof parsed.minimapShowLegend === 'boolean') {
      settings.minimapShowLegend = parsed.minimapShowLegend;
    }
    if (typeof parsed.minimapShowShop === 'boolean') {
      settings.minimapShowShop = parsed.minimapShowShop;
    }
    if (typeof parsed.minimapShowTreasure === 'boolean') {
      settings.minimapShowTreasure = parsed.minimapShowTreasure;
    }
    if (typeof parsed.minimapShowFloorNumber === 'boolean') {
      settings.minimapShowFloorNumber = parsed.minimapShowFloorNumber;
    }

    return settings;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings, storage?: Storage): GameSettings {
  const normalized: GameSettings = {
    ...settings,
    masterVolume: clampUnit(settings.masterVolume),
    sfxVolume: clampUnit(settings.sfxVolume),
    minimapOpacity: clampMinimapOpacity(settings.minimapOpacity),
  };

  const s = getSafeStorage(storage);
  if (s) {
    try {
      s.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
      s.setItem(LEGACY_MUTED_KEY, normalized.muted ? '1' : '0');
    } catch {
      // Storage might be full or blocked
    }
  }

  return normalized;
}

export function resetSettings(storage?: Storage): GameSettings {
  return saveSettings(DEFAULT_SETTINGS, storage);
}

export function loadPlayerRecords(storage?: Storage): PlayerRecords {
  const s = getSafeStorage(storage);
  if (!s) return { ...DEFAULT_RECORDS };

  const raw = s.getItem(RECORDS_STORAGE_KEY);
  if (!raw) return { ...DEFAULT_RECORDS };

  try {
    const parsed = JSON.parse(raw) as Partial<PlayerRecords>;
    return {
      bestFloor: typeof parsed.bestFloor === 'number' ? parsed.bestFloor : 0,
      bestRoomsCleared: typeof parsed.bestRoomsCleared === 'number' ? parsed.bestRoomsCleared : 0,
      bestEnemiesDefeated: typeof parsed.bestEnemiesDefeated === 'number' ? parsed.bestEnemiesDefeated : 0,
      victories: typeof parsed.victories === 'number' ? parsed.victories : 0,
      completed:
        typeof parsed.completed === 'boolean'
          ? parsed.completed
          : typeof parsed.bestFloor === 'number' &&
            parsed.bestFloor >= 3 &&
            typeof parsed.victories === 'number' &&
            parsed.victories > 0,
    };
  } catch {
    return { ...DEFAULT_RECORDS };
  }
}

export function recordRunResult(
  roomsCleared: number,
  enemiesDefeated: number,
  victory: boolean,
  storage?: Storage,
  floorReached?: number
): PlayerRecords {
  const current = loadPlayerRecords(storage);

  const countsAsVictory = victory && (floorReached === undefined || floorReached >= 3);
  const floorResult =
    floorReached !== undefined ? floorReached : countsAsVictory ? 2 : roomsCleared > 0 ? 1 : 0;

  const next: PlayerRecords = {
    bestFloor: Math.max(current.bestFloor, floorResult),
    bestRoomsCleared: Math.max(current.bestRoomsCleared, roomsCleared),
    bestEnemiesDefeated: Math.max(current.bestEnemiesDefeated, enemiesDefeated),
    victories: current.victories + (countsAsVictory ? 1 : 0),
    completed: Boolean(current.completed) || (countsAsVictory && floorResult >= 3),
  };

  const s = getSafeStorage(storage);
  if (s) {
    try {
      s.setItem(RECORDS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage might be full or blocked
    }
  }

  return next;
}

export class FpsTracker {
  private frameCount = 0;
  private elapsed = 0;
  private lastFps: number | null = null;

  recordFrame(dtSeconds: number): number | null {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0 || dtSeconds > 1.0) return this.lastFps;
    this.frameCount++;
    this.elapsed += dtSeconds;

    if (this.elapsed >= 0.5) {
      this.lastFps = Math.round(this.frameCount / this.elapsed);
      this.frameCount = 0;
      this.elapsed = 0;
      return this.lastFps;
    }

    return this.lastFps;
  }

  reset(): void {
    this.frameCount = 0;
    this.elapsed = 0;
    this.lastFps = null;
  }
}
