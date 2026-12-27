import {
  CosmeticsSaveData,
  createDefaultCosmetics,
  hydrateCosmeticsFromSave,
  sanitizeCosmetics,
  subscribeCosmeticsSave,
} from './cosmetics';
import type {
  FloorNumber,
  FloorTheme,
  OffhandRelicId,
  PlayerStats,
  RunStats,
  UpgradeId,
  WeaponId,
  WeaponInstance,
} from './types';

export const SAVE_STORAGE_KEY = 'neon_crypt_save_v1';
export const MAX_SAVED_RUN_SLOTS = 6;
export const SAVE_FILE_VERSION = 1;

export interface SavedPlayerState {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shards: number;
  weapons: WeaponInstance[];
  activeWeaponIndex: number;
  offhandRelic: OffhandRelicId | null;
  stats: PlayerStats;
  upgradeStacks: Array<[UpgradeId, number]>;
}

export interface SavedRunSlot {
  id: string;
  seed: number;
  startedAt: string;
  updatedAt: string;
  elapsedSeconds: number;
  floorNumber: FloorNumber;
  floorTheme: FloorTheme;
  currentRoomKey: string;
  roomsCleared: number;
  totalRooms: number;
  enemiesDefeated: number;
  combatRoomsClearedCount: number;
  clearedRoomKeys: string[];
  visitedRoomKeys: string[];
  discoveredRoomKeys: string[];
  collectedPedestalIds: string[];
  player: SavedPlayerState;
  runStats: RunStats;
}

export interface SaveFileData {
  version: number;
  createdAt: string;
  updatedAt: string;
  tutorialCompleted: boolean;
  cosmetics: CosmeticsSaveData;
  savedRuns: SavedRunSlot[];
}

export interface SavedRunSummary {
  id: string;
  startedAt: string;
  updatedAt: string;
  elapsedSeconds: number;
  floorNumber: FloorNumber;
  floorTheme: FloorTheme;
  roomsCleared: number;
  totalRooms: number;
  enemiesDefeated: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shards: number;
  weaponCount: number;
  primaryWeaponId: WeaponId;
  primaryWeaponLevel: number;
  upgradeCount: number;
}

export function createDefaultSaveFile(nowIso = new Date().toISOString()): SaveFileData {
  return {
    version: SAVE_FILE_VERSION,
    createdAt: nowIso,
    updatedAt: nowIso,
    tutorialCompleted: false,
    cosmetics: createDefaultCosmetics(),
    savedRuns: [],
  };
}

const VALID_THEMES = new Set<string>(['crypt', 'reactor', 'void', 'foundry', 'cryo']);

function clampFloor(val: unknown): FloorNumber {
  if (val === 1 || val === 2 || val === 3 || val === 4 || val === 5) return val;
  if (typeof val === 'number' && Number.isFinite(val)) {
    const n = Math.max(1, Math.min(5, Math.floor(val)));
    return n as FloorNumber;
  }
  return 1;
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (typeof item === 'string' && item.length > 0 && item.length < 120) {
      out.push(item);
    }
  }
  return out;
}

const VALID_WEAPONS = new Set<string>(['pulse', 'smg', 'shotgun', 'rail', 'plasma_blaster']);

function sanitizeWeaponInstances(raw: unknown): WeaponInstance[] {
  if (!Array.isArray(raw)) return [];
  const out: WeaponInstance[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || !VALID_WEAPONS.has(obj.id)) continue;
    const magSize =
      typeof obj.magSize === 'number' && Number.isFinite(obj.magSize)
        ? Math.max(1, Math.floor(obj.magSize))
        : 14;
    const magAmmo =
      typeof obj.magAmmo === 'number' && Number.isFinite(obj.magAmmo)
        ? Math.max(0, Math.min(magSize, Math.floor(obj.magAmmo)))
        : magSize;
    const level =
      typeof obj.level === 'number' && Number.isFinite(obj.level)
        ? Math.max(1, Math.min(4, Math.floor(obj.level)))
        : 1;
    out.push({
      id: obj.id as WeaponId,
      ammo: null,
      maxAmmo: null,
      magAmmo,
      magSize,
      empoweredShots:
        typeof obj.empoweredShots === 'number' && Number.isFinite(obj.empoweredShots)
          ? Math.max(0, Math.floor(obj.empoweredShots))
          : 0,
      level,
    });
  }
  return out;
}

