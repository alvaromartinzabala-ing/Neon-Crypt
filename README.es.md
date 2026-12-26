![Neon Crypt](docs/banner.png)

# NEON CRYPT

> **Aviso BETA:** Este repositorio es público, pero **Neon Crypt** se encuentra actualmente en **estado BETA** (en desarrollo activo y ajuste continuo de balance y contenido). Todavía no constituye un lanzamiento final para público general.

[English](README.md) · **Español**

**Neon Crypt** es un roguelike arcade twin-stick 2D de ritmo rápido desarrollado sobre HTML5 Canvas 2D puro, React 19 y TypeScript estricto, sin motores externos ni dependencias de APIs en tiempo de ejecución.

**[Jugar en vivo en Vercel →](https://neon-crypt-liard.vercel.app/)**

---

## Aplicación de escritorio (Windows y Linux · v2.1.0)

Descarga los instaladores desde **[Release v2.1.0](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v2.1.0)** ([último release](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/latest)):

- **Windows:** ejecuta `Neon-Crypt-2.1.0-x64.exe`. El instalador no está firmado, así que SmartScreen puede advertir sobre un editor desconocido: *Más información* → *Ejecutar de todas formas*.
- **Linux:** `chmod +x Neon-Crypt-2.1.0-x86_64.AppImage` y ejecútalo. Si tu distribución no trae FUSE 2, instálalo antes (`sudo pacman -S fuse2` en Arch/CachyOS). Guárdalo en una carpeta con permiso de escritura para que pueda autoactualizarse.
- **Actualizador integrado estilo Discord:** las builds de escritorio instaladas comprueban GitHub Releases al iniciar y cada hora, y muestran un control manual de **Buscar actualizaciones** (con estado en vivo, barra de progreso con porcentaje y botón **Reiniciar para actualizar**) en la esquina superior izquierda del menú principal y dentro de Configuración. Tanto el flujo de actualizaciones como el botón **Salir** permanecen ocultos en la versión web. `F11` alterna la pantalla completa.

Para ejecutar o empaquetar localmente: `npm run desktop` (ejecución en Electron) o `npm run dist` (genera instaladores y manifiestos `latest*.yml` en `release/`). Para publicar una versión nueva, sube `version` en `package.json`, actualiza `CHANGELOG.md`, fusiona en `main` y sube la etiqueta (`git tag -a vX.Y.Z -m "Release vX.Y.Z" && git push origin vX.Y.Z`).

---

## Características

- **Visuales 2.5D, sprites animados e iluminación dinámica 2D (`v2.1.0`):** tilesets 2.5D con biseles (`tilesets.ts`) en los **5 pisos** — **Cripta**, **Reactor**, **Vacío**, **La Fundición** y **Cámara Cero** — con estados de daño en destructibles, sombras de contacto, partículas ambientales, mapa de luz offscreen (`lighting.ts`), ajuste `visualQuality` (`high` / `medium` / `low`) y atlas de sprites animados pre-horneados (`sprites.ts`) para el cazador, los 19 enemigos comunes y los 5 jefes articulados (**The Warden**, **Ibera Lord**, **Nameless**, **The Crucible** y **Cryo-Seraph**).
- **5 pisos procedurales, arenas limpias de jefes y progresión equilibrada:** grillas `9×9` de `16` a `20` salas, `14` diseños de combate, tesoros, tiendas, trampas, zonas oscuras y portales emparejados en el Vacío. **Ibera Lord** (P2), **The Crucible** (P4) y **Cryo-Seraph** (P5) cuentan con arenas limpias sin trampas ambientales ni barriles explosivos. Vencer en Pisos 1–4 abre el portal central (`F`); derrotar a **Cryo-Seraph** en el Piso 5 completa la campaña.
- **`Pulse Carbine` única + 4 Reliquias de Segunda Mano (`offhand.ts`):** arma principal infinita con recarga activa (`R`, `×1.45` potenciada) y escalado pasivo completo, junto a un slot de **Segunda Mano** (**Poción de Curación** `+3 HP`, **Núcleo Aegis** escudo lleno + `2.5 s` inmune, **Tótem Inmortal** auto-revive `AUTO`, y **Pulso EMP** que borra balas, morteros, vórtices y novas pendientes + aturde comunes `2.0 s`), con protección contra reemplazo accidental.
- **PWA móvil instalable y controles táctiles Twin-Stick:** aplicación web en horizontal (`public/manifest.webmanifest`, `public/sw.js` `neon-crypt-v5`, aislada de Electron) con joysticks flotantes multi-touch, botones ergonómicos ≥48 px incluido el botón de Reliquia de Segunda Mano, desbloqueo de audio WebKit/Chrome y botón de instalación exclusivo en Web.
- **Bestiario animado y pestaña de Reliquias:** previsualización animada en Canvas 2D de los 19 enemigos y 5 jefes (24 entradas) más pestaña dedicada de **Reliquias** en ES/EN.
- **Configuración persistente avanzada (`localStorage`):** volúmenes independientes Maestro, SFX e interfaz (`uiGain`), silenciado, presets de resolución (`auto`, `1280x720`, `1600x900`, `1920x1080`), pantalla completa sincronizada (`F11`), límite de FPS (`30` / `60` / `120` / ilimitado), brillo (`70 %–130 %`), intensidad de partículas (`Off` / `Bajo` / `Medio` / `Alto`), minimapa configurable (simple o ampliado con `Tab`, tamaño, opacidad, leyenda, tienda, tesoro y número de piso), telemetría FPS (`F3`), vibración de cámara, números de daño, recarga automática, retícula personalizable y reasignación completa de teclas con bloqueo de teclas reservadas e intercambio de colisiones.
- **Récords separados, reporte de fallos y acabado ES/EN:** métricas separadas en la tarjeta de récords (**Mejor piso** `1`–`5`/`Completado` mediante `completedFloors` con migración segura, **Salas completadas**, **Bajas** y **Victorias**), modal **Reportar un problema** prellenado con versión del juego y entorno hacia GitHub Issues, enlace a GitHub del proyecto, firma **Zstudio**, cambio instantáneo ES/EN, síntesis de audio con **Web Audio API** y ejecución 100 % client-side.

---

## Controles

Las acciones principales de juego pueden reasignarse desde **Configuración** (las teclas del sistema `Esc`, `Tab`, `F1`–`F12`, `Meta`, `CapsLock` y `ContextMenu` permanecen reservadas).

| Acción | Entrada por defecto |
| :--- | :--- |
| **Moverse** | `W` `A` `S` `D` o Flechas de dirección |
| **Apuntar** | Cursor del mouse |
| **Disparar** | Clic izquierdo (mantener presionado) |
| **Recargar / Recarga activa** | `R` (pulsar de nuevo en la ventana dorada) |
| **Esquivar / Dash** | `Espacio` o `Shift` (*i-frames* + *buffer* de `120 ms`) |
| **Usar Segunda Mano** | `Q` (o `E` / `2` si no están reasignadas) |
| **Interactuar (Tienda / Reemplazar reliquia / Portal)** | `F` (o pasar sobre pedestal sin reliquia equipada) |
| **Ampliar minimapa** | `Tab` |
| **Viaje rápido** | Clic en una sala despejada del minimapa ampliado |
| **Pausa / Silenciar** | `P` / `Esc` · `M` |
| **Telemetría FPS** | `F3` |
| **Pantalla completa** | `F11` (o selector en Configuración) |

---

## Instalación y desarrollo

Requiere **Node.js 20.19+ o 22.12+**.

```bash
npm ci
npm run dev      # http://localhost:3000 (incluye botones DEV · Piso 2–5)
npm run lint     # tsc --noEmit
npm test         # suite node:test con tsx
npm run build    # compilación web de producción en dist/
npm run desktop  # compila dist/ y abre la app en Electron
npm run dist     # empaqueta instaladores de escritorio en release/
```

---

## Stack tecnológico

- **Núcleo:** TypeScript estricto, React 19, HTML5 Canvas 2D (`requestAnimationFrame` con `dt` acotado a `50 ms` y colisión continua anti-*tunneling*)
- **Escritorio y actualizaciones:** Electron + `electron-updater` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, puente `contextBridge`)
- **Estilos e interfaz:** Tailwind CSS v4
- **Audio:** Web Audio API (síntesis procedural en tiempo real)
- **Compilación y pruebas:** Vite + `tsx` (`node:test`)

