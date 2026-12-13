export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'gameover'
  | 'victory';

export type Direction = 'north' | 'south' | 'east' | 'west';

export type RoomType = 'start' | 'combat' | 'treasure' | 'shop' | 'boss';

export type EnemyKind = 'rusher' | 'sniper' | 'shotgunner' | 'orbiter' | 'boss';

export type UpgradeId =
  | 'multishot'
  | 'ricochet'
  | 'piercing'
  | 'homing'
  | 'heavy'
  | 'overclock'
  | 'vitality';

export type WeaponId =
  | 'pulse'
  | 'railgun'
  | 'plasma_launcher'
  | 'scatter_blaster';

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  shortRole: string;
  maxAmmo: number | null; // null = infinite
  cooldown: number; // base seconds between shots (pulse uses player fireRate)
  damage: number;
  accent: string;
}

export interface WeaponInstance {
  id: WeaponId;
  ammo: number | null;
  maxAmmo: number | null;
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

export type ObstacleKind = 'pillar' | 'crate' | 'barrel';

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
  | 'weapon_free'
  | 'shop_heal'
  | 'shop_shield'
  | 'shop_upgrade'
  | 'shop_weapon'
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
  weaponId?: WeaponId;
  pulse: number;
  chargeProgress: number; // 0..1 stand-to-buy progress for shop pedestals
}

export type PickupKind = 'shard' | 'half_heart';

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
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
}

export interface EnemySpawnSpec {
  kind: EnemyKind;
  x: number;
  y: number;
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
  spawns: EnemySpawnSpec[];
  pedestals: Pedestal[];
  pickups: PickupEntity[];
  rewardSpawned: boolean;
  rerollCount: number;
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
}

export type BossPattern = 'spiral' | 'charge' | 'summon';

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
  // Boss-specific fields
  bossPattern: BossPattern;
  bossPatternStep: number;
  bossSpiralAngle: number;
  bossChargeDirX: number;
  bossChargeDirY: number;
  bossEnraged: boolean;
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
}

export interface WeaponHudSlot {
  id: WeaponId;
  name: string;
  shortRole: string;
  ammo: number | null;
  maxAmmo: number | null;
  accent: string;
  active: boolean;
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
  activeUpgrades: ActiveUpgradeEntry[];
  minimap: MinimapRoomCell[];
  gridSize: number;
  boss: BossHudInfo | null;
  upgradeChoices: UpgradeDefinition[];
  runStats: RunStats;
  muted: boolean;
  bannerText: string | null;
  bannerTone: 'info' | 'danger' | 'gold';
}

export const WORLD = {
  ROOM_WIDTH: 1080,
  ROOM_HEIGHT: 660,
  WALL_THICKNESS: 46,
  DOOR_WIDTH: 112,
  GRID_SIZE: 7,
  TILE_SIZE: 60,
  MAX_DT: 0.05,
} as const;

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
  BOSS: '#f43f5e',
  BOSS_ACCENT: '#fbbf24',
  TREASURE: '#fbbf24',
  SHOP: '#10b981',
  CRATE: '#334155',
  CRATE_EDGE: '#64748b',
  PILLAR: '#182235',
  PILLAR_EDGE: '#38bdf8',
} as const;