function sanitizeSavedRunSlot(raw: unknown): SavedRunSlot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.length === 0) return null;
  if (typeof obj.seed !== 'number' || !Number.isFinite(obj.seed)) return null;
  if (!obj.player || typeof obj.player !== 'object') return null;
  const p = obj.player as Record<string, unknown>;
  if (!p.stats || typeof p.stats !== 'object') return null;

  const weapons = sanitizeWeaponInstances(p.weapons);
  if (weapons.length === 0) return null;

  const rawTheme = typeof obj.floorTheme === 'string' && VALID_THEMES.has(obj.floorTheme)
    ? (obj.floorTheme as FloorTheme)
    : 'crypt';
  const rawStacks = Array.isArray(p.upgradeStacks) ? p.upgradeStacks : [];
  const upgradeStacks: Array<[UpgradeId, number]> = [];
  for (let i = 0; i < rawStacks.length; i++) {
    const pair = rawStacks[i];
    if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number' && Number.isFinite(pair[1]) && pair[1] > 0) {
      upgradeStacks.push([pair[0] as UpgradeId, Math.floor(pair[1])]);
    }
  }

  const maxHp =
    typeof p.maxHp === 'number' && Number.isFinite(p.maxHp) ? Math.max(2, Math.floor(p.maxHp)) : 6;
  const hp =
    typeof p.hp === 'number' && Number.isFinite(p.hp) ? Math.max(1, Math.min(maxHp, Math.floor(p.hp))) : maxHp;
  const maxShield =
    typeof p.maxShield === 'number' && Number.isFinite(p.maxShield) ? Math.max(0, Math.floor(p.maxShield)) : 1;
  const shield =
    typeof p.shield === 'number' && Number.isFinite(p.shield) ? Math.max(0, Math.min(maxShield, Math.floor(p.shield))) : 0;
  const shards =
    typeof p.shards === 'number' && Number.isFinite(p.shards) ? Math.max(0, Math.floor(p.shards)) : 0;

  const nowIso = new Date().toISOString();
  const rs = obj.runStats && typeof obj.runStats === 'object' ? (obj.runStats as Record<string, unknown>) : {};
  const elapsedSeconds =
    typeof obj.elapsedSeconds === 'number' && Number.isFinite(obj.elapsedSeconds)
      ? Math.max(0, obj.elapsedSeconds)
      : 0;

  const runStats: RunStats = {
    enemiesDefeated:
      typeof rs.enemiesDefeated === 'number' && Number.isFinite(rs.enemiesDefeated)
        ? Math.max(0, Math.floor(rs.enemiesDefeated))
        : 0,
    roomsCleared:
      typeof rs.roomsCleared === 'number' && Number.isFinite(rs.roomsCleared)
        ? Math.max(0, Math.floor(rs.roomsCleared))
        : 0,
    totalCombatRooms:
      typeof rs.totalCombatRooms === 'number' && Number.isFinite(rs.totalCombatRooms)
        ? Math.max(1, Math.floor(rs.totalCombatRooms))
        : 1,
    elapsedSeconds,
    upgradesCollected:
      typeof rs.upgradesCollected === 'number' && Number.isFinite(rs.upgradesCollected)
        ? Math.max(0, Math.floor(rs.upgradesCollected))
        : 0,
    shardsCollected:
      typeof rs.shardsCollected === 'number' && Number.isFinite(rs.shardsCollected)
        ? Math.max(0, Math.floor(rs.shardsCollected))
        : 0,
    damageTaken:
      typeof rs.damageTaken === 'number' && Number.isFinite(rs.damageTaken)
        ? Math.max(0, Math.floor(rs.damageTaken))
        : 0,
    seed: Math.floor(obj.seed),
  };

  return {
    id: obj.id,
    seed: Math.floor(obj.seed),
    startedAt: typeof obj.startedAt === 'string' && obj.startedAt.length > 0 ? obj.startedAt : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt.length > 0 ? obj.updatedAt : nowIso,
    elapsedSeconds,
    floorNumber: clampFloor(obj.floorNumber),
    floorTheme: rawTheme,
    currentRoomKey: typeof obj.currentRoomKey === 'string' ? obj.currentRoomKey : '4,4',
    roomsCleared:
      typeof obj.roomsCleared === 'number' && Number.isFinite(obj.roomsCleared)
        ? Math.max(0, Math.floor(obj.roomsCleared))
        : runStats.roomsCleared,
    totalRooms:
      typeof obj.totalRooms === 'number' && Number.isFinite(obj.totalRooms)
        ? Math.max(1, Math.floor(obj.totalRooms))
        : runStats.totalCombatRooms,
    enemiesDefeated:
      typeof obj.enemiesDefeated === 'number' && Number.isFinite(obj.enemiesDefeated)
        ? Math.max(0, Math.floor(obj.enemiesDefeated))
        : runStats.enemiesDefeated,
    combatRoomsClearedCount:
      typeof obj.combatRoomsClearedCount === 'number' && Number.isFinite(obj.combatRoomsClearedCount)
        ? Math.max(0, Math.floor(obj.combatRoomsClearedCount))
        : 0,
    clearedRoomKeys: sanitizeStringArray(obj.clearedRoomKeys),
    visitedRoomKeys: sanitizeStringArray(obj.visitedRoomKeys),
    discoveredRoomKeys: sanitizeStringArray(obj.discoveredRoomKeys),
    collectedPedestalIds: sanitizeStringArray(obj.collectedPedestalIds),
    player: {
      hp,
      maxHp,
      shield,
      maxShield,
      shards,
      weapons,
      activeWeaponIndex:
        typeof p.activeWeaponIndex === 'number' && Number.isFinite(p.activeWeaponIndex)
          ? Math.max(0, Math.min(weapons.length - 1, Math.floor(p.activeWeaponIndex)))
          : 0,
      offhandRelic: typeof p.offhandRelic === 'string' ? (p.offhandRelic as OffhandRelicId) : null,
      stats: { ...(p.stats as PlayerStats), hp, maxHp },
      upgradeStacks,
    },
    runStats,
  };
}

