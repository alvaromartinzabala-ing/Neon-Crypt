# Política de seguridad

[English](SECURITY.md) · **Español**

## Versiones con soporte

| Versión | Con soporte |
| :--- | :--- |
| `2.1.x` | Sí |
| `2.0.x` | No |
| `1.2.x` | No |
| `< 1.2` | No |

## Modelo de seguridad (Web y aplicación de escritorio Electron)

- **Versión web 100 % client-side:** Neon Crypt no utiliza servidores propios, cuentas de usuario, telemetría ni claves API externas. Solo persisten ajustes, controles y récords locales en `localStorage`.
- **Aislamiento reforzado en Electron (`electron/main.cjs`):**
  - `BrowserWindow` mantiene siempre `contextIsolation: true`, `nodeIntegration: false` y `sandbox: true`.
  - Se bloquea cualquier navegación en ventana (`will-navigate`) y `setWindowOpenHandler` valida con `URL` que solo se abran enlaces `https://` hacia `github.com` o `www.github.com` mediante `shell.openExternal`.
- **Puente preload mínimo (`electron/preload.cjs`):**
  - Expone una API congelada (`Object.freeze`) bajo `window.neonCryptDesktop` mediante `contextBridge`, sin exponer `ipcRenderer` ni filtrar el objeto `event` a los callbacks de React.
  - Los handlers IPC validan estrictamente cada entrada (`setWindowResolution` exige enteros finitos dentro de `[960..7680] × [540..4320]`; `setFullscreen` fuerza booleano).
- **Auto-actualizaciones (`electron-updater`):**
  - Las builds empaquetadas consultan únicamente los Releases oficiales de `alvaromartinzabala-ing/Neon-Crypt` en GitHub, ordenan estados mediante `revision` monótona y solo permiten ejecutar `quitAndInstall` cuando el estado es `'downloaded'`.

## Cómo reportar una vulnerabilidad

**No abras un issue público.** Reporta cualquier vulnerabilidad de forma privada a través del [reporte privado de vulnerabilidades de GitHub](https://github.com/alvaromartinzabala-ing/Neon-Crypt/security/advisories/new).

Incluye pasos concretos para reproducirla, impacto estimado y versión o commit afectado. Al tratarse de un proyecto personal, los reportes se atienden según disponibilidad.
