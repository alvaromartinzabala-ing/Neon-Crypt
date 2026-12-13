import { ProceduralAudio } from './audio';
import { CombatContext, damageEnemy, damagePlayer, firePlayerWeapon, updateCombatEffects, updateProjectiles } from './combat';
import { findClearFloorPoint, generateDungeonFloor, getNeighborRoom, getRoomTypeLabel, isFloorPointClear, markRoomAndNeighborsDiscovered } from './dungeon';
import { createEnemy, createPlayer, EnemyUpdateCallbacks, ParticlePool, PlayerInputState, PlayerUpdateCallbacks, triggerPlayerReloadInput, updateEnemies, updatePlayer } from './entities';
import { buildHudSnapshot } from './hud';
import { InputController } from './input';
import { checkRoomCleared, InteractionContext, InteractionMutableState, updatePickups, updateRoomDecals, updateRoomHazards, updateRoomInteractions } from './interactions';
import { clamp, dist, getEntryPositionForDoor, swapRemove } from './physics';
import { renderGameFrame, renderTitleBackdrop } from './renderer';
import { BeamEffect, COLORS, Direction, DungeonFloor, EnemyEntity, EnemyKind, FloatingText, GamePhase, HudSnapshot, PickupEntity, PlayerEntity, ProjectileEntity, RoomData, RunStats, UpgradeDefinition, UpgradeId, WeaponId, WORLD } from './types';
import { applyUpgradeToStats, rollUpgradeChoices, UPGRADE_CATALOG } from './upgrades';
import { cycleWeaponIndex, equipOrReplaceSpecialWeapon, WEAPON_CATALOG } from './weapons';

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private audio = new ProceduralAudio();
  private particles = new ParticlePool(380);
  private input: InputController;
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

  private upgradeStacks = new Map<UpgradeId, number>();
  private upgradeChoices: UpgradeDefinition[] = [];
  private pendingVictoryAfterUpgrade = false;
  private runStats: RunStats;
  private bossGhostHp = 0;
  private endBeatTimer = 0;
  private pendingEndPhase: 'gameover' | 'victory' | null = null;

  private hitstopTimer = 0;
  private trauma = 0;
  private traumaBiasX = 0;
  private traumaBiasY = 0;
  private showDamageNumbers = true;
  private roomTransitionAlpha = 0;
  private bannerText: string | null = null;
  private bannerTone: 'info' | 'danger' | 'gold' = 'info';
  private bannerTimer = 0;

  private interactionState: InteractionMutableState = {
    floorSeed: 0,
    combatRoomsClearedCount: 0,
    shopFeedbackCooldown: 0,
    interactPressed: false,
  };
  private readonly playerInput: PlayerInputState = {
    moveX: 0,
    moveY: 0,
    aimWorldX: WORLD.ROOM_WIDTH / 2 + 120,
    aimWorldY: WORLD.ROOM_HEIGHT / 2,
    firing: false,
  };
  private readonly combatCtx: CombatContext;
  private readonly interactionCtx: InteractionContext;
  private readonly playerCallbacks: PlayerUpdateCallbacks;
  private readonly enemyCallbacks: EnemyUpdateCallbacks;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.onHudChange = onHudChange;

    this.floor = generateDungeonFloor();
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;
    this.player = createPlayer();
    this.runStats = this.createFreshRunStats(this.floor.seed);
    this.interactionState.floorSeed = this.floor.seed;

    this.combatCtx = {
      player: this.player,
      room: this.currentRoom,
      enemies: this.enemies,
      projectiles: this.projectiles,
      beams: this.beams,
      particles: this.particles,
      audio: this.audio,
      runStats: this.runStats,
      showDamageNumbers: this.showDamageNumbers,
      isEndPending: () => this.pendingEndPhase !== null,
      nextId: () => this.nextEntityId++,
      addTrauma: (amount, dirX = 0, dirY = 0) => {
        this.trauma = Math.min(1, this.trauma + amount);
        this.traumaBiasX = clamp(this.traumaBiasX + dirX * amount * 16, -14, 14);
        this.traumaBiasY = clamp(this.traumaBiasY + dirY * amount * 16, -14, 14);
      },
      addHitstop: (duration) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, duration);
      },
      spawnFloatingText: (x, y, text, color, scale = 1) => {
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
      },
      spawnPickup: (kind, x, y, value = 1, magnetized = false) => this.spawnPickup(kind, x, y, value, magnetized),
      showBanner: (text, tone, duration) => this.showBanner(text, tone, duration),
      emitHud: () => this.emitHud(),
      onPlayerKilled: () => {
        this.pendingEndPhase = 'gameover';
        this.endBeatTimer = 0.52;
      },
      onBossKilled: () => {
        this.showBanner('THE WARDEN DERROTADO', 'gold', 2.6);
        this.pendingEndPhase = 'victory';
        this.endBeatTimer = 0.85;
      },
    };

    this.interactionCtx = {
      state: this.interactionState,
      room: this.currentRoom,
      player: this.player,
      enemies: this.enemies,
      particles: this.particles,
      audio: this.audio,
      runStats: this.runStats,
      openUpgradeModal: (victoryAfter) => this.openUpgradeModal(victoryAfter),
      equipSpecialWeapon: (weaponId) => this.equipSpecialWeapon(weaponId),
      applyNamedUpgrade: (id) => this.applyNamedUpgrade(id),
      spawnFloatingText: this.combatCtx.spawnFloatingText,
      showBanner: (text, tone, duration) => this.showBanner(text, tone, duration),
      emitHud: () => this.emitHud(),
    };

    this.playerCallbacks = {
      particles: this.particles,
      onDash: () => {
        this.audio.playDash();
        this.combatCtx.addTrauma(0.14);
        this.emitHud();
      },
      onDoorExit: (dir) => this.transitionToRoom(dir),
      onFire: () => firePlayerWeapon(this.combatCtx),
      onReloadStart: () => {
        this.audio.playReloadStart();
        this.emitHud();
      },
      onReloadComplete: () => {
        this.audio.playReload(false);
        this.emitHud();
      },
      onRailgunChargeStart: () => {
        this.audio.playSniperCharge();
      },
    };

    this.enemyCallbacks = {
      particles: this.particles,
      spawnProjectile: (spec) => {
        this.projectiles.push({
          ...spec,
          id: this.nextEntityId++,
          hitIds: spec.pierceLeft > 0 ? new Set<number>() : null,
        });
      },
      spawnMinion: (kind: EnemyKind, x: number, y: number) => {
        this.enemies.push(createEnemy(this.nextEntityId++, kind, x, y));
      },
      onSniperTelegraph: () => this.audio.playSniperCharge(),
      onBossPhaseTwo: () => {
        this.hitstopTimer = 0.04;
        this.combatCtx.addTrauma(0.55);
        this.audio.playBossPhaseChange();
        this.showBanner('THE WARDEN · FASE II', 'danger', 2.0);
      },
      onBossChargeImpact: (x, y) => {
        this.combatCtx.addTrauma(0.38);
        this.audio.playEnemyHit(true);
        this.particles.ring(x, y, COLORS.BOSS, 24, 0.4);
      },
      onBossHazardPulse: (bx, by) => {
        if (this.currentRoom.hazards.length >= 3) return;
        const isLaser = Math.random() < 0.5;
        const vertical = Math.random() < 0.5;
        const w = isLaser ? (vertical ? 18 : 160) : 58;
        const h = isLaser ? (vertical ? 160 : 18) : 58;
        const px = clamp(WORLD.ROOM_WIDTH - this.player.x + (Math.random() - 0.5) * 180, 140, WORLD.ROOM_WIDTH - 140 - w);
        const py = clamp(WORLD.ROOM_HEIGHT - this.player.y + (Math.random() - 0.5) * 140, 120, WORLD.ROOM_HEIGHT - 120 - h);
        if (dist(px + w / 2, py + h / 2, this.player.x, this.player.y) < 130) return;
        if (!isFloorPointClear(px + w / 2, py + h / 2, this.currentRoom.obstacles, 34, this.currentRoom.doors)) return;
        this.currentRoom.hazards.push({
          id: `boss-hz-${this.nextEntityId++}`,
          kind: isLaser ? 'laser_emitter' : 'spikes',
          x: px,
          y: py,
          w,
          h,
          orientation: isLaser ? (vertical ? 'vertical' : 'horizontal') : undefined,
          phase: 'warning',
          timer: 0.75,
          idleDuration: 2.3,
          warningDuration: 0.85,
          activeDuration: 1.15,
          hitEnemyIds: [],
          playerHitCooldown: 0,
        });
        this.particles.ring(bx, by, COLORS.BOSS_ACCENT, 30, 0.4);
      },
    };

    this.input = new InputController(canvas, {
      getPhase: () => this.phase,
      onUnlockAudio: () => this.audio.unlock(),
      onStartRun: () => this.startNewRun(),
      onSelectUpgradeIndex: (idx) => {
        const choice = this.upgradeChoices[idx];
        if (choice) this.selectUpgrade(choice.id);
      },
      onToggleMute: () => this.toggleMute(),
      onTogglePause: () => this.togglePause(),
      onSwitchWeapon: (delta) => this.switchWeapon(delta),
      onSelectWeaponSlot: (slot) => this.selectWeaponSlot(slot),
      onReload: () => this.reloadWeapon(),
      onInteract: () => {
        this.interactionState.interactPressed = true;
      },
      onDashBuffer: () => {
        this.player.dashBufferTimer = 0.12;
      },
      onResumeFocus: () => {
        this.lastTimestamp = performance.now();
      },
      onResizeCanvas: (width, height, dpr) => {
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      },
    });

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

  private syncSharedContexts(): void {
    this.combatCtx.player = this.player;
    this.combatCtx.room = this.currentRoom;
    this.combatCtx.runStats = this.runStats;
    this.interactionCtx.player = this.player;
    this.interactionCtx.room = this.currentRoom;
    this.interactionCtx.runStats = this.runStats;
  }

  private resetSimulationState(): void {
    this.enemies.length = 0;
    this.projectiles.length = 0;
    this.beams.length = 0;
    this.floatingTexts.length = 0;
    this.particles.clear();
    this.upgradeStacks.clear();
    this.upgradeChoices = [];
    this.pendingVictoryAfterUpgrade = false;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.traumaBiasX = 0;
    this.traumaBiasY = 0;
    this.endBeatTimer = 0;
    this.pendingEndPhase = null;
    this.bossGhostHp = 0;
    this.hudEmitAccum = 0;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.nextEntityId = 1;
    this.interactionState.combatRoomsClearedCount = 0;
    this.interactionState.shopFeedbackCooldown = 0;
    this.clearInputs();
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
    this.input.destroy();
    this.audio.dispose();
  }

  public startNewRun(customSeed?: number): void {
    this.audio.unlock();
    const seed = customSeed ?? Math.floor(Math.random() * 9_000_000) + 100_000;
    this.floor = generateDungeonFloor(seed);
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;
    this.player = createPlayer();
    this.runStats = this.createFreshRunStats(seed);
    this.resetSimulationState();
    this.interactionState.floorSeed = seed;
    this.syncSharedContexts();
    this.roomTransitionAlpha = 0.65;

    this.phase = 'playing';
    this.lastTimestamp = performance.now();
    this.showBanner('SECTOR GENERADO', 'info', 1.6);
    this.syncBodyState();
    this.emitHud();
  }

  public returnToTitle(): void {
    this.resetSimulationState();
    this.phase = 'title';
    this.syncBodyState();
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.clearInputs();
      this.phase = 'paused';
    } else if (this.phase === 'paused') {
      this.clearInputs();
      this.lastTimestamp = performance.now();
      this.phase = 'playing';
    } else {
      return;
    }
    this.syncBodyState();
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHud();
  }

  public switchWeapon(delta: number): void {
    if (this.phase !== 'playing' || this.player.weapons.length <= 1) return;
    const nextIdx = cycleWeaponIndex(this.player.activeWeaponIndex, this.player.weapons.length, delta);
    this.selectWeaponSlot(nextIdx);
  }

  public selectWeaponSlot(slotIndex: number): void {
    if (this.phase !== 'playing') return;
    if (slotIndex < 0 || slotIndex >= this.player.weapons.length) return;
    if (slotIndex !== this.player.activeWeaponIndex) {
      this.player.activeWeaponIndex = slotIndex;
      this.player.fireCooldown = Math.min(this.player.fireCooldown, 0.12);
      this.player.reloadTimer = 0;
      this.player.reloadDuration = 0;
      this.player.activeReloadLocked = false;
      this.player.chargeTimer = 0;
      this.audio.playWeaponSwitch();
      this.emitHud();
    }
  }

  public reloadWeapon(): void {
    if (this.phase !== 'playing') return;
    const res = triggerPlayerReloadInput(this.player);
    if (res === 'started') {
      this.audio.playReloadStart();
      this.emitHud();
    } else if (res === 'active_success') {
      this.audio.playReload(true);
      this.particles.ring(this.player.x, this.player.y, '#fde047', 20, 0.35);
      this.combatCtx.spawnFloatingText(this.player.x, this.player.y - 22, '¡RECARGA ACTIVA!', '#fde047', 1.05);
      this.emitHud();
    } else if (res === 'active_fail') {
      this.audio.playReloadJam();
      this.combatCtx.spawnFloatingText(this.player.x, this.player.y - 22, 'FALLO', '#fb7185', 0.9);
      this.emitHud();
    }
  }

  public toggleDamageNumbers(): void {
    this.showDamageNumbers = !this.showDamageNumbers;
    this.combatCtx.showDamageNumbers = this.showDamageNumbers;
    this.emitHud();
  }

  public teleportToRoom(targetKey: string): boolean {
    if (this.phase !== 'playing' || this.isDoorsLocked() || targetKey === this.currentRoom.key) {
      return false;
    }
    const target = this.floor.rooms.get(targetKey);
    if (!target || !target.visited || !target.cleared) return false;

    this.audio.unlock();
    this.audio.playTeleport();
    this.currentRoom = target;
    this.syncSharedContexts();
    markRoomAndNeighborsDiscovered(this.floor, target);

    const cx = WORLD.ROOM_WIDTH / 2;
    const cy =
      target.type === 'shop'
        ? WORLD.ROOM_HEIGHT / 2 + 42
        : target.type === 'treasure'
          ? WORLD.ROOM_HEIGHT / 2 + 120
          : WORLD.ROOM_HEIGHT / 2;

    this.resetRoomEntities(cx, cy, 0.45, 0.72);
    this.particles.ring(cx, cy, COLORS.PLAYER, 18, 0.42);
    this.particles.burst(cx, cy, COLORS.PLAYER, 16, 60, 210, 2.5, 5, 0.18, 0.4, 'diamond');
    this.showBanner(getRoomTypeLabel(target.type).toUpperCase(), 'info', 1.2);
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
    this.lastTimestamp = performance.now();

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
    this.showBanner(def.name.toUpperCase(), 'gold', 1.7);
  }

  private equipSpecialWeapon(weaponId: WeaponId): void {
    const res = equipOrReplaceSpecialWeapon(this.player.weapons, weaponId);
    this.player.weapons = res.weapons;
    this.player.activeWeaponIndex = res.activeIndex;
    const def = WEAPON_CATALOG[weaponId];
    this.audio.playUpgradePickup();
    this.particles.ring(this.player.x, this.player.y, def.accent, 18, 0.45);
    this.particles.burst(this.player.x, this.player.y, def.accent, 16, 70, 210, 2.5, 5.5, 0.2, 0.45);
    this.showBanner(def.name.toUpperCase(), 'gold', 1.8);
    this.emitHud();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private clearInputs(): void {
    this.input.clear();
    this.interactionState.interactPressed = false;
    this.player.dashBufferTimer = 0;
  }

  private syncBodyState(): void {
    if (typeof document === 'undefined') return;
    document.body.dataset.state = this.phase === 'victory' ? 'gameover' : this.phase;
    document.body.dataset.phase = this.phase;
  }

  private showBanner(text: string, tone: 'info' | 'danger' | 'gold', duration = 1.6): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  private spawnPickup(kind: PickupEntity['kind'], x: number, y: number, value = 1, magnetized = false): void {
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
    for (let i = 0; i < this.enemies.length; i++) {
      if (!this.enemies[i].dying) return true;
    }
    return false;
  }

  private resetRoomEntities(px: number, py: number, invuln: number, fadeAlpha: number): void {
    this.player.x = px;
    this.player.y = py;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.afterimages.length = 0;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, invuln);

    this.projectiles.length = 0;
    this.beams.length = 0;
    this.floatingTexts.length = 0;
    this.particles.clear();
    this.enemies.length = 0;
    this.roomTransitionAlpha = fadeAlpha;
  }

  private update(dt: number): void {
    this.elapsedTime += dt;
    if (this.phase !== 'playing') return;

    if (this.interactionState.shopFeedbackCooldown > 0) {
      this.interactionState.shopFeedbackCooldown = Math.max(0, this.interactionState.shopFeedbackCooldown - dt);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }
    if (this.roomTransitionAlpha > 0) this.roomTransitionAlpha = Math.max(0, this.roomTransitionAlpha - dt * 3.2);
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.4);
    const biasDecay = Math.exp(-9 * dt);
    this.traumaBiasX *= biasDecay;
    this.traumaBiasY *= biasDecay;

    this.particles.update(dt);
    updateRoomDecals(this.currentRoom.decals, dt);
    updateCombatEffects(this.beams, this.floatingTexts, dt);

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

    const move = this.input.getMoveVector();
    this.playerInput.moveX = move.x;
    this.playerInput.moveY = move.y;
    this.playerInput.aimWorldX = this.input.mouseWorldX;
    this.playerInput.aimWorldY = this.input.mouseWorldY;
    this.playerInput.firing = this.input.mouseDown;

    updatePlayer(
      this.player,
      this.playerInput,
      this.currentRoom.obstacles,
      this.currentRoom.doors,
      this.isDoorsLocked(),
      dt,
      this.playerCallbacks
    );

    updateRoomInteractions(this.interactionCtx, dt);
    updateRoomHazards(
      this.currentRoom,
      this.player,
      this.enemies,
      (amt, sx, sy) => damagePlayer(this.combatCtx, amt, sx, sy),
      (enemy, amt, sx, sy) => {
        const dx = enemy.x - sx;
        const dy = enemy.y - sy;
        const len = Math.hypot(dx, dy) || 1;
        damageEnemy(this.combatCtx, enemy, amt, dx / len, dy / len, 110);
      },
      this.audio,
      dt
    );
    updatePickups(this.interactionCtx, dt);
    this.updateEnemiesStep(dt);
    updateProjectiles(this.combatCtx, dt);
    checkRoomCleared(this.interactionCtx);
    this.interactionState.interactPressed = false;

    let boss: EnemyEntity | null = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.dying && e.kind === 'boss') {
        boss = e;
        break;
      }
    }
    if (boss) {
      this.bossGhostHp =
        this.bossGhostHp < boss.hp
          ? boss.hp
          : this.bossGhostHp + (boss.hp - this.bossGhostHp) * Math.min(1, dt * 4.5);
    }

    const needsPeriodicHud =
      this.player.dashCooldown > 0 ||
      this.player.dashTimer > 0 ||
      this.player.reloadTimer > 0 ||
      boss !== null;
    if (needsPeriodicHud) {
      this.hudEmitAccum += dt;
      const emitInterval = this.player.reloadTimer > 0 ? 0.04 : 0.08;
      if (this.hudEmitAccum >= emitInterval) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    } else if (this.hudEmitAccum > 0) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private transitionToRoom(dir: Direction): void {
    const nextRoom = getNeighborRoom(this.floor, this.currentRoom, dir);
    if (!nextRoom) return;

    this.currentRoom = nextRoom;
    this.syncSharedContexts();
    markRoomAndNeighborsDiscovered(this.floor, nextRoom);

    const entry = getEntryPositionForDoor(dir);
    this.resetRoomEntities(entry.x, entry.y, 0.5, 0.82);

    if (!nextRoom.cleared && nextRoom.spawns.length > 0) {
      for (let i = 0; i < nextRoom.spawns.length; i++) {
        const spec = nextRoom.spawns[i];
        let ex = spec.x;
        let ey = spec.y;
        if (dist(ex, ey, entry.x, entry.y) < 175) {
          const safe = findClearFloorPoint(WORLD.ROOM_WIDTH - entry.x, WORLD.ROOM_HEIGHT - entry.y, nextRoom.obstacles, 34);
          ex = safe.x;
          ey = safe.y;
        }
        const enemy = createEnemy(this.nextEntityId++, spec.kind, ex, ey);
        this.enemies.push(enemy);
        if (enemy.kind === 'boss') this.bossGhostHp = enemy.maxHp;
      }
      this.audio.playDoorLock();
      if (nextRoom.type === 'boss') {
        this.showBanner('THE WARDEN', 'danger', 2.2);
        this.combatCtx.addTrauma(0.35);
      }
    } else if (nextRoom.type === 'treasure') {
      this.showBanner('TESORO', 'gold', 1.3);
    } else if (nextRoom.type === 'shop') {
      this.showBanner('TIENDA', 'info', 1.2);
    }

    this.emitHud();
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
    updateEnemies(this.enemies, this.player, this.currentRoom.obstacles, dt, this.enemyCallbacks);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dying) {
        if (e.deathTimer >= e.deathDuration) swapRemove(this.enemies, i);
        continue;
      }
      if (dist(e.x, e.y, this.player.x, this.player.y) < e.radius + this.player.radius - 3) {
        damagePlayer(this.combatCtx, 1, e.x, e.y);
      }
    }
  }

  private render(): void {
    if (this.phase === 'title') {
      renderTitleBackdrop(
        this.ctx,
        this.input.viewport.width,
        this.input.viewport.height,
        this.elapsedTime,
        this.input.pointerNormX,
        this.input.pointerNormY
      );
      return;
    }

    const shakeMag = this.trauma * this.trauma * 15;
    renderGameFrame(this.ctx, this.input.viewport, {
      room: this.currentRoom,
      floorSeed: this.floor.seed,
      doorsLocked: this.isDoorsLocked(),
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      beams: this.beams,
      particles: this.particles.items,
      floatingTexts: this.floatingTexts,
      mouseWorldX: this.input.mouseWorldX,
      mouseWorldY: this.input.mouseWorldY,
      showReticle: this.phase === 'playing',
      shakeOffsetX: (Math.random() * 2 - 1) * shakeMag + this.traumaBiasX,
      shakeOffsetY: (Math.random() * 2 - 1) * shakeMag + this.traumaBiasY,
      time: this.elapsedTime,
      roomTransitionAlpha: this.roomTransitionAlpha,
      lowHpPulse: this.player.stats.hp <= 2 ? 0.55 + Math.sin(this.elapsedTime * 7) * 0.45 : 0,
    });
  }

  private emitHud(): void {
    this.onHudChange(
      buildHudSnapshot({
        phase: this.phase,
        floor: this.floor,
        currentRoom: this.currentRoom,
        player: this.player,
        enemies: this.enemies,
        bossGhostHp: this.bossGhostHp,
        doorsLocked: this.isDoorsLocked(),
        upgradeStacks: this.upgradeStacks,
        upgradeChoices: this.upgradeChoices,
        runStats: this.runStats,
        muted: this.audio.isMuted(),
        showDamageNumbers: this.showDamageNumbers,
        bannerText: this.bannerText,
        bannerTone: this.bannerTone,
      })
    );
  }
}
