import { PlayerStats, UpgradeDefinition, UpgradeId } from './types';

export const UPGRADE_CATALOG: Record<UpgradeId, UpgradeDefinition> = {
  multishot: {
    id: 'multishot',
    name: 'Disparo Múltiple',
    shortLabel: 'Multi',
    description: 'Divide tu cañón en ráfagas simultáneas en abanico.',
    effectText: '+1 proyectil por disparo · -10% daño por bala',
    accent: '#38bdf8',
  },
  ricochet: {
    id: 'ricochet',
    name: 'Balas Rebotantes',
    shortLabel: 'Rebote',
    description: 'Los proyectiles rebotan con precisión contra muros y pilares.',
    effectText: '+2 rebotes en muros y pilares',
    accent: '#2dd4bf',
  },
  piercing: {
    id: 'piercing',
    name: 'Munición Perforante',
    shortLabel: 'Perforar',
    description: 'Atraviesa enemigos en línea reduciendo ligeramente el daño sucesivo.',
    effectText: '+1 perforación · -25% daño tras cada impacto',
    accent: '#a855f7',
  },
  homing: {
    id: 'homing',
    name: 'Balas Teledirigidas',
    shortLabel: 'Homing',
    description: 'Guía magnética que curva tus balas hacia el objetivo más cercano.',
    effectText: 'Seguimiento automático acumulable',
    accent: '#f472b6',
  },
  heavy: {
    id: 'heavy',
    name: 'Calibre Pesado',
    shortLabel: 'Pesado',
    description: 'Núcleos de plasma de gran tamaño y alto impacto cinético.',
    effectText: '+40% daño · +30% tamaño · -15% cadencia',
    accent: '#ff7a18',
  },
  overclock: {
    id: 'overclock',
    name: 'Overclock',
    shortLabel: 'Overclock',
    description: 'Acelera el núcleo motriz y los actuadores de disparo.',
    effectText: '+35% cadencia de fuego · +20% velocidad',
    accent: '#facc15',
  },
  vitality: {
    id: 'vitality',
    name: 'Contenedor Extra',
    shortLabel: 'Vitalidad',
    description: 'Refuerza el blindaje cuántico y restaura integridad celular.',
    effectText: '+1 corazón máximo · Cura 1 corazón completo',
    accent: '#ff2a5f',
  },
};

export const ALL_UPGRADE_IDS: UpgradeId[] = [
  'multishot',
  'ricochet',
  'piercing',
  'homing',
  'heavy',
  'overclock',
  'vitality',
];

export function createBasePlayerStats(): PlayerStats {
  return {
    maxHp: 6, // 3 full hearts (6 half-hearts)
    hp: 6,
    moveSpeed: 295,
    fireRate: 5.2,
    projectileSpeed: 640,
    projectileDamage: 16,
    projectileCount: 1,
    projectileRadius: 5.5,
    ricochetBounces: 0,
    pierceCount: 0,
    homingStrength: 0,
  };
}

export function applyUpgradeToStats(stats: PlayerStats, id: UpgradeId): PlayerStats {
  const next: PlayerStats = { ...stats };

  switch (id) {
    case 'multishot':
      next.projectileCount = Math.min(7, next.projectileCount + 1);
      next.projectileDamage = Math.max(5, Number((next.projectileDamage * 0.9).toFixed(2)));
      break;
    case 'ricochet':
      next.ricochetBounces = Math.min(8, next.ricochetBounces + 2);
      break;
    case 'piercing':
      next.pierceCount = Math.min(6, next.pierceCount + 1);
      break;
    case 'homing':
      next.homingStrength = Math.min(12, next.homingStrength + 3.4);
      break;
    case 'heavy':
      next.projectileDamage = Number((next.projectileDamage * 1.4).toFixed(2));
      next.projectileRadius = Math.min(14, Number((next.projectileRadius * 1.3).toFixed(2)));
      next.fireRate = Math.max(1.5, Number((next.fireRate * 0.85).toFixed(2)));
      break;
    case 'overclock':
      next.fireRate = Math.min(16, Number((next.fireRate * 1.35).toFixed(2)));
      next.moveSpeed = Math.min(520, Math.round(next.moveSpeed * 1.2));
      break;
    case 'vitality':
      next.maxHp = Math.min(16, next.maxHp + 2);
      next.hp = Math.min(next.maxHp, next.hp + 2);
      break;
  }

  return next;
}

export function rollUpgradeChoices(
  count: number,
  rng: () => number = Math.random
): UpgradeDefinition[] {
  const pool = [...ALL_UPGRADE_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((id) => UPGRADE_CATALOG[id]);
}
