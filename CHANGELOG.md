# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- **BETA Status Branding**: added `BETA` badge and discreet active-development notice in the Title screen (ES/EN), updated `<title>` to include `(Beta)`, and added prominent BETA notices at the top of `README.md` and `README.es.md`.
- **Floor 3+ Tier 2 Upgrades & Pulse Carbine Synergies**: added 4 `minFloor: 3` passive upgrades (`explosive_rounds`, `chain_lightning`, `cryo_rounds`, `shield_siphon` — never rolled in Floors 1–2) and 2 automatic Pulse Carbine synergies (`prism_beam_synergy` = Piercing + Ricochet, `plasma_cannon_synergy` = Multishot + Heavy), with unlock banners, Armory reference cards, custom SVG icons, and 100% ES/EN parity.

### Changed
- **Boss Rebalance (Floors 2–5; Floor 1 Warden intact at `540 HP`)**: tightened raw HP and phase-gate invulnerability for faster, punchier fights — **Ibera Lord** `2400 -> 1350 HP` (`4` segments / `2.0 s`), **Nameless** `3600 -> 2100 HP` (`4` segments / `2.4 s`), **The Crucible** `4600 -> 2700 HP` (`4` segments / `2.4 s`), and **Cryo-Seraph** `5800 -> 3400 HP` (`5` segments / `2.4 s`); phase gates now advance 1 phase per gate directly.
- **Tighter Floors 3–5 Pacing**: reduced generated room count on Floors 3, 4, and 5 from `16–20` to `11–14` rooms (always keeping Start, Shop, 2 Treasure, and Boss rooms); Floors 1 and 2 remain untouched at `16–20`.

## [2.1.0] - 2026-12-26

### Added
- **5-Floor Campaign — Floor 4 (The Foundry) & Floor 5 (Zero Chamber)**:
  - Extended progression to `WORLD.TOTAL_FLOORS = 5`: defeating `nameless` (F3) opens the portal to Floor 4, defeating **The Crucible** (F4) opens the portal to Floor 5, and defeating **Cryo-Seraph** (F5) triggers final campaign `victory` (`completedFloors >= 5`). Floors 1–3 gameplay, stats, and generation remain unchanged.
  - **Floor 4 — The Foundry (`foundry`):** 3 new enemies (`forjador` magma pool slammer, `piroclasto` short-range flame cone, `brasa` agile skirmisher with telegraphed death `ember_nova`) scaled at `hpMult = 3.4` / `speedMult = 1.19` (`6–9` enemies/room, up to `2` elites at `24%`), **The Crucible** boss (`4600 HP`, `4` phases / `12` segments, `5.8 s` phase gates, clean arena with zero hazards or `bb0`, `seismic_ring`, alternating `magma_lane`, spaced slag orbs, capped `brasa` summons), basalt/magma 2.5D tileset, `vent` wall lights, warm `LightBuffer` ambient, rising embers, and Floor 4 economy (`heal 22`, `shield 30`, `upgrade 38`, `reroll 17 + 10r`, relic cost `×1.95`, urn hearts `4%/2%`).
  - **Floor 5 — Zero Chamber (`cryo`):** 3 new enemies (`prisma` splitting crystal orb into 3 non-recursive shards, `glaciar` slowing `frost_zone` + ice lance, `serafin` geometric ring & cross volleys) scaled at `hpMult = 4.0` / `speedMult = 1.24` (`6–10` enemies/room, up to `3` elites at `28%`), final boss **Cryo-Seraph** (`5800 HP`, `5` phases / `15` segments, `5.2 s` phase gates, clean arena with zero hazards or `bb0`, star-rose volleys, `2–4` rotating `prism_beam` rays, `star_fall` + periphery `frost_zone`, capped `prisma`/`serafin` summons), glacial crystal & marble 2.5D tileset, `prism` wall lights, cold `LightBuffer` ambient, drifting starlight, and Floor 5 economy (`heal 26`, `shield 36`, `upgrade 45`, `reroll 20 + 12r`, relic cost `×2.25`, urn hearts `3%/1%`).
  - Expanded pre-baked `{ base, emissive, flash }` sprites (19 common enemies, 5 articulated bosses), Bestiary (`24` entries), `DEV · Piso 4 / 5` (`grid-cols-2` responsive grid), `?floor=4` / `?floor=5`, full ES/EN parity, and `completedFloors` record migration preserving legacy `v2.0.1` `bestFloor` and `victories`.

