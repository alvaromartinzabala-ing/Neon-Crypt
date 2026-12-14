# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- `ROADMAP.md` documenting Phases 1–4 of the project plan.
- Obstacle-avoidance steering for enemies and unit/integration tests covering cover cooldowns, pressure/flanking AI, collision edge cases, viewport transforms, projectile loop safety, and localization keys.

### Changed
- Common enemies (`rusher`, `shotgunner`, `orbiter`) no longer seek cover and instead actively press and flank the player.
- Tactical cover is restricted to difficult enemies (`sniper`, `predictor`, `hex_caster`) for at most 2 seconds consecutively with a cooldown pause before returning to cover.

### Fixed
- Wall-adjacent obstacles (`bc0`/`bc1` in the boss room and tight wall pinches) no longer trap or clip entities inside obstacles; coincident enemies and boss-summoned minions now resolve clear of obstacles.
- Projectile updates no longer skip or corrupt array indices when `sonic_wave` neutralizes bullets or `plasma_launcher` / barrels defeat the boss mid-frame.
- Doorway edge collision corridor and transition trigger now match.
- Game automatically pauses on window blur or hidden tab while playing, freezes simulation `elapsedTime` while paused, blocks pause during end-of-run beat, and ignores wake-up spikes in `FpsTracker`.
- Title screen language toggle no longer triggers `INICIAR PARTIDA` / `START RUN` when pressing Enter/Space while focused, and allows scrolling on compact viewports.
- Viewport scaling (`computeViewportTransform`) and canvas sizing no longer crop arena walls on small/resized windows or pin stale inline pixel sizes.
- Localized remaining hardcoded ES/EN strings across canvas reload indicator, boss HUD name, Settings live preview, HUD tooltips/aria-labels, and live banner re-translation on language switch.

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
