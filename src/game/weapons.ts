import { WeaponDefinition, WeaponId, WeaponInstance } from './types';

export const MAX_WEAPON_LEVEL = 4;

export const LOOTABLE_WEAPON_IDS: readonly WeaponId[] = [
  'smg',
  'shotgun',
  'rail',
  'plasma_blaster',
];

export const WEAPON_CATALOG: Record<WeaponId, WeaponDefinition> = {
  pulse: {
    id: 'pulse',
    name: 'Pulse Carbine',
    shortRole: 'Infinita · Cadencia estable',
    maxAmmo: null,
    magSize: 14,
    reloadTime: 1.0,
    cooldown: 0.19,
    damage: 16,
    accent: '#38bdf8',
    pellets: 1,
    spread: 0.02,
    projectileSpeed: 640,
    projectileRadius: 5,
    pierceBonus: 0,
    explosiveRadius: 0,
    bulletColor: '#38bdf8',
    rarity: 'common',
  },
  smg: {
    id: 'smg',
    name: 'Viper SMG',
    shortRole: 'Ráfaga veloz · Cargador amplio',
    maxAmmo: null,
    magSize: 32,
    reloadTime: 1.15,
    cooldown: 0.088,
    damage: 9,
    accent: '#34d399',
    pellets: 1,
    spread: 0.16,
    projectileSpeed: 720,
    projectileRadius: 4,
    pierceBonus: 0,
    explosiveRadius: 0,
    bulletColor: '#34d399',
    rarity: 'common',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Crypt Scatter',
    shortRole: 'Perdigones · Alto impacto cercano',
    maxAmmo: null,
    magSize: 6,
    reloadTime: 1.25,
    cooldown: 0.56,
    damage: 10,
    accent: '#fb923c',
    pellets: 5,
    spread: 0.44,
    projectileSpeed: 560,
    projectileRadius: 4.5,
    pierceBonus: 0,
    explosiveRadius: 0,
    bulletColor: '#fbbf24',
    rarity: 'rare',
  },
  rail: {
    id: 'rail',
    name: 'Void Railgun',
    shortRole: 'Perforante · Velocidad extrema',
    maxAmmo: null,
    magSize: 5,
    reloadTime: 1.35,
    cooldown: 0.66,
    damage: 42,
    accent: '#e879f9',
    pellets: 1,
    spread: 0.01,
    projectileSpeed: 1040,
    projectileRadius: 6,
    pierceBonus: 3,
    explosiveRadius: 0,
    bulletColor: '#e879f9',
    rarity: 'epic',
  },
  plasma_blaster: {
    id: 'plasma_blaster',
    name: 'Inferno Cannon',
    shortRole: 'Explosiva · Onda ígnea de área',
    maxAmmo: null,
    magSize: 6,
    reloadTime: 1.4,
    cooldown: 0.72,
    damage: 34,
    accent: '#ef4444',
    pellets: 1,
    spread: 0.03,
    projectileSpeed: 470,
    projectileRadius: 7.5,
    pierceBonus: 0,
    explosiveRadius: 96,
    bulletColor: '#ff9914',
    rarity: 'epic',
  },
};

export function getWeaponUpgradeCost(level: number): number | null {
  const safe = Math.max(1, Math.floor(level));
  if (safe >= MAX_WEAPON_LEVEL) return null;
  if (safe === 1) return 12;
  if (safe === 2) return 20;
  return 30;
}

export interface ScaledWeaponStats {
  damage: number;
  cooldown: number;
  magSize: number;
  pellets: number;
  spread: number;
  pierceBonus: number;
  explosiveRadius: number;
  projectileRadius: number;
  projectileSpeed: number;
}

export function getWeaponScaledStats(def: WeaponDefinition, level: number): ScaledWeaponStats {
  const lv = Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.floor(level)));
  const bonus = lv - 1;
  return {
    damage: Math.round(def.damage * (1 + bonus * 0.22)),
    cooldown: def.cooldown / (1 + bonus * 0.1),
    magSize: Math.round(def.magSize * (1 + bonus * 0.2)),
    pellets: def.id === 'shotgun' && lv >= 3 ? def.pellets + 1 + (lv >= 4 ? 1 : 0) : def.pellets,
    spread: def.id === 'smg' ? Math.max(0.06, def.spread - bonus * 0.028) : def.spread,
    pierceBonus: def.id === 'rail' ? def.pierceBonus + bonus : def.pierceBonus,
    explosiveRadius: def.explosiveRadius > 0 ? def.explosiveRadius + bonus * 16 : 0,
    projectileRadius: def.projectileRadius + (lv >= 4 ? 1 : 0),
    projectileSpeed: def.projectileSpeed * (1 + bonus * 0.06),
  };
}

export function createWeaponInstance(id: WeaponId = 'pulse', level = 1): WeaponInstance {
  const def = WEAPON_CATALOG[id];
  const scaled = getWeaponScaledStats(def, level);
  return {
    id,
    ammo: def.maxAmmo,
    maxAmmo: def.maxAmmo,
    magAmmo: scaled.magSize,
    magSize: scaled.magSize,
    empoweredShots: 0,
    level: Math.max(1, Math.min(MAX_WEAPON_LEVEL, Math.floor(level))),
  };
}

export function rollLootableWeaponId(
  ownedIds: readonly WeaponId[],
  rng: () => number = Math.random
): WeaponId | null {
  const pool = LOOTABLE_WEAPON_IDS.filter((id) => !ownedIds.includes(id));
  if (pool.length === 0) return null;
  const idx = Math.floor(rng() * pool.length);
  return pool[Math.max(0, Math.min(pool.length - 1, idx))] ?? pool[0];
}
