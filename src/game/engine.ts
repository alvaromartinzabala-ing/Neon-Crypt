import { unlockAchievement } from './achievements';
import { ProceduralAudio } from './audio';
import { selectTrackForContext } from './music';
import { CombatContext, computeScaledShake, damageEnemy, damagePlayer, firePlayerWeapon, updateCombatEffects, updateProjectiles, useOffhandRelic } from './combat';
import { findClearFloorPoint, generateDungeonFloor, getNeighborRoom, isFloorPointClear, markRoomAndNeighborsDiscovered } from './dungeon';
import { createEnemy, createPlayer, EnemyUpdateCallbacks, findClearMinionSpot, ParticlePool, PlayerInputState, PlayerUpdateCallbacks, triggerPlayerReloadInput, updateEnemies, updatePlayer } from './entities';
import { buildHudSnapshot } from './hud';
import { DICTIONARY, getLocalizedFloor, getLocalizedRelic, getLocalizedRoomLabel, getLocalizedUpgrade, getStrings } from './i18n';
import { InputController } from './input';
import { checkRoomCleared, InteractionContext, InteractionMutableState, updateCombatZones, updateFloorExitPortal, updatePickups, updateRoomDecals, updateRoomHazards, updateRoomInteractions, updateRoomPortals } from './interactions';
import { clamp, dist, getEntryPositionForDoor, swapRemove } from './physics';
import { clearAllRenderResources, clearRenderCaches, renderGameFrame, renderTitleBackdrop } from './renderer';
import { FpsLimit, FpsTracker, GameSettings, getParticleIntensityMultiplier, Language, loadPlayerRecords, loadSettings, PlayerRecords, recordRunResult, resetSettings, saveSettings } from './settings';
import { projectTouchAimToWorld } from './touch';
import { BeamEffect, BossId, COLORS, CombatZoneEffect, CombatZoneKind, Direction, DungeonFloor, EnemyEntity, EnemyKind, FloatingText, FloorNumber, GamePhase, HudSnapshot, ItemRevealInfo, OffhandRelicId, PickupEntity, PlayerEntity, ProjectileEntity, RoomData, RunStats, UpgradeDefinition, UpgradeId, WORLD } from './types';
import { OFFHAND_RELIC_CATALOG } from './offhand';
import { applyUpgradeToStats, getActiveSynergies, rollUpgradeChoices, SYNERGY_CATALOG, UPGRADE_CATALOG } from './upgrades';
import { awardMetaCoins, CosmeticsSaveData, loadCosmetics } from './cosmetics';
import {
  deleteSavedRunSlot,
  initializeSaveFile,
  loadSaveFile,
  SavedRunSlot,
  upsertSavedRunSlot,
} from './saveFile';
import { createExplosion, ExplosionEffect, pushExplosion, updateExplosions } from './explosions';
import { WEAPON_CATALOG, createWeaponInstance, getWeaponScaledStats, getWeaponUpgradeCost } from './weapons';
import type { WeaponId } from './types';