### Fixed
- **Pre-2.1.0 Audit Fixes**:
  - `emp_pulse` now clears pending `ember_nova` and `star_fall` zones alongside `vortex_pull` and `mortar_strike` while keeping boss structural zones (`magma_lane`, `seismic_ring`, `prism_beam`) intact.
  - Phase-gate transitions now clear residual `magma_lane`/`seismic_ring` on **The Crucible** and `prism_beam`/`star_fall`/`frost_zone` on **Cryo-Seraph**, and keep **Cryo-Seraph** anchored (`vx = vy = 0`) while rotating `prism_beam` rays are active.
  - `frostSlowTimer` now clears inside `resetRoomEntities` and `returnToTitle`; `splitPrismProjectile` resolves safe shard spawn positions via `findClearMinionSpot` against obstacles/pillars.
  - Improved legacy Floor 4 record migration fallback (`bestFloor >= 4 ? 4 : 3` when `completedFloors` is absent) and added a dark outer rim to bright Zero Chamber enemy projectiles (`#e0f2fe`/`#bae6fd`) for legibility over white `prism_beam` rays.
  - Bumped application version to `2.1.0` (`package.json`, `package-lock.json`, `vite.config.ts`, `src/game/issueReport.ts`, `src/game/updater.ts`, `electron/main.cjs`) and rotated Service Worker cache to `neon-crypt-v5` (`public/sw.js`).

## [2.0.1] - 2026-12-23

### Fixed
- **Ibera Lord without Projectiles (Floor 2)**:
  - Removed radial spiral bullet bursts and post-dash bolt bursts from `updateIberaLordAI` (`src/game/floorEnemies.ts`), leaving electrified `water_wave` sweeps with safe dodge gaps, telegraphed dashes with clearer recovery windows and `electric_trail`, and capped `chispa` summons (`2` in Phase 1, `3` in Phases 2–3), with telegraph/impact shockwave rings. Floor 1 (Warden) and Floor 3 (Nameless) remain unchanged.
