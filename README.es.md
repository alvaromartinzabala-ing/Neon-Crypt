![Neon Crypt](docs/banner.png)

# NEON CRYPT

[English](README.md) · **Español**

**Neon Crypt** es un roguelike arcade twin-stick 2D de ritmo rápido desarrollado sobre HTML5 Canvas 2D puro, React 19 y TypeScript estricto, sin motores externos ni dependencias de APIs en tiempo de ejecución.

**[Jugar en vivo en Vercel →](https://neon-crypt-liard.vercel.app/)**

---

## Aplicación de escritorio (Windows y Linux · v1.2.0)

Descarga los instaladores desde **[Release v1.2.0](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.2.0)** ([último release](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/latest)):

- **Windows:** ejecuta `Neon-Crypt-1.2.0-x64.exe`. El instalador no está firmado, así que SmartScreen puede advertir sobre un editor desconocido: *Más información* → *Ejecutar de todas formas*.
- **Linux:** `chmod +x Neon-Crypt-1.2.0-x86_64.AppImage` y ejecútalo. Si tu distribución no trae FUSE 2, instálalo antes (`sudo pacman -S fuse2` en Arch/CachyOS). Guárdalo en una carpeta con permiso de escritura para que pueda autoactualizarse.
- **Actualizador integrado estilo Discord:** las builds de escritorio instaladas comprueban GitHub Releases al iniciar y cada hora, y muestran un control manual de **Buscar actualizaciones** (con estado en vivo, barra de progreso con porcentaje y botón **Reiniciar para actualizar**) en la esquina superior izquierda del menú principal y dentro de Configuración. Tanto el flujo de actualizaciones como el botón **Salir** permanecen ocultos en la versión web. `F11` alterna la pantalla completa.

Para ejecutar o empaquetar localmente: `npm run desktop` (ejecución en Electron) o `npm run dist` (genera instaladores y manifiestos `latest*.yml` en `release/`). Para publicar una versión nueva, sube `version` en `package.json`, actualiza `CHANGELOG.md`, fusiona en `main` y sube la etiqueta (`git tag -a vX.Y.Z -m "Release vX.Y.Z" && git push origin vX.Y.Z`).

---

## Características

- **3 pisos procedurales con identidad visual propia:** desciende desde **Piso 1 — Cripta** hacia **Piso 2 — Reactor** y **Piso 3 — Vacío** sobre grillas `9×9` de `16` a `20` salas conectadas, `14` diseños tácticos de combate sin repetición entre salas vecinas, decoración estática cacheada en canvas aparte, salas del tesoro, tiendas, props destructibles (barriles explosivos en cadena, urnas, cajas y cobertura baja), peligros temáticos por piso (pinchos, láseres cíclicos y suelos electrificados), zonas oscuras y portales emparejados en el Vacío. Al derrotar a cada jefe cae primero la recompensa y luego se activa un portal central (`F`) con transición suave y sin ataques.
- **Progresión equilibrada, 13 enemigos comunes, élites y 3 jefes multifase:** mantiene intacto todo el Piso 1 e introduce rendimientos decrecientes del 50 % por copia repetida de mejoras desde el Piso 2, escalado de vida/TTK enemigo (`×1.8` en Piso 2 y `×2.8` en Piso 3), menos curación gratuita y precios de tienda ajustados. Reúne 13 tipos de enemigos (*Rusher*, *Sniper*, *Shotgunner*, *Orbiter*, *Shieldbearer*, *Predictor*, *Hex-Caster*, más los exclusivos de Pisos 2 y 3 **Chispa**, **Artillero**, **Blindado**, **Sombra**, **Devorador** y **Eco**), élites ocasionales con modificador visible (**Veloz**, **Blindado**, **Explosivo**) y tres jefes únicos (**The Warden**, **Ibera Lord** y **Nameless**).
- **Arsenal de 8 armas con recarga activa y 7 mejoras:** arma base infinita (`Pulse Carbine`) más ranura especial (`Scatter Blaster`, `Railgun`, `Plasma SMG`, `Plasma Launcher`, `Ricochet Disc`, `Arc Cannon`, `Sonic Resonator`) con recarga activa (`R`), 7 mejoras pasivas acumulables y escudo de energía recargable.
- **Bestiario animado en Canvas 2D:** previsualización animada en vivo de los 13 enemigos y 3 jefes dentro de la pestaña correspondiente de la Armería, mostrando piso, vida, daño y comportamiento en español e inglés.
- **Configuración persistente avanzada (`localStorage`):** volúmenes independientes Maestro, SFX e interfaz (`uiGain`), silenciado, presets de resolución (`auto`, `1280x720`, `1600x900`, `1920x1080`), pantalla completa sincronizada (`F11`), límite de FPS (`30` / `60` / `120` / ilimitado), brillo (`70 %–130 %`), intensidad de partículas (`Off` / `Bajo` / `Medio` / `Alto`), minimapa configurable (simple o ampliado con `Tab`, tamaño, opacidad, leyenda, tienda, tesoro y número de piso), telemetría FPS (`F3`), vibración de cámara, números de daño, recarga automática, retícula personalizable y reasignación completa de teclas con bloqueo de teclas reservadas e intercambio de colisiones.
- **Récords separados, reporte de fallos y acabado ES/EN:** métricas separadas en la tarjeta de récords (**Mejor piso** `1`/`2`/`3`/`Completado`, **Salas completadas**, **Bajas** y **Victorias**), modal **Reportar un problema** prellenado con versión del juego y entorno hacia GitHub Issues, enlace a GitHub del proyecto, firma **Zstudio**, cambio instantáneo ES/EN, síntesis de audio con **Web Audio API** y ejecución 100 % client-side.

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
| **Cambiar arma** | `Q` / `E`, `1` / `2` o Rueda del mouse |
| **Interactuar (Tienda / Portal de piso)** | `F` (o pasar sobre el pedestal en tienda) |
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
npm run dev      # http://localhost:3000 (incluye botones DEV · Piso 2 / 3)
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
└── favicon.svg               # Emblema hexagonal vectorial de Neon Crypt
src/
├── components/
│   ├── ArmoryModal.tsx       # Armería, mejoras y Bestiario animado en Canvas
│   ├── EndModal.tsx          # Pantalla de victoria / derrota y métricas de partida
│   ├── GameHud.tsx           # Vida, escudo, Data Shards, armas y minimapa interactivo
│   ├── Icons.tsx             # Iconografía vectorial SVG
│   ├── PauseModal.tsx        # Menú de pausa
│   ├── ReportIssueModal.tsx  # Modal de reporte prellenado hacia GitHub Issues
│   ├── SettingsModal.tsx     # Ajustes persistentes, controles y sección de actualizaciones
│   ├── TitleScreen.tsx       # Menú principal, récords, lanzadores DEV y pill de versión/update
│   └── UpgradeModal.tsx      # Selector de mejoras pasivas
├── game/
│   ├── audio.ts              # Sintetizador Web Audio con canales Maestro, SFX e interfaz
│   ├── combat.ts             # Armas, proyectiles anti-tunneling, explosiones y escudo
│   ├── dungeon.ts            # Generador procedural 9x9, 14 diseños de sala, tienda y trampas
│   ├── engine.ts             # Orquestador del bucle RAF, límite FPS, transiciones y fases
│   ├── entities.ts           # Jugador, catálogo de enemigos, bestiario y pool de partículas
│   ├── floorEnemies.ts       # IA de enemigos de Pisos 2 y 3 y jefes Ibera Lord y Nameless
│   ├── game.test.ts          # Suite automatizada de pruebas unitarias y regresión
│   ├── hud.ts                # Snapshot puro del HUD y minimapa
│   ├── i18n.ts               # Diccionario completo ES/EN
│   ├── input.ts              # Teclas reasignables, puntero relativo al resize y buffers
│   ├── interactions.ts       # Pedestales, zonas de combate, portales de piso y pickups
│   ├── issueReport.ts        # Resolución de versión, detección desktop y URL de GitHub Issues
│   ├── physics.ts            # Colisiones deslizantes, barridos continuos, raycasts y LOS
│   ├── renderer.ts           # Renderizado Canvas 2D, cache por tema y vista previa de bestiario
│   ├── settings.ts           # Ajustes, controles y récords separados en localStorage
│   ├── types.ts              # Contratos de estado, entidades y constantes del mundo
│   ├── updater.ts            # Sanitización pura de snapshots y mapeo UI estilo Discord
│   ├── upgrades.ts           # Catálogo de mejoras y rendimientos decrecientes desde Piso 2
│   └── weapons.ts            # Catálogo de 8 armas y gestión de inventario dual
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
