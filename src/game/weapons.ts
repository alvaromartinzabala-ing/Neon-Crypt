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
};

export function createWeaponInstance(id: WeaponId = 'pulse'): WeaponInstance {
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
