import { WORLD } from './types';

export type Language = 'es' | 'en';
export type ScreenShakePreset = 1 | 0.5 | 0;
export type ReticleShape = 'crosshair' | 'ring' | 'dot';
export type ReticleColorId = 'cyan' | 'neon_green' | 'amber' | 'white';
export type MinimapSize = 'small' | 'medium' | 'large';
export type ParticleIntensity = 'off' | 'low' | 'medium' | 'high';
export type VisualQuality = 'high' | 'medium' | 'low';
export type FpsLimit = 0 | 30 | 60 | 120;
export type ResolutionPreset = 'auto' | '1280x720' | '1600x900' | '1920x1080';
export type KeyAction =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'dash'
  | 'reload'
  | 'interact'
  | 'useOffhand'
  | 'pause'
  | 'mute';
export type KeyBinds = Record<KeyAction, string>;

export const DEFAULT_KEYBINDS: KeyBinds = {
  moveUp: 'KeyW',
  moveDown: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  dash: 'Space',
  reload: 'KeyR',
  interact: 'KeyF',
  useOffhand: 'KeyQ',
  pause: 'KeyP',
  mute: 'KeyM',
};

export const KEY_ACTION_ORDER: readonly KeyAction[] = [
  'moveUp',
  'moveDown',
  'moveLeft',
  'moveRight',
  'dash',
  'reload',
  'interact',
  'useOffhand',
  'pause',
  'mute',
];

export const RESERVED_KEYS = new Set<string>([
  'Escape',
  'Tab',
  'CapsLock',
  'ContextMenu',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
]);

export const RESOLUTION_PRESETS: readonly ResolutionPreset[] = [
  'auto',
  '1280x720',
  '1600x900',
  '1920x1080',
];

export interface GameSettings {
  language: Language;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  uiVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  showFps: boolean;
  fpsLimit: FpsLimit;
  brightness: number; // 0.7..1.3
  particleIntensity: ParticleIntensity;
  visualQuality: VisualQuality;
  retroEffects: boolean;
  resolution: ResolutionPreset;
  fullscreen: boolean;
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
  keybinds: KeyBinds;
}

export interface PlayerRecords {
  bestFloor: number;
  bestRoomsCleared: number;
  bestEnemiesDefeated: number;
  victories: number;
  completed?: boolean;
  completedFloors?: number;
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

export function getDefaultVisualQuality(
  win:
    | {
        neonCryptDesktop?: { isDesktop?: boolean };
        matchMedia?: (query: string) => { matches: boolean };
      }
    | undefined = typeof window !== 'undefined' ? window : undefined
): VisualQuality {
  if (!win || win.neonCryptDesktop?.isDesktop === true) return 'high';
  return win.matchMedia?.('(pointer: coarse)').matches === true ? 'medium' : 'high';
}

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'es',
  masterVolume: 0.85,
  sfxVolume: 0.85,
  uiVolume: 0.85,
  musicVolume: 0.55,
  muted: false,
  showFps: false,
  fpsLimit: 0,
  brightness: 1,
  particleIntensity: 'high',
  visualQuality: 'high',
  retroEffects: true,
  resolution: 'auto',
  fullscreen: false,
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
  keybinds: { ...DEFAULT_KEYBINDS },
};

export const DEFAULT_RECORDS: PlayerRecords = {
  bestFloor: 0,
  bestRoomsCleared: 0,
  bestEnemiesDefeated: 0,
  victories: 0,
  completed: false,
  completedFloors: 0,
};

