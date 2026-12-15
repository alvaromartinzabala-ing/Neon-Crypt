![Neon Crypt](docs/banner.png)

# NEON CRYPT

**English** · [Español](README.es.md)

**Neon Crypt** is a fast-paced 2D twin-stick arcade roguelike built on plain HTML5 Canvas 2D, React 19, and strict TypeScript, with no external game engine and no runtime API dependencies.

**[Play it live on Vercel →](https://neon-crypt-liard.vercel.app/)**

---

## Desktop app (Windows & Linux · v1.2.0)

Download the latest installers from **[Release v1.2.0](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.2.0)** ([latest release](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/latest)):

- **Windows:** run `Neon-Crypt-1.2.0-x64.exe`. The installer is not code-signed, so SmartScreen may warn about an unknown publisher: *More info* → *Run anyway*.
- **Linux:** `chmod +x Neon-Crypt-1.2.0-x86_64.AppImage` and run it. If your distro lacks FUSE 2, install it first (`sudo pacman -S fuse2` on Arch/CachyOS). Keep the AppImage in a writable directory so self-updates can replace it cleanly.
- **Discord-style in-app updater:** installed desktop builds check GitHub Releases automatically on launch and every hour, and also expose a manual **Check for updates** control (with live status, download progress bar/percentage, and **Restart to update** action) in the top-left corner of the title screen and inside Settings. The updater and desktop **Quit** button stay completely hidden in the Web version. `F11` toggles fullscreen.

To run or package it yourself: `npm run desktop` (unpacked desktop run) or `npm run dist` (builds installers and `latest*.yml` manifests in `release/`). To publish a new release, bump `version` in `package.json`, update `CHANGELOG.md`, merge to `main`, and push the matching tag (`git tag -a vX.Y.Z -m "Release vX.Y.Z" && git push origin vX.Y.Z`).

---

## Features

- **3 procedural floors with distinct visual themes:** descend from **Floor 1 — Crypt** to **Floor 2 — Reactor** and **Floor 3 — Void** through `9×9` grids of `16–20` connected rooms, `14` hand-authored combat layouts (never repeated in adjacent rooms), offscreen-cached floor themes, treasure vaults, shops, destructible props (chain-exploding barrels, urns, crates, low cover), floor-specific hazards (spikes, cycling lasers, electrified floors), Void dark zones, and paired room teleporters. Defeating each floor boss drops its reward first and activates an interactive central portal (`F`) with a safe fade transition.
- **Balanced progression, 13 common enemies, Elites & 3 bosses:** keeps Floor 1 exact and snappy while applying diminishing returns (50% per extra copy) on duplicate upgrades acquired from Floor 2 onward, scaled enemy HP/TTK (`×1.8` on Floor 2, `×2.8` on Floor 3), reduced free healing, and higher late-floor shop prices. Combats 13 distinct enemies (*Rusher*, *Sniper*, *Shotgunner*, *Orbiter*, *Shieldbearer*, *Predictor*, *Hex-Caster*, plus Floor 2/3 newcomers **Chispa**, **Artillero**, **Blindado**, **Sombra**, **Devorador**, and **Eco**), occasional Elites with visible **Swift**, **Armored**, or **Explosive** modifiers, and three multi-phase bosses (**The Warden**, **Ibera Lord**, and **Nameless**).
- **8 weapons with active reload & 7 upgrades:** infinite `Pulse Carbine` plus a special weapon slot (`Scatter Blaster`, `Railgun`, `Plasma SMG`, `Plasma Launcher`, `Ricochet Disc`, `Arc Cannon`, `Sonic Resonator`) featuring magazine active reload (`R`), 7 stackable passive upgrades, and a rechargeable energy shield.
- **Animated Bestiary in Armory:** live Canvas 2D animated previews of all 13 enemies and 3 bosses showing native floor, HP, damage, and tactical behavior in English and Spanish.
- **Advanced persistent settings (`localStorage`):** independent Master, SFX, and UI audio volumes (`uiGain`), mute toggle, resolution presets (`auto`, `1280x720`, `1600x900`, `1920x1080`), fullscreen sync (`F11`), FPS cap (`30` / `60` / `120` / unlimited), brightness (`70%–130%`), particle density (`Off` / `Low` / `Medium` / `High`), configurable minimap (simple or `Tab`-expanded, size, opacity, legend, shop, treasure, floor number), FPS overlay (`F3`), screen shake, floating damage numbers, auto-reload, customizable reticle, and full keybind rebinding with reserved-key protection and collision swap.
- **Records, issue reporting & bilingual polish:** separate persistent records (**Best Floor** `1`/`2`/`3`/`Completed`, **Rooms Cleared**, **Kills**, **Victories**), **Report an issue** modal pre-filling app version and environment metadata into GitHub Issues, Project GitHub link, corner **Zstudio** signature, instant ES/EN switching, procedural Web Audio sound synthesis, and 100% client-side execution.

---

## Controls

Primary gameplay bindings can be rebound inside **Settings** (system keys `Esc`, `Tab`, `F1`–`F12`, `Meta`, `CapsLock`, and `ContextMenu` remain reserved).

| Action | Default Input |
| :--- | :--- |
| **Move** | `W` `A` `S` `D` or arrow keys |
| **Aim** | Mouse cursor |
| **Shoot** | Hold left click |
| **Reload / Active reload** | `R` (press again inside the golden window) |
| **Dash** | `Space` or `Shift` (i-frames + `120 ms` buffer) |
| **Switch weapon** | `Q` / `E`, `1` / `2` or mouse wheel |
| **Interact (Shop / Floor Portal)** | `F` (or walk over shop pedestal) |
| **Expand minimap** | `Tab` |
| **Fast travel** | Click a cleared room on the expanded minimap |
| **Pause / Mute** | `P` / `Esc` · `M` |
| **FPS telemetry** | `F3` |
| **Fullscreen** | `F11` (or Settings toggle) |

---

## Getting started

Requires **Node.js 20.19+ or 22.12+**.

```bash
npm ci
npm run dev      # http://localhost:3000 (includes DEV · Floor 2 / 3 quick-launchers)
npm run lint     # tsc --noEmit
npm test         # node:test suite via tsx
npm run build    # production web bundle in dist/
npm run desktop  # build dist/ and launch Electron locally
npm run dist     # package desktop installers into release/
```

---

## Tech stack

- **Core:** Strict TypeScript, React 19, HTML5 Canvas 2D (`requestAnimationFrame` with `50 ms` clamped `dt` & continuous anti-tunneling collision)
- **Desktop & updates:** Electron + `electron-updater` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `contextBridge` preload)
- **Styles & HUD:** Tailwind CSS v4
- **Audio:** Real-time Web Audio API synthesis
- **Build & tests:** Vite + `tsx` (`node:test`)