export function advanceFpsBudget(
  phaseAccumSeconds: number,
  rawElapsedSeconds: number,
  fpsLimit: FpsLimit,
  unsteppedSeconds = 0
): { shouldStep: boolean; nextAccumulated: number; nextUnstepped: number; stepDt: number } {
  const clampedRaw = Math.max(0, Math.min(rawElapsedSeconds, 0.1));
  const totalUnstepped = unsteppedSeconds + clampedRaw;
  if (fpsLimit <= 0) {
    return {
      shouldStep: true,
      nextAccumulated: 0,
      nextUnstepped: 0,
      stepDt: Math.min(totalUnstepped, WORLD.MAX_DT),
    };
  }
  const minInterval = 1 / fpsLimit;
  const total = phaseAccumSeconds + clampedRaw;
  const jitterMargin = Math.min(0.0015, minInterval * 0.08);
  if (total + jitterMargin < minInterval) {
    return {
      shouldStep: false,
      nextAccumulated: total,
      nextUnstepped: totalUnstepped,
      stepDt: 0,
    };
  }
  const remainder = Math.max(0, total - minInterval);
  return {
    shouldStep: true,
    nextAccumulated: remainder >= minInterval ? remainder % minInterval : remainder,
    nextUnstepped: 0,
    stepDt: Math.min(totalUnstepped, WORLD.MAX_DT),
  };
}

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private audio = new ProceduralAudio();
  private particles = new ParticlePool(380);
  private input: InputController;
  private onHudChange: (snapshot: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private lastStepTimestamp = 0;
  private fpsAccumSeconds = 0;
  private elapsedTime = 0;
  private hudEmitAccum = 0;

  private phase: GamePhase = 'title';
  protected floor: DungeonFloor;
  protected currentRoom: RoomData;
  private player: PlayerEntity;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private beams: BeamEffect[] = [];
  private explosions: ExplosionEffect[] = [];
  private floatingTexts: FloatingText[] = [];
  private cosmetics: CosmeticsSaveData = loadCosmetics();
  private activeRunId: string | null = null;
  private activeRunStartedAt: string | null = null;
  private nextEntityId = 1;

  private upgradeStacks = new Map<UpgradeId, number>();
  private upgradeChoices: UpgradeDefinition[] = [];
  private pendingVictoryAfterUpgrade = false;
  private runStats: RunStats;
  private bossGhostHp = 0;
  private endBeatTimer = 0;
  protected pendingEndPhase: 'gameover' | 'victory' | null = null;
  private floorNumber: FloorNumber = 1;
  private minimapExpanded = false;
  private pendingFloorAdvance = false;
  private nextZoneSeq = 1;
  protected floorTransitionState: {
    stage: 'fade_out' | 'title_hold' | 'fade_in';
    targetFloor: FloorNumber;
    timer: number;
    alpha: number;
  } | null = null;
  private bossIntroState: { bossId: BossId; timer: number; duration: number } | null = null;
  private itemRevealState: { info: Omit<ItemRevealInfo, 'alpha'>; timer: number; duration: number } | null = null;
  private musicRoomRotation = 0;
  private lastStepCycle = -1;
  private isDevRun = false;
  private touchFallbackAngle = 0;
  private hasTouchFallbackAngle = false;
  private portraitBlocked = false;
  private onPointerKindChange?: (kind: 'mouse' | 'touch') => void;

  private hitstopTimer = 0;
  private trauma = 0;
  private traumaBiasX = 0;
  private traumaBiasY = 0;
  private settings: GameSettings = loadSettings();
  private records: PlayerRecords = loadPlayerRecords();
  private fpsTracker = new FpsTracker();
  private currentFps = 60;
  private modalOpen = false;
  private roomTransitionAlpha = 0;
  private bannerText: string | null = null;
  private bannerTone: 'info' | 'danger' | 'gold' = 'info';
  private bannerTimer = 0;

  private interactionState: InteractionMutableState = {
    floorSeed: 0,
    floorNumber: 1,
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
  protected readonly combatCtx: CombatContext;
  protected readonly interactionCtx: InteractionContext;
  private readonly playerCallbacks: PlayerUpdateCallbacks;
  private readonly enemyCallbacks: EnemyUpdateCallbacks;

  constructor(
    canvas: HTMLCanvasElement,
    onHudChange: (snapshot: HudSnapshot) => void,
    onPointerKindChange?: (kind: 'mouse' | 'touch') => void
  ) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.onHudChange = onHudChange;
    this.onPointerKindChange = onPointerKindChange;

    this.audio.setVolumes(
      this.settings.masterVolume,
      this.settings.sfxVolume,
      this.settings.uiVolume,
      this.settings.musicVolume
    );
    this.audio.setMuted(this.settings.muted);

    this.floor = generateDungeonFloor(undefined, 1);
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;
    this.player = createPlayer();
    this.runStats = this.createFreshRunStats(this.floor.seed);
    this.interactionState.floorSeed = this.floor.seed;
    this.syncMusic();

    const self = this;
    this.combatCtx = {
      player: this.player,
      room: this.currentRoom,
      enemies: this.enemies,
      projectiles: this.projectiles,
      beams: this.beams,
      particles: this.particles,
      audio: this.audio,
      runStats: this.runStats,
      get autoReload() {
        return self.settings.autoReload;
      },
      get language() {
        return self.settings.language;
      },
      get showDamageNumbers() {
        return self.settings.showDamageNumbers;
      },
      get screenShakeScale() {
        return self.settings.screenShakeScale;
      },
      get floorNumber() {
        return self.floorNumber;
      },
      get upgradeStacks() {
        return self.upgradeStacks;
      },
      spawnMinion: (kind, x, y, opts) => {
        const spot =
          this.floorNumber >= 2
            ? findClearMinionSpot(x, y, opts?.isEchoSplit ? 13 : 18, this.currentRoom.obstacles)
            : { x, y };
        this.enemies.push(
          createEnemy(this.nextEntityId++, kind, spot.x, spot.y, this.floorNumber, undefined, opts)
        );
      },
      spawnCombatZone: (zone: CombatZoneEffect) => {
        if (!this.currentRoom.combatZones) this.currentRoom.combatZones = [];
        this.currentRoom.combatZones.push(zone);
      },
      clearCombatZonesByKind: (kind: CombatZoneKind) => {
        if (!this.currentRoom.combatZones) return;
        this.currentRoom.combatZones = this.currentRoom.combatZones.filter((z) => z.kind !== kind);
      },
      nextZoneId: () => `zone-${this.nextZoneSeq++}`,
      spawnExplosion: (x, y, radius, variant = 'fire', duration = 0.68) => {
        pushExplosion(this.explosions, createExplosion(x, y, radius, variant, duration));
      },
      awardCoins: (baseAmount) => {
        if (this.isDevRun || baseAmount <= 0) return;
        this.cosmetics = awardMetaCoins(baseAmount);
      },
      isEndPending: () => this.pendingEndPhase !== null,
      nextId: () => this.nextEntityId++,
      addTrauma: (amount, dirX = 0, dirY = 0) => {
        const scale = this.settings.screenShakeScale;
        if (scale <= 0) {
          this.trauma = 0;
          this.traumaBiasX = 0;
          this.traumaBiasY = 0;
          return;
        }
        this.trauma = Math.min(1, this.trauma + amount);
        this.traumaBiasX = clamp(this.traumaBiasX + dirX * amount * 16, -14, 14);
        this.traumaBiasY = clamp(this.traumaBiasY + dirY * amount * 16, -14, 14);
      },
      addHitstop: (duration) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, duration);
      },
      spawnFloatingText: (x, y, text, color, scale = 1) => {
        if (this.floatingTexts.length >= 48) {
          this.floatingTexts.splice(0, this.floatingTexts.length - 47);
        }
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
      spawnPickup: (kind, x, y, value = 1, magnetized = false, relicId) =>
        this.spawnPickup(kind, x, y, value, magnetized, relicId),
      showBanner: (text, tone, duration) => this.showBanner(text, tone, duration),
      emitHud: () => this.emitHud(),
      onPlayerKilled: () => {
        if (this.pendingEndPhase !== null) return;
        this.pendingEndPhase = 'gameover';
        this.endBeatTimer = 0.52;
        this.deleteActiveRunSave();
        if (!this.isDevRun) {
          this.records = recordRunResult(
            this.runStats.roomsCleared,
            this.runStats.enemiesDefeated,
            false,
            undefined,
            this.floorNumber
          );
        }
      },
      onBossKilled: () => {
        if (this.pendingEndPhase !== null) return;
        const strings = getStrings(this.settings.language);
        this.currentRoom.combatZones = [];
        this.currentRoom.hazards = this.currentRoom.hazards.filter((h) => !h.id.startsWith('boss-hz-'));
        this.bossIntroState = null;
        this.syncMusic();

        if (this.floorNumber < WORLD.TOTAL_FLOORS) {
          for (let i = 0; i < this.currentRoom.pickups.length; i++) {
            const pickup = this.currentRoom.pickups[i];
            if (pickup.kind === 'shard') pickup.magnetized = true;
          }

          if (!this.currentRoom.rewardSpawned) {
            this.currentRoom.rewardSpawned = true;
            const rewardPos = findClearFloorPoint(
              WORLD.ROOM_WIDTH / 2,
              WORLD.ROOM_HEIGHT / 2 - 115,
              this.currentRoom.obstacles,
              36,
              this.currentRoom.doors
            );
            this.currentRoom.pedestals.push({
              id: `${this.currentRoom.key}-boss-reward`,
              kind: 'upgrade_choice',
              x: rewardPos.x,
              y: rewardPos.y,
              radius: 26,
              collected: false,
              label: strings.feedback.pedestalUpgrade,
              sublabel: strings.feedback.pedestalUpgradeSub,
              cost: 0,
              pulse: 0,
              chargeProgress: 0,
            });
            this.particles.ring(rewardPos.x, rewardPos.y, COLORS.TREASURE, 20, 0.52);
          }

          const portalPos = findClearFloorPoint(
            WORLD.ROOM_WIDTH / 2,
            WORLD.ROOM_HEIGHT / 2,
            this.currentRoom.obstacles,
            36,
            this.currentRoom.doors
          );
          this.currentRoom.floorExitPortal = {
            x: portalPos.x,
            y: portalPos.y,
            radius: 30,
            targetFloor: (this.floorNumber + 1) as FloorNumber,
            active: false,
            spawnDelay: 0.75,
            pulse: 0,
          };
          this.showBanner(strings.feedback.bannerReward, 'gold', 1.8);
          this.audio.playDoorOpen();
        } else {
          const bossId = this.getBossIdForFloor(this.floorNumber);
          const bossWinBanner = `${strings.bosses[bossId].name} · ${strings.feedback.bannerCleared}`;
          this.showBanner(bossWinBanner, 'gold', 2.6);
          this.pendingEndPhase = 'victory';
          this.endBeatTimer = 0.85;
          this.deleteActiveRunSave();
          if (!this.isDevRun) {
            this.records = recordRunResult(
              this.runStats.roomsCleared,
              this.runStats.enemiesDefeated,
              true,
              undefined,
              this.floorNumber
            );
          }
        }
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
      get language() {
        return self.settings.language;
      },
      openUpgradeModal: (victoryAfter) => this.openUpgradeModal(victoryAfter),
      equipOffhandRelic: (relicId) => this.equipOffhandRelic(relicId),
      equipLootWeapon: (weaponId) => this.equipLootWeapon(weaponId),
      awardCoins: (baseAmount) => {
        if (this.isDevRun || baseAmount <= 0) return;
        this.cosmetics = awardMetaCoins(baseAmount);
      },
      spawnExplosion: (x, y, radius, variant = 'fire', duration = 0.68) => {
        pushExplosion(this.explosions, createExplosion(x, y, radius, variant, duration));
      },
      applyNamedUpgrade: (id) => this.applyNamedUpgrade(id),
      spawnFloatingText: this.combatCtx.spawnFloatingText,
      showBanner: (text, tone, duration) => this.showBanner(text, tone, duration),
      emitHud: () => this.emitHud(),
      isEndPending: () => this.pendingEndPhase !== null,
    };

    this.playerCallbacks = {
      particles: this.particles,
      onDash: () => {
        this.audio.playDash();
        this.combatCtx.addTrauma(0.22, -this.player.dashDirX, -this.player.dashDirY);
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
    };

    this.enemyCallbacks = {
      particles: this.particles,
      get floorNumber() {
        return self.floorNumber;
      },
      spawnProjectile: (spec) => {
        this.projectiles.push({
          ...spec,
          id: this.nextEntityId++,
          hitIds: spec.pierceLeft > 0 ? new Set<number>() : null,
        });
      },
      spawnMinion: (kind: EnemyKind, x: number, y: number, opts?: { isEchoSplit?: boolean }) => {
        const spot =
          this.floorNumber >= 2
            ? findClearMinionSpot(x, y, opts?.isEchoSplit ? 13 : 18, this.currentRoom.obstacles)
            : { x, y };
        this.enemies.push(
          createEnemy(this.nextEntityId++, kind, spot.x, spot.y, this.floorNumber, undefined, opts)
        );
      },
      spawnCombatZone: (zone: CombatZoneEffect) => {
        if (!this.currentRoom.combatZones) this.currentRoom.combatZones = [];
        this.currentRoom.combatZones.push(zone);
      },
      clearCombatZonesByKind: (kind: CombatZoneKind) => {
        if (!this.currentRoom.combatZones) return;
        this.currentRoom.combatZones = this.currentRoom.combatZones.filter((z) => z.kind !== kind);
      },
      onSniperTelegraph: () => this.audio.playSniperCharge(),
      onBossPhaseTwo: () => {
        this.hitstopTimer = 0.04;
        this.combatCtx.addTrauma(0.55);
        this.audio.playBossPhaseChange();
        const strings = getStrings(this.settings.language);
        if (this.floorNumber === 1) {
          this.showBanner(strings.feedback.bossPhase2, 'danger', 2.0);
        }
      },
      onBossPhaseChange: (_bossId, phase) => {
        this.hitstopTimer = 0.045;
        this.combatCtx.addTrauma(0.58);
        this.audio.playBossPhaseChange();
        const strings = getStrings(this.settings.language);
        this.showBanner(strings.feedback.bossPhaseFmt.replace('{phase}', String(phase)), 'danger', 2.2);
      },
      onBossChargeImpact: (x, y) => {
        this.combatCtx.addTrauma(0.38);
        this.audio.playEnemyHit(true);
        this.particles.ring(x, y, COLORS.BOSS, 24, 0.4);
      },
      onBossHazardPulse: (bx, by) => {
        if (
          this.floorNumber === 2 ||
          this.floorNumber === 4 ||
          this.floorNumber === 5 ||
          this.enemies.some(
            (en) =>
              en.kind === 'boss' &&
              (en.bossId === 'ibera_lord' ||
                en.bossId === 'crucible' ||
                en.bossId === 'cryo_seraph')
          )
        ) {
          return;
        }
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
      onUseOffhand: () => this.useOffhand(),
      onReload: () => this.reloadWeapon(),
      onInteract: () => {
        this.interactionState.interactPressed = true;
      },
      onDashBuffer: () => {
        this.player.dashBufferTimer = Math.max(this.player.dashBufferTimer, 0.14);
      },
      onAutoPause: () => {
        this.pauseIfPlaying();
      },
      onResumeFocus: () => {
        const now = performance.now();
        this.lastTimestamp = now;
        this.lastStepTimestamp = now;
        this.fpsAccumSeconds = 0;
      },
      onResizeCanvas: (width, height, dpr) => {
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      },
      onToggleFps: () => {
        this.toggleFpsOverlay();
      },
      onToggleMinimap: () => {
        this.toggleMinimapExpanded();
      },
      onSelectWeaponIndex: (idx) => this.selectWeaponIndex(idx),
      onCycleWeapon: (delta) => this.cycleWeapon(delta),
      onUpgradeWeapon: () => this.upgradeActiveWeapon(),
      onPointerKindChange: (kind) => {
        this.onPointerKindChange?.(kind);
      },
      isModalOpen: () => this.modalOpen,
    });

    this.applySettingsRuntime();
    this.syncBodyState();
    this.emitHud();
  }

  private createFreshRunStats(seed: number): RunStats {
    let totalCombatRooms = 0;
    for (const r of this.floor.rooms.values()) {
      if (r.type === 'combat' || r.type === 'challenge' || r.type === 'boss') totalCombatRooms++;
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
    if (this.explosions) this.explosions.length = 0;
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
    this.pendingFloorAdvance = false;
    this.floorTransitionState = null;
    this.bossIntroState = null;
    this.itemRevealState = null;
    this.bossGhostHp = 0;
    this.hudEmitAccum = 0;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.nextEntityId = 1;
    this.interactionState.combatRoomsClearedCount = 0;
    this.interactionState.shopFeedbackCooldown = 0;
    this.touchFallbackAngle = 0;
    this.hasTouchFallbackAngle = false;
    this.clearInputs();
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    const nowInit = performance.now();
    this.lastTimestamp = nowInit;
    this.lastStepTimestamp = nowInit;
    this.fpsAccumSeconds = 0;
    const tick = (now: number) => {
      const rawDt = Math.max(0, (now - this.lastTimestamp) / 1000);
      this.lastTimestamp = now;
      const budget = advanceFpsBudget(this.fpsAccumSeconds, rawDt, this.settings.fpsLimit);
      this.fpsAccumSeconds = budget.nextAccumulated;

      if (budget.shouldStep) {
        const elapsedSinceStep = Math.max(0, (now - this.lastStepTimestamp) / 1000);
        this.lastStepTimestamp = now;
        const measured = this.fpsTracker.recordFrame(elapsedSinceStep);
        if (measured !== null && measured !== this.currentFps) {
          this.currentFps = measured;
          if (this.settings.showFps) this.emitHud();
        }
        const stepDt = Math.min(elapsedSinceStep, WORLD.MAX_DT);
        this.update(stepDt);
        this.render();
      }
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
    clearAllRenderResources();
  }

  public startNewRun(customSeed?: number): void {
    clearRenderCaches();
    this.audio.unlock();
    this.audio.playGameStart();
    const seed = customSeed ?? Math.floor(Math.random() * 9_000_000) + 100_000;
    this.isDevRun = false;
    this.activeRunId = `run-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
    this.activeRunStartedAt = new Date().toISOString();
    this.floorNumber = 1;
    this.musicRoomRotation = 0;
    this.pendingFloorAdvance = false;
    this.floor = generateDungeonFloor(seed, 1);
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;
    this.player = createPlayer();
    this.cosmetics = loadCosmetics();
    // Apply purchased starter meta-perks only when explicitly unlocked (>0) so base Floor 1 stays untouched
    const perks = this.cosmetics.perkLevels;
    if (perks.starter_shards > 0) {
      this.player.shards += perks.starter_shards * 4;
    }
    if (perks.starter_heart > 0) {
      this.player.stats.maxHp += perks.starter_heart * 2;
      this.player.stats.hp += perks.starter_heart * 2;
    }
    if (perks.starter_shield > 0) {
      this.player.maxShield += perks.starter_shield;
      this.player.shield = Math.min(this.player.maxShield, this.player.shield + perks.starter_shield);
    }
    this.runStats = this.createFreshRunStats(seed);
    this.resetSimulationState();
    this.interactionState.floorSeed = seed;
    this.interactionState.floorNumber = 1;
    this.syncSharedContexts();
    this.roomTransitionAlpha = 0.65;

    this.phase = 'playing';
    const startTs = performance.now();
    this.lastTimestamp = startTs;
    this.lastStepTimestamp = startTs;
    this.fpsAccumSeconds = 0;
    this.showBanner(getLocalizedFloor(1, this.settings.language).banner, 'gold', 2.4);
    this.persistActiveRun();
    this.syncBodyState();
    this.emitHud();
  }

  public async hydratePersistentSave(): Promise<void> {
    const save = await initializeSaveFile();
    this.cosmetics = save.cosmetics;
    this.emitHud();
  }

  public persistActiveRun(): void {
    if (
      this.isDevRun ||
      !this.activeRunId ||
      this.pendingEndPhase !== null ||
      this.phase === 'title' ||
      this.phase === 'gameover' ||
      this.phase === 'victory'
    ) {
      return;
    }
    const clearedRoomKeys: string[] = [];
    const visitedRoomKeys: string[] = [];
    const discoveredRoomKeys: string[] = [];
    const collectedPedestalIds: string[] = [];
    for (const room of this.floor.rooms.values()) {
      if (room.cleared) clearedRoomKeys.push(room.key);
      if (room.visited) visitedRoomKeys.push(room.key);
      if (room.discovered) discoveredRoomKeys.push(room.key);
      for (let i = 0; i < room.pedestals.length; i++) {
        if (room.pedestals[i].collected) collectedPedestalIds.push(room.pedestals[i].id);
      }
    }

    const slot: SavedRunSlot = {
      id: this.activeRunId,
      seed: this.floor.seed,
      startedAt: this.activeRunStartedAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      elapsedSeconds: this.runStats.elapsedSeconds,
      floorNumber: this.floorNumber,
      floorTheme: this.floor.theme ?? 'crypt',
      currentRoomKey: this.currentRoom.key,
      roomsCleared: this.runStats.roomsCleared,
      totalRooms: this.runStats.totalCombatRooms,
      enemiesDefeated: this.runStats.enemiesDefeated,
      combatRoomsClearedCount: this.interactionState.combatRoomsClearedCount,
      clearedRoomKeys,
      visitedRoomKeys,
      discoveredRoomKeys,
      collectedPedestalIds,
      player: {
        hp: this.player.stats.hp,
        maxHp: this.player.stats.maxHp,
        shield: this.player.shield,
        maxShield: this.player.maxShield,
        shards: this.player.shards,
        weapons: this.player.weapons.map((w) => ({ ...w })),
        activeWeaponIndex: this.player.activeWeaponIndex,
        offhandRelic: this.player.offhandRelic,
        stats: { ...this.player.stats },
        upgradeStacks: Array.from(this.upgradeStacks.entries()),
      },
      runStats: { ...this.runStats },
    };
    upsertSavedRunSlot(slot);
  }

  private deleteActiveRunSave(): void {
    if (!this.activeRunId) return;
    deleteSavedRunSlot(this.activeRunId);
    this.activeRunId = null;
    this.activeRunStartedAt = null;
  }

  public resumeSavedRun(slotId: string): boolean {
    const save = loadSaveFile();
    const slot = save.savedRuns.find((r) => r.id === slotId);
    if (!slot) return false;

    clearRenderCaches();
    this.audio.unlock();
    this.audio.playGameStart();
    this.isDevRun = false;
    this.activeRunId = slot.id;
    this.activeRunStartedAt = slot.startedAt;
    this.floorNumber = slot.floorNumber;
    this.pendingFloorAdvance = false;
    this.floor = generateDungeonFloor(slot.seed, slot.floorNumber);

    const clearedSet = new Set(slot.clearedRoomKeys);
    const visitedSet = new Set(slot.visitedRoomKeys);
    const discoveredSet = new Set(slot.discoveredRoomKeys);
    const collectedSet = new Set(slot.collectedPedestalIds);

    for (const room of this.floor.rooms.values()) {
      if (clearedSet.has(room.key)) room.cleared = true;
      if (visitedSet.has(room.key)) room.visited = true;
      if (discoveredSet.has(room.key)) room.discovered = true;
      for (let i = 0; i < room.pedestals.length; i++) {
        if (collectedSet.has(room.pedestals[i].id)) {
          room.pedestals[i].collected = true;
        }
      }
    }

    const targetRoom =
      this.floor.rooms.get(slot.currentRoomKey) ?? this.floor.rooms.get(this.floor.startKey)!;
    // Resume safely inside a cleared room or at floor start if the saved room still had living enemies
    this.currentRoom = targetRoom.cleared
      ? targetRoom
      : this.floor.rooms.get(this.floor.startKey)!;

    this.player = createPlayer();
    this.player.stats = { ...slot.player.stats, hp: slot.player.hp, maxHp: slot.player.maxHp };
    this.player.shield = slot.player.shield;
    this.player.maxShield = slot.player.maxShield;
    this.player.shards = slot.player.shards;
    this.player.weapons = slot.player.weapons.map((w) => ({ ...w }));
    this.player.activeWeaponIndex = Math.max(
      0,
      Math.min(this.player.weapons.length - 1, slot.player.activeWeaponIndex)
    );
    this.player.offhandRelic = slot.player.offhandRelic;

    this.runStats = { ...slot.runStats };
    this.resetSimulationState();
    this.upgradeStacks = new Map<UpgradeId, number>(slot.player.upgradeStacks);
    this.interactionState.floorSeed = slot.seed;
    this.interactionState.floorNumber = slot.floorNumber;
    this.interactionState.combatRoomsClearedCount = slot.combatRoomsClearedCount;
    this.cosmetics = loadCosmetics();
    this.syncSharedContexts();
    this.resetRoomEntities(WORLD.ROOM_WIDTH / 2, WORLD.ROOM_HEIGHT / 2, 1.0, 0.55);

    this.phase = 'playing';
    const startTs = performance.now();
    this.lastTimestamp = startTs;
    this.lastStepTimestamp = startTs;
    this.fpsAccumSeconds = 0;
    this.showBanner(getLocalizedFloor(slot.floorNumber, this.settings.language).banner, 'gold', 2.2);
    this.syncBodyState();
    this.emitHud();
    return true;
  }

  protected isDevEnvironment(): boolean {
    return Boolean(import.meta.env && import.meta.env.DEV);
  }

  public startDevFloorRun(floor: FloorNumber, customSeed?: number): void {
    if (!this.isDevEnvironment()) return;
    clearRenderCaches();
    this.audio.unlock();
    const seed = customSeed ?? Math.floor(Math.random() * 9_000_000) + 100_000;
    this.isDevRun = true;
    this.floorNumber = floor;
    this.pendingFloorAdvance = false;
    this.floor = generateDungeonFloor(seed, floor);
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;
    this.player = createPlayer();
    this.runStats = this.createFreshRunStats(seed);
    this.resetSimulationState();
    this.interactionState.floorSeed = seed;
    this.interactionState.floorNumber = floor;

    if (floor >= 2) {
      if (floor === 5) {
        const loadout: ReadonlyArray<readonly [UpgradeId, FloorNumber]> = [
          ['multishot', 1],
          ['heavy', 1],
          ['overclock', 1],
          ['vitality', 1],
          ['multishot', 2],
          ['heavy', 2],
          ['overclock', 2],
          ['vitality', 2],
          ['piercing', 3],
          ['homing', 3],
          ['multishot', 4],
          ['heavy', 4],
          ['overclock', 4],
          ['vitality', 4],
          ['multishot', 5],
          ['heavy', 5],
          ['overclock', 5],
        ];
        for (let i = 0; i < loadout.length; i++) {
          const [upgId, simFloor] = loadout[i];
          const prev = this.upgradeStacks.get(upgId) ?? 0;
          this.player.stats = applyUpgradeToStats(this.player.stats, upgId, prev, simFloor);
          this.upgradeStacks.set(upgId, prev + 1);
        }
        this.player.shards = 48;
        this.player.shield = 2;
        this.player.offhandRelic = 'immortality_totem';
      } else if (floor === 4) {
        const loadout: ReadonlyArray<readonly [UpgradeId, FloorNumber]> = [
          ['multishot', 1],
          ['heavy', 1],
          ['overclock', 1],
          ['vitality', 1],
          ['multishot', 2],
          ['heavy', 2],
          ['overclock', 2],
          ['vitality', 2],
          ['piercing', 3],
          ['homing', 3],
          ['multishot', 4],
          ['heavy', 4],
          ['overclock', 4],
        ];
        for (let i = 0; i < loadout.length; i++) {
          const [upgId, simFloor] = loadout[i];
          const prev = this.upgradeStacks.get(upgId) ?? 0;
          this.player.stats = applyUpgradeToStats(this.player.stats, upgId, prev, simFloor);
          this.upgradeStacks.set(upgId, prev + 1);
        }
        this.player.shards = 38;
        this.player.shield = 2;
        this.player.offhandRelic = 'aegis_core';
      } else {
        const starterUpgrades: UpgradeId[] =
          floor === 2
            ? ['multishot', 'heavy', 'overclock', 'vitality']
            : ['multishot', 'multishot', 'heavy', 'overclock', 'homing', 'piercing', 'vitality'];
        for (let i = 0; i < starterUpgrades.length; i++) {
          const upgId = starterUpgrades[i];
          const prev = this.upgradeStacks.get(upgId) ?? 0;
          const simFloor: FloorNumber = i < 3 ? 1 : floor;
          this.player.stats = applyUpgradeToStats(this.player.stats, upgId, prev, simFloor);
          this.upgradeStacks.set(upgId, prev + 1);
        }
        this.player.shards = floor === 2 ? 16 : 28;
        this.player.shield = floor === 2 ? 1 : 2;
        this.player.offhandRelic = floor === 3 ? 'immortality_totem' : 'emp_pulse';
      }
    }

    this.syncSharedContexts();
    this.roomTransitionAlpha = 0.65;
    this.phase = 'playing';
    const devStartTs = performance.now();
    this.lastTimestamp = devStartTs;
    this.lastStepTimestamp = devStartTs;
    this.fpsAccumSeconds = 0;
    this.showBanner(getLocalizedFloor(floor, this.settings.language).banner, 'gold', 2.4);
    this.syncBodyState();
    this.emitHud();
  }

  public returnToTitle(): void {
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.persistActiveRun();
    }
    this.isDevRun = false;
    this.activeRunId = null;
    this.activeRunStartedAt = null;
    this.floorNumber = 1;
    this.interactionState.floorNumber = 1;
    this.player.frostSlowTimer = 0;
    this.minimapExpanded = false;
    this.pendingFloorAdvance = false;
    this.resetSimulationState();
    this.phase = 'title';
    this.syncBodyState();
    this.emitHud();
  }

  public pauseIfPlaying(): void {
    if (
      this.phase === 'playing' &&
      this.pendingEndPhase === null &&
      !this.pendingFloorAdvance &&
      !this.floorTransitionState &&
      !this.modalOpen
    ) {
      this.togglePause();
    }
  }

  public togglePause(): void {
    if (this.pendingEndPhase !== null || this.pendingFloorAdvance || this.floorTransitionState) return;
    if (this.phase === 'playing') {
      this.clearInputs();
      this.persistActiveRun();
      this.phase = 'paused';
      this.audio.playPauseToggle(true);
    } else if (this.phase === 'paused') {
      this.clearInputs();
      const resumeTs = performance.now();
      this.lastTimestamp = resumeTs;
      this.lastStepTimestamp = resumeTs;
      this.fpsAccumSeconds = 0;
      this.phase = 'playing';
      this.audio.playPauseToggle(false);
    } else {
      return;
    }
    this.syncBodyState();
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.settings = saveSettings({
      ...this.settings,
      muted: this.audio.isMuted(),
    });
    this.emitHud();
  }

  public useOffhand(): void {
    if (
      this.phase !== 'playing' ||
      this.pendingEndPhase !== null ||
      this.pendingFloorAdvance ||
      this.floorTransitionState
    ) {
      return;
    }
    useOffhandRelic(this.combatCtx);
  }

  public reloadWeapon(): void {
    if (this.phase !== 'playing') return;
    const res = triggerPlayerReloadInput(this.player);
    const strings = getStrings(this.settings.language);
    if (res === 'started') {
      this.audio.playReloadStart();
      this.emitHud();
    } else if (res === 'active_success') {
      this.audio.playReload(true);
      this.particles.ring(this.player.x, this.player.y, '#fde047', 20, 0.35);
      this.combatCtx.spawnFloatingText(this.player.x, this.player.y - 22, strings.feedback.activeReload, '#fde047', 1.05);
      this.emitHud();
    } else if (res === 'active_fail') {
      this.audio.playReloadJam();
      this.combatCtx.spawnFloatingText(this.player.x, this.player.y - 22, strings.feedback.reloadJam, '#fb7185', 0.9);
      this.emitHud();
    }
  }

  public toggleDamageNumbers(): void {
    this.updateSettings({ showDamageNumbers: !this.settings.showDamageNumbers });
  }

  public toggleFpsOverlay(): boolean {
    return this.updateSettings({ showFps: !this.settings.showFps }).showFps;
  }

  public toggleMinimapExpanded(): void {
    this.minimapExpanded = !this.minimapExpanded;
    this.emitHud();
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
  }

  public getSettings(): GameSettings {
    return this.settings;
  }

  private syncMusic(): void {
    if (!this.currentRoom || typeof this.audio?.setMusicTrack !== 'function') return;
    const isBossRoom =
      this.currentRoom.type === 'boss' &&
      !this.currentRoom.cleared &&
      this.enemies.some((e) => !e.dying && e.kind === 'boss');
    const track = selectTrackForContext(
      this.phase,
      this.floorNumber,
      isBossRoom,
      this.musicRoomRotation
    );
    this.audio.setMusicTrack(track);
    this.audio.setCombatIntensity(
      this.phase === 'playing' && (isBossRoom || this.isDoorsLocked())
    );
    this.audio.setMusicDucked(this.phase === 'paused' || this.phase === 'upgrade');
  }

  private applySettingsRuntime(prevResolution?: GameSettings['resolution']): void {
    this.audio.setVolumes(
      this.settings.masterVolume,
      this.settings.sfxVolume,
      this.settings.uiVolume,
      this.settings.musicVolume
    );
    this.audio.setMuted(this.settings.muted);
    this.particles.setIntensityScale(getParticleIntensityMultiplier(this.settings.particleIntensity));
    this.input.setKeybinds(this.settings.keybinds);
    if (prevResolution === undefined || prevResolution !== this.settings.resolution) {
      this.input.setResolution(this.settings.resolution);
    }
  }

  public updateSettings(partial: Partial<GameSettings>): GameSettings {
    const prevLanguage = this.settings.language;
    const prevResolution = this.settings.resolution;
    this.settings = saveSettings({
      ...this.settings,
      ...partial,
    });
    if (this.settings.language !== prevLanguage && this.bannerText) {
      this.bannerText = this.translateBannerText(this.bannerText, prevLanguage, this.settings.language);
    }
    this.applySettingsRuntime(prevResolution);
    this.emitHud();
    return this.settings;
  }

  private translateBannerText(text: string, fromLang: Language, toLang: Language): string {
    const fromDict = DICTIONARY[fromLang];
    const toDict = DICTIONARY[toLang];
    for (const key of Object.keys(fromDict.feedback) as Array<keyof typeof fromDict.feedback>) {
      if (fromDict.feedback[key] === text) {
        return toDict.feedback[key];
      }
    }
    for (const key of Object.keys(fromDict.rooms) as Array<keyof typeof fromDict.rooms>) {
      if (fromDict.rooms[key].toUpperCase() === text) {
        return toDict.rooms[key].toUpperCase();
      }
    }
    for (const key of [1, 2, 3] as FloorNumber[]) {
      if (fromDict.floors[key].banner === text) {
        return toDict.floors[key].banner;
      }
    }
    return text;
  }

  public resetSettingsToDefault(): GameSettings {
    const prevLanguage = this.settings.language;
    const prevResolution = this.settings.resolution;
    this.settings = resetSettings();
    if (this.settings.language !== prevLanguage && this.bannerText) {
      this.bannerText = this.translateBannerText(this.bannerText, prevLanguage, this.settings.language);
    }
    this.applySettingsRuntime(prevResolution);
    this.emitHud();
    return this.settings;
  }

  public playUiHover(): void {
    this.audio.playUiHover();
  }

  public playUiClick(): void {
    this.audio.playUiClick();
  }

  public playSettingsSample(): void {
    this.audio.playSettingsSample();
  }

  public teleportToRoom(targetKey: string): boolean {
    if (
      this.phase !== 'playing' ||
      this.floorTransitionState !== null ||
      this.pendingEndPhase !== null ||
      this.isDoorsLocked() ||
      targetKey === this.currentRoom.key
    ) {
      return false;
    }
    const target = this.floor.rooms.get(targetKey);
    if (!target || !target.visited || !target.cleared) return false;

    this.audio.unlock();
    this.audio.playTeleport();
    this.currentRoom = target;
    this.musicRoomRotation++;
    this.syncMusic();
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
    this.showBanner(getLocalizedRoomLabel(target.type, this.settings.language).toUpperCase(), 'info', 1.2);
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
      const reachedEnd = this.floorNumber >= WORLD.TOTAL_FLOORS;
      this.phase = reachedEnd ? 'victory' : 'playing';
      if (reachedEnd) {
        this.deleteActiveRunSave();
      } else {
        this.persistActiveRun();
      }
      if (reachedEnd && !this.isDevRun) {
        this.records = recordRunResult(
          this.runStats.roomsCleared,
          this.runStats.enemiesDefeated,
          true,
          undefined,
          this.floorNumber
        );
      }
    } else {
      this.phase = 'playing';
      this.persistActiveRun();
    }
    this.syncBodyState();
    this.emitHud();
  }

  private applyNamedUpgrade(id: UpgradeId): void {
    const prevStacks = this.upgradeStacks.get(id) ?? 0;
    const prevSynergies = new Set(getActiveSynergies(this.upgradeStacks));
    this.player.stats = applyUpgradeToStats(this.player.stats, id, prevStacks, this.floorNumber);
    this.upgradeStacks.set(id, prevStacks + 1);
    this.runStats.upgradesCollected++;

    const def = UPGRADE_CATALOG[id];
    const locUpgrade = getLocalizedUpgrade(id, this.settings.language);
    this.particles.ring(this.player.x, this.player.y, def.accent, 18, 0.45);
    this.particles.burst(this.player.x, this.player.y, def.accent, 18, 80, 240, 3, 6, 0.25, 0.55);

    const unlocked = getActiveSynergies(this.upgradeStacks).find((s) => !prevSynergies.has(s));
    if (unlocked) {
      const synDef = SYNERGY_CATALOG[unlocked];
      const strings = getStrings(this.settings.language);
      const synLoc = strings.synergies[unlocked];
      this.audio.playSynergyUnlocked();
      if (!this.isDevRun) {
        if (unlockAchievement('first_synergy').isNew) {
          this.audio.playAchievementUnlock();
        }
      }
      this.audio.playItemReveal();
      this.particles.ring(this.player.x, this.player.y, synDef.accent, 28, 0.55);
      this.particles.ring(this.player.x, this.player.y, synDef.secondaryAccent, 20, 0.45);
      this.itemRevealState = {
        info: {
          title: strings.feedback.itemObtainedTitle,
          name: synLoc.name,
          subtitle: synLoc.effect,
          accent: synDef.accent,
          kind: 'synergy',
          upgradeId: id,
        },
        timer: 2.8,
        duration: 2.8,
      };
      this.showBanner(
        strings.feedback.synergyUnlockedFmt.replace('{name}', synLoc.name.toUpperCase()),
        'gold',
        2.3
      );
    } else {
      this.showBanner(locUpgrade.name.toUpperCase(), 'gold', 1.7);
    }
  }

  private equipOffhandRelic(relicId: OffhandRelicId): void {
    const def = OFFHAND_RELIC_CATALOG[relicId];
    this.player.offhandRelic = relicId;
    this.audio.playRelicPickup();
    this.audio.playItemReveal();
    if (!this.isDevRun) {
      if (unlockAchievement('relic_master').isNew) {
        this.audio.playAchievementUnlock();
      }
    }
    this.particles.ring(this.player.x, this.player.y, def.accent, 20, 0.45);
    this.particles.burst(this.player.x, this.player.y, def.glowColor, 14, 60, 190, 2.5, 5, 0.2, 0.42, 'diamond');
    const strings = getStrings(this.settings.language);
    const locRelic = getLocalizedRelic(relicId, this.settings.language);
    this.itemRevealState = {
      info: {
        title: strings.feedback.itemObtainedTitle,
        name: locRelic.name,
        subtitle: locRelic.shortRole,
        accent: def.accent,
        kind: 'relic',
        relicId,
      },
      timer: 2.6,
      duration: 2.6,
    };
    this.showBanner(locRelic.name.toUpperCase(), 'gold', 1.8);
    this.emitHud();
  }

  public dismissItemReveal(): void {
    if (!this.itemRevealState) return;
    this.itemRevealState = null;
    this.emitHud();
  }

  public refreshCosmetics(): void {
    this.cosmetics = loadCosmetics();
    this.emitHud();
  }

  public selectWeaponIndex(idx: number): boolean {
    if (idx < 0 || idx >= this.player.weapons.length) return false;
    if (this.player.activeWeaponIndex === idx) return true;
    this.player.activeWeaponIndex = idx;
    this.player.reloadTimer = 0;
    this.player.reloadDuration = 0;
    this.player.activeReloadLocked = false;
    this.audio.playUiClick();
    this.emitHud();
    return true;
  }

  public cycleWeapon(delta: number): void {
    if (this.player.weapons.length <= 1) return;
    const len = this.player.weapons.length;
    const next = (this.player.activeWeaponIndex + (delta >= 0 ? 1 : -1) + len) % len;
    this.selectWeaponIndex(next);
  }

  public equipLootWeapon(weaponId: WeaponId): void {
    const existingIdx = this.player.weapons.findIndex((w) => w.id === weaponId);
    const def = WEAPON_CATALOG[weaponId];
    const loc = getStrings(this.settings.language).weapons[weaponId] ?? {
      name: def.name,
      shortRole: def.shortRole,
    };
    if (existingIdx >= 0) {
      this.selectWeaponIndex(existingIdx);
      return;
    }
    this.player.weapons.push(createWeaponInstance(weaponId, 1));
    this.player.activeWeaponIndex = this.player.weapons.length - 1;
    this.player.reloadTimer = 0;
    this.player.reloadDuration = 0;
    this.audio.playWeaponPickup?.();
    this.audio.playItemReveal();
    this.particles.ring(this.player.x, this.player.y, def.accent, 26, 0.52);
    this.particles.burst(this.player.x, this.player.y, def.accent, 18, 70, 220, 3, 5.5, 0.2, 0.45, 'diamond');
    this.itemRevealState = {
      info: {
        title: getStrings(this.settings.language).feedback.itemObtainedTitle,
        name: loc.name,
        subtitle: loc.shortRole,
        accent: def.accent,
        kind: 'weapon',
        weaponId,
      },
      timer: 2.8,
      duration: 2.8,
    };
    this.showBanner(`${loc.name.toUpperCase()}!`, 'gold', 2.0);
    this.emitHud();
  }

  public upgradeActiveWeapon(): boolean {
    if (this.phase !== 'playing') return false;
    const w = this.player.weapons[this.player.activeWeaponIndex] ?? this.player.weapons[0];
    if (!w) return false;
    const cost = getWeaponUpgradeCost(w.level ?? 1);
    const strings = getStrings(this.settings.language);
    if (cost === null) {
      this.combatCtx.spawnFloatingText(this.player.x, this.player.y - 22, strings.feedback.weaponMaxLevel, '#fde047', 0.9);
      return false;
    }
    if (this.player.shards < cost) {
      this.combatCtx.spawnFloatingText(
        this.player.x,
        this.player.y - 22,
        strings.feedback.missingShardsFmt.replace('{count}', String(cost - this.player.shards)),
        '#fb7185',
        0.9
      );
      return false;
    }
    this.player.shards -= cost;
    w.level = (w.level ?? 1) + 1;
    const def = WEAPON_CATALOG[w.id];
    const scaled = getWeaponScaledStats(def, w.level);
    w.magSize = scaled.magSize;
    w.magAmmo = scaled.magSize;
    this.audio.playWeaponUpgrade?.();
    this.particles.ring(this.player.x, this.player.y, '#fde047', 24, 0.48);
    this.particles.burst(this.player.x, this.player.y, def.accent, 14, 60, 190, 2.5, 5, 0.18, 0.4, 'diamond');
    this.combatCtx.spawnFloatingText(
      this.player.x,
      this.player.y - 26,
      `${def.name} LV.${w.level}!`,
      '#fde047',
      1.12
    );
    this.emitHud();
    return true;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public setTouchMove(x: number, y: number): void {
    this.input.setTouchMove(x, y);
  }

  public setTouchAim(angle: number, active: boolean, firing: boolean): void {
    this.input.setTouchAim(angle, active, firing);
  }

  public setTouchMode(active: boolean): void {
    this.input.setTouchMode(active);
  }

  public setPortraitBlocked(blocked: boolean): void {
    this.portraitBlocked = blocked;
  }

  public clearTouchInput(): void {
    this.input.clearTouch();
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public triggerDash(): void {
    if (
      this.phase !== 'playing' ||
      this.pendingEndPhase !== null ||
      this.pendingFloorAdvance ||
      this.floorTransitionState
    ) {
      return;
    }
    this.audio.unlock();
    this.player.dashBufferTimer = Math.max(this.player.dashBufferTimer, 0.14);
  }

  public triggerReload(): void {
    if (
      this.phase !== 'playing' ||
      this.pendingEndPhase !== null ||
      this.pendingFloorAdvance ||
      this.floorTransitionState
    ) {
      return;
    }
    this.audio.unlock();
    this.reloadWeapon();
  }

  public triggerInteract(): void {
    if (
      this.phase !== 'playing' ||
      this.pendingEndPhase !== null ||
      this.pendingFloorAdvance ||
      this.floorTransitionState
    ) {
      return;
    }
    this.audio.unlock();
    this.interactionState.interactPressed = true;
  }

  public triggerUseOffhand(): void {
    if (
      this.phase !== 'playing' ||
      this.pendingEndPhase !== null ||
      this.pendingFloorAdvance ||
      this.floorTransitionState
    ) {
      return;
    }
    this.audio.unlock();
    this.useOffhand();
  }

  public triggerPause(): void {
    this.audio.unlock();
    this.togglePause();
  }

  private hasInteractivePromptInRoom(): boolean {
    if (this.currentRoom.floorExitPortal?.active) return true;
    for (let i = 0; i < this.currentRoom.pedestals.length; i++) {
      const p = this.currentRoom.pedestals[i];
      if (!p.collected && p.cost > 0) return true;
    }
    return false;
  }

  private clearInputs(): void {
    this.input.clear();
    this.interactionState.interactPressed = false;
    this.player.dashBufferTimer = 0;
  }

  private syncBodyState(): void {
    this.syncMusic();
    if (typeof document === 'undefined') return;
    document.body.dataset.state = this.phase === 'victory' ? 'gameover' : this.phase;
    document.body.dataset.phase = this.phase;
  }

  private showBanner(text: string, tone: 'info' | 'danger' | 'gold', duration = 1.6): void {
    this.bannerText = text;
    this.bannerTone = tone;
    this.bannerTimer = duration;
  }

  private spawnPickup(
    kind: PickupEntity['kind'],
    x: number,
    y: number,
    value = 1,
    magnetized = false,
    relicId?: OffhandRelicId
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
      relicId,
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
    this.player.frostSlowTimer = 0;
    this.player.afterimages.length = 0;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, invuln);

    this.projectiles.length = 0;
    this.beams.length = 0;
    if (this.explosions) this.explosions.length = 0;
    this.floatingTexts.length = 0;
    this.particles.clear();
    this.enemies.length = 0;
    this.roomTransitionAlpha = fadeAlpha;
  }

  private update(dt: number): void {
    if (this.phase === 'title' || this.phase === 'playing') {
      this.elapsedTime += dt;
    }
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
    updateExplosions(this.explosions, dt);
    updateRoomDecals(this.currentRoom.decals, dt);
    updateCombatEffects(this.beams, this.floatingTexts, dt);

    if (this.bossIntroState) {
      this.bossIntroState.timer -= dt;
      if (this.bossIntroState.timer <= 0) {
        this.bossIntroState = null;
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    if (this.itemRevealState) {
      this.itemRevealState.timer -= dt;
      if (this.itemRevealState.timer <= 0) {
        this.itemRevealState = null;
        this.emitHud();
      }
    }

    if (this.floorTransitionState) {
      this.stepFloorTransition(dt);
      return;
    }

    if (this.pendingFloorAdvance) {
      updatePickups(this.interactionCtx, dt);
      this.endBeatTimer -= dt;
      if (this.endBeatTimer <= 0) {
        this.pendingFloorAdvance = false;
        this.advanceToNextFloor();
      }
      return;
    }

    if (this.pendingEndPhase !== null) {
      this.endBeatTimer -= dt;
      if (this.endBeatTimer <= 0) {
        const finalPhase = this.pendingEndPhase;
        this.pendingEndPhase = null;
        this.phase = finalPhase;
        if (finalPhase === 'victory') {
          this.audio.playVictoryFanfare();
        } else {
          this.audio.playGameOver();
        }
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

    const touchAim = this.input.getTouchAimState();
    if (this.input.isTouchMode()) {
      if (touchAim.active) {
        this.touchFallbackAngle = touchAim.angle;
        this.hasTouchFallbackAngle = true;
      } else if (!this.hasTouchFallbackAngle && Math.hypot(move.x, move.y) > 0.12) {
        this.touchFallbackAngle = Math.atan2(move.y, move.x);
      }
      const projected = projectTouchAimToWorld({
        playerX: this.player.x,
        playerY: this.player.y,
        aimAngle: this.touchFallbackAngle,
      });
      this.input.mouseWorldX = projected.worldX;
      this.input.mouseWorldY = projected.worldY;
      this.playerInput.aimWorldX = projected.worldX;
      this.playerInput.aimWorldY = projected.worldY;
      this.playerInput.firing = touchAim.firing;
    } else {
      this.playerInput.aimWorldX = this.input.mouseWorldX;
      this.playerInput.aimWorldY = this.input.mouseWorldY;
      this.playerInput.firing = this.input.mouseDown || this.input.consumeFireBuffered();
    }

    updatePlayer(
      this.player,
      this.playerInput,
      this.currentRoom.obstacles,
      this.currentRoom.doors,
      this.isDoorsLocked(),
      dt,
      this.playerCallbacks
    );

    if (this.player.dashTimer <= 0 && Math.hypot(this.player.vx, this.player.vy) > 95) {
      const stepCycle = Math.floor(this.player.walkPhase / Math.PI);
      if (stepCycle !== this.lastStepCycle) {
        this.lastStepCycle = stepCycle;
        this.audio.playFootstep();
      }
    } else {
      this.lastStepCycle = -1;
    }

    updateRoomInteractions(this.interactionCtx, dt);
    updateRoomPortals(this.interactionCtx, dt);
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
    updateCombatZones(
      this.interactionCtx,
      (amt, sx, sy) => damagePlayer(this.combatCtx, amt, sx, sy),
      (enemy, amt, sx, sy) => {
        const dx = enemy.x - sx;
        const dy = enemy.y - sy;
        const len = Math.hypot(dx, dy) || 1;
        damageEnemy(this.combatCtx, enemy, amt, dx / len, dy / len, 110);
      },
      dt
    );
    updateFloorExitPortal(this.interactionCtx, dt, (targetFloor) => {
      this.beginFloorTransition(targetFloor);
    });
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
      boss !== null ||
      this.hasInteractivePromptInRoom();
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

  protected beginFloorTransition(targetFloor: FloorNumber): void {
    if (this.floorTransitionState || this.pendingEndPhase !== null) return;
    this.clearInputs();
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.dashTimer = 0;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 2.5);
    this.projectiles.length = 0;
    this.enemies.length = 0;
    this.audio.playTeleport();
    this.floorTransitionState = {
      stage: 'fade_out',
      targetFloor,
      timer: 0.45,
      alpha: 0,
    };
    this.emitHud();
  }

  private stepFloorTransition(dt: number): void {
    const tr = this.floorTransitionState;
    if (!tr) return;
    tr.timer -= dt;

    if (tr.stage === 'fade_out') {
      tr.alpha = clamp(1 - tr.timer / 0.45, 0, 1);
      if (tr.timer <= 0) {
        this.advanceToNextFloor(tr.targetFloor);
        tr.stage = 'title_hold';
        tr.timer = 1.2;
        tr.alpha = 1;
      }
    } else if (tr.stage === 'title_hold') {
      tr.alpha = 1;
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 1.4);
      if (tr.timer <= 0) {
        tr.stage = 'fade_in';
        tr.timer = 0.52;
        tr.alpha = 1;
      }
    } else {
      tr.alpha = clamp(tr.timer / 0.52, 0, 1);
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.8);
      if (tr.timer <= 0) {
        this.floorTransitionState = null;
        if (this.portraitBlocked) {
          this.pauseIfPlaying();
        }
        this.emitHud();
        return;
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.04) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private advanceToNextFloor(explicitTarget?: FloorNumber): void {
    clearRenderCaches();
    this.floorNumber = Math.min(
      WORLD.TOTAL_FLOORS,
      explicitTarget ?? this.floorNumber + 1
    ) as FloorNumber;
    const nextSeed = Math.floor(Math.random() * 9_000_000) + 100_000;
    this.floor = generateDungeonFloor(nextSeed, this.floorNumber);
    this.currentRoom = this.floor.rooms.get(this.floor.startKey)!;

    let newCombatRooms = 0;
    for (const room of this.floor.rooms.values()) {
      if (room.type === 'combat' || room.type === 'challenge' || room.type === 'boss') newCombatRooms++;
    }
    this.runStats.totalCombatRooms += newCombatRooms;
    this.interactionState.floorSeed = nextSeed;
    this.interactionState.floorNumber = this.floorNumber;
    this.player.aegisTimer = 0;
    this.player.aegisHitCooldown = 0;
    this.player.totemFlashTimer = 0;
    this.player.empWaveTimer = 0;
    this.player.frostSlowTimer = 0;

    this.syncSharedContexts();
    this.resetRoomEntities(WORLD.ROOM_WIDTH / 2, WORLD.ROOM_HEIGHT / 2, 1.1, 0.45);
    this.musicRoomRotation = (this.musicRoomRotation ?? 0) + 1;
    if (typeof this.audio.playFloorAdvance === 'function') {
      this.audio.playFloorAdvance();
    } else {
      this.audio.playDoorOpen();
    }
    if (typeof this.syncMusic === 'function') this.syncMusic();
    if (typeof this.persistActiveRun === 'function') this.persistActiveRun();
    this.showBanner(
      getLocalizedFloor(this.floorNumber, this.settings.language).banner,
      'gold',
      2.6
    );
    this.emitHud();
  }

  private getBossIdForFloor(floorNumber: FloorNumber): BossId {
    if (floorNumber === 2) return 'ibera_lord';
    if (floorNumber === 3) return 'nameless';
    if (floorNumber === 4) return 'crucible';
    if (floorNumber === 5) return 'cryo_seraph';
    return 'warden';
  }

  private transitionToRoom(dir: Direction): void {
    const nextRoom = getNeighborRoom(this.floor, this.currentRoom, dir);
    if (!nextRoom) return;

    this.currentRoom = nextRoom;
    this.syncSharedContexts();
    markRoomAndNeighborsDiscovered(this.floor, nextRoom);

    const entry = getEntryPositionForDoor(dir);
    this.resetRoomEntities(entry.x, entry.y, 0.5, 0.82);

    const strings = getStrings(this.settings.language);

    if (!nextRoom.cleared && nextRoom.spawns.length > 0) {
      for (let i = 0; i < nextRoom.spawns.length; i++) {
        const spec = nextRoom.spawns[i];
        let ex = spec.x;
        let ey = spec.y;
        if (dist(ex, ey, entry.x, entry.y) < 175) {
          const safe = findClearFloorPoint(
            WORLD.ROOM_WIDTH - entry.x,
            WORLD.ROOM_HEIGHT - entry.y,
            nextRoom.obstacles,
            34,
            nextRoom.doors
          );
          ex = safe.x;
          ey = safe.y;
        }
        const enemy = createEnemy(
          this.nextEntityId++,
          spec.kind,
          ex,
          ey,
          this.floorNumber,
          spec.eliteModifier
        );
        this.enemies.push(enemy);
        if (enemy.kind === 'boss') {
          this.bossGhostHp = enemy.maxHp;
          const bId: BossId = enemy.bossId ?? this.getBossIdForFloor(this.floorNumber);
          this.bossIntroState = { bossId: bId, timer: 2.4, duration: 2.4 };
        }
      }
      this.audio.playDoorLock();
      if (nextRoom.type === 'boss') {
        const bId: BossId = this.getBossIdForFloor(this.floorNumber);
        const bossBanner =
          bId === 'warden' ? strings.feedback.bannerWarden : strings.bosses[bId].name;
        this.audio.playBossIntro();
        this.showBanner(bossBanner, 'danger', 2.2);
        this.combatCtx.addTrauma(0.35);
      } else if (nextRoom.type === 'challenge') {
        this.audio.playSpecialRoomEnter();
        this.showBanner(strings.feedback.bannerRoomChallenge, 'danger', 1.8);
        this.combatCtx.addTrauma(0.2);
      }
    } else if (nextRoom.type === 'treasure') {
      this.audio.playSpecialRoomEnter();
      this.showBanner(strings.feedback.bannerRoomTreasure, 'gold', 1.3);
    } else if (nextRoom.type === 'shop') {
      this.showBanner(strings.feedback.bannerRoomShop, 'info', 1.2);
    }

    this.musicRoomRotation++;
    this.syncMusic();
    if (nextRoom.cleared) {
      this.persistActiveRun();
    }
    this.emitHud();
  }

  private openUpgradeModal(victoryAfter: boolean): void {
    this.upgradeChoices = rollUpgradeChoices(3, Math.random, this.floorNumber);
    this.pendingVictoryAfterUpgrade = victoryAfter;
    this.clearInputs();
    this.phase = 'upgrade';
    this.audio.playUpgradePickup();
    this.syncBodyState();
    this.emitHud();
  }

  private updateEnemiesStep(dt: number): void {
    const wasLocked = this.isDoorsLocked();
    updateEnemies(this.enemies, this.player, this.currentRoom.obstacles, dt, this.enemyCallbacks);
    if (wasLocked && !this.isDoorsLocked()) {
      this.syncMusic();
      this.persistActiveRun();
    }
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
        this.input.pointerNormY,
        this.settings.retroEffects
      );
      return;
    }

    const shakeScale = this.settings.screenShakeScale;
    const shakeMag = computeScaledShake(this.trauma, shakeScale);
    const activeDef = WEAPON_CATALOG.pulse;
    const reticleSpread = clamp(
      0.1 +
        Math.min(0.3, Math.max(0, this.player.stats.projectileCount - 1) * 0.12) +
        (this.player.fireCooldown > 0
          ? Math.min(0.25, (this.player.fireCooldown / Math.max(0.08, activeDef.cooldown)) * 0.22)
          : 0),
      0,
      1
    );
    renderGameFrame(this.ctx, this.input.viewport, {
      room: this.currentRoom,
      floorSeed: this.floor.seed,
      doorsLocked: this.isDoorsLocked(),
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      beams: this.beams,
      explosions: this.explosions,
      particles: this.particles.items,
      floatingTexts: this.floatingTexts,
      playerSkin: this.cosmetics.equippedPlayerSkin,
      monsterSkin: this.cosmetics.equippedMonsterSkin,
      mouseWorldX: this.input.mouseWorldX,
      mouseWorldY: this.input.mouseWorldY,
      showReticle: this.phase === 'playing',
      reticleShape: this.settings.reticleShape,
      reticleColor: this.settings.reticleColor,
      reticleSpread,
      language: this.settings.language,
      shakeOffsetX: (Math.random() * 2 - 1) * shakeMag + this.traumaBiasX * shakeScale,
      shakeOffsetY: (Math.random() * 2 - 1) * shakeMag + this.traumaBiasY * shakeScale,
      time: this.elapsedTime,
      roomTransitionAlpha: this.roomTransitionAlpha,
      lowHpPulse: this.player.stats.hp <= 2 ? 0.55 + Math.sin(this.elapsedTime * 7) * 0.45 : 0,
      floorNumber: this.floor.floorNumber,
      floorTheme: this.floor.theme,
      keybinds: this.settings.keybinds,
      visualQuality: this.settings.visualQuality,
      particleIntensity: this.settings.particleIntensity,
      retroEffects: this.settings.retroEffects,
      trauma: this.trauma,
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
        showDamageNumbers: this.settings.showDamageNumbers,
        bannerText: this.bannerText,
        bannerTone: this.bannerTone,
        settings: this.settings,
        fps: this.currentFps,
        records: this.records,
        minimapExpanded: this.minimapExpanded,
        bossIntro: this.bossIntroState,
        itemReveal: this.itemRevealState
          ? {
              ...this.itemRevealState.info,
              alpha: Math.min(
                1,
                Math.min(
                  (this.itemRevealState.duration - this.itemRevealState.timer) / 0.2,
                  this.itemRevealState.timer / 0.35
                )
              ),
            }
          : null,
        floorTransition: this.floorTransitionState
          ? {
              stage: this.floorTransitionState.stage,
              floorNumber: this.floorTransitionState.targetFloor,
              alpha: this.floorTransitionState.alpha,
            }
          : null,
        metaCoins: this.cosmetics.coins,
      })
    );
  }
}