- **HUD Heart Cap Stuck at 5**:
  - Fixed `vitality` diminishing returns in `src/game/upgrades.ts`, where `maxGain` dropped to `0` once `previousStacks >= 2` on Floors 2–3 (preventing `maxHp` from ever exceeding `9–10` HP / `5` heart slots because the geometric halving series converged below `+4`). Floor 2+ repeat stacks now always grant `+1` half-heart (`50%` of Floor 1's `+2` half-hearts) up to `MAX_PLAYER_HP = 20` (`10` full hearts), while Floor 1 stays untouched.
  - Updated `GameHud.tsx` and `Icons.tsx` so hearts and shields wrap cleanly in compact rows (smaller `18px` hearts on touch devices with `>5` hearts) without clipping or colliding with the center boss bar or minimap on `740×360` / `844×390` mobile screens.
- Bumped application version to `2.0.1` (`package.json`, `package-lock.json`, `vite.config.ts`, `src/game/issueReport.ts`, `src/game/updater.ts`, `electron/main.cjs`) and rotated Service Worker cache to `neon-crypt-v4` (`public/sw.js`).

## [2.0.0] - 2026-12-23

### Changed
- **Offhand Relics System & Ibera Lord Clean Arena**:
  - Removed the 7 special weapons (`scatter_blaster`, `railgun`, `plasma_smg`, `plasma_launcher`, `ricochet_disc`, `arc_cannon`, `sonic_wave`), ammo reserves, ammo pickups, and `shop_weapon`/`shop_ammo` pedestals — leaving **`Pulse Carbine`** as the sole infinite primary weapon with active reload (`×1.45` empowered shots) and full passive upgrade scaling.
  - Added pure offhand relic module (`src/game/offhand.ts`) and 1-slot **Offhand Relic** system with 4 pre-baked sprites (`src/game/sprites.ts`), SVGs (`src/components/Icons.tsx`), procedural SFX (`src/game/audio.ts`), shop/treasure pedestals (`shop_relic`, `relic_free`), and elite/boss/crate drops:
    - **Healing Potion (`healing_potion`):** active `+3 HP` instant heal (refuses to consume at full HP).
    - **Aegis Core (`aegis_core`):** active full shield refill + `2.5 s` visible damage-immune energy dome.
    - **Immortal Totem (`immortality_totem`):** passive auto-revive on lethal hit (`50%` max HP min 2, full shield, `2.2 s` invulnerability, clears enemy projectiles within `320 px`, golden shockwave & chime; pressing Use refuses to waste it).
    - **EMP Pulse (`emp_pulse`):** active room-wide wave clearing all hostile projectiles, pending `mortar_strike` zones, and `vortex_pull` zones while stunning common enemies for `2.0 s` without affecting boss invulnerability windows, phase transitions, or `bossClones`.
  - Updated PC controls (`useOffhand` bound to `Q` / `E` / `2` with legacy `prevWeapon` migration), mobile `TouchControls` (relic button with `AUTO` badge on Totem), `GameHud` `WeaponDock` (`z-30` preserved), `ArmoryModal` (Relics tab), and ES/EN `src/game/i18n.ts`.
  - Removed environmental hazard pulses (`spikes` / `laser_emitter`) and the center explosive barrel (`bb0`) from **Ibera Lord**'s Floor 2 arena so the encounter focuses purely on its own electrified waves, dashes, and Chispa summons (Floor 1 Warden and Floor 3 Nameless unchanged).
- Bumped application version from `1.2.1` to `2.0.0` (`package.json`, `package-lock.json`, `vite.config.ts`, `src/game/issueReport.ts`, `src/game/updater.ts`, `electron/main.cjs`) and rotated Service Worker cache to `neon-crypt-v3` (`public/sw.js`).

### Fixed
- **Pre-2.0.0 Audit Hardening**:
  - Protected equipped offhand relics (especially `immortality_totem`) from accidental overwrite by requiring explicit interact (`F` / touch Interact) on `relic_free` pedestals and `'relic'` pickups when a relic is already equipped, and blocked buying duplicate equipped relics in `shop_relic` without charging Shards.
  - Added `aegisHitCooldown` (`0.2 s`) when absorbing damage with `aegisTimer` to prevent audio/text spam during continuous contact or void hazards, and cleared `aegisTimer`, `aegisHitCooldown`, `totemFlashTimer`, and `empWaveTimer` upon advancing to the next floor.
  - Exported `clearAllRenderResources()` (`src/game/renderer.ts`) to release tileset, light-sprite, sprite, and cached mask/gradient resources on `GameEngine.destroy()`, capped `BIOME_CACHE_MAX` at `12` when `visualQuality === 'medium'`, made `/ E` and `/ 2` hints dynamic in `ArmoryModal.tsx`, and purged obsolete special-weapon dead keys/constants/comments (`COLORS.AMMO`, unused `i18n.ts` keys, `physics.ts` comment).

### Added
- **v2.0 Milestone B — Pre-Baked Animated Sprites & Articulated Bosses**:
  - New deterministic offscreen sprite atlas (`src/game/sprites.ts`) lazily baking layered `{ base, emissive, flash }` canvases with zero external assets, zero dependencies, and DOM-less Node safety.
  - Added animated 4-frame Hunter sprite (helmet/visor, pauldrons, swaying cloak, stride cycle, upright `flipX` facing, dash lean, and emissive dash afterimages) plus all 8 distinct held weapons rotating toward aim with upright `flipY`, recoil, `railgun` charge glow, live spinning `ricochet_disc`, empowered gold glow, and weapon-tip muzzle flashes.
  - Replaced geometric enemy bodies across all 13 common enemies (`rusher`, `sniper`, `shotgunner`, `orbiter`, `shieldbearer`, `predictor`, `hex_caster`, `chispa`, `artillero`, `blindado`, `sombra`, `devorador`, `eco`) and 3 bosses (`warden`, `ibera_lord`, `nameless`) with animated pre-baked sprites, preserving physical directional shields (`shieldbearer`, `blindado` + rear emerald weak-point pulse), elite crowns/auras, `eco` split sizing, `nameless` holographic glitch clones, and code-driven articulated boss parts (Warden enraged cannon pods, Ibera Lord spinning hydrothermal turbine blades & voltaic fins, Nameless tracking void iris & orbiting diamond runes).
  - Kept `renderEnemyPreview` in the Armory Bestiary reusing `drawEnemyBody` with slightly wider boss framing (`extent = radius + 24`) so all 13 enemies and 3 bosses animate upright and unclipped.
- **v2.0 Milestone A — 2.5D Biome Tilesets, Destructible Damage States & Dynamic 2D Lighting**:
  - New offscreen room tileset engine (`src/game/tilesets.ts`) baking 2.5D bevelled walls, vertical north facades, corner buttresses, wall AO shadows, mounted wall sconces, and rich biome floor art for Floor 1 (Crypt obsidian flagstones & runes), Floor 2 (Reactor steel grates, coolant pipes & hazard chevrons), and Floor 3 (Void fractured basalt slabs & runic circles) with LRU caching and automatic cache clearing on floor changes.
  - Redesigned 2.5D destructibles and pillars (`drawBiomeObstacle`) with cast contact shadows and 3 progressive damage states (intact, cracked, critical) without altering any hitbox, plus stepped 2.5D shop/treasure pedestals, multi-layer orbiting floor exit portal, bevelled doors, contact shadows beneath grounded entities/pickups/projectiles, and biome ambient particles respecting `particleIntensity` and `visualQuality`.
  - New half-resolution dynamic 2D lightmap system (`src/game/lighting.ts`) with cached radial sprites, directional player flashlight cone, flickering wall sconces, portals, pedestals, active lasers, barrels, boss cores, beams, muzzle flashes, and capped projectile lights, applied cleanly before unshaded beams/projectiles/floating numbers/reticle for full competitive readability and harmonized with Void darkness.
  - Added persistent `visualQuality` setting (`high` / `medium` / `low`) defaulting to `high` on desktop and `medium` on coarse-pointer mobile (`src/game/settings.ts`, `src/components/SettingsModal.tsx`, ES/EN `src/game/i18n.ts`), plus the v2.0.0 3-milestone master plan in `ROADMAP.md`.

## [1.2.1] - 2026-12-22

### Changed
- **Special Weapons Rebalance (Floors 2–3 only — Floor 1 unchanged)**:
  - Added Floor 2+ special weapon scaling (`getSpecialWeaponTuning` in `src/game/combat.ts`) with floor-specific damage multipliers, stronger `overclock` cadence scaling (`fireRateBoost^0.78`), and full decoupling/compensation of `multishot`'s `-10%` damage penalty for single-projectile/beam weapons (`railgun`, `plasma_launcher`, `ricochet_disc`, `arc_cannon`, `sonic_wave`).
  - Added archetype synergies on Floors 2–3: higher `scatter_blaster` pellet cap and range; `railgun` bonus damage from `multishot`/`piercing`, faster charge with `overclock`, and wider beams with `heavy`; `plasma_launcher` scaling blast radius/direct damage with `heavy` and secondary micro-rocket with `multishot`; dual-disc fan on `ricochet_disc` with `multishot` and bounce/pierce bonus; extra chain hops, reduced falloff (`0.92`), and extended chain range on `arc_cannon`; wider `sonic_wave` with `heavy` and secondary echo wave with `multishot`; tighter spread and reserve synergy on `plasma_smg`.
  - Scaled special weapon reserve capacity on equip/floor advance (`×1.4` Floor 2, `×1.8` Floor 3 without altering `WEAPON_CATALOG.maxAmmo`), ammo refills (`0.50`/`0.55` pickups, `0.72`/`0.80` shop), and Floor 2–3 elite/boss ammo drop rates (`0.55` elites, `1.0` bosses).
- Bumped application version metadata from `1.2.0` to `1.2.1` across `package.json`, `package-lock.json`, `vite.config.ts`, `src/game/issueReport.ts`, `src/game/updater.ts`, and `electron/main.cjs`.

### Added
- **Mobile & Installable PWA Support**:
  - Added PNG/maskable/Apple touch icons (`public/icons/`), `public/manifest.webmanifest`, `public/sw.js` (network-first navigation + stale-while-revalidate same-origin assets), and `src/game/pwa.ts` isolating Service Worker registration strictly to Web (`https:` / `localhost`) and never Electron desktop.
  - Added pure touch-stick math (`src/game/touch.ts`), proportional analog stick speed scaling in `updatePlayer` (leaving keyboard & Floor 1 unchanged), multi-touch floating Move/Aim sticks and ≥48 px ergonomic action buttons (`src/components/TouchControls.tsx`), global touch/pointer audio unlock (`src/game/audio.ts`, `src/game/input.ts`), and responsive HUD/Title/Modal layouts plus touch-only portrait rotation overlay.
  - Added Web-only **Install app** button triggered on `beforeinstallprompt` when not running standalone or in Electron.

### Fixed
- **Mobile & PWA Audit Hardening**:
  - Upgraded `public/sw.js` cache to `neon-crypt-v2`, made `install` precaching fault-tolerant per asset, cached successful navigations under `request`, `'/'`, and `'/index.html'`, and fixed offline navigation fallback to await sequentially ending in `Response.error()`.
  - Elevated interactive HUD layers (`Minimap`, top utility controls, and `WeaponDock`) to `z-30` above `TouchControls` stick zones (`z-20`) while keeping `PauseModal`/`UpgradeModal`/`EndModal` layered on top.
  - Updated `lastTouchTimestamp` on global `pointerup`, `pointercancel`, and `touchend` events in `src/game/input.ts` to prevent phantom mouse shots after holding sticks >700 ms without blocking subsequent real mouse input.
  - Added global `pointerup`/`pointercancel` and `visibilitychange` stick cleanup in `TouchControls`, guarded `triggerDash`/`triggerReload`/`triggerInteract`/`triggerSwitchWeapon` during transitions/end beats, listened to `orientationchange` with post-transition portrait auto-pause, hardened `AudioContext` `unlock()`/`closed` recovery, isolated `.game-touch-surface` to the canvas surface (`SettingsModal`/`ArmoryModal` migrated to `100dvh`), hid `[Tab]` on compact mobile minimap, and tightened touch boss bar layout.

## [1.2.0] - 2026-12-14

### Added
- **Phase 4 — Discord-Style Desktop Updater & `v1.2.0` Release Prep**:
  - Pure updater state module (`src/game/updater.ts`) and extended Electron preload/IPC bridge (`neon-crypt:get-update-state`, `neon-crypt:check-updates`, `neon-crypt:install-update`, `neon-crypt:update-state`) keeping `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
  - Complete `autoUpdater` lifecycle integration (`checking-for-update`, `update-available`, `update-not-available`, `download-progress`, `update-downloaded`, `update-cancelled`, `error`) with explicit `unavailable` state for unpackaged dev runs (`reason: 'dev'`) and Linux non-AppImage runs (`reason: 'not-appimage'`), concurrency guards, and zero blocking native dialogs.
  - Current version pill (`v1.2.0`) visible across both Web and Desktop (`TitleScreen` and `SettingsModal`), paired with a Discord-style update check/download progress/restart control hidden cleanly in Web builds and guarding active runs with an inline restart confirmation in `SettingsModal`.
  - Unit tests covering updater state sanitization, progress clamping, availability guards, version consistency (`1.2.0` vs `package.json`), and conditional Web vs Desktop visibility rules.
- **Phase 3 — Menus, Bestiary, Advanced Settings & Desktop Bridge**:
  - Animated `<canvas>` previews inside the `ArmoryModal` Bestiary tab reusing `renderer.ts` entity geometry (`renderEnemyPreview`), paired with a live-derived `BESTIARY_ENTRIES` catalog displaying floor, HP, damage (`0.5 ♥`), and behavior in ES/EN.
  - Persistent settings for UI volume (`uiVolume` routed through an independent `uiGain` node in `audio.ts`), particle density (`particleIntensity` in `ParticlePool`), brightness (`brightness` viewport pass), FPS cap (`fpsLimit`: `30`/`60`/`120`/unlimited with buffered single-press/click input safety), resolution presets (`auto`, `1280x720`, `1600x900`, `1920x1080`), fullscreen sync, and customizable keybinds across all gameplay actions (`SettingsModal`, `input.ts`, `ArmoryModal`, `PauseModal`, `GameHud`, and floor prompts).
  - Secure Electron preload bridge (`electron/preload.cjs` via `contextBridge` with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`), exposing desktop-only **Quit** button on `TitleScreen`, **Report an issue** modal pre-filling app version & system metadata into GitHub Issues, **Project GitHub** link, and corner **Zstudio** signature.
  - Unit tests covering Phase 3 settings migration/reset, `uiGain` isolation, `ParticlePool` scaling, Bestiary stats parity, keybind rebinding/reserved-key blocking/collision swap, `fpsLimit` click buffering, resolution pointer mapping, GitHub issue URL generation, and desktop-only detection.
