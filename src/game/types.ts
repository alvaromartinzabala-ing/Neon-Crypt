import { GameSettings, PlayerRecords } from './settings';
export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'gameover'
  | 'victory';

export type Direction = 'north' | 'south' | 'east' | 'west';

export type FloorNumber = 1 | 2 | 3 | 4 | 5;
export type FloorTheme = 'crypt' | 'reactor' | 'void' | 'foundry' | 'cryo';

export type RoomType = 'start' | 'combat' | 'treasure' | 'shop' | 'challenge' | 'boss';

export type EnemyKind =
  | 'rusher'
  | 'sniper'
  | 'shotgunner'
  | 'orbiter'
  | 'shieldbearer'
  | 'predictor'
  | 'hex_caster'
  | 'chispa'
  | 'artillero'
  | 'blindado'
  | 'sombra'
  | 'devorador'
  | 'eco'
  | 'forjador'
  | 'piroclasto'
  | 'brasa'
  | 'prisma'
  | 'glaciar'
  | 'serafin'
  | 'boss';

export type BossId = 'warden' | 'ibera_lord' | 'nameless' | 'crucible' | 'cryo_seraph';

export type EliteModifier = 'swift' | 'armored' | 'explosive';

export interface FloorExitPortal {
  x: number;
  y: number;
  radius: number;
  targetFloor: FloorNumber;
  active: boolean;
  spawnDelay: number;
  pulse: number;
}

export type CombatZoneKind =
  | 'electric_trail'
  | 'mortar_strike'
  | 'water_wave'
  | 'void_shrink'
  | 'explosive_elite'
  | 'boss_portal_rift'
  | 'vortex_pull'
  | 'magma_pool'
  | 'seismic_ring'
  | 'magma_lane'
  | 'ember_nova'
  | 'frost_zone'
  | 'prism_beam'
  | 'star_fall';

export interface CombatZoneEffect {
  id: string;
  kind: CombatZoneKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  radius: number;
  vx?: number;
  vy?: number;
  gapCenters?: number[];
  gapWidth?: number;
  orientation?: 'horizontal' | 'vertical';
  timer: number;
  maxTimer: number;
  armDelay: number;
  damage: number;
  color: string;
  hitPlayerCooldown: number;
  triggered?: boolean;
}

export interface BossClone {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  angle: number;
  attackCooldown: number;
  life: number;
  hitFlash: number;
}

export type UpgradeId =
  | 'multishot'
  | 'ricochet'
  | 'piercing'
  | 'homing'
  | 'heavy'
  | 'overclock'
  | 'vitality'
  | 'explosive_rounds'
  | 'chain_lightning'
  | 'cryo_rounds'
  | 'shield_siphon';

export type SynergyId =
  | 'prism_beam_synergy'
  | 'plasma_cannon_synergy'
  | 'storm_bounce_synergy'
  | 'cluster_nova_synergy';

export type WeaponId = 'pulse' | 'smg' | 'shotgun' | 'rail' | 'plasma_blaster';

export type OffhandRelicId =
  | 'healing_potion'
  | 'aegis_core'
  | 'immortality_totem'
  | 'emp_pulse';

export type OffhandRelicMode = 'active' | 'passive_auto';

export interface OffhandRelicDefinition {
  id: OffhandRelicId;
  mode: OffhandRelicMode;
  accent: string;
  glowColor: string;
  baseCost: number;
  weight: number;
}

export type WeaponRarity = 'common' | 'rare' | 'epic';

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  shortRole: string;
  maxAmmo: number | null; // null = infinite reserve
  magSize: number;
  reloadTime: number;
  cooldown: number; // base seconds between shots (pulse uses player fireRate)
  damage: number;
  chargeTime?: number;
  accent: string;
  pellets: number;
  spread: number;
  projectileSpeed: number;
  projectileRadius: number;
  pierceBonus: number;
  explosiveRadius: number;
  bulletColor: string;
  rarity: WeaponRarity;
}