export function sanitizeSaveFile(raw: unknown): SaveFileData {
  const base = createDefaultSaveFile();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const savedRuns: SavedRunSlot[] = [];
  if (Array.isArray(obj.savedRuns)) {
    for (let i = 0; i < obj.savedRuns.length && savedRuns.length < MAX_SAVED_RUN_SLOTS; i++) {
      const slot = sanitizeSavedRunSlot(obj.savedRuns[i]);
      if (slot && !savedRuns.some((existing) => existing.id === slot.id)) {
        savedRuns.push(slot);
      }
    }
  }
  savedRuns.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return {
    version: SAVE_FILE_VERSION,
    createdAt: typeof obj.createdAt === 'string' && obj.createdAt.length > 0 ? obj.createdAt : base.createdAt,
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt.length > 0 ? obj.updatedAt : base.updatedAt,
    tutorialCompleted: obj.tutorialCompleted === true,
    cosmetics: sanitizeCosmetics(obj.cosmetics),
    savedRuns,
  };
}

let cachedSave: SaveFileData | null = null;
let diskSyncScheduled = false;
let cosmeticsSubscribed = false;

function ensureCosmeticsSync(): void {
  if (cosmeticsSubscribed) return;
  cosmeticsSubscribed = true;
  subscribeCosmeticsSave((nextCosmetics) => {
    const cur = cachedSave ?? loadSaveFile();
    const updated: SaveFileData = {
      ...cur,
      cosmetics: nextCosmetics,
      updatedAt: new Date().toISOString(),
    };
    cachedSave = updated;
    persistLocalStorage(updated);
    flushToDiskAsync(updated);
  });
}

function getDesktopSaveBridge(): {
  loadSave?: () => Promise<unknown>;
  writeSave?: (data: SaveFileData) => Promise<boolean>;
} | null {
  if (typeof window === 'undefined') return null;
  const api = window.neonCryptDesktop as
    | (typeof window.neonCryptDesktop & {
        loadSave?: () => Promise<unknown>;
        writeSave?: (data: SaveFileData) => Promise<boolean>;
      })
    | undefined;
  return api?.isDesktop ? api : null;
}

function flushToDiskAsync(snapshot: SaveFileData): void {
  const bridge = getDesktopSaveBridge();
  if (!bridge?.writeSave || diskSyncScheduled) return;
  diskSyncScheduled = true;
  const writeFn = bridge.writeSave;
  queueMicrotask(() => {
    diskSyncScheduled = false;
    void writeFn(cachedSave ?? snapshot).catch(() => {});
  });
}

function persistLocalStorage(data: SaveFileData): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

