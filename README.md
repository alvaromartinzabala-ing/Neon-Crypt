![Neon Crypt](docs/banner.png)

# NEON CRYPT

**English** · [Español](README.es.md)

**Neon Crypt** is a fast-paced 2D twin-stick arcade roguelike built on plain HTML5 Canvas 2D, React 19 and strict TypeScript, with no game engine and no runtime API dependencies.

**[Play it live on Vercel →](https://neon-crypt-liard.vercel.app/)**

---
## Desktop app (Windows and Linux)

Download it from the [latest release](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/latest) (available from v1.1.0):

- **Windows:** run `Neon-Crypt-<version>-x64.exe`. The installer is not code-signed, so SmartScreen warns about an unknown publisher: *More info* → *Run anyway*.
- **Linux:** `chmod +x Neon-Crypt-*.AppImage` and run it. If it does not start, install FUSE 2 (`sudo pacman -S fuse2` on Arch). Keep it in a folder you can write to, so it can update itself.

The app checks for new releases on start and every hour, downloads them in the background and installs them on restart. `F11` toggles full screen.

To build it yourself: `npm run desktop` (run) or `npm run dist` (installer in `release/`). To publish a version, update `version` in `package.json` and `CHANGELOG.md`, merge, then push the matching tag (`git tag v1.2.0 && git push origin v1.2.0`).

---
## Features

- **60 FPS Canvas 2D engine:** `requestAnimationFrame` loop with *delta-time* capped at `50 ms`, hitstop, directional screen shake, subtle additive lighting, laser aim guide, ring-buffer particles and continuous anti-tunneling collision.
- **Title screen and menus:** animated crypt backdrop, full keyboard navigation (arrows/WASD + Enter/Space + Esc), local records card, and an Armory with bestiary and controls.
- **Persistent settings:** master and SFX volume, mute, FPS overlay (F3), screen shake (100% / 50% / 0%), floating damage numbers, automatic or manual reload, reticle shape and color, and reset to defaults. Saved in `localStorage`.
- **Instant ES/EN switching:** from the title screen or the settings menu.
- **Procedural generation and living rooms:** `7×7` grid floors with 10 to 12 connected rooms, destructible props (chain-exploding barrels, urns, crates, low cover), cycling traps (spikes and lasers), treasure rooms, a shop with reroll and ammo, and the final boss chamber (**The Warden**).
- **Tactical AI:** range positioning, strafing, cover seeking and flanking across *Rusher*, *Sniper*, *Shotgunner*, *Orbiter*, *Shieldbearer*, *Predictor*, *Hex-Caster* and the multi-phase **Warden**.
- **8 weapons with active reload:** the infinite `Pulse Carbine` plus a special slot (`Scatter Blaster`, `Railgun`, `Plasma SMG`, `Plasma Launcher`, `Ricochet Disc`, `Arc Cannon`, `Sonic Resonator`). Press `R` inside the window to reload instantly and empower the first shot.
- **Passive upgrades and shield:** 7 stackable upgrades and a rechargeable energy shield.
- **Procedural audio:** all sound effects are synthesized in real time with the **Web Audio API**.
- **100% client-side:** no backend, environment variables or external API keys.

---
## Controls

| Action | Input |
| :--- | :--- |
| **Move** | `W` `A` `S` `D` or arrow keys |
| **Aim** | Mouse cursor |
| **Shoot** | Hold left click |
| **Reload / Active reload** | `R` (press again inside the golden window) |
| **Dash** | `Space` or `Shift` (i-frames + 120 ms buffer) |
| **Switch weapon** | `Q` / `E`, `1` / `2` or mouse wheel |
| **Quick buy in shop** | `F` or stand on the pedestal |
| **Fast travel** | Click a cleared room on the minimap |
| **Pause / Mute** | `P` / `Esc` · `M` |
| **FPS overlay** | `F3` |

---
## Getting started

Requires Node.js 20.19+ or 22.12+.

```bash
npm ci
npm run dev      # http://localhost:3000
npm run lint     # tsc --noEmit
npm test
npm run build
```

---
## Tech stack

- **Core:** strict TypeScript, React 19, HTML5 Canvas 2D
- **Styles and HUD:** Tailwind CSS v4
- **Audio:** Web Audio API
- **Build and tests:** Vite + `tsx` (`node:test`)

---
## Project layout

```text
public/
└── favicon.svg               # Hexagonal vector emblem
src/
├── components/
│   ├── ArmoryModal.tsx       # Armory, bestiary and controls
│   ├── EndModal.tsx          # Victory / defeat screen and run stats
│   ├── GameHud.tsx           # Health, shield, Data Shards, weapons and minimap
│   ├── Icons.tsx             # SVG icons (hearts, weapons, upgrades)
│   ├── PauseModal.tsx        # Pause menu
│   ├── SettingsModal.tsx     # Persistent settings
│   ├── TitleScreen.tsx       # Title screen and main menu
│   └── UpgradeModal.tsx      # Passive upgrade picker
├── game/
│   ├── audio.ts              # Procedural Web Audio synth with node cleanup
│   ├── combat.ts             # Weapons, anti-tunneling projectiles, explosions, damage
│   ├── dungeon.ts            # Procedural floors, shop and rooms
│   ├── engine.ts             # RAF loop, phases and lifecycle
│   ├── entities.ts           # Player, enemy archetypes, boss, particle pool
│   ├── game.test.ts          # Unit tests
│   ├── hud.ts                # Pure HUD and minimap snapshot
│   ├── i18n.ts               # Spanish and English strings
│   ├── input.ts              # Keyboard, mouse and resize handling
│   ├── interactions.ts       # Pedestals, shop, pickups and rewards
│   ├── physics.ts            # Collisions, continuous sweeps and raycasts
│   ├── renderer.ts           # Canvas 2D rendering
│   ├── settings.ts           # Settings and records in localStorage
│   ├── types.ts              # State, entity and world types
│   ├── upgrades.ts           # Upgrade catalog and stacking
│   └── weapons.ts            # Weapon catalog and dual inventory
├── App.tsx                   # Canvas mount and React sync
├── index.css                 # Font tokens and base styles
└── main.tsx                  # Entry point
```

---
## Contributing, security and license

[Contributing guide](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Security policy](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT License](LICENSE)