export function clampUnit(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function clampMinimapOpacity(n: number): number {
  if (!Number.isFinite(n)) return 0.9;
  return Math.max(0.3, Math.min(1, n));
}

export function clampBrightness(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(0.7, Math.min(1.3, Number(n.toFixed(2))));
}

export function getParticleIntensityMultiplier(level: ParticleIntensity): number {
  switch (level) {
    case 'off':
      return 0;
    case 'low':
      return 0.35;
    case 'medium':
      return 0.65;
    case 'high':
    default:
      return 1;
  }
}

export function parseResolutionPreset(
  preset: ResolutionPreset
): { width: number; height: number } | null {
  switch (preset) {
    case '1280x720':
      return { width: 1280, height: 720 };
    case '1600x900':
      return { width: 1600, height: 900 };
    case '1920x1080':
      return { width: 1920, height: 1080 };
    case 'auto':
    default:
      return null;
  }
}

export function isReservedKeyCode(code: string): boolean {
  return RESERVED_KEYS.has(code);
}

export function sanitizeKeyBinds(
  raw?: Partial<Record<KeyAction | 'prevWeapon' | 'nextWeapon', string>>
): KeyBinds {
  const result: KeyBinds = { ...DEFAULT_KEYBINDS };
  const candidate: Partial<Record<KeyAction, string>> = {};
  const used = new Set<string>();

  for (let i = 0; i < KEY_ACTION_ORDER.length; i++) {
    const action = KEY_ACTION_ORDER[i];
    const proposed =
      action === 'useOffhand' ? (raw?.useOffhand ?? raw?.prevWeapon) : raw?.[action];
    if (
      typeof proposed === 'string' &&
      proposed.trim().length > 0 &&
      !isReservedKeyCode(proposed) &&
      !used.has(proposed)
    ) {
      candidate[action] = proposed;
      used.add(proposed);
    }
  }

  // Assign validated actions first, then fill missing actions cleanly with unused fallback codes.
  for (let i = 0; i < KEY_ACTION_ORDER.length; i++) {
    const action = KEY_ACTION_ORDER[i];
    if (candidate[action]) {
      result[action] = candidate[action]!;
      continue;
    }
    const def = DEFAULT_KEYBINDS[action];
    if (!used.has(def)) {
      result[action] = def;
      used.add(def);
    } else {
      const freeFallback = KEY_ACTION_ORDER.map((a) => DEFAULT_KEYBINDS[a]).find((c) => !used.has(c));
      const assigned = freeFallback ?? def;
      result[action] = assigned;
      used.add(assigned);
    }
  }

  return result;
}

export type RebindKeyResult =
  | { ok: true; keybinds: KeyBinds; swappedWith?: KeyAction }
  | { ok: false; reason: 'reserved' | 'invalid' };

export function rebindKeyAction(
  current: KeyBinds,
  action: KeyAction,
  newCode: string
): RebindKeyResult {
  const code = newCode.trim();
  if (!code || code === 'Unidentified') {
    return { ok: false, reason: 'invalid' };
  }
  if (isReservedKeyCode(code)) {
    return { ok: false, reason: 'reserved' };
  }

  const next: KeyBinds = { ...current };
  if (next[action] === code) {
    return { ok: true, keybinds: next };
  }

  let swappedWith: KeyAction | undefined;
  for (let i = 0; i < KEY_ACTION_ORDER.length; i++) {
    const other = KEY_ACTION_ORDER[i];
    if (other !== action && next[other] === code) {
      next[other] = current[action];
      swappedWith = other;
      break;
    }
  }
  next[action] = code;
  return { ok: true, keybinds: next, swappedWith };
}

export function formatKeyCode(code: string, lang: Language = 'es'): string {
  if (code.startsWith('Key') && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith('Digit') && code.length === 6) {
    return code.slice(5);
  }
  if (code.startsWith('Numpad')) {
    return `NUM ${code.slice(6).toUpperCase()}`;
  }
  switch (code) {
    case 'Space':
      return lang === 'es' ? 'ESPACIO' : 'SPACE';
    case 'ShiftLeft':
      return 'L-SHIFT';
    case 'ShiftRight':
      return 'R-SHIFT';
    case 'ControlLeft':
      return 'L-CTRL';
    case 'ControlRight':
      return 'R-CTRL';
    case 'AltLeft':
      return 'L-ALT';
    case 'AltRight':
      return 'R-ALT';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'Tab':
      return 'TAB';
    case 'Enter':
      return 'ENTER';
    case 'Backspace':
      return 'BACK';
    case 'Escape':
      return 'ESC';
    default:
      return code.toUpperCase();
  }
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
  if (!s) return { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };

  const raw = s.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) {
    const settings: GameSettings = { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };
    // Fallback to legacy muted key
    const legacyMuted = s.getItem(LEGACY_MUTED_KEY);
    if (legacyMuted !== null) {
      settings.muted = legacyMuted === '1' || legacyMuted === 'true';
    }
    return settings;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const settings: GameSettings = { ...DEFAULT_SETTINGS, keybinds: { ...DEFAULT_KEYBINDS } };

    if (parsed.language === 'es' || parsed.language === 'en') {
      settings.language = parsed.language;
    }
    if (typeof parsed.masterVolume === 'number') {
      settings.masterVolume = clampUnit(parsed.masterVolume);
    }
    if (typeof parsed.sfxVolume === 'number') {
      settings.sfxVolume = clampUnit(parsed.sfxVolume);
    }
    if (typeof parsed.uiVolume === 'number') {
      settings.uiVolume = clampUnit(parsed.uiVolume);
    }
    if (typeof parsed.musicVolume === 'number') {
      settings.musicVolume = clampUnit(parsed.musicVolume);
    }
    if (typeof parsed.muted === 'boolean') {
      settings.muted = parsed.muted;
    }
    if (typeof parsed.showFps === 'boolean') {
      settings.showFps = parsed.showFps;
    }
    if (parsed.fpsLimit === 0 || parsed.fpsLimit === 30 || parsed.fpsLimit === 60 || parsed.fpsLimit === 120) {
      settings.fpsLimit = parsed.fpsLimit;
    }
    if (typeof parsed.brightness === 'number') {
      settings.brightness = clampBrightness(parsed.brightness);
    }
    if (
      parsed.particleIntensity === 'off' ||
      parsed.particleIntensity === 'low' ||
      parsed.particleIntensity === 'medium' ||
      parsed.particleIntensity === 'high'
    ) {
      settings.particleIntensity = parsed.particleIntensity;
    }
    if (
      parsed.visualQuality === 'high' ||
      parsed.visualQuality === 'medium' ||
      parsed.visualQuality === 'low'
    ) {
      settings.visualQuality = parsed.visualQuality;
    } else {
      settings.visualQuality = getDefaultVisualQuality();
    }
    if (typeof parsed.retroEffects === 'boolean') {
      settings.retroEffects = parsed.retroEffects;
    }
    if (
      parsed.resolution === 'auto' ||
      parsed.resolution === '1280x720' ||
      parsed.resolution === '1600x900' ||
      parsed.resolution === '1920x1080'
    ) {
      settings.resolution = parsed.resolution;
    }
    if (typeof parsed.fullscreen === 'boolean') {
      settings.fullscreen = parsed.fullscreen;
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
    if (typeof parsed.keybinds === 'object' && parsed.keybinds !== null) {
      settings.keybinds = sanitizeKeyBinds(parsed.keybinds);
    }

    return settings;
  } catch {
    return { ...DEFAULT_SETTINGS, visualQuality: getDefaultVisualQuality(), keybinds: { ...DEFAULT_KEYBINDS } };
  }
}

export function saveSettings(settings: GameSettings, storage?: Storage): GameSettings {
  const normalized: GameSettings = {
    ...settings,
    masterVolume: clampUnit(settings.masterVolume),
    sfxVolume: clampUnit(settings.sfxVolume),
    uiVolume: clampUnit(settings.uiVolume),
    musicVolume: clampUnit(settings.musicVolume),
    brightness: clampBrightness(settings.brightness),
    minimapOpacity: clampMinimapOpacity(settings.minimapOpacity),
    keybinds: sanitizeKeyBinds(settings.keybinds),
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
  return saveSettings(
    {
      ...DEFAULT_SETTINGS,
      visualQuality: getDefaultVisualQuality(),
      keybinds: { ...DEFAULT_KEYBINDS },
    },
    storage
  );
}

export function loadPlayerRecords(storage?: Storage): PlayerRecords {
  const s = getSafeStorage(storage);
  if (!s) return { ...DEFAULT_RECORDS };

  const raw = s.getItem(RECORDS_STORAGE_KEY);
  if (!raw) return { ...DEFAULT_RECORDS };

  try {
    const parsed = JSON.parse(raw) as Partial<PlayerRecords>;
    const bestFloor = typeof parsed.bestFloor === 'number' ? parsed.bestFloor : 0;
    const victories = typeof parsed.victories === 'number' ? parsed.victories : 0;
    const inferredLegacyCompleted =
      parsed.completed === true || (bestFloor >= 3 && victories > 0);
    const completedFloors =
      typeof parsed.completedFloors === 'number'
        ? parsed.completedFloors
        : inferredLegacyCompleted
          ? Math.max(0, bestFloor >= WORLD.TOTAL_FLOORS ? bestFloor : bestFloor >= 4 ? 4 : 3)
          : 0;
    const totalFloors = WORLD.TOTAL_FLOORS;
    const completed =
      completedFloors >= totalFloors || (bestFloor >= totalFloors && victories > 0);
    return {
      bestFloor,
      bestRoomsCleared: typeof parsed.bestRoomsCleared === 'number' ? parsed.bestRoomsCleared : 0,
      bestEnemiesDefeated:
        typeof parsed.bestEnemiesDefeated === 'number' ? parsed.bestEnemiesDefeated : 0,
      victories,
      completed,
      completedFloors,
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
  const totalFloors = WORLD.TOTAL_FLOORS;

  const countsAsVictory = victory && (floorReached === undefined || floorReached >= totalFloors);
  const floorResult =
    floorReached !== undefined
      ? floorReached
      : countsAsVictory
        ? totalFloors
        : roomsCleared > 0
          ? 1
          : 0;
  const completedFloors = Math.max(
    current.completedFloors ?? 0,
    countsAsVictory ? floorResult : 0
  );

  const next: PlayerRecords = {
    bestFloor: Math.max(current.bestFloor, floorResult),
    bestRoomsCleared: Math.max(current.bestRoomsCleared, roomsCleared),
    bestEnemiesDefeated: Math.max(current.bestEnemiesDefeated, enemiesDefeated),
    victories: current.victories + (countsAsVictory ? 1 : 0),
    completedFloors,
    completed: completedFloors >= totalFloors,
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