export interface WeaponInstance {
  id: WeaponId;
  ammo: number | null;
  maxAmmo: number | null;
  magAmmo: number;
  magSize: number;
  empoweredShots: number;
  level: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ObstacleKind =
  | 'pillar'
  | 'crate'
  | 'urn'
  | 'barrel'
  | 'low_cover'
  | 'bookshelf'
  | 'table'
  | 'bench'
  | 'brazier'
  | 'chest';

export interface Obstacle {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  destructible: boolean;
  hp: number;
  maxHp: number;
  hitFlash: number;
}

export type PedestalKind =
  | 'upgrade_choice'
  | 'relic_free'
  | 'weapon_drop'
  | 'shop_heal'
  | 'shop_shield'
  | 'shop_upgrade'
  | 'shop_relic'
  | 'shop_reroll';

export interface Pedestal {
  id: string;
  kind: PedestalKind;
  x: number;
  y: number;
  radius: number;
  collected: boolean;
  label: string;
  sublabel?: string;
  cost: number; // 0 = free
  upgradeId?: UpgradeId;
  relicId?: OffhandRelicId;
  weaponId?: WeaponId;
  pulse: number;
  chargeProgress: number; // 0..1 stand-to-buy progress for shop pedestals
}

export type PickupKind = 'shard' | 'half_heart' | 'relic';

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  relicId?: OffhandRelicId;
  magnetized: boolean;
  age: number;
}

export interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
  points?: Vec2[];
}

export type FloorHazardKind = 'spikes' | 'laser_emitter' | 'electric_floor';
export type FloorHazardPhase = 'idle' | 'warning' | 'active';

export interface RoomPortal {
  id: string;
  pairId: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  radius: number;
  color: string;
  cooldown: number;
}