- `ROADMAP.md` now includes **Phase 2.5: Progression & Bosses** ahead of Phases 3 & 4.
- Diminishing returns (50% per repeated stack) for duplicate upgrades collected from Floor 2 onward while preserving all Floor 1 stats and existing upgrades.
- Enemy HP scaling tuned to `×1.8` on Floor 2 (`Reactor`) and `×2.8` on Floor 3 (`Void`) to meet balanced Floor 2 (`1.5×–2.0×`) and Floor 3 (`2.0×–2.5×`) TTK pacing targets.
- Six distinct Floor 2/3 enemies with telegraphed mechanics and bespoke silhouettes:
  - **Chispa** (`chispa`): high-speed flanker leaving timed `electric_trail` puddles.
  - **Artillero** (`artillero`): siege artillery launching arcing `mortar_strike` shells onto telegraphed impact rings.
  - **Blindado** (`blindado`): slow-turning frontal shield (`shieldArc`) juggernaut taking `1.25×` rear flanking damage.
  - **Sombra** (`sombra`): marks a destination behind the player (`0.65 s` tether preview) before blinking and firing void daggers.
  - **Devorador** (`devorador`): channels a telegraphed gravitational `vortex_pull` hazard followed by a dodgeable void ring.
  - **Eco** (`eco`): crystalline prism splitting into two non-splitting mini-echoes on death.
