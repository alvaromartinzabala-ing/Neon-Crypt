import { ProceduralAudio } from './audio';
import {
  createShopPedestals,
  generateDungeonFloor,
  getNeighborRoom,
  getRoomTypeLabel,
  markRoomAndNeighborsDiscovered,
} from './dungeon';
import { createEnemy, createPlayer, ParticlePool, updateEnemies } from './entities';
import {
  checkDoorTransition,
  clamp,
  dist,
  distancePointToSegment,
  getEntryPositionForDoor,
  raycastRoomEndpoint,
  reflectVelocity,
  resolveCircleRect,
  resolveEntitySlidingCollisions,
  segmentIntersectsRect,
  steerVelocityToward,
} from './physics';
import {
  computeViewportTransform,
  renderGameFrame,
  renderTitleBackdrop,
  ViewportTransform,
} from './renderer';
import {
  ActiveUpgradeEntry,
  BeamEffect,
  COLORS,
  Direction,
  DungeonFloor,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  GamePhase,
  HudSnapshot,
  MinimapRoomCell,
  Obstacle,
  Pedestal,
  PickupEntity,
  PlayerEntity,
  ProjectileEntity,
  RoomData,
  RunStats,
  UpgradeDefinition,
  UpgradeId,
  WeaponHudSlot,
  WORLD,
} from './types';
import { applyUpgradeToStats, rollUpgradeChoices, UPGRADE_CATALOG } from './upgrades';
import {
  cycleWeaponIndex,
  equipOrReplaceSpecialWeapon,
  WEAPON_CATALOG,
} from './weapons';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: ProceduralAudio;
  private particles: ParticlePool;
  private onHudChange: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private hudEmitAccum = 0;

  private phase: GamePhase = 'title';
  private floor: DungeonFloor;
  private currentRoom: RoomData;
  private player: PlayerEntity;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private beams: BeamEffect[] = [];
  private floatingTexts: FloatingText[] = [];
  private nextEntityId = 1;

  private upgradeStacks: Map<UpgradeId, number> = new Map();
  private upgradeChoices: UpgradeDefinition[] = [];
  private pendingVictoryAfterUpgrade = false;
  private combatRoomsClearedCount = 0;

  private runStats: RunStats;
  private bossGhostHp = 0;
  private endBeatTimer = 0;
  private pendingEndPhase: 'gameover' | 'victory' | null = null;

  private hitstopTimer = 0;
  private trauma = 0;
  private roomTransitionAlpha = 0;
  private bannerText: string | null = null;
  private bannerTone: 'info' | 'danger' | 'gold' = 'info';
  private bannerTimer = 0;
  private shopFeedbackCooldown = 0;

  // Input state
  private keysHeld = new Set<string>();
  private interactPressed = false;
  private mouseDown = false;
  private mouseWorldX = WORLD.ROOM_WIDTH / 2 + 120;
  private mouseWorldY = WORLD.ROOM_HEIGHT / 2;
  private pointerNormX = 0.5;
  private pointerNormY = 0.5;
  private canvasRect: DOMRect | null = null;
  private viewport: ViewportTransform = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    width: 1280,
    height: 720,
  };
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = context;
    this.audio = new ProceduralAudio();
    this.particles = new ParticlePool(380);
    this.onHudChange = onHudChange;

    this.floor = generateDungeonFloor();
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;
    this.player = createPlayer();
    this.runStats = this.createFreshRunStats(this.floor.seed);

    this.handleResize();
    this.bindEvents();
    this.syncBodyState();
    this.emitHud();
  }

  private createFreshRunStats(seed: number): RunStats {
    let totalCombatRooms = 0;
    for (const r of this.floor.rooms.values()) {
      if (r.type === 'combat' || r.type === 'boss') totalCombatRooms++;
    }
    return {
      enemiesDefeated: 0,
      roomsCleared: 0,
      totalCombatRooms,
      elapsedSeconds: 0,
      upgradesCollected: 0,
      shardsCollected: 0,
      damageTaken: 0,
      seed,
    };
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), WORLD.MAX_DT);

      this.update(dt);
      this.render();

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
  }

  public startNewRun(customSeed?: number): void {
    this.audio.unlock();
    const seed = customSeed ?? Math.floor(Math.random() * 9_000_000) + 100_000;
    this.floor = generateDungeonFloor(seed);
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;
    this.player = createPlayer();
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.floatingTexts = [];
    this.particles.clear();
    this.upgradeStacks.clear();
    this.upgradeChoices = [];
    this.pendingVictoryAfterUpgrade = false;
    this.combatRoomsClearedCount = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.roomTransitionAlpha = 0.65;
    this.endBeatTimer = 0;
    this.pendingEndPhase = null;
    this.bossGhostHp = 0;
    this.shopFeedbackCooldown = 0;
    this.runStats = this.createFreshRunStats(seed);

    this.clearInputs();
    this.phase = 'playing';
    this.showBanner('SECTOR GENERADO — ENCUENTRA A THE WARDEN', 'info', 2.6);
    this.syncBodyState();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.phase = 'title';
    this.syncBodyState();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.clearInputs();
      this.phase = 'paused';
      this.syncBodyState();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.clearInputs();
      this.phase = 'playing';
      this.syncBodyState();
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud();
  }

  public switchWeapon(delta: number): void {
    if (this.phase !== 'playing') return;
    if (this.player.weapons.length <= 1) return;
    const nextIdx = cycleWeaponIndex(
      this.player.activeWeaponIndex,
      this.player.weapons.length,
      delta
    );
    if (nextIdx !== this.player.activeWeaponIndex) {
      this.player.activeWeaponIndex = nextIdx;
      this.player.fireCooldown = Math.min(this.player.fireCooldown, 0.12);
      this.audio.playWeaponSwitch();
      this.emitHud();
    }
  }

  public selectWeaponSlot(slotIndex: number): void {
    if (this.phase !== 'playing') return;
    if (slotIndex < 0 || slotIndex >= this.player.weapons.length) return;
    if (slotIndex !== this.player.activeWeaponIndex) {
      this.player.activeWeaponIndex = slotIndex;
      this.player.fireCooldown = Math.min(this.player.fireCooldown, 0.12);
      this.audio.playWeaponSwitch();
      this.emitHud();
    }
  }

  public teleportToRoom(targetKey: string): boolean {
    if (this.phase !== 'playing') return false;
    if (this.isDoorsLocked()) return false;
    if (targetKey === this.currentRoom.key) return false;

    const target = this.floor.rooms.get(targetKey);
    if (!target || !target.visited || !target.cleared) return false;

    this.audio.unlock();
    this.audio.playTeleport();
    this.currentRoom = target;
    markRoomAndNeighborsDiscovered(this.floor, target);

    // Place player safely in center (slightly offset south in shop/treasure so they don't auto-buy)
    const cx = WORLD.ROOM_WIDTH / 2;
    const cy =
      target.type === 'shop'
        ? WORLD.ROOM_HEIGHT / 2 + 42
        : target.type === 'treasure'
          ? WORLD.ROOM_HEIGHT / 2 + 120
          : WORLD.ROOM_HEIGHT / 2;

    this.player.x = cx;
    this.player.y = cy;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.afterimages = [];
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45);

    this.projectiles = [];
    this.beams = [];
    this.floatingTexts = [];
    this.enemies = [];
    this.particles.clear();
    this.particles.ring(cx, cy, COLORS.PLAYER, 18, 0.42);
    this.particles.burst(cx, cy, COLORS.PLAYER, 16, 60, 210, 2.5, 5, 0.18, 0.4, 'diamond');
    this.roomTransitionAlpha = 0.72;

    this.showBanner(`TELETRANSPORTE — ${getRoomTypeLabel(target.type).toUpperCase()}`, 'info', 1.6);
    this.emitHud();
    return true;
  }

  public selectUpgrade(id: UpgradeId): void {
    if (this.phase !== 'upgrade') return;
    this.audio.unlock();
    this.audio.playUpgradePickup();

    this.applyNamedUpgrade(id);
    this.upgradeChoices = [];

    this.clearInputs();
    if (this.pendingVictoryAfterUpgrade) {
      this.pendingVictoryAfterUpgrade = false;
      this.phase = 'victory';
    } else {
      this.phase = 'playing';
    }
    this.syncBodyState();
    this.emitHud();
  }

  private applyNamedUpgrade(id: UpgradeId): void {
    this.player.stats = applyUpgradeToStats(this.player.stats, id);
    this.upgradeStacks.set(id, (this.upgradeStacks.get(id) ?? 0) + 1);
    this.runStats.upgradesCollected++;

    const def = UPGRADE_CATALOG[id];
    this.particles.ring(this.player.x, this.player.y, def.accent, 18, 0.45);
    this.particles.burst(this.player.x, this.player.y, def.accent, 18, 80, 240, 3, 6, 0.25, 0.55);
    this.showBanner(`MEJORA ACTIVA: ${def.name.toUpperCase()}`, 'gold', 2.2);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.mouseDown = false;
    this.interactPressed = false;
  }

  private syncBodyState(): void {
    if (typeof document === 'undefined') return;
    const mapped = this.phase === 'victory' ? 'gameover' : this.phase;
    document.body.dataset.state = mapped;
    document.body.dataset.phase = this.phase;
  }

  private showBanner(text: string, tone: 'info' | 'danger' | 'gold', duration = 2.0): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.viewport = computeViewportTransform(width, height);
    this.canvasRect = this.canvas.getBoundingClientRect();
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    this.canvasRect = rect;
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: (localX - this.viewport.offsetX) / this.viewport.scale,
      y: (localY - this.viewport.offsetY) / this.viewport.scale,
    };
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewRun();
      }
      return;
    }

    if (this.phase === 'upgrade') {
      if (code === 'Digit1' && this.upgradeChoices[0]) {
        this.selectUpgrade(this.upgradeChoices[0].id);
      } else if (code === 'Digit2' && this.upgradeChoices[1]) {
        this.selectUpgrade(this.upgradeChoices[1].id);
      } else if (code === 'Digit3' && this.upgradeChoices[2]) {
        this.selectUpgrade(this.upgradeChoices[2].id);
      }
      return;
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Weapon switching with Q / E or 1 / 2
    if (code === 'KeyQ' && !e.repeat) {
      this.switchWeapon(-1);
      return;
    }
    if (code === 'KeyE' && !e.repeat) {
      this.switchWeapon(1);
      return;
    }
    if (code === 'Digit1' && !e.repeat) {
      this.selectWeaponSlot(0);
      return;
    }
    if (code === 'Digit2' && !e.repeat) {
      this.selectWeaponSlot(1);
      return;
    }
    if (code === 'KeyF' && !e.repeat) {
      this.interactPressed = true;
    }

    // 120ms input buffering for Dash (Space / Shift)
    if ((code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
      this.player.dashBufferTimer = 0.12;
    }

    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    if (Math.abs(e.deltaY) < 4) return;
    this.switchWeapon(e.deltaY > 0 ? 1 : -1);
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvasRect ?? this.canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.pointerNormX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      this.pointerNormY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    }
    const world = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = world.x;
    this.mouseWorldY = world.y;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.mouseDown = true;
    const world = this.screenToWorld(e.clientX, e.clientY);
    this.mouseWorldX = world.x;
    this.mouseWorldY = world.y;
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = false;
    }
  };

  private onWindowBlur = (): void => {
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 10,
      vy: -52,
      text,
      color,
      life: 0.7,
      maxLife: 0.7,
      scale,
    });
  }

  private spawnPickup(
    kind: PickupEntity['kind'],
    x: number,
    y: number,
    value = 1,
    magnetized = false
  ): void {
    const ang = Math.random() * Math.PI * 2;
    const spd = 70 + Math.random() * 115;
    this.currentRoom.pickups.push({
      id: this.nextEntityId++,
      kind,
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      value,
      magnetized,
      age: 0,
    });
  }

  private isDoorsLocked(): boolean {
    if (this.currentRoom.cleared) return false;
    return this.enemies.some((e) => !e.dying);
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    if (this.phase !== 'playing') {
      return;
    }

    if (this.shopFeedbackCooldown > 0) {
      this.shopFeedbackCooldown = Math.max(0, this.shopFeedbackCooldown - dt);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }

    if (this.roomTransitionAlpha > 0) {
      this.roomTransitionAlpha = Math.max(0, this.roomTransitionAlpha - dt * 3.2);
    }

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
    }

    this.particles.update(dt);
    this.updateFloatingTexts(dt);
    this.updateBeams(dt);

    if (this.pendingEndPhase !== null) {
      this.endBeatTimer -= dt;
      if (this.endBeatTimer <= 0) {
        const finalPhase = this.pendingEndPhase;
        this.pendingEndPhase = null;
        this.phase = finalPhase;
        this.clearInputs();
        this.syncBodyState();
        this.emitHud();
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.runStats.elapsedSeconds += dt;

    this.updatePlayer(dt);
    this.updateRoomInteractions(dt);
    this.updatePickups(dt);
    this.updateEnemiesStep(dt);
    this.updateProjectiles(dt);
    this.checkRoomCleared();
    this.interactPressed = false;

    const boss = this.enemies.find((e) => e.kind === 'boss' && !e.dying);
    if (boss) {
      if (this.bossGhostHp < boss.hp) {
        this.bossGhostHp = boss.hp;
      } else {
        this.bossGhostHp += (boss.hp - this.bossGhostHp) * Math.min(1, dt * 4.5);
      }
    }

    const needsPeriodicHud =
      this.player.dashCooldown > 0 ||
      this.player.dashTimer > 0 ||
      Boolean(boss);
    if (needsPeriodicHud) {
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    } else if (this.hudEmitAccum > 0) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateBeams(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) {
        this.beams.splice(i, 1);
      }
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const doorsLocked = this.isDoorsLocked();

    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.dashBufferTimer > 0) p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - dt * 28);

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 5.2;
      if (p.afterimages[i].alpha <= 0) {
        p.afterimages.splice(i, 1);
      }
    }

    p.aimAngle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);

    let ix = 0;
    let iy = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    const mag = Math.hypot(ix, iy);
    if (mag > 0) {
      ix /= mag;
      iy /= mag;
    }

    // 120ms input buffer fires Dash on exact first legal frame
    if (p.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashBufferTimer = 0;
      p.dashTimer = p.dashDuration;
      p.dashCooldown = p.dashMaxCooldown;
      p.invulnTimer = Math.max(p.invulnTimer, p.dashDuration + 0.06);
      if (mag > 0) {
        p.dashDirX = ix;
        p.dashDirY = iy;
      } else {
        p.dashDirX = Math.cos(p.aimAngle);
        p.dashDirY = Math.sin(p.aimAngle);
      }
      this.audio.playDash();
      this.addTrauma(0.14);
      this.particles.burst(p.x, p.y, COLORS.PLAYER, 10, 60, 190, 2.5, 5, 0.16, 0.34, 'diamond');
      this.emitHud();
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpeed = p.stats.moveSpeed * 2.85;
      p.vx = p.dashDirX * dashSpeed;
      p.vy = p.dashDirY * dashSpeed;
      p.afterimages.push({
        x: p.x,
        y: p.y,
        angle: p.aimAngle,
        alpha: 0.72,
      });
    } else {
      const targetVx = ix * p.stats.moveSpeed;
      const targetVy = iy * p.stats.moveSpeed;
      const accel = mag > 0 ? 15 : 13;
      p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);
    }

    // Decay obstacle hit flashes
    for (let i = 0; i < this.currentRoom.obstacles.length; i++) {
      const o = this.currentRoom.obstacles[i];
      if (o.hitFlash > 0) o.hitFlash = Math.max(0, o.hitFlash - dt);
    }

    // Smooth sliding collision resolution against pillars, crates, barrels, and walls
    const nextX = p.x + p.vx * dt;
    const nextY = p.y + p.vy * dt;
    const resolved = resolveEntitySlidingCollisions(
      nextX,
      nextY,
      p.vx,
      p.vy,
      p.radius,
      this.currentRoom.obstacles,
      this.currentRoom.doors,
      doorsLocked
    );
    p.x = resolved.x;
    p.y = resolved.y;
    p.vx = resolved.vx;
    p.vy = resolved.vy;
    p.walkPhase += Math.hypot(p.vx, p.vy) * dt * 0.04;

    const exitDir = checkDoorTransition(p.x, p.y, p.radius, this.currentRoom.doors, doorsLocked);
    if (exitDir) {
      this.transitionToRoom(exitDir);
      return;
    }

    if (this.mouseDown && p.fireCooldown <= 0 && p.dashTimer <= 0) {
      this.firePlayerWeapon();
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const stats = p.stats;
    let activeWeapon = p.weapons[p.activeWeaponIndex] ?? p.weapons[0];

    // If out of ammo on special weapon, automatically switch back to infinite starter weapon
    if (activeWeapon.ammo !== null && activeWeapon.ammo <= 0) {
      p.activeWeaponIndex = 0;
      activeWeapon = p.weapons[0];
      this.audio.playWeaponSwitch();
      this.showBanner('SIN MUNICIÓN — CAMBIADO A PULSE CARBINE', 'info', 1.4);
      this.emitHud();
    }

    const damageScale = stats.projectileDamage / 16;
    const fireRateBoost = stats.fireRate / 5.2;

    if (activeWeapon.id === 'railgun') {
      activeWeapon.ammo = Math.max(0, (activeWeapon.ammo ?? 1) - 1);
      p.fireCooldown = Math.max(0.68, WEAPON_CATALOG.railgun.cooldown / Math.sqrt(fireRateBoost));
      p.recoilOffset = 9;

      const startX = p.x + Math.cos(p.aimAngle) * (p.radius + 10);
      const startY = p.y + Math.sin(p.aimAngle) * (p.radius + 10);
      const end = raycastRoomEndpoint(startX, startY, p.aimAngle, this.currentRoom.obstacles);

      this.beams.push({
        x1: startX,
        y1: startY,
        x2: end.x,
        y2: end.y,
        color: WEAPON_CATALOG.railgun.accent,
        life: 0.24,
        maxLife: 0.24,
        width: 7,
      });

      const railDamage = Math.round(WEAPON_CATALOG.railgun.damage * damageScale);
      const dirX = Math.cos(p.aimAngle);
      const dirY = Math.sin(p.aimAngle);

      // Pierce and damage destructible crates/barrels along beam
      const hitBarrels: Obstacle[] = [];
      for (let oIdx = this.currentRoom.obstacles.length - 1; oIdx >= 0; oIdx--) {
        const o = this.currentRoom.obstacles[oIdx];
        if (!o.destructible) continue;
        if (segmentIntersectsRect(startX, startY, end.x, end.y, o)) {
          o.hp -= railDamage;
          o.hitFlash = 0.1;
          if (o.hp <= 0) {
            this.currentRoom.obstacles.splice(oIdx, 1);
            if (o.kind === 'barrel') {
              hitBarrels.push(o);
            } else {
              this.particles.burst(
                o.x + o.w / 2,
                o.y + o.h / 2,
                '#94a3b8',
                12,
                60,
                200,
                3,
                6,
                0.2,
                0.42,
                'square'
              );
            }
          }
        }
      }
      for (const barrel of hitBarrels) {
        this.detonateExplosion(
          barrel.x + barrel.w / 2,
          barrel.y + barrel.h / 2,
          135,
          55,
          true
        );
      }

      // Pierce ALL enemies along the laser line
      let hitAny = false;
      for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
        const e = this.enemies[eIdx];
        if (e.dying) continue;
        const dLine = distancePointToSegment(e.x, e.y, startX, startY, end.x, end.y);
        if (dLine <= e.radius + 7) {
          hitAny = true;
          this.damageEnemy(e, railDamage, dirX, dirY, 210, '#22d3ee');
        }
      }

      this.audio.playRailgun();
      this.addTrauma(0.36);
      if (hitAny) this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      this.particles.burst(end.x, end.y, '#22d3ee', 14, 70, 240, 2.5, 5.5, 0.15, 0.35, 'spark');
      this.emitHud();
      return;
    }

    if (activeWeapon.id === 'plasma_launcher') {
      activeWeapon.ammo = Math.max(0, (activeWeapon.ammo ?? 1) - 1);
      p.fireCooldown = Math.max(
        0.35,
        WEAPON_CATALOG.plasma_launcher.cooldown / Math.sqrt(fireRateBoost)
      );
      p.recoilOffset = 7.5;

      const muzzleDist = p.radius + 14;
      const sx = p.x + Math.cos(p.aimAngle) * muzzleDist;
      const sy = p.y + Math.sin(p.aimAngle) * muzzleDist;
      const plasmaSpeed = 325;

      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(p.aimAngle) * plasmaSpeed,
        vy: Math.sin(p.aimAngle) * plasmaSpeed,
        radius: 10.5,
        damage: Math.round(WEAPON_CATALOG.plasma_launcher.damage * damageScale),
        color: WEAPON_CATALOG.plasma_launcher.accent,
        bouncesLeft: Math.min(1, stats.ricochetBounces),
        pierceLeft: 0,
        homingStrength: stats.homingStrength * 0.65,
        explosiveRadius: 118,
        knockbackForce: 250,
        hitIds: new Set<number>(),
        life: 2.3,
        maxLife: 2.3,
        trailX: sx,
        trailY: sy,
      });

      this.audio.playPlasmaShot();
      this.addTrauma(0.24);
      this.particles.burst(sx, sy, '#e879f9', 8, 50, 160, 2.5, 5, 0.14, 0.28, 'diamond');
      this.emitHud();
      return;
    }

    if (activeWeapon.id === 'scatter_blaster') {
      activeWeapon.ammo = Math.max(0, (activeWeapon.ammo ?? 1) - 1);
      p.fireCooldown = Math.max(
        0.28,
        WEAPON_CATALOG.scatter_blaster.cooldown / Math.sqrt(fireRateBoost)
      );
      p.recoilOffset = 8.5;

      // Punchy player recoil kick opposite to aim
      p.vx -= Math.cos(p.aimAngle) * 145;
      p.vy -= Math.sin(p.aimAngle) * 145;

      const pellets = 6 + Math.min(3, stats.projectileCount - 1);
      const spreadCone = 0.54;
      const pelletDamage = Math.round(WEAPON_CATALOG.scatter_blaster.damage * damageScale);

      for (let i = 0; i < pellets; i++) {
        const ratio = pellets === 1 ? 0 : i / (pellets - 1) - 0.5;
        const angle = p.aimAngle + ratio * spreadCone + (Math.random() - 0.5) * 0.08;
        const speed = 510 + (Math.random() - 0.5) * 90;
        const sx = p.x + Math.cos(angle) * (p.radius + 11);
        const sy = p.y + Math.sin(angle) * (p.radius + 11);

        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: sx,
          y: sy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: Math.max(4.5, stats.projectileRadius * 0.85),
          damage: pelletDamage,
          color: WEAPON_CATALOG.scatter_blaster.accent,
          bouncesLeft: stats.ricochetBounces,
          pierceLeft: stats.pierceCount,
          homingStrength: stats.homingStrength * 0.5,
          knockbackForce: 340,
          hitIds: new Set<number>(),
          life: 0.42, // Short-range punchy blast
          maxLife: 0.42,
          trailX: sx,
          trailY: sy,
        });
      }

      this.audio.playScatterShot();
      this.addTrauma(0.32);
      this.particles.burst(
        p.x + Math.cos(p.aimAngle) * (p.radius + 12),
        p.y + Math.sin(p.aimAngle) * (p.radius + 12),
        '#fb923c',
        12,
        90,
        240,
        2.5,
        5,
        0.1,
        0.22,
        'spark'
      );
      this.emitHud();
      return;
    }

    // Default starter weapon: Pulse Carbine (infinite ammo)
    p.fireCooldown = 1 / stats.fireRate;
    p.recoilOffset = 5.5;

    const count = stats.projectileCount;
    const totalSpread = count > 1 ? Math.min(0.68, (count - 1) * 0.14) : 0;

    for (let i = 0; i < count; i++) {
      const ratio = count === 1 ? 0 : i / (count - 1) - 0.5;
      const angle = p.aimAngle + ratio * totalSpread + (Math.random() - 0.5) * 0.02;
      const muzzleDist = p.radius + 11;
      const sx = p.x + Math.cos(angle) * muzzleDist;
      const sy = p.y + Math.sin(angle) * muzzleDist;

      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: sx,
        y: sy,
        vx: Math.cos(angle) * stats.projectileSpeed,
        vy: Math.sin(angle) * stats.projectileSpeed,
        radius: stats.projectileRadius,
        damage: stats.projectileDamage,
        color:
          stats.homingStrength > 0
            ? '#f472b6'
            : stats.pierceCount > 0
              ? '#c084fc'
              : stats.ricochetBounces > 0
                ? '#2dd4bf'
                : COLORS.PLAYER_BULLET,
        bouncesLeft: stats.ricochetBounces,
        pierceLeft: stats.pierceCount,
        homingStrength: stats.homingStrength,
        hitIds: new Set<number>(),
        life: 1.9,
        maxLife: 1.9,
        trailX: sx,
        trailY: sy,
      });
    }

    const isHeavy = stats.projectileRadius >= 7;
    this.audio.playShoot(isHeavy);
    this.addTrauma(isHeavy ? 0.15 : 0.08);
    this.particles.burst(
      p.x + Math.cos(p.aimAngle) * (p.radius + 12),
      p.y + Math.sin(p.aimAngle) * (p.radius + 12),
      COLORS.PLAYER_CORE,
      4,
      60,
      160,
      2,
      3.5,
      0.08,
      0.16,
      'spark'
    );
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    fromBarrel: boolean
  ): void {
    this.audio.playExplosion();
    this.addTrauma(fromBarrel ? 0.52 : 0.36);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.03);

    const primary = fromBarrel ? COLORS.BARREL : '#e879f9';
    const secondary = fromBarrel ? '#fbbf24' : '#f0abfc';

    this.particles.ring(x, y, primary, 18, 0.38);
    this.particles.ring(x, y, secondary, 8, 0.28);
    this.particles.burst(x, y, primary, 22, 80, 300, 3.5, 7.5, 0.22, 0.55, 'diamond');
    this.particles.burst(x, y, secondary, 14, 50, 220, 2.5, 5, 0.16, 0.42, 'square');

    // Damage & knockback nearby enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dying) continue;
      const d = dist(x, y, e.x, e.y);
      if (d <= radius + e.radius) {
        const ang = Math.atan2(e.y - y, e.x - x);
        const falloff = clamp(1 - (d / (radius + e.radius)) * 0.35, 0.65, 1);
        const dealt = Math.round(damage * falloff);
        this.damageEnemy(e, dealt, Math.cos(ang), Math.sin(ang), 280, secondary);
      }
    }

    // Chain-detonate nearby destructible crates/barrels
    const chainedBarrels: Obstacle[] = [];
    for (let i = this.currentRoom.obstacles.length - 1; i >= 0; i--) {
      const o = this.currentRoom.obstacles[i];
      if (!o.destructible) continue;
      const ox = o.x + o.w / 2;
      const oy = o.y + o.h / 2;
      if (dist(x, y, ox, oy) <= radius + 20) {
        o.hp -= damage;
        o.hitFlash = 0.1;
        if (o.hp <= 0) {
          this.currentRoom.obstacles.splice(i, 1);
          if (o.kind === 'barrel') {
            chainedBarrels.push(o);
          }
        }
      }
    }

    // Barrel loot roll: occasional Data Shards or Half-Heart pickup
    if (fromBarrel) {
      const roll = Math.random();
      const missingHp = this.player.stats.hp < this.player.stats.maxHp;
      if (roll < (missingHp ? 0.34 : 0.18)) {
        this.spawnPickup('half_heart', x, y, 1, false);
      } else if (roll < 0.82) {
        const shardCount = 1 + (Math.random() < 0.45 ? 1 : 0);
        for (let s = 0; s < shardCount; s++) {
          this.spawnPickup('shard', x, y, 2, this.currentRoom.cleared);
        }
      }
    }

    for (const cb of chainedBarrels) {
      this.detonateExplosion(cb.x + cb.w / 2, cb.y + cb.h / 2, 135, 55, true);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    amount: number,
    dirX: number,
    dirY: number,
    knockbackBase = 155,
    colorOverride?: string
  ): void {
    const dealt = Math.max(1, Math.round(amount));
    e.hp -= dealt;
    e.hitFlash = 0.08;

    const kbMult = e.kind === 'boss' ? 0.12 : e.kind === 'orbiter' ? 0.42 : 1;
    e.knockVx += dirX * knockbackBase * kbMult;
    e.knockVy += dirY * knockbackBase * kbMult;

    this.spawnFloatingText(
      e.x,
      e.y - e.radius,
      `${dealt}`,
      colorOverride ?? (dealt >= 24 ? '#fbbf24' : '#e0f2fe'),
      dealt >= 28 ? 1.18 : 0.96
    );

    if (e.hp <= 0) {
      this.handleEnemyKilled(e, dirX, dirY);
    } else {
      this.audio.playEnemyHit(false);
    }
  }

  private transitionToRoom(dir: Direction): void {
    const nextRoom = getNeighborRoom(this.floor, this.currentRoom, dir);
    if (!nextRoom) return;

    this.currentRoom = nextRoom;
    markRoomAndNeighborsDiscovered(this.floor, nextRoom);

    const entry = getEntryPositionForDoor(dir);
    this.player.x = entry.x;
    this.player.y = entry.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.afterimages = [];
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.5);

    this.projectiles = [];
    this.beams = [];
    this.floatingTexts = [];
    this.particles.clear();
    this.enemies = [];
    this.roomTransitionAlpha = 0.82;

    if (!nextRoom.cleared && nextRoom.spawns.length > 0) {
      for (const spec of nextRoom.spawns) {
        let ex = spec.x;
        let ey = spec.y;
        if (dist(ex, ey, entry.x, entry.y) < 160) {
          ex = WORLD.ROOM_WIDTH / 2;
          ey = WORLD.ROOM_HEIGHT / 2;
        }
        const enemy = createEnemy(this.nextEntityId++, spec.kind, ex, ey);
        this.enemies.push(enemy);
        if (enemy.kind === 'boss') {
          this.bossGhostHp = enemy.maxHp;
        }
      }
      this.audio.playDoorLock();
      if (nextRoom.type === 'boss') {
        this.showBanner('JEFE DETECTADO — THE WARDEN', 'danger', 2.8);
        this.addTrauma(0.35);
      }
    } else if (nextRoom.type === 'treasure') {
      this.showBanner('SALA DEL TESORO — RECOGE TU EQUIPO', 'gold', 2.4);
    } else if (nextRoom.type === 'shop') {
      this.showBanner('SALA DE TIENDA — MANTENTE SOBRE UN PEDESTAL O PULSA F', 'info', 2.8);
    }

    this.emitHud();
  }

  private updateRoomInteractions(dt: number): void {
    const pedestals = this.currentRoom.pedestals;
    for (let i = 0; i < pedestals.length; i++) {
      const ped = pedestals[i];
      if (ped.collected) continue;
      ped.pulse += dt;

      const inRange =
        dist(this.player.x, this.player.y, ped.x, ped.y) <=
        ped.radius + this.player.radius + 10;

      if (!inRange) {
        ped.chargeProgress = Math.max(0, ped.chargeProgress - dt * 3.5);
        continue;
      }

      if (ped.cost === 0) {
        // Free pedestals activate immediately
        this.activatePedestal(ped);
        break;
      } else {
        // Priced shop pedestals charge over 0.45s (or instant with F) to prevent accidental buys
        if (this.interactPressed) {
          ped.chargeProgress = 1;
        } else {
          ped.chargeProgress = Math.min(1, ped.chargeProgress + dt / 0.45);
        }

        if (ped.chargeProgress >= 1) {
          const bought = this.activatePedestal(ped);
          if (!bought) {
            ped.chargeProgress = 0;
          }
          break;
        }
      }
    }
  }

  private activatePedestal(ped: Pedestal): boolean {
    if (ped.kind === 'upgrade_choice') {
      ped.collected = true;
      this.openUpgradeModal(false);
      return true;
    }

    if (ped.kind === 'weapon_free' && ped.weaponId) {
      ped.collected = true;
      this.equipSpecialWeapon(ped.weaponId);
      return true;
    }

    // Shop items require Data Shards
    if (this.player.shards < ped.cost) {
      if (this.shopFeedbackCooldown <= 0) {
        this.shopFeedbackCooldown = 0.85;
        this.spawnFloatingText(ped.x, ped.y - 26, `FALTAN ${ped.cost - this.player.shards} SHARDS`, '#fb7185', 0.9);
      }
      return false;
    }

    if (ped.kind === 'shop_heal') {
      if (this.player.stats.hp >= this.player.stats.maxHp) {
        if (this.shopFeedbackCooldown <= 0) {
          this.shopFeedbackCooldown = 0.85;
          this.spawnFloatingText(ped.x, ped.y - 26, 'VIDA AL MÁXIMO', '#94a3b8', 0.9);
        }
        return false;
      }
      this.player.shards -= ped.cost;
      this.player.stats.hp = Math.min(this.player.stats.maxHp, this.player.stats.hp + 2);
      ped.collected = true;
      this.audio.playShopBuy();
      this.particles.ring(ped.x, ped.y, '#ff2a5f', 16, 0.4);
      this.spawnFloatingText(this.player.x, this.player.y - 16, '+1 CORAZÓN', '#ff2a5f', 1.1);
      this.emitHud();
      return true;
    }

    if (ped.kind === 'shop_shield') {
      if (this.player.shield >= this.player.maxShield) {
        if (this.shopFeedbackCooldown <= 0) {
          this.shopFeedbackCooldown = 0.85;
          this.spawnFloatingText(ped.x, ped.y - 26, 'ESCUDO AL MÁXIMO', '#94a3b8', 0.9);
        }
        return false;
      }
      this.player.shards -= ped.cost;
      this.player.shield = Math.min(this.player.maxShield, this.player.shield + 1);
      ped.collected = true;
      this.audio.playShopBuy();
      this.particles.ring(this.player.x, this.player.y, COLORS.PLAYER_SHIELD, 18, 0.42);
      this.spawnFloatingText(this.player.x, this.player.y - 16, '+1 ESCUDO', COLORS.PLAYER_SHIELD, 1.1);
      this.emitHud();
      return true;
    }

    if (ped.kind === 'shop_upgrade' && ped.upgradeId) {
      this.player.shards -= ped.cost;
      ped.collected = true;
      this.audio.playShopBuy();
      this.applyNamedUpgrade(ped.upgradeId);
      this.emitHud();
      return true;
    }

    if (ped.kind === 'shop_weapon' && ped.weaponId) {
      this.player.shards -= ped.cost;
      ped.collected = true;
      this.audio.playShopBuy();
      this.equipSpecialWeapon(ped.weaponId);
      return true;
    }

    if (ped.kind === 'shop_reroll') {
      this.player.shards -= ped.cost;
      this.currentRoom.rerollCount++;
      this.currentRoom.pedestals = createShopPedestals(
        this.currentRoom.key,
        this.currentRoom.rerollCount
      );
      this.audio.playShopBuy();
      this.particles.ring(ped.x, ped.y, COLORS.SHOP, 22, 0.45);
      this.showBanner('TIENDA ACTUALIZADA — NUEVO STOCK DISPONIBLE', 'gold', 2.0);
      this.emitHud();
      return true;
    }

    return false;
  }

  private equipSpecialWeapon(weaponId: NonNullable<Pedestal['weaponId']>): void {
    const res = equipOrReplaceSpecialWeapon(this.player.weapons, weaponId);
    this.player.weapons = res.weapons;
    this.player.activeWeaponIndex = res.activeIndex;
    const def = WEAPON_CATALOG[weaponId];
    this.audio.playUpgradePickup();
    this.particles.ring(this.player.x, this.player.y, def.accent, 18, 0.45);
    this.particles.burst(this.player.x, this.player.y, def.accent, 16, 70, 210, 2.5, 5.5, 0.2, 0.45);
    this.showBanner(`ARMA EQUIPADA: ${def.name.toUpperCase()}`, 'gold', 2.3);
    this.emitHud();
  }

  private updatePickups(dt: number): void {
    const pickups = this.currentRoom.pickups;
    const wt = WORLD.WALL_THICKNESS;
    let hudDirty = false;

    for (let i = pickups.length - 1; i >= 0; i--) {
      const item = pickups[i];
      item.age += dt;

      const d = dist(item.x, item.y, this.player.x, this.player.y);

      // Magnet pull for Data Shards (auto-pull room-wide when room is cleared, or within 76px)
      if (item.kind === 'shard') {
        if (this.currentRoom.cleared && item.age > 0.18) {
          item.magnetized = true;
        }
        if (item.magnetized || d < 78) {
          const ang = Math.atan2(this.player.y - item.y, this.player.x - item.x);
          const pullSpeed = item.magnetized ? 540 : 280;
          item.vx += (Math.cos(ang) * pullSpeed - item.vx) * Math.min(1, 10 * dt);
          item.vy += (Math.sin(ang) * pullSpeed - item.vy) * Math.min(1, 10 * dt);
        } else {
          const damp = Math.exp(-5.5 * dt);
          item.vx *= damp;
          item.vy *= damp;
        }
      } else {
        // Half-heart pickup slides to a stop, gentle attract only when player needs HP and is close
        if (this.player.stats.hp < this.player.stats.maxHp && d < 64) {
          const ang = Math.atan2(this.player.y - item.y, this.player.x - item.x);
          item.vx += (Math.cos(ang) * 240 - item.vx) * Math.min(1, 8 * dt);
          item.vy += (Math.sin(ang) * 240 - item.vy) * Math.min(1, 8 * dt);
        } else {
          const damp = Math.exp(-6 * dt);
          item.vx *= damp;
          item.vy *= damp;
        }
      }

      item.x = clamp(item.x + item.vx * dt, wt + 14, WORLD.ROOM_WIDTH - wt - 14);
      item.y = clamp(item.y + item.vy * dt, wt + 14, WORLD.ROOM_HEIGHT - wt - 14);

      if (d <= this.player.radius + 14) {
        if (item.kind === 'shard') {
          this.player.shards += item.value;
          this.runStats.shardsCollected += item.value;
          this.audio.playShardPickup();
          this.particles.burst(item.x, item.y, COLORS.SHARD, 4, 30, 95, 2, 3.5, 0.12, 0.24, 'diamond');
          this.spawnFloatingText(this.player.x, this.player.y - 16, `+${item.value}`, COLORS.SHARD, 0.85);
          pickups.splice(i, 1);
          hudDirty = true;
        } else if (item.kind === 'half_heart' && this.player.stats.hp < this.player.stats.maxHp) {
          this.player.stats.hp = Math.min(this.player.stats.maxHp, this.player.stats.hp + item.value);
          this.audio.playShopBuy();
          this.particles.burst(item.x, item.y, '#ff2a5f', 7, 40, 120, 2.5, 4.5, 0.16, 0.3, 'diamond');
          this.spawnFloatingText(this.player.x, this.player.y - 16, '+½♥', '#ff2a5f', 1.0);
          pickups.splice(i, 1);
          hudDirty = true;
        }
      }
    }

    if (hudDirty) {
      this.emitHud();
    }
  }

  private openUpgradeModal(victoryAfter: boolean): void {
    this.upgradeChoices = rollUpgradeChoices(3);
    this.pendingVictoryAfterUpgrade = victoryAfter;
    this.clearInputs();
    this.phase = 'upgrade';
    this.audio.playUpgradePickup();
    this.syncBodyState();
    this.emitHud();
  }

  private updateEnemiesStep(dt: number): void {
    updateEnemies(this.enemies, this.player, this.currentRoom.obstacles, dt, {
      spawnProjectile: (spec) => {
        this.projectiles.push({
          ...spec,
          id: this.nextEntityId++,
          hitIds: new Set<number>(),
        });
      },
      spawnMinion: (kind: EnemyKind, x: number, y: number) => {
        this.enemies.push(createEnemy(this.nextEntityId++, kind, x, y));
      },
      onSniperTelegraph: () => {
        this.audio.playSniperCharge();
      },
      onBossPhaseTwo: () => {
        this.hitstopTimer = 0.04;
        this.addTrauma(0.55);
        this.audio.playDoorLock();
        this.showBanner('THE WARDEN — FASE II ENFURECIDO', 'danger', 2.4);
      },
      onBossChargeImpact: (x, y) => {
        this.addTrauma(0.38);
        this.audio.playEnemyHit(true);
        this.particles.ring(x, y, COLORS.BOSS, 24, 0.4);
      },
      particles: this.particles,
    });

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) {
        if (e.deathTimer >= e.deathDuration) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const touchDist = e.radius + this.player.radius - 3;
      if (dist(e.x, e.y, this.player.x, this.player.y) < touchDist) {
        this.damagePlayer(1, e.x, e.y);
      }
    }
  }

  private damagePlayer(amount: number, sourceX: number, sourceY: number): void {
    const p = this.player;
    if (p.dashTimer > 0 || p.invulnTimer > 0 || this.pendingEndPhase !== null) {
      return;
    }

    // Energy Shield absorbs the hit completely without losing heart HP
    if (p.shield > 0) {
      p.shield--;
      p.invulnTimer = 0.8;
      p.hitFlash = 0.1;
      const ang = Math.atan2(p.y - sourceY, p.x - sourceX);
      p.vx = Math.cos(ang) * 200;
      p.vy = Math.sin(ang) * 200;
      this.audio.playShieldBreak();
      this.hitstopTimer = 0.032;
      this.addTrauma(0.32);
      this.particles.ring(p.x, p.y, COLORS.PLAYER_SHIELD, 20, 0.4);
      this.particles.burst(p.x, p.y, COLORS.PLAYER_SHIELD, 18, 90, 260, 3, 6, 0.2, 0.45, 'diamond');
      this.spawnFloatingText(p.x, p.y - 16, 'ESCUDO', COLORS.PLAYER_SHIELD, 1.05);
      this.emitHud();
      return;
    }

    p.stats.hp = Math.max(0, p.stats.hp - amount);
    this.runStats.damageTaken += amount;
    p.invulnTimer = 0.95;
    p.hitFlash = 0.14;

    const ang = Math.atan2(p.y - sourceY, p.x - sourceX);
    p.vx = Math.cos(ang) * 260;
    p.vy = Math.sin(ang) * 260;

    this.audio.playPlayerDamage();
    this.hitstopTimer = 0.038;
    this.addTrauma(0.58);
    this.particles.burst(p.x, p.y, '#ff2a5f', 18, 90, 260, 3, 6, 0.2, 0.48, 'diamond');
    this.spawnFloatingText(p.x, p.y - 12, `-${amount}`, '#ff2a5f', 1.15);

    if (p.stats.hp <= 0) {
      this.particles.ring(p.x, p.y, '#ff2a5f', 20, 0.55);
      this.pendingEndPhase = 'gameover';
      this.endBeatTimer = 0.52;
    }

    this.emitHud();
  }

  private updateProjectiles(dt: number): void {
    const wt = WORLD.WALL_THICKNESS;
    const W = WORLD.ROOM_WIDTH;
    const H = WORLD.ROOM_HEIGHT;
    const obstacles = this.currentRoom.obstacles;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i];
      b.life -= dt;
      if (b.life <= 0) {
        if (b.explosiveRadius) {
          this.detonateExplosion(b.x, b.y, b.explosiveRadius, b.damage, false);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (b.fromPlayer && b.homingStrength > 0) {
        let closest: EnemyEntity | null = null;
        let bestDist = 420;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const cand = this.enemies[eIdx];
          if (cand.dying || b.hitIds.has(cand.id)) continue;
          const d = dist(b.x, b.y, cand.x, cand.y);
          if (d < bestDist) {
            bestDist = d;
            closest = cand;
          }
        }
        if (closest) {
          const steered = steerVelocityToward(
            b.vx,
            b.vy,
            b.x,
            b.y,
            closest.x,
            closest.y,
            b.homingStrength,
            dt
          );
          b.vx = steered.x;
          b.vy = steered.y;
        }
      }

      b.trailX = b.x;
      b.trailY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let bouncedWall = false;
      let hitWall = false;
      if (b.x - b.radius < wt) {
        hitWall = true;
        if (b.bouncesLeft > 0) {
          b.x = wt + b.radius;
          b.vx = Math.abs(b.vx);
          b.bouncesLeft--;
          bouncedWall = true;
        }
      } else if (b.x + b.radius > W - wt) {
        hitWall = true;
        if (b.bouncesLeft > 0) {
          b.x = W - wt - b.radius;
          b.vx = -Math.abs(b.vx);
          b.bouncesLeft--;
          bouncedWall = true;
        }
      }
      if (b.y - b.radius < wt) {
        hitWall = true;
        if (b.bouncesLeft > 0) {
          b.y = wt + b.radius;
          b.vy = Math.abs(b.vy);
          b.bouncesLeft--;
          bouncedWall = true;
        }
      } else if (b.y + b.radius > H - wt) {
        hitWall = true;
        if (b.bouncesLeft > 0) {
          b.y = H - wt - b.radius;
          b.vy = -Math.abs(b.vy);
          b.bouncesLeft--;
          bouncedWall = true;
        }
      }

      if (bouncedWall) {
        this.audio.playRicochet();
        this.particles.burst(b.x, b.y, b.color, 4, 40, 120, 2, 4, 0.12, 0.22, 'spark');
      } else if (hitWall) {
        if (b.explosiveRadius) {
          this.detonateExplosion(b.x, b.y, b.explosiveRadius, b.damage, false);
        } else {
          this.particles.burst(b.x, b.y, b.color, 5, 40, 130, 2, 4, 0.14, 0.26, 'square');
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      // Obstacle collision (crates & explosive barrels take damage)
      let destroyedByObstacle = false;
      for (let oIdx = obstacles.length - 1; oIdx >= 0; oIdx--) {
        const o = obstacles[oIdx];
        const hit = resolveCircleRect(b.x, b.y, b.radius, o);
        if (!hit.collided) continue;

        if (o.destructible) {
          o.hp -= b.fromPlayer ? b.damage : 12;
          o.hitFlash = 0.08;
          if (o.hp <= 0) {
            const ox = o.x + o.w / 2;
            const oy = o.y + o.h / 2;
            const wasBarrel = o.kind === 'barrel';
            obstacles.splice(oIdx, 1);
            if (wasBarrel) {
              this.detonateExplosion(ox, oy, 135, 55, true);
            } else {
              this.particles.burst(ox, oy, '#94a3b8', 14, 70, 220, 3, 6.5, 0.2, 0.46, 'square');
              this.audio.playEnemyHit(false);
            }
          }
        }

        if (b.explosiveRadius) {
          this.detonateExplosion(b.x, b.y, b.explosiveRadius, b.damage, false);
          destroyedByObstacle = true;
        } else if (b.bouncesLeft > 0) {
          b.x += hit.pushX;
          b.y += hit.pushY;
          const refl = reflectVelocity(b.vx, b.vy, hit.normalX, hit.normalY);
          b.vx = refl.x;
          b.vy = refl.y;
          b.bouncesLeft--;
          this.audio.playRicochet();
          this.particles.burst(b.x, b.y, b.color, 4, 40, 120, 2, 3.5, 0.12, 0.22, 'spark');
        } else {
          this.particles.burst(b.x, b.y, b.color, 5, 40, 140, 2, 4, 0.12, 0.25, 'square');
          destroyedByObstacle = true;
        }
        break;
      }

      if (destroyedByObstacle) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // Entity hit detection
      if (b.fromPlayer) {
        let removeBullet = false;
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const e = this.enemies[eIdx];
          if (e.dying || b.hitIds.has(e.id)) continue;
          if (dist(b.x, b.y, e.x, e.y) <= b.radius + e.radius) {
            b.hitIds.add(e.id);
            const bSpeed = Math.hypot(b.vx, b.vy) || 1;

            if (b.explosiveRadius) {
              this.detonateExplosion(b.x, b.y, b.explosiveRadius, b.damage, false);
              removeBullet = true;
              break;
            }

            this.particles.burst(b.x, b.y, b.color, 6, 60, 180, 2, 4.5, 0.14, 0.28, 'spark');
            this.damageEnemy(
              e,
              b.damage,
              b.vx / bSpeed,
              b.vy / bSpeed,
              b.knockbackForce ?? 155
            );

            if (b.pierceLeft > 0) {
              b.pierceLeft--;
              b.damage = Math.max(2, b.damage * 0.75);
            } else {
              removeBullet = true;
              break;
            }
          }
        }
        if (removeBullet) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (
          this.player.dashTimer <= 0 &&
          dist(b.x, b.y, this.player.x, this.player.y) <= b.radius + this.player.radius - 2
        ) {
          this.damagePlayer(b.damage, b.x, b.y);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private handleEnemyKilled(e: EnemyEntity, dirX: number, dirY: number): void {
    e.dying = true;
    e.deathTimer = 0;
    e.knockVx = dirX * 190;
    e.knockVy = dirY * 190;
    this.runStats.enemiesDefeated++;

    // Drop glowing Data Shards scaled to enemy tier
    const shardDrops =
      e.kind === 'boss'
        ? 8
        : e.kind === 'orbiter'
          ? 4
          : e.kind === 'sniper' || e.kind === 'shotgunner'
            ? 3
            : 2;
    const shardVal = e.kind === 'boss' ? 3 : 1;
    for (let s = 0; s < shardDrops; s++) {
      this.spawnPickup('shard', e.x, e.y, shardVal, false);
    }

    const burstColor =
      e.kind === 'rusher'
        ? COLORS.RUSHER
        : e.kind === 'sniper'
          ? COLORS.SNIPER
          : e.kind === 'shotgunner'
            ? COLORS.SHOTGUNNER
            : e.kind === 'orbiter'
              ? COLORS.ORBITER
              : COLORS.BOSS;

    if (e.kind === 'boss') {
      for (const other of this.enemies) {
        if (other.id !== e.id && !other.dying) {
          other.dying = true;
          other.deathTimer = 0;
        }
      }
      this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
      this.hitstopTimer = 0.045;
      this.addTrauma(0.85);
      this.audio.playBossDeath();
      this.particles.ring(e.x, e.y, COLORS.BOSS_ACCENT, 26, 0.65);
      this.particles.ring(e.x, e.y, COLORS.BOSS, 16, 0.5);
      this.particles.burst(e.x, e.y, COLORS.BOSS, 36, 100, 380, 4, 9, 0.35, 0.85, 'diamond');
      this.particles.burst(e.x, e.y, COLORS.BOSS_ACCENT, 24, 80, 320, 3, 7, 0.3, 0.75, 'square');
      this.currentRoom.cleared = true;
      this.runStats.roomsCleared++;
      this.showBanner('THE WARDEN DERROTADO — SECTOR LIBERADO', 'gold', 3.0);
      this.pendingEndPhase = 'victory';
      this.endBeatTimer = 0.85;
    } else {
      this.audio.playEnemyHit(true);
      this.addTrauma(0.2);
      this.particles.ring(e.x, e.y, burstColor, e.radius * 0.7, 0.28);
      this.particles.burst(e.x, e.y, burstColor, 16, 70, 230, 3, 6, 0.2, 0.48, 'diamond');
    }

    this.emitHud();
  }

  private checkRoomCleared(): void {
    if (this.currentRoom.cleared) return;
    if (this.currentRoom.type === 'boss') return;

    const alive = this.enemies.some((e) => !e.dying);
    if (!alive) {
      this.currentRoom.cleared = true;
      this.runStats.roomsCleared++;
      this.combatRoomsClearedCount++;
      this.audio.playDoorOpen();

      // Magnetize all dropped Data Shards automatically toward the player
      for (const pickup of this.currentRoom.pickups) {
        if (pickup.kind === 'shard') {
          pickup.magnetized = true;
        }
      }

      if (this.combatRoomsClearedCount % 2 === 0 && !this.currentRoom.rewardSpawned) {
        this.currentRoom.rewardSpawned = true;
        this.currentRoom.pedestals.push({
          id: `${this.currentRoom.key}-reward`,
          kind: 'upgrade_choice',
          x: WORLD.ROOM_WIDTH / 2,
          y: WORLD.ROOM_HEIGHT / 2,
          radius: 26,
          collected: false,
          label: 'COFRE DE MEJORA',
          sublabel: 'Elige 1 de 3',
          cost: 0,
          pulse: 0,
          chargeProgress: 0,
        });
        this.particles.ring(WORLD.ROOM_WIDTH / 2, WORLD.ROOM_HEIGHT / 2, COLORS.TREASURE, 18, 0.5);
        this.showBanner('SALA LIMPIA — RECOMPENSA DESBLOQUEADA', 'gold', 2.4);
      } else {
        this.showBanner('SALA DESPEJADA — TELETRANSPORTE EN MINIMAPA ACTIVO', 'info', 2.0);
      }

      this.emitHud();
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.exp(-3.5 * dt);
    }
  }

  private render(): void {
    if (this.phase === 'title') {
      renderTitleBackdrop(
        this.ctx,
        this.viewport.width,
        this.viewport.height,
        this.elapsedTime,
        this.pointerNormX,
        this.pointerNormY
      );
      return;
    }

    const shakeMag = this.trauma * this.trauma * 15;
    const shakeOffsetX = (Math.random() * 2 - 1) * shakeMag;
    const shakeOffsetY = (Math.random() * 2 - 1) * shakeMag;
    const lowHpPulse =
      this.player.stats.hp <= 2 ? 0.55 + Math.sin(this.elapsedTime * 7) * 0.45 : 0;

    renderGameFrame(this.ctx, this.viewport, {
      room: this.currentRoom,
      doorsLocked: this.isDoorsLocked(),
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      beams: this.beams,
      particles: this.particles.items,
      floatingTexts: this.floatingTexts,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      showReticle: this.phase === 'playing',
      shakeOffsetX,
      shakeOffsetY,
      time: this.elapsedTime,
      roomTransitionAlpha: this.roomTransitionAlpha,
      lowHpPulse,
    });
  }

  private buildMinimapCells(canFastTravelNow: boolean): MinimapRoomCell[] {
    const cells: MinimapRoomCell[] = [];
    for (const room of this.floor.rooms.values()) {
      if (!room.discovered) continue;
      const isCurrent = room.key === this.currentRoom.key;
      cells.push({
        key: room.key,
        gx: room.gx,
        gy: room.gy,
        type: room.type,
        discovered: room.discovered,
        visited: room.visited,
        cleared: room.cleared,
        isCurrent,
        canFastTravel: canFastTravelNow && !isCurrent && room.visited && room.cleared,
        doors: { ...room.doors },
      });
    }
    return cells;
  }

  private buildActiveUpgrades(): ActiveUpgradeEntry[] {
    const list: ActiveUpgradeEntry[] = [];
    for (const [id, stacks] of this.upgradeStacks.entries()) {
      const def = UPGRADE_CATALOG[id];
      list.push({
        id,
        name: def.name,
        shortLabel: def.shortLabel,
        accent: def.accent,
        stacks,
      });
    }
    return list;
  }

  private buildWeaponSlots(): WeaponHudSlot[] {
    return this.player.weapons.map((w, idx) => {
      const def = WEAPON_CATALOG[w.id];
      return {
        id: w.id,
        name: def.name,
        shortRole: def.shortRole,
        ammo: w.ammo,
        maxAmmo: w.maxAmmo,
        accent: def.accent,
        active: idx === this.player.activeWeaponIndex,
      };
    });
  }

  private emitHud(): void {
    const bossEntity = this.enemies.find((e) => e.kind === 'boss' && !e.dying);
    const enemiesRemaining = this.enemies.filter((e) => !e.dying).length;
    const doorsLocked = this.isDoorsLocked();
    const canFastTravelNow = !doorsLocked && enemiesRemaining === 0;
    const dashReadyRatio =
      this.player.dashCooldown <= 0
        ? 1
        : clamp(1 - this.player.dashCooldown / this.player.dashMaxCooldown, 0, 1);

    let clearedTotal = 0;
    for (const r of this.floor.rooms.values()) {
      if (r.visited && r.cleared) clearedTotal++;
    }

    this.onHudChange({
      phase: this.phase,
      hp: this.player.stats.hp,
      maxHp: this.player.stats.maxHp,
      shield: this.player.shield,
      maxShield: this.player.maxShield,
      shards: this.player.shards,
      dashReadyRatio,
      isDashing: this.player.dashTimer > 0,
      currentRoomType: this.currentRoom.type,
      roomsCleared: clearedTotal,
      totalRooms: this.floor.totalRooms,
      enemiesRemaining,
      doorsLocked,
      canFastTravelNow,
      weapons: this.buildWeaponSlots(),
      activeUpgrades: this.buildActiveUpgrades(),
      minimap: this.buildMinimapCells(canFastTravelNow),
      gridSize: this.floor.gridSize,
      boss: bossEntity
        ? {
            name: 'THE WARDEN',
            hp: Math.max(0, Math.ceil(bossEntity.hp)),
            maxHp: bossEntity.maxHp,
            ghostHp: Math.max(bossEntity.hp, this.bossGhostHp),
            enraged: bossEntity.bossEnraged,
          }
        : null,
      upgradeChoices: this.upgradeChoices,
      runStats: { ...this.runStats },
      muted: this.audio.isMuted(),
      bannerText: this.bannerText,
      bannerTone: this.bannerTone,
    });
  }
}
