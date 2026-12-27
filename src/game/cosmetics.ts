export type PlayerSkinId =
  | 'classic'
  | 'crimson_knight'
  | 'golden_ace'
  | 'void_phantom'
  | 'cryo_valkyrie';

export type MonsterSkinId = 'classic' | 'gilded_crypt' | 'blood_moon' | 'toxic_neon';

export type MetaPerkId = 'starter_shards' | 'starter_heart' | 'starter_shield' | 'lucky_loot';

export interface PlayerSkinDef {
  id: PlayerSkinId;
  cost: number;
  accent: string;
  bodyFilter: string;
  glowTint: string;
}

export interface MonsterSkinDef {
  id: MonsterSkinId;
  cost: number;
  accent: string;
  bodyFilter: string;
  auraColor: string;
}

export interface MetaPerkDef {
  id: MetaPerkId;
  maxLevel: number;
  costs: readonly [number, number, number];
  accent: string;
}

export interface CosmeticsSaveData {
  coins: number;
  ownedPlayerSkins: PlayerSkinId[];
  equippedPlayerSkin: PlayerSkinId;
  ownedMonsterSkins: MonsterSkinId[];
  equippedMonsterSkin: MonsterSkinId;
  perkLevels: Record<MetaPerkId, number>;
}

export const COSMETICS_STORAGE_KEY = 'neon_crypt_cosmetics_v1';

export const PLAYER_SKINS: readonly PlayerSkinDef[] = [
  {
    id: 'classic',
    cost: 0,
    accent: '#38bdf8',
    bodyFilter: 'none',
    glowTint: '#38bdf8',
  },
  {
    id: 'crimson_knight',
    cost: 35,
    accent: '#fb7185',
    bodyFilter: 'hue-rotate(155deg) saturate(1.35) contrast(1.06)',
    glowTint: '#f43f5e',
  },
  {
    id: 'golden_ace',
    cost: 60,
    accent: '#fde047',
    bodyFilter: 'sepia(0.85) hue-rotate(8deg) saturate(1.75) brightness(1.08)',
    glowTint: '#fbbf24',
  },
  {
    id: 'void_phantom',
    cost: 80,
    accent: '#e879f9',
    bodyFilter: 'hue-rotate(82deg) saturate(1.5) brightness(0.98) contrast(1.1)',
    glowTint: '#d946ef',
  },
  {
    id: 'cryo_valkyrie',
    cost: 95,
    accent: '#e0f2fe',
    bodyFilter: 'saturate(0.7) brightness(1.22) contrast(1.06)',
    glowTint: '#7dd3fc',
  },
];

export const MONSTER_SKINS: readonly MonsterSkinDef[] = [
  {
    id: 'classic',
    cost: 0,
    accent: '#94a3b8',
    bodyFilter: 'none',
    auraColor: 'transparent',
  },
  {
    id: 'gilded_crypt',
    cost: 55,
    accent: '#fbbf24',
    bodyFilter: 'sepia(0.7) hue-rotate(10deg) saturate(1.55) brightness(1.06)',
    auraColor: 'rgba(251, 191, 36, 0.2)',
  },
  {
    id: 'blood_moon',
    cost: 75,
    accent: '#f43f5e',
    bodyFilter: 'sepia(0.45) hue-rotate(-35deg) saturate(1.65) contrast(1.1)',
    auraColor: 'rgba(244, 63, 94, 0.22)',
  },
  {
    id: 'toxic_neon',
    cost: 90,
    accent: '#4ade80',
    bodyFilter: 'hue-rotate(92deg) saturate(1.65) brightness(1.08)',
    auraColor: 'rgba(74, 222, 128, 0.22)',
  },
];

export const META_PERKS: readonly MetaPerkDef[] = [
  {
    id: 'starter_shards',
    maxLevel: 3,
    costs: [25, 45, 75],
    accent: '#34d399',
  },
  {
    id: 'starter_heart',
    maxLevel: 3,
    costs: [40, 70, 110],
    accent: '#fb7185',
  },
  {
    id: 'starter_shield',
    maxLevel: 3,
    costs: [45, 80, 125],
    accent: '#38bdf8',
  },
  {
    id: 'lucky_loot',
    maxLevel: 3,
    costs: [35, 65, 105],
    accent: '#fde047',
  },
];