export interface DarkZone {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export interface FloorHazard {
  id: string;
  kind: FloorHazardKind;
  x: number;
  y: number;
  w: number;
  h: number;
  orientation?: 'horizontal' | 'vertical';
  phase: FloorHazardPhase;
  timer: number;
  idleDuration: number;
  warningDuration: number;
  activeDuration: number;
  hitEnemyIds: number[];
  playerHitCooldown: number;
}

export type RoomDecalKind = 'casing' | 'debris' | 'scorch' | 'stain';

export interface RoomDecal {
  kind: RoomDecalKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface EnemySpawnSpec {
  kind: EnemyKind;
  x: number;
  y: number;
  eliteModifier?: EliteModifier;
}

export interface RoomData {
  gx: number;
  gy: number;
  key: string;
  type: RoomType;
  distance: number;
  doors: Record<Direction, boolean>;
  discovered: boolean;
  visited: boolean;
  cleared: boolean;
  obstacles: Obstacle[];
  hazards: FloorHazard[];
  decals: RoomDecal[];
  spawns: EnemySpawnSpec[];
  pedestals: Pedestal[];
  pickups: PickupEntity[];
  rewardSpawned: boolean;
  rerollCount: number;
  layoutId: string;
  portals: RoomPortal[];
  darkZones: DarkZone[];
  floorExitPortal?: FloorExitPortal | null;
  combatZones?: CombatZoneEffect[];
}

export interface DungeonFloor {
  seed: number;
  gridSize: number;
  rooms: Map<string, RoomData>;
  startKey: string;
  bossKey: string;
  shopKey: string;
  treasureKeys: string[];
  totalRooms: number;
  floorNumber: FloorNumber;
  theme: FloorTheme;
}

export interface PlayerStats {
  maxHp: number; // Half-hearts (6 = 3 full hearts)
  hp: number;
  moveSpeed: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  projectileDamage: number;
  projectileCount: number;
  projectileRadius: number;
  ricochetBounces: number;
  pierceCount: number;
  homingStrength: number; // radians per second
  extraProjectileChance?: number;
  extraPierceChance?: number;
  extraRicochetChance?: number;
  explosiveLevel?: number;
  chainLightningLevel?: number;
  cryoLevel?: number;
  shieldSiphonLevel?: number;
}

export interface Afterimage {
  x: number;
  y: number;
  angle: number;
  alpha: number;
}

export interface PlayerEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  stats: PlayerStats;
  shield: number; // Energy shield charges (absorbs next hit)
  maxShield: number;
  shards: number;
  weapons: WeaponInstance[];
  activeWeaponIndex: number;
  fireCooldown: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashTimer: number;
  dashDuration: number;
  dashDirX: number;
  dashDirY: number;
  dashBufferTimer: number;
  invulnTimer: number;
  hitFlash: number;
  recoilOffset: number;
  muzzleFlash: number;
  walkPhase: number;
  afterimages: Afterimage[];
  reloadTimer: number;
  reloadDuration: number;
  reloadWindowStart: number;
  reloadWindowEnd: number;
  activeReloadLocked: boolean;
  offhandRelic: OffhandRelicId | null;
  aegisTimer: number;
  aegisHitCooldown: number;
  totemFlashTimer: number;
  empWaveTimer: number;
  offhandFeedbackCooldown: number;
  frostSlowTimer?: number;
  siphonKillCounter?: number;
  fractionalProjectileCarry?: number;
  fractionalPierceCarry?: number;
  fractionalRicochetCarry?: number;
}

export type EnemyAIState = 'advance' | 'strafe' | 'retreat' | 'cover' | 'flank' | 'telegraph';

export type BossPattern = 'spiral' | 'fan_sweep' | 'charge' | 'summon';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  hitFlash: number;
  stateTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphDuration: number;
  aimAngle: number;
  strafeDir: number;
  strafeTimer: number;
  aiState: EnemyAIState;
  coverTimer: number;
  coverCooldown: number;
  avoidTimer: number;
  avoidDir: number;
  stunTimer: number;
  shieldArc: number;
  // Boss-specific fields
  bossPattern: BossPattern;
  bossPatternStep: number;
  bossSpiralAngle: number;
  bossChargeDirX: number;
  bossChargeDirY: number;
  bossEnraged: boolean;
  bossId?: BossId;
  bossPhase?: number;
  bossMaxPhases?: number;
  bossInvulnTimer?: number;
  bossGateIndex?: number;
  bossGateHpFloor?: number;
  bossClones?: BossClone[];
  eliteModifier?: EliteModifier;
  splitRemaining?: number;
  isEchoSplit?: boolean;
  telegraphTargetX?: number;
  telegraphTargetY?: number;
  vortexTimer?: number;
  cryoSlowTimer?: number;
  floorNumber?: FloorNumber;
  // KO dissolve animation
  dying: boolean;
  deathTimer: number;
  deathDuration: number;
  knockVx: number;
  knockVy: number;
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  bouncesLeft: number;
  pierceLeft: number;
  homingStrength: number;
  knockbackForce?: number;
  explosiveRadius?: number;
  isDisc?: boolean;
  isWave?: boolean;
  stunDuration?: number;
  empowered?: boolean;
  splitOnExpire?: boolean;
  isPrismSynergy?: boolean;
  isPlasmaSynergy?: boolean;
  isStormSynergy?: boolean;
  isClusterSynergy?: boolean;
  bounceBonus?: number;
  clusterShard?: boolean;
  explosiveLevel?: number;
  chainLightningLevel?: number;
  cryoLevel?: number;
  hitIds: Set<number> | null;
  life: number;
  maxLife: number;
  trailX: number;
  trailY: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  shape: 'square' | 'diamond' | 'ring' | 'spark';
  rotation: number;
  vRot: number;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  shortLabel: string;
  description: string;
  effectText: string;
  accent: string;
  minFloor?: FloorNumber;
}

