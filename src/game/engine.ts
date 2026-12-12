import { ProceduralAudio } from './audio';
import {
  generateDungeonFloor,
  getNeighborRoom,
  markRoomAndNeighborsDiscovered,
} from './dungeon';
import { createEnemy, createPlayer, ParticlePool, updateEnemies } from './entities';
import {
  checkDoorTransition,
  clamp,
  clampEntityToRoom,
  dist,
  getEntryPositionForDoor,
  reflectVelocity,
  resolveCircleRect,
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
  COLORS,
  Direction,
  DungeonFloor,
  EnemyEntity,
  EnemyKind,
  FloatingText,
  GamePhase,
  HudSnapshot,
  MinimapRoomCell,
  PlayerEntity,
  ProjectileEntity,
  RoomData,
  RunStats,
  UpgradeDefinition,
  UpgradeId,
  WORLD,
} from './types';
import { applyUpgradeToStats, rollUpgradeChoices, UPGRADE_CATALOG } from './upgrades';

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

  // Input state
  private keysHeld = new Set<string>();
  private mouseDown = false;
  private mouseClientX = 0;
  private mouseClientY = 0;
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
    this.particles = new ParticlePool(340);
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

  public selectUpgrade(id: UpgradeId): void {
    if (this.phase !== 'upgrade') return;
    this.audio.unlock();
    this.audio.playUpgradePickup();

    this.player.stats = applyUpgradeToStats(this.player.stats, id);
    this.upgradeStacks.set(id, (this.upgradeStacks.get(id) ?? 0) + 1);
    this.runStats.upgradesCollected++;
    this.upgradeChoices = [];

    const def = UPGRADE_CATALOG[id];
    this.particles.ring(this.player.x, this.player.y, def.accent, 18, 0.45);
    this.particles.burst(this.player.x, this.player.y, def.accent, 18, 80, 240, 3, 6, 0.25, 0.55);
    this.showBanner(`MEJORA ACTIVA: ${def.name.toUpperCase()}`, 'gold', 2.2);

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

  public getPhase(): GamePhase {
    return this.phase;
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.mouseDown = false;
  }

  private syncBodyState(): void {
    if (typeof document === 'undefined') return;
    // Map states cleanly for body dataset ('title' | 'playing' | 'paused' | 'upgrade' | 'gameover')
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

    // Prevent page scrolling on game keys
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

    // Edge-triggered Dash with input buffer (0.12s)
    if ((code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
      this.player.dashBufferTimer = 0.12;
    }

    this.keysHeld.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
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
      life: 0.65,
      maxLife: 0.65,
      scale,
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

    // Banner timer
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }

    // Room transition fade
    if (this.roomTransitionAlpha > 0) {
      this.roomTransitionAlpha = Math.max(0, this.roomTransitionAlpha - dt * 3.2);
    }

    // Screen shake decay runs in real dt even during hit-stop
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
    }

    // Update particles & floating texts even during hitstop / end beat
    this.particles.update(dt);
    this.updateFloatingTexts(dt);

    // Final beat before Game Over or Victory modal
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

    // Hit-stop freeze (30-45ms) pauses physics while shake & flashes remain crisp
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.runStats.elapsedSeconds += dt;

    this.updatePlayer(dt);
    this.updateRoomInteractions(dt);
    this.updateEnemiesStep(dt);
    this.updateProjectiles(dt);
    this.checkRoomCleared();

    // Update boss trailing ghost health bar smoothly
    const boss = this.enemies.find((e) => e.kind === 'boss' && !e.dying);
    if (boss) {
      if (this.bossGhostHp < boss.hp) {
        this.bossGhostHp = boss.hp;
      } else {
        this.bossGhostHp += (boss.hp - this.bossGhostHp) * Math.min(1, dt * 4.5);
      }
    }

    // Periodic HUD sync only while dash cooldown or boss HP bar is actively updating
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
      // Flush final "LISTO" state once when cooldown reaches 0
      this.hudEmitAccum = 0;
      this.emitHud();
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

    // Update dash afterimages
    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 5.2;
      if (p.afterimages[i].alpha <= 0) {
        p.afterimages.splice(i, 1);
      }
    }

    // Aim toward mouse in world space
    p.aimAngle = Math.atan2(this.mouseWorldY - p.y, this.mouseWorldX - p.x);

    // Read 8-dir movement input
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

    // Trigger Dash if buffered and ready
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

      // Spawn ghost copy afterimage
      p.afterimages.push({
        x: p.x,
        y: p.y,
        angle: p.aimAngle,
        alpha: 0.72,
      });
    } else {
      // Smooth acceleration & friction
      const targetVx = ix * p.stats.moveSpeed;
      const targetVy = iy * p.stats.moveSpeed;
      const accel = mag > 0 ? 15 : 13;
      p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.walkPhase += Math.hypot(p.vx, p.vy) * dt * 0.04;

    // Resolve obstacle collisions
    for (let i = 0; i < this.currentRoom.obstacles.length; i++) {
      const o = this.currentRoom.obstacles[i];
      if (o.hitFlash > 0) o.hitFlash = Math.max(0, o.hitFlash - dt);
      const hit = resolveCircleRect(p.x, p.y, p.radius, o);
      if (hit.collided) {
        p.x += hit.pushX;
        p.y += hit.pushY;
      }
    }

    // Clamp to room (leaving open doors passable)
    const clamped = clampEntityToRoom(p.x, p.y, p.radius, this.currentRoom.doors, doorsLocked);
    p.x = clamped.x;
    p.y = clamped.y;

    // Check door transition
    const exitDir = checkDoorTransition(p.x, p.y, p.radius, this.currentRoom.doors, doorsLocked);
    if (exitDir) {
      this.transitionToRoom(exitDir);
      return;
    }

    // Shooting (hold left click, allowed outside active dash)
    if (this.mouseDown && p.fireCooldown <= 0 && p.dashTimer <= 0) {
      this.firePlayerWeapon();
    }
  }

  private firePlayerWeapon(): void {
    const p = this.player;
    const stats = p.stats;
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
    // 0.5s entry immunity as required
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.5);

    this.projectiles = [];
    this.floatingTexts = [];
    this.particles.clear();
    this.enemies = [];
    this.roomTransitionAlpha = 0.82;

    if (!nextRoom.cleared && nextRoom.spawns.length > 0) {
      for (const spec of nextRoom.spawns) {
        // Ensure enemies don't spawn directly on top of the player's doorway entry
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
      this.showBanner('SALA DEL TESORO — ACÉRCATE AL PEDESTAL', 'gold', 2.4);
    }

    this.emitHud();
  }

  private updateRoomInteractions(dt: number): void {
    const pedestal = this.currentRoom.pedestal;
    if (pedestal && !pedestal.collected) {
      pedestal.pulse += dt;
      if (dist(this.player.x, this.player.y, pedestal.x, pedestal.y) <= pedestal.radius + this.player.radius + 8) {
        pedestal.collected = true;
        this.openUpgradeModal(false);
      }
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

    // Check enemy contact damage & remove finished KO animations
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
    // Invulnerable during dash (i-frames) or post-hit / entry grace period
    if (p.dashTimer > 0 || p.invulnTimer > 0 || this.pendingEndPhase !== null) {
      return;
    }

    p.stats.hp = Math.max(0, p.stats.hp - amount);
    this.runStats.damageTaken += amount;
    p.invulnTimer = 0.95;
    p.hitFlash = 0.14;

    // Knockback away from threat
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
        this.projectiles.splice(i, 1);
        continue;
      }

      // Homing curvature for player projectiles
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

      // Wall collision (with Ricochet reflection if bouncesLeft > 0)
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
        this.particles.burst(b.x, b.y, b.color, 5, 40, 130, 2, 4, 0.14, 0.26, 'square');
        this.projectiles.splice(i, 1);
        continue;
      }

      // Obstacle collision (crates take damage; ricochet bounces off pillars & crates)
      let destroyedByObstacle = false;
      for (let oIdx = obstacles.length - 1; oIdx >= 0; oIdx--) {
        const o = obstacles[oIdx];
        const hit = resolveCircleRect(b.x, b.y, b.radius, o);
        if (!hit.collided) continue;

        if (o.destructible) {
          o.hp -= b.fromPlayer ? b.damage : 10;
          o.hitFlash = 0.08;
          if (o.hp <= 0) {
            this.particles.burst(
              o.x + o.w / 2,
              o.y + o.h / 2,
              '#94a3b8',
              14,
              70,
              220,
              3,
              6.5,
              0.2,
              0.46,
              'square'
            );
            this.audio.playEnemyHit(false);
            obstacles.splice(oIdx, 1);
          }
        }

        if (b.bouncesLeft > 0) {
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
            const dealt = Math.max(1, Math.round(b.damage));
            e.hp -= dealt;
            e.hitFlash = 0.08;

            // Directional knockback (reduced on boss/tank)
            const kbScale = e.kind === 'boss' ? 18 : e.kind === 'orbiter' ? 65 : 155;
            const bSpeed = Math.hypot(b.vx, b.vy) || 1;
            e.knockVx += (b.vx / bSpeed) * kbScale;
            e.knockVy += (b.vy / bSpeed) * kbScale;

            this.spawnFloatingText(
              e.x,
              e.y - e.radius,
              `${dealt}`,
              dealt >= 22 ? '#fbbf24' : '#e0f2fe',
              dealt >= 22 ? 1.15 : 0.95
            );
            this.particles.burst(b.x, b.y, b.color, 6, 60, 180, 2, 4.5, 0.14, 0.28, 'spark');

            if (e.hp <= 0) {
              this.handleEnemyKilled(e, b.vx / bSpeed, b.vy / bSpeed);
            } else {
              this.audio.playEnemyHit(false);
            }

            if (b.pierceLeft > 0) {
              b.pierceLeft--;
              // Piercing reduces damage by 25% per hit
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
        // Enemy bullet hits player (dash i-frames let player phase straight through!)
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
      // Kill any remaining summoned minions immediately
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
    if (this.currentRoom.type === 'boss') return; // Boss clear handled in handleEnemyKilled

    const alive = this.enemies.some((e) => !e.dying);
    if (!alive) {
      this.currentRoom.cleared = true;
      this.runStats.roomsCleared++;
      this.combatRoomsClearedCount++;
      this.audio.playDoorOpen();

      // Spawn a bonus upgrade pedestal every 2 cleared combat rooms so progression feels rich
      if (this.combatRoomsClearedCount % 2 === 0 && !this.currentRoom.rewardSpawned) {
        this.currentRoom.rewardSpawned = true;
        this.currentRoom.pedestal = {
          x: WORLD.ROOM_WIDTH / 2,
          y: WORLD.ROOM_HEIGHT / 2,
          radius: 26,
          collected: false,
          label: 'COFRE DE MEJORA',
          pulse: 0,
        };
        this.particles.ring(WORLD.ROOM_WIDTH / 2, WORLD.ROOM_HEIGHT / 2, COLORS.TREASURE, 18, 0.5);
        this.showBanner('SALA LIMPIA — RECOMPENSA DESBLOQUEADA', 'gold', 2.4);
      } else {
        this.showBanner('PUERTAS DESBLOQUEADAS', 'info', 1.6);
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

  private buildMinimapCells(): MinimapRoomCell[] {
    const cells: MinimapRoomCell[] = [];
    for (const room of this.floor.rooms.values()) {
      if (!room.discovered) continue;
      cells.push({
        gx: room.gx,
        gy: room.gy,
        type: room.type,
        discovered: room.discovered,
        visited: room.visited,
        cleared: room.cleared,
        isCurrent: room.key === this.currentRoom.key,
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

  private emitHud(): void {
    const bossEntity = this.enemies.find((e) => e.kind === 'boss' && !e.dying);
    const enemiesRemaining = this.enemies.filter((e) => !e.dying).length;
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
      dashReadyRatio,
      isDashing: this.player.dashTimer > 0,
      currentRoomType: this.currentRoom.type,
      roomsCleared: clearedTotal,
      totalRooms: this.floor.totalRooms,
      enemiesRemaining,
      doorsLocked: this.isDoorsLocked(),
      activeUpgrades: this.buildActiveUpgrades(),
      minimap: this.buildMinimapCells(),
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