export function createDefaultCosmetics(): CosmeticsSaveData {
  return {
    coins: 0,
    ownedPlayerSkins: ['classic'],
    equippedPlayerSkin: 'classic',
    ownedMonsterSkins: ['classic'],
    equippedMonsterSkin: 'classic',
    perkLevels: {
      starter_shards: 0,
      starter_heart: 0,
      starter_shield: 0,
      lucky_loot: 0,
    },
  };
}

const VALID_PLAYER_SKIN_IDS = new Set<string>(PLAYER_SKINS.map((s) => s.id));
const VALID_MONSTER_SKIN_IDS = new Set<string>(MONSTER_SKINS.map((s) => s.id));

function clampPerkLevel(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(3, Math.floor(val)));
}

export function sanitizeCosmetics(raw: unknown): CosmeticsSaveData {
  const base = createDefaultCosmetics();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const coins =
    typeof obj.coins === 'number' && Number.isFinite(obj.coins)
      ? Math.max(0, Math.floor(obj.coins))
      : 0;

  const ownedPlayerSkins: PlayerSkinId[] = ['classic'];
  if (Array.isArray(obj.ownedPlayerSkins)) {
    for (const id of obj.ownedPlayerSkins) {
      if (typeof id === 'string' && VALID_PLAYER_SKIN_IDS.has(id)) {
        const sid = id as PlayerSkinId;
        if (!ownedPlayerSkins.includes(sid)) ownedPlayerSkins.push(sid);
      }
    }
  }
  const eqPlayer =
    typeof obj.equippedPlayerSkin === 'string' &&
    VALID_PLAYER_SKIN_IDS.has(obj.equippedPlayerSkin) &&
    ownedPlayerSkins.includes(obj.equippedPlayerSkin as PlayerSkinId)
      ? (obj.equippedPlayerSkin as PlayerSkinId)
      : 'classic';

  const ownedMonsterSkins: MonsterSkinId[] = ['classic'];
  if (Array.isArray(obj.ownedMonsterSkins)) {
    for (const id of obj.ownedMonsterSkins) {
      if (typeof id === 'string' && VALID_MONSTER_SKIN_IDS.has(id)) {
        const sid = id as MonsterSkinId;
        if (!ownedMonsterSkins.includes(sid)) ownedMonsterSkins.push(sid);
      }
    }
  }
  const eqMonster =
    typeof obj.equippedMonsterSkin === 'string' &&
    VALID_MONSTER_SKIN_IDS.has(obj.equippedMonsterSkin) &&
    ownedMonsterSkins.includes(obj.equippedMonsterSkin as MonsterSkinId)
      ? (obj.equippedMonsterSkin as MonsterSkinId)
      : 'classic';

  const rawPerks =
    obj.perkLevels && typeof obj.perkLevels === 'object'
      ? (obj.perkLevels as Record<string, unknown>)
      : {};

  return {
    coins,
    ownedPlayerSkins,
    equippedPlayerSkin: eqPlayer,
    ownedMonsterSkins,
    equippedMonsterSkin: eqMonster,
    perkLevels: {
      starter_shards: clampPerkLevel(rawPerks.starter_shards),
      starter_heart: clampPerkLevel(rawPerks.starter_heart),
      starter_shield: clampPerkLevel(rawPerks.starter_shield),
      lucky_loot: clampPerkLevel(rawPerks.lucky_loot),
    },
  };
}

export function loadCosmetics(): CosmeticsSaveData {
  try {
    if (typeof localStorage === 'undefined') return createDefaultCosmetics();
    const raw = localStorage.getItem(COSMETICS_STORAGE_KEY);
    if (!raw) return createDefaultCosmetics();
    return sanitizeCosmetics(JSON.parse(raw));
  } catch {
    return createDefaultCosmetics();
  }
}

type CosmeticsListener = (data: CosmeticsSaveData) => void;
const cosmeticsListeners: CosmeticsListener[] = [];