export interface ActiveUpgradeEntry {
  id: UpgradeId;
  name: string;
  shortLabel: string;
  accent: string;
  stacks: number;
}

export interface MinimapRoomCell {
  key: string;
  gx: number;
  gy: number;
  type: RoomType;
  discovered: boolean;
  visited: boolean;
  cleared: boolean;
  isCurrent: boolean;
  canFastTravel: boolean;
  doors: Record<Direction, boolean>;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  ghostHp: number;
  enraged: boolean;
  bossId?: BossId;
  phase?: number;
  maxPhases?: number;
  invulnerable?: boolean;
}

export interface WeaponHudSlot {
  id: WeaponId;
  name: string;
  shortRole: string;
  ammo: number | null;
  maxAmmo: number | null;
  magAmmo: number;
  magSize: number;
  empowered: boolean;
  accent: string;
  active: boolean;
  level: number;
  maxLevel: number;
  upgradeCost: number | null;
  canUpgrade: boolean;
  rarity: WeaponRarity;
}

export interface RunStats {
  enemiesDefeated: number;
  roomsCleared: number;
  totalCombatRooms: number;
  elapsedSeconds: number;
  upgradesCollected: number;
  shardsCollected: number;
  damageTaken: number;
  seed: number;
}

export interface OffhandHudSlot {
  id: OffhandRelicId;
  name: string;
  shortRole: string;
  mode: OffhandRelicMode;
  accent: string;
  glowColor: string;
  aegisRemaining: number;
}

export interface ItemRevealInfo {
  title: string;
  name: string;
  subtitle: string;
  accent: string;
  kind: 'relic' | 'upgrade' | 'synergy' | 'weapon';
  relicId?: OffhandRelicId;
  upgradeId?: UpgradeId;
  weaponId?: WeaponId;
  alpha: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shards: number;
  dashReadyRatio: number; // 0..1 (1 = ready)
  isDashing: boolean;
  currentRoomType: RoomType;
  roomsCleared: number;
  totalRooms: number;
  enemiesRemaining: number;
  doorsLocked: boolean;
  canFastTravelNow: boolean;
  weapons: WeaponHudSlot[];
  offhandRelic: OffhandHudSlot | null;
  aegisActiveRemaining: number;
  activeUpgrades: ActiveUpgradeEntry[];
  minimap: MinimapRoomCell[];
  gridSize: number;
  boss: BossHudInfo | null;
  upgradeChoices: UpgradeDefinition[];
  runStats: RunStats;
  muted: boolean;
  reloadProgress: number | null;
  reloadWindowStart: number;
  reloadWindowEnd: number;
  activeReloadLocked: boolean;
  showDamageNumbers: boolean;
  bannerText: string | null;
  bannerTone: 'info' | 'danger' | 'gold';
  settings: GameSettings;
  fps: number;
  records: PlayerRecords;
  floorNumber: FloorNumber;
  totalFloors: number;
  floorTheme: FloorTheme;
  minimapExpanded: boolean;
  bossIntro?: { name: string; subtitle: string; accent: string; alpha: number } | null;
  itemReveal?: ItemRevealInfo | null;
  floorTransition?: { stage: 'fade_out' | 'title_hold' | 'fade_in'; floorNumber: FloorNumber; alpha: number } | null;
  floorPortalReady?: boolean;
  canInteract?: boolean;
  metaCoins?: number;
  activeWeaponIndex?: number;
}

export const WORLD = {
  ROOM_WIDTH: 1080,
  ROOM_HEIGHT: 660,
  WALL_THICKNESS: 46,
  DOOR_WIDTH: 112,
  GRID_SIZE: 9,
  TOTAL_FLOORS: 5,
  TILE_SIZE: 60,
  MAX_DT: 0.05,
} as const;

export const FLOOR_THEME_PALETTES: Record<
  FloorTheme,
  {
    floor: string;
    grid: string;
    wallFill: string;
    wallEdge: string;
    pillar: string;
    pillarEdge: string;
    accent: string;
    hazardAccent: string;
  }