- Occasional Floor 2/3 Elites with visible overhead modifier badges and rings (`swift` / Veloz, `armored` / Blindado, `explosive` / Explosivo).
- Two unique multi-phase bosses with presentation cards, phase badges, barrier invulnerability gates, and dodgeable mechanics:
  - Floor 2 **Ibera Lord** (3 phases, minimum `>= 45 s`): sweeping electrified `water_wave` barriers with wide safe gaps, telegraphed charges, and capped `chispa` summons.
  - Floor 3 **Nameless** (4 phases, minimum `>= 75 s`): false targetable clones (`bossClones`), arena-shrinking `void_shrink` borders, dimensional `boss_portal_rift` warps, and spiral bursts.
- Manual between-floor portal progression (`FloorExitPortal`): defeating a floor boss spawns its reward pedestal first, then activates a central portal entered via `[F]` with a smooth fade-out -> floor title -> fade-in transition where no enemies attack.
- Dev-only Floor 2 & Floor 3 quick-launch buttons and `?floor=2|3` parameter (`import.meta.env.DEV`), tree-shaken out of production and desktop builds.
- Regression tests protecting Floor 1 enemies, Warden, rooms, shop prices, drops, and upgrade feel against `main`, alongside Phase 2.5 scaling/TTK, enemy/boss, portal, and records tests.