---

## Project layout

```text
.github/
├── ISSUE_TEMPLATE/           # Bug report & feature request templates
├── workflows/
│   ├── ci.yml                # PR & main verification (lint, test, build)
│   └── release.yml           # Tag-triggered Windows & Linux release pipeline
├── dependabot.yml
└── pull_request_template.md
assets/
└── icon.png                  # Desktop application icon
docs/
└── banner.png                # README hero banner
electron/
├── main.cjs                  # Electron lifecycle, hardened IPC & auto-updater state machine
└── preload.cjs               # Strict contextBridge API (window.neonCryptDesktop)
public/
└── favicon.svg               # Hexagonal vector emblem
src/
├── components/
│   ├── ArmoryModal.tsx       # Weapons, upgrades & animated Canvas Bestiary
│   ├── EndModal.tsx          # Victory / defeat summary & run stats
│   ├── GameHud.tsx           # Hearts, shield, Data Shards, weapons & interactive minimap
│   ├── Icons.tsx             # Vector SVG icons
│   ├── PauseModal.tsx        # Pause menu
│   ├── ReportIssueModal.tsx  # Pre-filled GitHub issue modal
│   ├── SettingsModal.tsx     # Persistent settings, keybinds & desktop updater section
│   ├── TitleScreen.tsx       # Title screen, records, DEV floor launchers & updater pill
│   └── UpgradeModal.tsx      # Passive upgrade picker
├── game/
│   ├── audio.ts              # Procedural Web Audio synth with master/SFX/UI gains
│   ├── combat.ts             # Weapons, anti-tunneling projectiles, explosions & shield rules
│   ├── dungeon.ts            # 9x9 floor generator, 14 room layouts, shops & hazards
│   ├── engine.ts             # Game loop, FPS pacing limiter, floor transitions & lifecycle
│   ├── entities.ts           # Player, enemy stats, Bestiary catalog & particle pool
│   ├── floorEnemies.ts       # Floor 2 & 3 enemy AI plus Ibera Lord & Nameless boss logic
│   ├── game.test.ts          # Automated unit & regression test suite
│   ├── hud.ts                # Pure HUD & minimap state snapshot
│   ├── i18n.ts               # Full Spanish & English localization dictionary
│   ├── input.ts              # Rebindable keyboard, resize-aware aim & input buffering
│   ├── interactions.ts       # Pedestals, combat zones, floor portals, pickups & hazards
│   ├── issueReport.ts        # App version, desktop check & pre-filled GitHub issue URL builder
│   ├── physics.ts            # Circle-rect sliding, sweeps, raycasts & LOS checks
│   ├── renderer.ts           # Canvas 2D arena, theme caching, telegraphs & Bestiary previews
│   ├── settings.ts           # LocalStorage settings, keybinds & separated records
│   ├── types.ts              # World constants, entity contracts & HUD snapshot types
│   ├── updater.ts            # Pure updater snapshot sanitization & Discord-style UI mapping
│   ├── upgrades.ts           # Upgrade catalog & Floor 2+ diminishing returns stacking
│   └── weapons.ts            # 8-weapon catalog & dual inventory logic
├── types/
│   └── desktop.d.ts          # Electron preload bridge & __APP_VERSION__ typings
├── App.tsx                   # Canvas mount, fullscreen/resolution sync & updater subscription
├── index.css                 # Typography tokens & base styles
└── main.tsx                  # React entry point
```

---

## Contributing, security & license

[Contributing guide](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [MIT License](LICENSE)
