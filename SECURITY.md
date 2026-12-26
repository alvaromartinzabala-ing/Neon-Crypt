# Security Policy

**English** · [Español](SECURITY.es.md)

## Supported versions

| Version | Supported |
| :--- | :--- |
| `2.1.x` | Yes |
| `2.0.x` | No |
| `1.2.x` | No |
| `< 1.2` | No |

## Security model (Web & Electron Desktop)

- **100% client-side web build:** Neon Crypt uses no backend servers, user accounts, telemetry trackers, or external runtime API keys. Only user settings, keybinds, and local records persist in `localStorage`.
- **Hardened Electron renderer isolation (`electron/main.cjs`):**
  - `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` are enforced on `BrowserWindow`.
  - In-page navigation (`will-navigate`) is blocked, and external links opened via `setWindowOpenHandler` are parsed with `URL` to permit only `https://` URLs pointing to `github.com` or `www.github.com` via `shell.openExternal`.
- **Minimal preload bridge (`electron/preload.cjs`):**
  - Exposes a frozen `window.neonCryptDesktop` API via `contextBridge`, without exposing raw `ipcRenderer` primitives or forwarding IPC `event` objects to callbacks.
  - All IPC handlers validate inputs strictly (e.g., `setWindowResolution` enforces finite integer bounds `[960..7680] × [540..4320]`; `setFullscreen` coerces booleans).
- **Auto-updates (`electron-updater`):**
  - Packaged builds query only official GitHub Releases for `alvaromartinzabala-ing/Neon-Crypt`, verify monotonic update state snapshots via `revision`, and allow `quitAndInstall` only after an update finishes downloading (`status === 'downloaded'`).

## Reporting a vulnerability

Please **do not open a public issue**. Report security vulnerabilities privately through [GitHub's private vulnerability reporting](https://github.com/alvaromartinzabala-ing/Neon-Crypt/security/advisories/new).

Include clear steps to reproduce, potential impact, and the affected version or commit. Because this is a personal open-source project, reports are triaged on a best-effort basis.