### Changed
- Bumped application version metadata from `1.1.0` to `1.2.0` across `package.json`, `package-lock.json`, `vite.config.ts`, and `issueReport.ts` ahead of tagging.
- Higher shop prices and reduced free half-heart drops from urns and crates on Floors 2 and 3.
- Updated `ArmoryModal` Bestiary (ES/EN) to document all six new enemies and all three bosses.
- `recordRunResult` now requires reaching and completing Floor 3 (`Nameless`) to award a victory and mark `completed: true`, preserving pre-existing saved records.

### Fixed
- Resolved Phase 3 FPS pacing, input, canvas scaling, Bestiary framing, and Electron IPC edge cases:
  - Decoupled `advanceFpsBudget` pacing accumulator from simulation `stepDt` (`lastStepTimestamp`) in `engine.ts` so `30`/`60`/`120` FPS caps never double-count frame remainder or drift simulation speed.
  - Scaled fixed Web resolution `<canvas>` to max 16:9 viewport bounds preserving HiDPI `dpr`, moved `brightness` to CSS `<canvas>` filter to preserve pure blacks in Floor 3 Void zones and margins, and recalculated world pointer coordinates on `handleResize`.
  - Enforced strict integer bounds (`960..7680` × `540..4320`) and minimized restore in `electron/main.cjs` `set-resolution`, tightened `setWindowOpenHandler` to HTTPS `github.com`, and re-applied saved window resolution when exiting fullscreen in `App.tsx`.
  - Expanded `RESERVED_KEYS` (`Tab`, `F1`–`F12`, `Meta*`, `CapsLock`, `ContextMenu`), ignored editable targets and modifier chords in `input.ts`, prevented repeat/outside-click/focus conflicts in `SettingsModal`, `TitleScreen`, and `ArmoryModal`, widened boss Bestiary preview extent (`radius + 22`), added Eco split (`2×98`) and floor-scaling notes, and displayed secondary Arrow/`Shift` controls dynamically.
