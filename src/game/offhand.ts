import { FloorNumber, OffhandRelicDefinition, OffhandRelicId } from './types';

export const OFFHAND_RELIC_IDS: readonly OffhandRelicId[] = [
  'healing_potion',
  'aegis_core',
  'immortality_totem',
  'emp_pulse',
];

export const OFFHAND_RELIC_CATALOG: Record<OffhandRelicId, OffhandRelicDefinition> = {
  healing_potion: {
    id: 'healing_potion',
    mode: 'active',
    accent: '#fb7185',
    glowColor: '#fda4af',
    baseCost: 14,
    weight: 0.34,
  },
  aegis_core: {
    id: 'aegis_core',
    mode: 'active',
    accent: '#38bdf8',
    glowColor: '#bae6fd',
    baseCost: 18,
    weight: 0.28,
  },
  emp_pulse: {
    id: 'emp_pulse',
    mode: 'active',
    accent: '#a855f7',
    glowColor: '#e879f9',
    baseCost: 22,
    weight: 0.24,
  },
  immortality_totem: {
    id: 'immortality_totem',
    mode: 'passive_auto',
    accent: '#fbbf24',
    glowColor: '#fef08a',
    baseCost: 34,
    weight: 0.14,
  },
};

export const HEALING_POTION_AMOUNT = 3;
export const AEGIS_BARRIER_DURATION = 2.5;
export const TOTEM_INVULN_DURATION = 2.2;
export const TOTEM_CLEAR_RADIUS = 320;
export const EMP_STUN_DURATION = 2.0;

export function getOffhandRelicCost(id: OffhandRelicId, floorNumber: FloorNumber = 1): number {
  const base = OFFHAND_RELIC_CATALOG[id].baseCost;
  if (floorNumber === 2) return Math.round(base * 1.3);
  if (floorNumber === 3) return Math.round(base * 1.65);
  if (floorNumber === 4) return Math.round(base * 1.95);
  if (floorNumber === 5) return Math.round(base * 2.25);
  return base;
}

export function rollOffhandRelicId(
  excludeId?: OffhandRelicId,
  rng: () => number = Math.random,
  floorNumber: FloorNumber = 1
): OffhandRelicId {
  const candidates = OFFHAND_RELIC_IDS.filter((id) => id !== excludeId);
  const pool = candidates.length > 0 ? candidates : OFFHAND_RELIC_IDS;

  const weighted = pool.map((id) => {
    let w = OFFHAND_RELIC_CATALOG[id].weight;
    if (id === 'immortality_totem' && floorNumber === 1) w *= 0.65;
    if (id === 'immortality_totem' && floorNumber >= 3) w *= 1.25;
    return { id, weight: w };
  });

  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  let pick = Math.max(0, Math.min(0.999999, rng())) * total;
  for (let i = 0; i < weighted.length; i++) {
    pick -= weighted[i].weight;
    if (pick <= 0) return weighted[i].id;
  }
  return weighted[weighted.length - 1]?.id ?? 'healing_potion';
}

export function getOffhandReviveHp(maxHp: number): number {
  return Math.max(2, Math.min(maxHp, Math.round(maxHp * 0.5)));
}
