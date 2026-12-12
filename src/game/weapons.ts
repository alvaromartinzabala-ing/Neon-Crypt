import { WeaponDefinition, WeaponId, WeaponInstance } from './types';

export const WEAPON_CATALOG: Record<WeaponId, WeaponDefinition> = {
  pulse: {
    id: 'pulse',
    name: 'Pulse Carbine',
    shortRole: 'Infinita · Cadencia estable',
    maxAmmo: null,
    cooldown: 0.19,
    damage: 16,
    accent: '#38bdf8',
  },
  railgun: {
    id: 'railgun',
    name: 'Railgun',
    shortRole: 'Láser perforante · 1.1s',
    maxAmmo: 14,
    cooldown: 1.1,
    damage: 58,
    accent: '#22d3ee',
  },
  plasma_launcher: {
    id: 'plasma_launcher',
    name: 'Plasma Launcher',
    shortRole: 'Onda expansiva en área',
    maxAmmo: 12,
    cooldown: 0.72,
    damage: 44,
    accent: '#e879f9',
  },
  scatter_blaster: {
    id: 'scatter_blaster',
    name: 'Scatter Blaster',
    shortRole: '6 perdigones · Alto retroceso',
    maxAmmo: 18,
    cooldown: 0.56,
    damage: 11,
    accent: '#fb923c',
  },
};

export const SPECIAL_WEAPON_IDS: WeaponId[] = [
  'railgun',
  'plasma_launcher',
  'scatter_blaster',
];

export function createWeaponInstance(id: WeaponId): WeaponInstance {
  const def = WEAPON_CATALOG[id];
  return {
    id,
    ammo: def.maxAmmo,
    maxAmmo: def.maxAmmo,
  };
}

export function rollSpecialWeaponId(
  excludeId?: WeaponId,
  rng: () => number = Math.random
): WeaponId {
  const pool = SPECIAL_WEAPON_IDS.filter((id) => id !== excludeId);
  return pool[Math.floor(rng() * pool.length)] ?? 'railgun';
}

export function equipOrReplaceSpecialWeapon(
  weapons: WeaponInstance[],
  newId: WeaponId
): { weapons: WeaponInstance[]; activeIndex: number } {
  const next = weapons.map((w) => ({ ...w }));
  const existingIdx = next.findIndex((w) => w.id === newId);
  if (existingIdx !== -1) {
    // Already carried -> refill ammo completely & equip it
    next[existingIdx].ammo = WEAPON_CATALOG[newId].maxAmmo;
    return { weapons: next, activeIndex: existingIdx };
  }

  const fresh = createWeaponInstance(newId);
  if (next.length < 2) {
    next.push(fresh);
    return { weapons: next, activeIndex: 1 };
  }

  // Replace slot 2 (index 1) while preserving starter weapon in slot 1
  next[1] = fresh;
  return { weapons: next, activeIndex: 1 };
}

export function cycleWeaponIndex(
  currentIndex: number,
  weaponCount: number,
  delta: number
): number {
  if (weaponCount <= 1) return 0;
  return (currentIndex + delta + weaponCount) % weaponCount;
}