- Resolved Phase 2.5 boss, combat, portal, and UI edge cases:
  - Re-read `Nameless` phase immediately on phase gate transition so arena-shrinking `void_shrink` zones trigger cleanly without stacking prior strips.
  - Cleared `boss-hz-*` hazards on boss defeat and guarded simultaneous player/boss end-phase races (`isEndPending`).
  - Shared `bossClones` and `Blindado` directional shield handling across projectiles, `railgun`, and `arc_cannon` (including `hasLineOfSight` initial target validation).
  - Placed `Eco` splits and `Nameless` portal rifts with obstacle-clear fallbacks (`findClearMinionSpot`), cleared enemy telegraphs/`vortex_pull` on stun, protected invulnerable bosses from stun while ticking aux timers, and routed `vortex_pull` displacement through sliding collisions.
  - Added distinct telegraph visuals for `Ibera Lord` and `Nameless`, updated `end.victoryDesc` for all 3 floors, blocked `teleportToRoom` and pointer clicks during floor transitions, and isolated `startDevFloorRun` from writing persistent records.
- `TitleScreen` records card now separates **Best Floor** (`1`, `2`, `3`, or `Completed` / `Completado`) from **Rooms Cleared (Best)**, **Kills (Best)**, and **Victories** instead of displaying `bestRoomsCleared` under the Best Floor label.
- `ROADMAP.md` documenting Phases 1–4 of the project plan.
- Obstacle-avoidance steering for enemies and unit/integration tests covering cover cooldowns, pressure/flanking AI, collision edge cases, viewport transforms, projectile loop safety, and localization keys.
- Three-floor run structure: Floor 1 (Crypt — crates & chain-exploding barrels), Floor 2 (Reactor — electrified floors & cycling lasers), Floor 3 (Void — dark zones & teleport portals). Defeating the Floor 3 boss wins the run; weapons, upgrades, and Data Shards persist across floors.
- Floor name banner shown on entry for each floor (localized ES/EN).
- Larger floors: 16–20 rooms per floor on a 9×9 grid (was 10–12 on 7×7).
- Fourteen hand-authored combat room layouts (pillars, corridors, islands, rings, asymmetric, etc.) with adjacency rule preventing identical layouts in neighboring rooms.
- Three distinct visual themes (one per floor) with fixed palettes; static room decoration rendered once to an offscreen canvas (LRU cache, max 24 rooms).
- New `electric_floor` hazard type (Reactor) with idle → warning → active cycle; `laser_emitter` and `spikes` tuned per theme; all hazards clearly telegraph before dealing damage.
- Room portals (paired teleporters) and dark zones (limited-vision areas) on Floor 3 (Void).
- Minimap: simple mode by default (discovered rooms, current position, exit/boss when discovered); `Tab` toggles expanded mode with room-type icons, fast-travel to cleared rooms, optional legend/shop/treasure/floor-number toggles; fully visible at 960×540.
- Minimap settings: size (small/medium/large), opacity (0.3–1), show legend, show shop, show treasure, show floor number — all persisted.
- Topological validation test: automated flood-fill ensures every door and spawn is reachable within each room and floor.
- Full i18n for all new texts (floor names, banners, subtitles, minimap UI, Settings minimap section) in Spanish and English.
- Enemy HP/speed scaling per floor: Floor 2 ×1.25 HP / ×1.07 speed (boss ×1.33), Floor 3 ×1.55 HP / ×1.14 speed (boss ×1.7).
- Procedural audio for `electric_floor` hazard activation.

