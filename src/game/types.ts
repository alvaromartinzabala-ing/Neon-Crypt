export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'gameover'
  | 'victory';

export type Direction = 'north' | 'south' | 'east' | 'west';

export type RoomType = 'start' | 'combat' | 'treasure' | 'boss';

export type EnemyKind = 'rusher' | 'sniper' | 'shotgunner' | 'orbiter' | 'boss';

export type UpgradeId =
  | 'multishot'
  | 'ricochet'
  | 'piercing'
  | 'homing'
  | 'heavy'
  | 'overclock'
  | 'vitality';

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

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  destructible: boolean;
  hp: number;
  maxHp: number;
  hitFlash: number;
}

export interface Pedestal {
  x: number;
  y: number;
  radius: number;
  collected: boolean;
  label: string;
  pulse: number;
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
  pedestal: Pedestal | null;
  rewardSpawned: boolean;
}

export interface DungeonFloor {
  seed: number;
  gridSize: number;
  rooms: Map<string, RoomData>;
  startKey: string;
  bossKey: string;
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
  hitIds: Set<number>;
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
  gx: number;
  gy: number;
  type: RoomType;
  discovered: boolean;
  visited: boolean;
  cleared: boolean;
  isCurrent: boolean;
  doors: Record<Direction, boolean>;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  ghostHp: number;
  enraged: boolean;
}

export interface RunStats {
  enemiesDefeated: number;
  roomsCleared: number;
  totalCombatRooms: number;
  elapsedSeconds: number;
  upgradesCollected: number;
  damageTaken: number;
  seed: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  dashReadyRatio: number; // 0..1 (1 = ready)
  isDashing: boolean;
  currentRoomType: RoomType;
  roomsCleared: number;
  totalRooms: number;
  enemiesRemaining: number;
  doorsLocked: boolean;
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
  DOOR_OPEN: '#14b8a6',
  DOOR_LOCKED: '#ff2a5f',
  PLAYER: '#38bdf8',
  PLAYER_CORE: '#e0f2fe',
  PLAYER_BULLET: '#38bdf8',
  RUSHER: '#ff2a5f',
  SNIPER: '#a855f7',
  SHOTGUNNER: '#ff7a18',
  ORBITER: '#00e5ff',
  BOSS: '#f43f5e',
  BOSS_ACCENT: '#fbbf24',
  TREASURE: '#fbbf24',
  CRATE: '#334155',
  CRATE_EDGE: '#64748b',
  PILLAR: '#182235',
  PILLAR_EDGE: '#38bdf8',
} as const;
