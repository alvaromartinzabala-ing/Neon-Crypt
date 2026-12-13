# Contributing · Cómo contribuir

## English

1. Fork the repository and create a branch from `main` (`feat/...`, `fix/...`, `docs/...`).
2. Install with `npm ci` (Node.js 20.19+ or 22.12+) and run `npm run dev`.
3. Before opening a pull request, run:
   ```bash
   npm run lint && npm test && npm run build
   ```
4. For UI changes, check them in the browser (tests do not cover layout) and attach a screenshot.
5. Use [Conventional Commits](https://www.conventionalcommits.org/) and open a pull request against `main`.

**Code guidelines:** strict TypeScript without `any`; keep game state separate from rendering; clamp delta-time; every user-facing string goes through `src/game/i18n.ts` in both Spanish and English.

Security issues: see [SECURITY.md](SECURITY.md). Contributions are licensed under the [MIT License](LICENSE).

## Español

1. Haz un fork y crea una rama desde `main` (`feat/...`, `fix/...`, `docs/...`).
2. Instala con `npm ci` (Node.js 20.19+ o 22.12+) y ejecuta `npm run dev`.
3. Antes de abrir un pull request, ejecuta `npm run lint && npm test && npm run build`.
4. Si cambias la interfaz, pruébala en el navegador (los tests no cubren la maquetación) y adjunta una captura.
5. Usa Conventional Commits y abre el pull request contra `main`.

**Código:** TypeScript estricto sin `any`; estado del juego separado del renderizado; *delta-time* acotado; todo texto visible pasa por `src/game/i18n.ts` en español e inglés.
