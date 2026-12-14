# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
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

[1.1.0]: https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.1.0
[1.0.0]: https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.0.0
