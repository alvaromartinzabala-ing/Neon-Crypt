import { WeaponDefinition, WeaponId, WeaponInstance } from './types';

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
  },
  scatter_blaster: {
    id: 'scatter_blaster',
    name: 'Scatter Blaster',
    shortRole: '6 perdigones · Aturde y empuja',
    maxAmmo: 24,
    magSize: 6,
    reloadTime: 1.25,
    cooldown: 0.56,
    damage: 11,
    accent: '#fb923c',
  },
  railgun: {
    id: 'railgun',
    name: 'Railgun',
    shortRole: 'Carga breve · Láser perforante',
    maxAmmo: 14,
    magSize: 4,
    reloadTime: 1.45,
    cooldown: 1.1,
    damage: 62,
    chargeTime: 0.22,
    accent: '#22d3ee',
  },
  plasma_smg: {
    id: 'plasma_smg',
    name: 'Plasma SMG',
    shortRole: 'Ráfaga rápida · Dispersión progresiva',
    maxAmmo: 128,
    magSize: 32,
    reloadTime: 1.2,
    cooldown: 0.085,
    damage: 9,
    accent: '#34d399',
  },
  plasma_launcher: {
    id: 'plasma_launcher',
    name: 'Plasma Launcher',
    shortRole: 'Cohete de impacto · Área',
    maxAmmo: 12,
    magSize: 4,
    reloadTime: 1.5,
    cooldown: 0.72,
    damage: 46,
    accent: '#e879f9',
  },
  ricochet_disc: {
    id: 'ricochet_disc',
    name: 'Ricochet Disc',
    shortRole: 'Disco · Hasta 3 rebotes',
    maxAmmo: 24,
    magSize: 6,
    reloadTime: 1.15,
    cooldown: 0.42,
    damage: 28,
    accent: '#2dd4bf',
  },
  arc_cannon: {
    id: 'arc_cannon',
    name: 'Arc Cannon',
    shortRole: 'Arco eléctrico encadenado',
    maxAmmo: 20,
    magSize: 5,
    reloadTime: 1.35,
    cooldown: 0.52,
    damage: 30,
    accent: '#facc15',
  },
  sonic_wave: {
    id: 'sonic_wave',
    name: 'Sonic Resonator',
    shortRole: 'Onda sónica · Empuje y perforación',
    maxAmmo: 18,
    magSize: 6,
    reloadTime: 1.3,
    cooldown: 0.48,
    damage: 24,
    accent: '#818cf8',
  },
};

export const SPECIAL_WEAPON_IDS: WeaponId[] = [
  'scatter_blaster',
  'railgun',
  'plasma_smg',
  'plasma_launcher',
  'ricochet_disc',
  'arc_cannon',
  'sonic_wave',
];

export function createWeaponInstance(id: WeaponId): WeaponInstance {
  const def = WEAPON_CATALOG[id];
  return {
    id,
    ammo: def.maxAmmo,
    maxAmmo: def.maxAmmo,
    magAmmo: def.magSize,
    magSize: def.magSize,
    empoweredShots: 0,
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
    const def = WEAPON_CATALOG[newId];
    next[existingIdx].ammo = def.maxAmmo;
    next[existingIdx].magAmmo = def.magSize;
    return { weapons: next, activeIndex: existingIdx };
  }

  const fresh = createWeaponInstance(newId);
  if (next.length < 2) {
    next.push(fresh);
    return { weapons: next, activeIndex: 1 };
  }

  next[1] = fresh;
  return { weapons: next, activeIndex: 1 };
}

export function refillSpecialWeaponsAmmo(weapons: WeaponInstance[], ratio = 0.4): boolean {
  let refilled = false;
  for (let i = 0; i < weapons.length; i++) {
    const w = weapons[i];
    if (w.maxAmmo === null || w.ammo === null) continue;
    if (w.ammo < w.maxAmmo) {
      const gain = Math.max(4, Math.ceil(w.maxAmmo * ratio));
      w.ammo = Math.min(w.maxAmmo, w.ammo + gain);
      if (w.magAmmo === 0) {
        w.magAmmo = Math.min(w.magSize, w.ammo);
      }
      refilled = true;
    }
  }
  return refilled;
}

export function cycleWeaponIndex(
  currentIndex: number,
  weaponCount: number,
  delta: number
): number {
  if (weaponCount <= 1) return 0;
  return (currentIndex + delta + weaponCount) % weaponCount;
}
