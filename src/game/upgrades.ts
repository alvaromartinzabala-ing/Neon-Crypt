import { FloorNumber, PlayerStats, SynergyId, UpgradeDefinition, UpgradeId } from './types';

export interface SynergyDefinition {
  id: SynergyId;
  requires: readonly [UpgradeId, UpgradeId];
  accent: string;
  secondaryAccent: string;
}

export const SYNERGY_CATALOG: Record<SynergyId, SynergyDefinition> = {
  prism_beam_synergy: {
    id: 'prism_beam_synergy',
    requires: ['piercing', 'ricochet'],
    accent: '#67e8f9',
    secondaryAccent: '#e879f9',
  },
  plasma_cannon_synergy: {
    id: 'plasma_cannon_synergy',
    requires: ['multishot', 'heavy'],
    accent: '#fb923c',
    secondaryAccent: '#facc15',
  },
  storm_bounce_synergy: {
    id: 'storm_bounce_synergy',
    requires: ['ricochet', 'chain_lightning'],
    accent: '#38bdf8',
    secondaryAccent: '#fef08a',
  },
  cluster_nova_synergy: {
    id: 'cluster_nova_synergy',
    requires: ['multishot', 'explosive_rounds'],
    accent: '#f43f5e',
    secondaryAccent: '#fbbf24',
  },
};

export const SYNERGY_IDS: SynergyId[] = [
  'prism_beam_synergy',
  'plasma_cannon_synergy',
  'storm_bounce_synergy',
  'cluster_nova_synergy',
];

export function getActiveSynergies(stacks: ReadonlyMap<UpgradeId, number>): SynergyId[] {
  const active: SynergyId[] = [];
  for (let i = 0; i < SYNERGY_IDS.length; i++) {
    const id = SYNERGY_IDS[i];
    const [a, b] = SYNERGY_CATALOG[id].requires;
    if ((stacks.get(a) ?? 0) > 0 && (stacks.get(b) ?? 0) > 0) {
      active.push(id);
    }
  }
  return active;
}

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
  explosive_rounds: {
    id: 'explosive_rounds',
    name: 'Munición Explosiva',
    shortLabel: 'Explosiva',
    description: 'Los impactos detonan una onda de energía que daña a enemigos cercanos.',
    effectText: 'Splash de área al impactar (sin daño propio)',
    accent: '#f97316',
    minFloor: 3,
  },
  chain_lightning: {
    id: 'chain_lightning',
    name: 'Arco Voltaico',
    shortLabel: 'Voltaico',
    description: 'Cada impacto libera una descarga que salta a enemigos cercanos.',
    effectText: 'Salta a 1–2 enemigos cercanos con daño parcial',
    accent: '#22d3ee',
    minFloor: 3,
  },
  cryo_rounds: {
    id: 'cryo_rounds',
    name: 'Balas Criogénicas',
    shortLabel: 'Criogénica',
    description: 'Proyectiles helados que ralentizan brevemente a enemigos comunes.',
    effectText: 'Ralentiza enemigos comunes al impactar',
    accent: '#7dd3fc',
    minFloor: 3,
  },
  shield_siphon: {
    id: 'shield_siphon',
    name: 'Sifón de Escudo',
    shortLabel: 'Sifón',
    description: 'Absorbe energía residual de los enemigos derrotados para restaurar escudo.',
    effectText: 'Cada 5 bajas restaura +1 punto de escudo',
    accent: '#34d399',
    minFloor: 3,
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
  'explosive_rounds',
  'chain_lightning',
  'cryo_rounds',
  'shield_siphon',
];

export function getAvailableUpgradeIds(floorNumber: FloorNumber = 1): UpgradeId[] {
  return ALL_UPGRADE_IDS.filter((id) => (UPGRADE_CATALOG[id].minFloor ?? 1) <= floorNumber);
}

export const MAX_PLAYER_HP = 20; // 10 full hearts (20 half-hearts)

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

export function applyUpgradeToStats(
  stats: PlayerStats,
  id: UpgradeId,
  previousStacks = 0,
  floorNumber: FloorNumber = 1
): PlayerStats {
  const next: PlayerStats = { ...stats };
  const scale = floorNumber === 1 || previousStacks <= 0 ? 1 : Math.pow(0.5, previousStacks);

  switch (id) {
    case 'multishot':
      if (scale === 1) {
        next.projectileCount = Math.min(7, next.projectileCount + 1);
      } else {
        const total = (next.extraProjectileChance ?? 0) + scale;
        const whole = Math.floor(total);
        next.projectileCount = Math.min(7, next.projectileCount + whole);
        next.extraProjectileChance = Number((total - whole).toFixed(4));
      }
      next.projectileDamage = Math.max(
        5,
        Number((next.projectileDamage * (1 - 0.1 * scale)).toFixed(2))
      );
      break;
    case 'ricochet': {
      const gain = 2 * scale;
      const whole = Math.floor(gain);
      const total = (next.extraRicochetChance ?? 0) + (gain - whole);
      const carry = Math.floor(total);
      next.ricochetBounces = Math.min(8, next.ricochetBounces + whole + carry);
      next.extraRicochetChance = Number((total - carry).toFixed(4));
      break;
    }
    case 'piercing':
      if (scale === 1) {
        next.pierceCount = Math.min(6, next.pierceCount + 1);
      } else {
        const total = (next.extraPierceChance ?? 0) + scale;
        const whole = Math.floor(total);
        next.pierceCount = Math.min(6, next.pierceCount + whole);
        next.extraPierceChance = Number((total - whole).toFixed(4));
      }
      break;
    case 'homing':
      next.homingStrength = Math.min(12, Number((next.homingStrength + 3.4 * scale).toFixed(2)));
      break;
    case 'heavy':
      next.projectileDamage = Number((next.projectileDamage * (1 + 0.4 * scale)).toFixed(2));
      next.projectileRadius = Math.min(
        14,
        Number((next.projectileRadius * (1 + 0.3 * scale)).toFixed(2))
      );
      next.fireRate = Math.max(1.5, Number((next.fireRate * (1 - 0.15 * scale)).toFixed(2)));
      break;
    case 'overclock':
      next.fireRate = Math.min(16, Number((next.fireRate * (1 + 0.35 * scale)).toFixed(2)));
      next.moveSpeed = Math.min(520, Math.round(next.moveSpeed * (1 + 0.2 * scale)));
      break;
    case 'vitality': {
      const maxGain = scale >= 1 ? 2 : 1;
      const healGain = Math.max(1, Math.round(2 * scale));
      next.maxHp = Math.min(MAX_PLAYER_HP, next.maxHp + maxGain);
      next.hp = Math.min(next.maxHp, next.hp + healGain);
      break;
    }
    case 'explosive_rounds':
      next.explosiveLevel = Math.min(4, (next.explosiveLevel ?? 0) + 1);
      break;
    case 'chain_lightning':
      next.chainLightningLevel = Math.min(4, (next.chainLightningLevel ?? 0) + 1);
      break;
    case 'cryo_rounds':
      next.cryoLevel = Math.min(4, (next.cryoLevel ?? 0) + 1);
      break;
    case 'shield_siphon':
      next.shieldSiphonLevel = Math.min(3, (next.shieldSiphonLevel ?? 0) + 1);
      break;
  }

  return next;
}

export function rollUpgradeChoices(
  count: number,
  rng: () => number = Math.random,
  floorNumber: FloorNumber = 1
): UpgradeDefinition[] {
  const pool = [...getAvailableUpgradeIds(floorNumber)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((id) => UPGRADE_CATALOG[id]);
}
