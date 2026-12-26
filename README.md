![Neon Crypt](docs/banner.png)

# NEON CRYPT

> **BETA Notice:** This repository is public, but **Neon Crypt** is currently in **active BETA**. Gameplay balance, boss tuning, upgrades, and content are actively evolving and are not yet a final general-audience release.

**English** · [Español](README.es.md)

**Neon Crypt** is a fast-paced 2D twin-stick arcade roguelike built on plain HTML5 Canvas 2D, React 19, and strict TypeScript, with no external game engine and no runtime API dependencies.

**[Play it live on Vercel →](https://neon-crypt-liard.vercel.app/)**

---

## Desktop app (Windows & Linux · v2.1.0)

Download the latest installers from **[Release v2.1.0](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v2.1.0)** ([latest release](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/latest)):

- **Windows:** run `Neon-Crypt-2.1.0-x64.exe`. The installer is not code-signed, so SmartScreen may warn about an unknown publisher: *More info* → *Run anyway*.
- **Linux:** `chmod +x Neon-Crypt-2.1.0-x86_64.AppImage` and run it. If your distro lacks FUSE 2, install it first (`sudo pacman -S fuse2` on Arch/CachyOS). Keep the AppImage in a writable directory so self-updates can replace it cleanly.
- **Discord-style in-app updater:** installed desktop builds check GitHub Releases automatically on launch and every hour, and also expose a manual **Check for updates** control (with live status, download progress bar/percentage, and **Restart to update** action) in the top-left corner of the title screen and inside Settings. The updater and desktop **Quit** button stay completely hidden in the Web version. `F11` toggles fullscreen.

To run or package it yourself: `npm run desktop` (unpacked desktop run) or `npm run dist` (builds installers and `latest*.yml` manifests in `release/`). To publish a new release, bump `version` in `package.json`, update `CHANGELOG.md`, merge to `main`, and push the matching tag (`git tag -a vX.Y.Z -m "Release vX.Y.Z" && git push origin vX.Y.Z`).

---

## Features

- **2.5D biome visuals, pre-baked animated sprites & dynamic 2D lighting (`v2.1.0`):** bevelled 2.5D room tilesets (`tilesets.ts`) across all **5 floors** — **Crypt**, **Reactor**, **Void**, **The Foundry**, and **Zero Chamber** — with progressive destructible damage stages, contact shadows, biome ambient motes, half-resolution offscreen dynamic lighting (`lighting.ts`), configurable `visualQuality` (`high` / `medium` / `low`), and pre-baked layered animated sprites (`sprites.ts`) for the Hunter, all 19 enemies, and 5 articulated multi-phase bosses (**The Warden**, **Ibera Lord**, **Nameless**, **The Crucible**, and **Cryo-Seraph**).
- **5 procedural floors, clean boss arenas & balanced progression:** `9×9` grids of `16–20` connected rooms, `14` hand-authored combat layouts, treasure vaults, shops, hazards, Void dark zones, and paired teleporters. **Ibera Lord** (F2), **The Crucible** (F4), and **Cryo-Seraph** (F5) feature clean arenas free of environmental traps and explosive barrels. Defeating Floors 1–4 spawns the reward and interactive central portal (`F`); defeating **Cryo-Seraph** on Floor 5 completes the campaign.
- **Single primary weapon (`Pulse Carbine`) + 4 Offhand Relics (`offhand.ts`):** infinite `Pulse Carbine` with magazine active reload (`R`, `×1.45` empowered shots) and full passive upgrade scaling, paired with a 1-slot **Offhand Relic** (**Healing Potion** `+3 HP`, **Aegis Core** full shield + `2.5 s` immune barrier, **Immortal Totem** `AUTO` revive on death, and **EMP Pulse** room-wide bullet/mortar/vortex/pending-nova clear + `2.0 s` common stun) with replacement protection when carrying a relic.
- **Installable Mobile PWA & Twin-Stick Touch Controls:** landscape-first web PWA (`public/manifest.webmanifest`, `public/sw.js` `neon-crypt-v5`, isolated from Electron) with floating multi-touch Move/Aim sticks, ≥48 px action buttons including the active/AUTO Offhand Relic button, WebKit/Chrome audio unlock, and Web-only Install prompt.
- **Animated Bestiary & Relics Armory:** live Canvas 2D animated previews of all 19 enemies and 5 bosses (24 entries) plus a dedicated **Relics** reference tab in ES/EN.
- **Advanced persistent settings (`localStorage`):** independent Master, SFX, and UI audio volumes (`uiGain`), mute toggle, resolution presets (`auto`, `1280x720`, `1600x900`, `1920x1080`), fullscreen sync (`F11`), FPS cap (`30` / `60` / `120` / unlimited), brightness (`70%–130%`), particle density (`Off` / `Low` / `Medium` / `High`), configurable minimap (simple or `Tab`-expanded, size, opacity, legend, shop, treasure, floor number), FPS overlay (`F3`), screen shake, floating damage numbers, auto-reload, customizable reticle, and full keybind rebinding with reserved-key protection and collision swap.
- **Records, issue reporting & bilingual polish:** separate persistent records (**Best Floor** `1`–`5`/`Completed` tracked via `completedFloors` with safe legacy migration, **Rooms Cleared**, **Kills**, **Victories**), **Report an issue** modal pre-filling app version and environment metadata into GitHub Issues, Project GitHub link, corner **Zstudio** signature, instant ES/EN switching, procedural Web Audio sound synthesis, and 100% client-side execution.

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
| **Use Offhand Relic** | `Q` (or `E` / `2` when unbound) |
| **Interact (Shop / Relic replace / Floor Portal)** | `F` (or walk over pedestal when empty-handed) |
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
npm run dev      # http://localhost:3000 (includes DEV · Floor 2–5 quick-launchers)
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
├── favicon.svg               # Hexagonal vector emblem
├── manifest.webmanifest      # Web PWA manifest (landscape standalone)
├── sw.js                     # Network-first / SWR Service Worker (neon-crypt-v5)
└── icons/                    # PWA 192/512/maskable/Apple touch icons
src/
├── components/
│   ├── ArmoryModal.tsx       # Relics tab, controls & animated Canvas Bestiary
│   ├── EndModal.tsx          # Victory / defeat summary & run stats
│   ├── GameHud.tsx           # Hearts, shield, Data Shards, Pulse + Offhand dock & minimap
│   ├── Icons.tsx             # Vector SVG icons (incl. RelicIcon)
│   ├── PauseModal.tsx        # Pause menu
│   ├── ReportIssueModal.tsx  # Pre-filled GitHub issue modal
│   ├── SettingsModal.tsx     # Persistent settings, visualQuality, keybinds & updater
│   ├── TitleScreen.tsx       # Title screen, records, DEV floor launchers, PWA install & updater pill
│   ├── TouchControls.tsx     # Floating twin-stick mobile controls & Offhand button
│   └── UpgradeModal.tsx      # Passive upgrade picker
├── game/
│   ├── audio.ts              # Procedural Web Audio synth (master/SFX/UI + relic SFX)
│   ├── combat.ts             # Pulse Carbine, offhand execution, Aegis/Totem & anti-tunneling
│   ├── dungeon.ts            # 9x9 floor generator, 14 room layouts, shops & clean Ibera arena
│   ├── engine.ts             # Game loop, FPS pacing limiter, floor transitions & lifecycle
│   ├── entities.ts           # Player, enemy stats, Bestiary catalog & particle pool
│   ├── floorEnemies.ts       # Floor 2 & 3 enemy AI plus Ibera Lord & Nameless boss logic
│   ├── game.test.ts          # Automated unit & regression test suite
│   ├── hud.ts                # Pure HUD, offhand & minimap state snapshot
│   ├── i18n.ts               # Full Spanish & English localization dictionary
│   ├── input.ts              # Rebindable keyboard, resize-aware aim & touch filtering
│   ├── interactions.ts       # Pedestals, protected relic replacement, combat zones & portals
│   ├── issueReport.ts        # App version, desktop check & pre-filled GitHub issue URL builder
│   ├── lighting.ts           # Half-resolution dynamic 2D lightmap & radial sprite cache
│   ├── offhand.ts            # 4 offhand relics catalog, pricing & weighted rolling
│   ├── physics.ts            # Circle-rect sliding, sweeps, raycasts & LOS checks
│   ├── pwa.ts                # Web-only Service Worker isolation & install prompt helpers
│   ├── renderer.ts           # Canvas 2D pipeline, sprites, relic VFX & Bestiary previews
│   ├── settings.ts           # LocalStorage settings, visualQuality, keybinds & records
│   ├── sprites.ts            # Pre-baked animated offscreen sprite atlas (player/relics/enemies/bosses)
│   ├── tilesets.ts           # Cached 2.5D biome tilesets, destructibles & ambient motes
│   ├── touch.ts              # Pure virtual stick & world aim projection math
│   ├── types.ts              # World constants, entity contracts & HUD snapshot types
│   ├── updater.ts            # Pure updater snapshot sanitization & Discord-style UI mapping
│   ├── upgrades.ts           # Upgrade catalog & Floor 2+ diminishing returns stacking
│   └── weapons.ts            # Pulse Carbine primary weapon catalog
├── types/
│   └── desktop.d.ts          # Electron preload bridge & __APP_VERSION__ typings
├── App.tsx                   # Canvas mount, fullscreen/resolution sync & updater subscription
├── index.css                 # Typography tokens & base styles
└── main.tsx                  # React entry point
```

---

## Contributing, security & license

[Contributing guide](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [MIT License](LICENSE)