### Changed
- Common enemies (`rusher`, `shotgunner`, `orbiter`) no longer seek cover and instead actively press and flank the player.
- Tactical cover is restricted to difficult enemies (`sniper`, `predictor`, `hex_caster`) for at most 2 seconds consecutively with a cooldown pause before returning to cover.
- Grid size increased from 7×7 to 9×9; combat obstacle generation rewritten around 14 hand-authored layouts with reachability repair.
- Hazard generation is now floor-theme-aware (electric floors on Reactor, lasers/spikes on Void, mixed on Crypt).
- Static room decoration cached per-room (offscreen canvas) instead of per-floor; renderer receives `floorNumber`/`floorTheme` and draws theme-specific palettes, wall edges, grid, and corner brackets.
- Minimap crops to the bounding box of discovered rooms, centers the layout with larger cells and no empty grid placeholders in both simple and expanded modes while fitting within 960×540.
- Settings schema extended with minimap options; `recordRunResult` now accepts an optional `floorReached` argument.

### Fixed
- Wall-adjacent obstacles (`bc0`/`bc1` in the boss room and tight wall pinches) no longer trap or clip entities inside obstacles; coincident enemies and boss-summoned minions now resolve clear of obstacles.
- Projectile updates no longer skip or corrupt array indices when `sonic_wave` neutralizes bullets or `plasma_launcher` / barrels defeat the boss mid-frame.
- Doorway edge collision corridor and transition trigger now match.
- Game automatically pauses on window blur or hidden tab while playing, freezes simulation `elapsedTime` while paused, blocks pause during end-of-run beat, and ignores wake-up spikes in `FpsTracker`.
- Title screen language toggle no longer triggers `INICIAR PARTIDA` / `START RUN` when pressing Enter/Space while focused, and allows scrolling on compact viewports.
- Viewport scaling (`computeViewportTransform`) and canvas sizing no longer crop arena walls on small/resized windows or pin stale inline pixel sizes.
- Localized remaining hardcoded ES/EN strings across canvas reload indicator, boss HUD name, Settings live preview, HUD tooltips/aria-labels, and live banner re-translation on language switch.
- Room navigation validated by flood-fill test ensuring all doors and spawns are reachable; unreachable obstacles are auto-removed during generation.
- Electric floor hazard properly warns (amber pulsing frame) before damaging; dashing player ignores electric floor damage.
- Portal cooldown (1.6 s) prevents immediate rebound teleport; both portals in a pair enter cooldown on use.
- Floor 3 dark zones cut full-extent plateau clearances along warning/active hazards and telegraphing enemy attack rays so danger warnings remain unobscured.
- Cohesive combat integration test deterministically picks an obstacle-free horizontal firing lane so random bullet spread no longer grazes nearby barrel corners intermittently.

## [1.1.0] - 2026-12-13

### Added
- Desktop app for Windows (installer) and Linux (AppImage) that updates itself from GitHub Releases.
- Release workflow that builds and publishes both when a version tag is pushed.

## [1.0.0] - 2026-12-13

First public release.

### Added
- Canvas 2D twin-stick roguelike with procedural floors, destructible props, traps, shop, treasure rooms and a multi-phase final boss.
- Tactical enemy AI, 8 weapons with active reload, 7 passive upgrades and an energy shield.
- Procedural Web Audio sound effects.
- Redesigned title screen, Armory, persistent settings, local records and live Spanish/English switching.
- Bilingual README, security policy, contributing guide, issue and pull request templates, and CI.

### Fixed
- The title screen menu was rendered outside the visible window.

[1.2.1]: https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.2.1
[1.2.0]: https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.2.0
[1.1.0]: https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.1.0
[1.0.0]: https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.0.0