export function subscribeCosmeticsSave(listener: CosmeticsListener): () => void {
  cosmeticsListeners.push(listener);
  return () => {
    const idx = cosmeticsListeners.indexOf(listener);
    if (idx !== -1) cosmeticsListeners.splice(idx, 1);
  };
}

export function hydrateCosmeticsFromSave(data: CosmeticsSaveData): CosmeticsSaveData {
  const safe = sanitizeCosmetics(data);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(COSMETICS_STORAGE_KEY, JSON.stringify(safe));
    }
  } catch {
    // Ignore storage quota / sandbox failures
  }
  return safe;
}

export function saveCosmetics(data: CosmeticsSaveData): CosmeticsSaveData {
  const safe = sanitizeCosmetics(data);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(COSMETICS_STORAGE_KEY, JSON.stringify(safe));
    }
  } catch {
    // Ignore storage quota / sandbox failures
  }
  for (let i = 0; i < cosmeticsListeners.length; i++) {
    cosmeticsListeners[i](safe);
  }
  return safe;
}

export function getPlayerSkinDef(id: PlayerSkinId): PlayerSkinDef {
  return PLAYER_SKINS.find((s) => s.id === id) ?? PLAYER_SKINS[0];
}

export function getMonsterSkinDef(id: MonsterSkinId): MonsterSkinDef {
  return MONSTER_SKINS.find((s) => s.id === id) ?? MONSTER_SKINS[0];
}

export function getMetaPerkNextCost(id: MetaPerkId, currentLevel: number): number | null {
  const def = META_PERKS.find((p) => p.id === id);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.costs[Math.max(0, Math.floor(currentLevel))] ?? null;
}

export function getCoinMultiplier(data: CosmeticsSaveData): number {
  return 1 + 0.15 * clampPerkLevel(data.perkLevels.lucky_loot);
}

export function awardMetaCoins(baseAmount: number): CosmeticsSaveData {
  const cur = loadCosmetics();
  if (!Number.isFinite(baseAmount) || baseAmount <= 0) return cur;
  const gained = Math.max(1, Math.round(baseAmount * getCoinMultiplier(cur)));
  return saveCosmetics({ ...cur, coins: cur.coins + gained });
}

export function buyOrEquipPlayerSkin(id: PlayerSkinId): { ok: boolean; data: CosmeticsSaveData } {
  const cur = loadCosmetics();
  const def = getPlayerSkinDef(id);
  if (cur.ownedPlayerSkins.includes(id)) {
    return { ok: true, data: saveCosmetics({ ...cur, equippedPlayerSkin: id }) };
  }
  if (cur.coins < def.cost) return { ok: false, data: cur };
  return {
    ok: true,
    data: saveCosmetics({
      ...cur,
      coins: cur.coins - def.cost,
      ownedPlayerSkins: [...cur.ownedPlayerSkins, id],
      equippedPlayerSkin: id,
    }),
  };
}

export function buyOrEquipMonsterSkin(id: MonsterSkinId): { ok: boolean; data: CosmeticsSaveData } {
  const cur = loadCosmetics();
  const def = getMonsterSkinDef(id);
  if (cur.ownedMonsterSkins.includes(id)) {
    return { ok: true, data: saveCosmetics({ ...cur, equippedMonsterSkin: id }) };
  }
  if (cur.coins < def.cost) return { ok: false, data: cur };
  return {
    ok: true,
    data: saveCosmetics({
      ...cur,
      coins: cur.coins - def.cost,
      ownedMonsterSkins: [...cur.ownedMonsterSkins, id],
      equippedMonsterSkin: id,
    }),
  };
}

export function buyMetaPerk(id: MetaPerkId): { ok: boolean; data: CosmeticsSaveData } {
  const cur = loadCosmetics();
  const lvl = clampPerkLevel(cur.perkLevels[id]);
  const cost = getMetaPerkNextCost(id, lvl);
  if (cost === null || cur.coins < cost) return { ok: false, data: cur };
  return {
    ok: true,
    data: saveCosmetics({
      ...cur,
      coins: cur.coins - cost,
      perkLevels: {
        ...cur.perkLevels,
        [id]: lvl + 1,
      },
    }),
  };
}