> = {
  crypt: {
    floor: '#0d111a',
    grid: '#121622',
    wallFill: '#111726',
    wallEdge: '#2dd4bf',
    pillar: '#182235',
    pillarEdge: '#38bdf8',
    accent: '#34d399',
    hazardAccent: '#f43f5e',
  },
  reactor: {
    floor: '#121417',
    grid: '#1b2026',
    wallFill: '#1e252d',
    wallEdge: '#fbbf24',
    pillar: '#2a333d',
    pillarEdge: '#22d3ee',
    accent: '#22d3ee',
    hazardAccent: '#fbbf24',
  },
  void: {
    floor: '#0b0718',
    grid: '#140c2b',
    wallFill: '#1a1035',
    wallEdge: '#a855f7',
    pillar: '#241445',
    pillarEdge: '#e879f9',
    accent: '#f472b6',
    hazardAccent: '#e879f9',
  },
  foundry: {
    floor: '#140d0b',
    grid: '#1f1411',
    wallFill: '#241714',
    wallEdge: '#f97316',
    pillar: '#2c1d18',
    pillarEdge: '#fb923c',
    accent: '#fbbf24',
    hazardAccent: '#ef4444',
  },
  cryo: {
    floor: '#07131e',
    grid: '#0f2333',
    wallFill: '#122739',
    wallEdge: '#7dd3fc',
    pillar: '#173146',
    pillarEdge: '#bae6fd',
    accent: '#e0f2fe',
    hazardAccent: '#fde68a',
  },
};

export const COLORS = {
  BG: '#090b10',
  FLOOR: '#0d111a',
  GRID: '#121622',
  WALL_FILL: '#111726',
  WALL_EDGE: '#2dd4bf',
  WALL_EDGE_BOSS: '#f43f5e',
  WALL_EDGE_TREASURE: '#f59e0b',
  WALL_EDGE_SHOP: '#10b981',
  DOOR_OPEN: '#14b8a6',
  DOOR_LOCKED: '#ff2a5f',
  PLAYER: '#38bdf8',
  PLAYER_CORE: '#e0f2fe',
  PLAYER_SHIELD: '#22d3ee',
  PLAYER_BULLET: '#38bdf8',
  SHARD: '#34d399',
  BARREL: '#f97316',
  BARREL_CORE: '#ef4444',
  RUSHER: '#ff2a5f',
  SNIPER: '#a855f7',
  SHOTGUNNER: '#ff7a18',
  ORBITER: '#00e5ff',
  SHIELDBEARER: '#38bdf8',
  PREDICTOR: '#facc15',
  HEX_CASTER: '#c084fc',
  BOSS: '#f43f5e',
  BOSS_ACCENT: '#fbbf24',
  TREASURE: '#fbbf24',
  SHOP: '#10b981',
  CRATE: '#334155',
  CRATE_EDGE: '#64748b',
  URN: '#d97706',
  LOW_COVER: '#475569',
  SPIKES: '#94a3b8',
  LASER_TRAP: '#f43f5e',
  PILLAR: '#182235',
  PILLAR_EDGE: '#38bdf8',
  CHISPA: '#22d3ee',
  ARTILLERO: '#fb923c',
  BLINDADO: '#94a3b8',
  SOMBRA: '#a855f7',
  DEVORADOR: '#ec4899',
  ECO: '#2dd4bf',
  FORJADOR: '#ea580c',
  PIROCLASTO: '#f97316',
  BRASA: '#fbbf24',
  PRISMA: '#7dd3fc',
  GLACIAR: '#38bdf8',
  SERAFIN: '#fde68a',
  IBERA_LORD: '#06b6d4',
  NAMELESS: '#e879f9',
  CRUCIBLE: '#f59e0b',
  CRYO_SERAPH: '#e0f2fe',
} as const;
