# Contributing to Neon Crypt

**English** · [Español](CONTRIBUTING.es.md)

Thank you for helping improve **Neon Crypt**. Below is the development workflow, testing checklist, and code rules used for `v1.2.x`.

## Prerequisites

- **Node.js:** `20.19+` or `22.12+`
- Clean working tree on an up-to-date branch created from `main` (`feat/...`, `fix/...`, `docs/...`)

## Local development & build commands

```bash
npm ci           # clean dependency install
npm run dev      # Vite dev server at http://localhost:3000
npm run lint     # strict TypeScript check (tsc --noEmit)
npm test         # node:test suite via tsx (src/game/game.test.ts)
npm run build    # production web bundle in dist/
npm run desktop  # build dist/ (--base=./) and launch Electron locally
npm run dist     # package Windows / Linux installers into release/
```

### Testing Floors 2 and 3 in development

When running `npm run dev`, the title screen exposes `DEV · Floor 2` and `DEV · Floor 3` quick-launch buttons (or `?autostart=1&floor=2` / `?autostart=1&floor=3` query parameters). Those entry points are guarded by `import.meta.env.DEV`, write no persistent records to `localStorage`, and are stripped from production web and desktop builds.

## Engineering rules

1. **Strict typing (`0 any`):** Never use `any` anywhere in `src/` or `electron/`.
2. **Engine/renderer separation:** Keep gameplay state, physics, and rules pure and decoupled from Canvas 2D rendering, keeping simulation *delta-time* clamped (`WORLD.MAX_DT = 0.05`).
3. **Floor 1 protection:** Do **not** alter Floor 1 enemy stats, **The Warden**, rooms, shop prices, drops, or upgrade feel. The Floor 1 regression test in `src/game/game.test.ts` must continue passing unmodified.
4. **Full ES/EN localization:** Every user-facing string must exist in both Spanish and English inside `src/game/i18n.ts`.
5. **Electron security boundaries:** Keep `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` in `electron/main.cjs`, exposing only minimal validated IPC helpers through `electron/preload.cjs`.
6. **UI & desktop verification:** Automated unit tests do not catch layout bugs. Verify visual changes in a browser (and test `npm run desktop` when changing Electron or desktop UI flows), attaching screenshots to your PR.

## Pull request workflow

1. Run `npm run lint && npm test && npm run build` (and verify `0 any` across `src/` and `electron/`).
2. Keep commits clean (never commit `.env*`, build artifacts in `dist/` or `release/`, or unrelated changes) using [Conventional Commits](https://www.conventionalcommits.org/).
3. Update `CHANGELOG.md` under `## [Unreleased]` for user-visible changes.
4. Open a pull request targeting `main` and fill out the PR template.

Participation is governed by our [Code of Conduct](CODE_OF_CONDUCT.md). For security issues, see [SECURITY.md](SECURITY.md). Contributions are licensed under the [MIT License](LICENSE).