export async function initializeSaveFile(): Promise<SaveFileData> {
  ensureCosmeticsSync();
  const bridge = getDesktopSaveBridge();
  if (bridge?.loadSave) {
    try {
      const diskRaw = await bridge.loadSave();
      if (diskRaw && typeof diskRaw === 'object') {
        const safe = sanitizeSaveFile(diskRaw);
        cachedSave = safe;
        hydrateCosmeticsFromSave(safe.cosmetics);
        persistLocalStorage(safe);
        return safe;
      }
      // First launch on desktop: create a BRAND-NEW clean save file (0 coins, no unlocked cosmetics, tutorial pending)
      const fresh = createDefaultSaveFile();
      cachedSave = fresh;
      hydrateCosmeticsFromSave(fresh.cosmetics);
      persistLocalStorage(fresh);
      if (bridge.writeSave) {
        await bridge.writeSave(fresh).catch(() => {});
      }
      return fresh;
    } catch {
      const fresh = createDefaultSaveFile();
      cachedSave = fresh;
      hydrateCosmeticsFromSave(fresh.cosmetics);
      return fresh;
    }
  }

  const loaded = loadSaveFile();
  hydrateCosmeticsFromSave(loaded.cosmetics);
  return loaded;
}

export function loadSaveFile(): SaveFileData {
  ensureCosmeticsSync();
  if (cachedSave) return cachedSave;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        cachedSave = sanitizeSaveFile(JSON.parse(raw));
        return cachedSave;
      }
      // First launch on web: initialize a fresh clean save file immediately
      const fresh = createDefaultSaveFile();
      cachedSave = fresh;
      persistLocalStorage(fresh);
      return fresh;
    }
  } catch {
    // Fall back to fresh default save on corruption
  }
  const fresh = createDefaultSaveFile();
  cachedSave = fresh;
  return fresh;
}

export function resetSaveFileCache(): void {
  cachedSave = null;
  diskSyncScheduled = false;
}

export function writeSaveFile(next: SaveFileData): SaveFileData {
  const safe = sanitizeSaveFile({
    ...next,
    updatedAt: new Date().toISOString(),
  });
  cachedSave = safe;
  persistLocalStorage(safe);
  flushToDiskAsync(safe);
  return safe;
}

export function markTutorialCompleted(completed = true): SaveFileData {
  const cur = loadSaveFile();
  return writeSaveFile({ ...cur, tutorialCompleted: completed });
}

export function upsertSavedRunSlot(slot: SavedRunSlot): SaveFileData {
  const cur = loadSaveFile();
  const safeSlot = sanitizeSavedRunSlot({ ...slot, updatedAt: new Date().toISOString() });
  if (!safeSlot) return cur;
  const filtered = cur.savedRuns.filter((r) => r.id !== safeSlot.id);
  const nextRuns = [safeSlot, ...filtered].slice(0, MAX_SAVED_RUN_SLOTS);
  return writeSaveFile({ ...cur, savedRuns: nextRuns });
}

export function deleteSavedRunSlot(slotId: string): SaveFileData {
  const cur = loadSaveFile();
  const nextRuns = cur.savedRuns.filter((r) => r.id !== slotId);
  if (nextRuns.length === cur.savedRuns.length) return cur;
  return writeSaveFile({ ...cur, savedRuns: nextRuns });
}

export function getSavedRunSummaries(data: SaveFileData = loadSaveFile()): SavedRunSummary[] {
  return data.savedRuns.map((slot) => {
    const primary = slot.player.weapons[slot.player.activeWeaponIndex] ?? slot.player.weapons[0];
    const upgradeCount = slot.player.upgradeStacks.reduce((sum, [, count]) => sum + count, 0);
    return {
      id: slot.id,
      startedAt: slot.startedAt,
      updatedAt: slot.updatedAt,
      elapsedSeconds: slot.elapsedSeconds,
      floorNumber: slot.floorNumber,
      floorTheme: slot.floorTheme,
      roomsCleared: slot.roomsCleared,
      totalRooms: slot.totalRooms,
      enemiesDefeated: slot.enemiesDefeated,
      hp: slot.player.hp,
      maxHp: slot.player.maxHp,
      shield: slot.player.shield,
      maxShield: slot.player.maxShield,
      shards: slot.player.shards,
      weaponCount: slot.player.weapons.length,
      primaryWeaponId: primary?.id ?? 'pulse',
      primaryWeaponLevel: primary?.level ?? 1,
      upgradeCount,
    };
  });
}

export function formatPlayTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function formatSaveTimestamp(iso: string, language: 'es' | 'en'): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(language === 'es' ? 'es-ES' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