---

## Arquitectura del proyecto

```text
.github/
├── ISSUE_TEMPLATE/           # Plantillas de reporte de fallos y sugerencias
├── workflows/
│   ├── ci.yml                # Verificación automática en PRs y main (lint, test, build)
│   └── release.yml           # Publicación automática para Windows y Linux por tags v*
├── dependabot.yml
└── pull_request_template.md
assets/
└── icon.png                  # Ícono de la aplicación de escritorio
docs/
└── banner.png                # Banner principal del repositorio
electron/
├── main.cjs                  # Ciclo de vida Electron, IPC validado y máquina de actualizaciones
└── preload.cjs               # Puente contextBridge mínimo (window.neonCryptDesktop)
public/
├── favicon.svg               # Emblema hexagonal vectorial de Neon Crypt
├── manifest.webmanifest      # Manifiesto PWA web (horizontal standalone)
├── sw.js                     # Service Worker network-first / SWR (neon-crypt-v5)
└── icons/                    # Íconos PWA 192/512/maskable/Apple touch
src/
├── components/
│   ├── ArmoryModal.tsx       # Pestaña Reliquias, controles y Bestiario animado en Canvas
│   ├── EndModal.tsx          # Pantalla de victoria / derrota y métricas de partida
│   ├── GameHud.tsx           # Vida, escudo, Data Shards, Pulse + Segunda Mano y minimapa
│   ├── Icons.tsx             # Iconografía vectorial SVG (incl. RelicIcon)
│   ├── PauseModal.tsx        # Menú de pausa
│   ├── ReportIssueModal.tsx  # Modal de reporte prellenado hacia GitHub Issues
│   ├── SettingsModal.tsx     # Ajustes persistentes, calidad visual, controles y actualizaciones
│   ├── TitleScreen.tsx       # Menú principal, récords, lanzadores DEV, PWA y pill de update
│   ├── TouchControls.tsx     # Controles táctiles twin-stick y botón de Segunda Mano
│   └── UpgradeModal.tsx      # Selector de mejoras pasivas
├── game/
│   ├── audio.ts              # Sintetizador Web Audio (Maestro/SFX/UI + SFX de reliquias)
│   ├── combat.ts             # Pulse Carbine, reliquias, Aegis/Tótem y anti-tunneling
│   ├── dungeon.ts            # Generador 9x9, 14 diseños, tienda y arena limpia de Ibera Lord
│   ├── engine.ts             # Orquestador del bucle RAF, límite FPS, transiciones y fases
│   ├── entities.ts           # Jugador, catálogo de enemigos, bestiario y pool de partículas
│   ├── floorEnemies.ts       # IA de enemigos de Pisos 2 y 3 y jefes Ibera Lord y Nameless
│   ├── game.test.ts          # Suite automatizada de pruebas unitarias y regresión
│   ├── hud.ts                # Snapshot puro del HUD, segunda mano y minimapa
│   ├── i18n.ts               # Diccionario completo ES/EN
│   ├── input.ts              # Teclas reasignables, puntero relativo y filtrado táctil
│   ├── interactions.ts       # Pedestales, reemplazo protegido de reliquias y portales
│   ├── issueReport.ts        # Resolución de versión, detección desktop y URL de GitHub Issues
│   ├── lighting.ts           # Mapa de luz dinámico 2D a media resolución y caché radial
│   ├── offhand.ts            # Catálogo, precios y peso de las 4 reliquias de segunda mano
│   ├── physics.ts            # Colisiones deslizantes, barridos continuos, raycasts y LOS
│   ├── pwa.ts                # Aislamiento del Service Worker web y prompt de instalación
│   ├── renderer.ts           # Pipeline Canvas 2D, sprites, VFX de reliquias y bestiario
│   ├── settings.ts           # Ajustes, calidad visual, controles y récords en localStorage
│   ├── sprites.ts            # Atlas offscreen pre-horneado (jugador/reliquias/enemigos/jefes)
│   ├── tilesets.ts           # Tilesets 2.5D cacheados, destructibles y motas ambientales
│   ├── touch.ts              # Matemática pura de joysticks y proyección de mira táctil
│   ├── types.ts              # Contratos de estado, entidades y constantes del mundo
│   ├── updater.ts            # Sanitización pura de snapshots y mapeo UI estilo Discord
│   ├── upgrades.ts           # Catálogo de mejoras y rendimientos decrecientes desde Piso 2
│   └── weapons.ts            # Catálogo de arma principal única (Pulse Carbine)
├── types/
│   └── desktop.d.ts          # Tipado del puente preload y __APP_VERSION__
├── App.tsx                   # Montaje de Canvas, sincronía de pantalla y actualizador
├── index.css                 # Tokens tipográficos y estilos base
└── main.tsx                  # Punto de entrada de React
```

---

## Contribuir, seguridad y licencia

[Guía de contribución](CONTRIBUTING.es.md) · [Código de conducta](CODE_OF_CONDUCT.es.md) · [Política de seguridad](SECURITY.es.md) · [Cambios](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Licencia MIT](LICENSE)

> **Nota sobre la licencia:** El archivo [`LICENSE`](LICENSE) permanece redactado en inglés oficial para preservar la detección automática de licencia **MIT** en GitHub.
