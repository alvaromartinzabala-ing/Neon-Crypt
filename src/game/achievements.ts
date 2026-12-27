import { PlayerRecords } from './settings';
import { WORLD } from './types';

export type AchievementId =
  | 'first_blood'
  | 'floor_2'
  | 'floor_3'
  | 'floor_4'
  | 'floor_5'
  | 'campaign_clear'
  | 'room_sweeper'
  | 'slayer_100'
  | 'challenge_clear'
  | 'first_synergy'
  | 'relic_master';

export interface AchievementDefinition {
  id: AchievementId;
  accent: string;
  icon: 'skull' | 'crown' | 'bolt' | 'shield' | 'flame' | 'star' | 'gem' | 'sword';
}

export const ACHIEVEMENT_IDS: readonly AchievementId[] = [
  'first_blood',
  'floor_2',
  'floor_3',
  'floor_4',
  'floor_5',
  'campaign_clear',
  'room_sweeper',
  'slayer_100',
  'challenge_clear',
  'first_synergy',
  'relic_master',
];

export const ACHIEVEMENT_CATALOG: Record<AchievementId, AchievementDefinition> = {
  first_blood: { id: 'first_blood', accent: '#f43f5e', icon: 'sword' },
  floor_2: { id: 'floor_2', accent: '#22d3ee', icon: 'bolt' },
  floor_3: { id: 'floor_3', accent: '#c084fc', icon: 'star' },
  floor_4: { id: 'floor_4', accent: '#f97316', icon: 'flame' },
  floor_5: { id: 'floor_5', accent: '#7dd3fc', icon: 'gem' },
  campaign_clear: { id: 'campaign_clear', accent: '#fbbf24', icon: 'crown' },
  room_sweeper: { id: 'room_sweeper', accent: '#34d399', icon: 'shield' },
  slayer_100: { id: 'slayer_100', accent: '#fb7185', icon: 'skull' },
  challenge_clear: { id: 'challenge_clear', accent: '#f59e0b', icon: 'sword' },
  first_synergy: { id: 'first_synergy', accent: '#e879f9', icon: 'bolt' },
  relic_master: { id: 'relic_master', accent: '#fde047', icon: 'gem' },
};

export const ACHIEVEMENTS_STORAGE_KEY = 'neon_crypt_achievements_v1';

function getSafeStorage(storage?: Storage): Storage | null {
  if (storage) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage may be blocked
  }
  return null;
}

export function loadUnlockedAchievements(storage?: Storage): Set<AchievementId> {
  const s = getSafeStorage(storage);
  const result = new Set<AchievementId>();
  if (!s) return result;
  const raw = s.getItem(ACHIEVEMENTS_STORAGE_KEY);
  if (!raw) return result;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return result;
    const valid = new Set<string>(ACHIEVEMENT_IDS);
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      if (typeof item === 'string' && valid.has(item)) {
        result.add(item as AchievementId);
      }
    }
  } catch {
    // Corrupt storage ignored cleanly
  }
  return result;
}

export function saveUnlockedAchievements(unlocked: ReadonlySet<AchievementId>, storage?: Storage): void {
  const s = getSafeStorage(storage);
  if (!s) return;
  try {
    s.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(Array.from(unlocked)));
  } catch {
    // Ignore storage errors
  }
}

export function unlockAchievement(
  id: AchievementId,
  storage?: Storage
): { unlocked: Set<AchievementId>; isNew: boolean } {
  const current = loadUnlockedAchievements(storage);
  const isNew = !current.has(id);
  if (isNew) {
    current.add(id);
    saveUnlockedAchievements(current, storage);
  }
  return { unlocked: current, isNew };
}

/** Syncs milestone achievements derived directly from real persisted PlayerRecords. */
export function syncAchievementsFromRecords(
  records: PlayerRecords,
  storage?: Storage
): Set<AchievementId> {
  const current = loadUnlockedAchievements(storage);
  let dirty = false;
  const grant = (id: AchievementId, cond: boolean) => {
    if (cond && !current.has(id)) {
      current.add(id);
      dirty = true;
    }
  };
  grant('first_blood', records.bestEnemiesDefeated >= 1);
  grant('floor_2', records.bestFloor >= 2);
  grant('floor_3', records.bestFloor >= 3);
  grant('floor_4', records.bestFloor >= 4);
  grant('floor_5', records.bestFloor >= 5);
  grant(
    'campaign_clear',
    records.victories > 0 || (records.completedFloors ?? 0) >= WORLD.TOTAL_FLOORS
  );
  grant('room_sweeper', records.bestRoomsCleared >= 12);
  grant('slayer_100', records.bestEnemiesDefeated >= 100);
  if (dirty) {
    saveUnlockedAchievements(current, storage);
  }
  return current;
}
