![Neon Crypt](docs/banner.png)

# NEON CRYPT

[English](README.md) · **Español**

**Neon Crypt** es un roguelike arcade twin-stick 2D de ritmo rápido desarrollado sobre HTML5 Canvas 2D puro, React 19 y TypeScript estricto, sin motores externos ni dependencias de APIs en tiempo de ejecución.

**[Jugar en vivo en Vercel →](https://neon-crypt-liard.vercel.app/)**

---
## Aplicación de escritorio (Windows y Linux)

Se descarga desde el [último release](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/latest) (disponible desde v1.1.0):

- **Windows:** ejecuta `Neon-Crypt-<versión>-x64.exe`. El instalador no está firmado, así que SmartScreen avisa de un editor desconocido: *Más información* → *Ejecutar de todas formas*.
- **Linux:** `chmod +x Neon-Crypt-*.AppImage` y ejecútalo. Si no abre, instala FUSE 2 (`sudo pacman -S fuse2` en Arch). Guárdalo en una carpeta con permiso de escritura para que pueda actualizarse.

La app busca releases nuevos al abrirse y cada hora, los descarga en segundo plano y los instala al reiniciar. `F11` alterna la pantalla completa.

Para compilarla: `npm run desktop` (ejecutar) o `npm run dist` (instalador en `release/`). Para publicar una versión, actualiza `version` en `package.json` y `CHANGELOG.md`, fusiona y sube la etiqueta correspondiente (`git tag v1.2.0 && git push origin v1.2.0`).

---
## Características

- **Motor Canvas 2D a 60 FPS:** Bucle desacoplado (`requestAnimationFrame` con *delta-time* acotado a `50 ms`), *hitstop*, sacudida direccional de cámara (*screen shake*), iluminación aditiva sutil, guía láser de apuntado, partículas en *ring buffer* sin fugas de memoria y detección continua anti-*tunneling*.
- **Pantalla de inicio y menús avanzados:** Pantalla de inicio centrada y rediseñada con fondo de cripta animado a 60 FPS en Canvas, navegación completa por teclado (Flechas/WASD + Enter/Espacio + Esc), tarjeta de récords locales discreta y modal completo de Armería/Bestiario y Controles.
- **Sistema de configuración persistente:** Sistema de ajustes completo accesible desde el título o pausa (ESC), persistido en `localStorage`: controles de volumen Maestro/SFX reales y silencio, telemetría FPS superior izquierda (conmutable en Ajustes o con F3), intensidad de sacudida de pantalla (100%/50%/0%), alternador de números de daño flotantes, modo de recarga automática vs manual (`R`), retícula personalizada de Canvas (Cruz, Anillo de dispersión dinámico, Punto de neón en Cian/Verde/Ámbar/Blanco) y restauración de valores por defecto.
- **Bilingüismo instantáneo ES/EN:** Traducción completa en tiempo real ES/EN (conmutador superior derecho y selector en Ajustes).
- **Generación procedural y entorno vivo:** Pisos en grilla `7×7` (10 a 12 salas conectadas) con detalle ambiental cacheado por sala (grietas, baldosas rotas, runas, cables), props destructibles (barriles explosivos en cadena con daño en área y marcas de quemadura, urnas, cajas y cobertura baja destructible), trampas cíclicas (pinchos retráctiles y emisores láser), persistencia temporal de casquillos/escombros, salas del tesoro, tienda con *reroll* y munición, y cámara del jefe final (**The Warden**).
- **IA táctica y arquetipos:** Posicionamiento por rango óptimo, *strafing* fuera de la línea de tiro, búsqueda de cobertura tras pilares durante el enfriamiento y flanqueo coordinado entre *Rusher*, *Sniper*, *Shotgunner*, *Orbiter*, *Shieldbearer* (escudo frontal direccional), *Predictor* (tiro adelantado por velocidad), *Hex-Caster* (espirales/anillos) y **The Warden** multifase (barridos en abanico e invocación en Fase II).
- **Arsenal de 8 armas y recarga activa:** Arma base infinita (`Pulse Carbine`) más ranura especial (`Scatter Blaster`, `Railgun` con carga previa, `Plasma SMG` con dispersión progresiva, `Plasma Launcher`, `Ricochet Disc` de 3 rebotes, `Arc Cannon` eléctrico encadenado y `Sonic Resonator`), con sistema de cargador y **recarga activa** pulsando `R` dentro de la ventana para recargar al instante y potenciar el primer disparo.
- **Mejoras pasivas y escudo:** 7 mejoras acumulables (*Disparo Múltiple*, *Balas Rebotantes*, *Munición Perforante*, *Balas Teledirigidas*, *Calibre Pesado*, *Overclock*, *Contenedor Extra*) y escudo de energía recargable.
- **Audio procedural nativo:** Efectos de sonido sintetizados en tiempo real mediante **Web Audio API**, con variación aleatoria de *pitch* (±8 %), sonidos diferenciados de recarga/ruptura/cambio de fase, desbloqueo seguro tras interacción y desconexión automática de nodos.
- **100 % client-side:** Ejecución íntegra en el navegador sin backend, variables de entorno ni claves de API externas.

---

## Controles

| Acción | Entrada |
| :--- | :--- |
| **Moverse** | `W` `A` `S` `D` o Flechas de dirección |
| **Apuntar** | Cursor del mouse |
| **Disparar** | Clic izquierdo (mantener presionado) |
| **Recargar / Recarga activa** | `R` (pulsar de nuevo en la ventana dorada para recarga instantánea y disparo potenciado) |
| **Esquivar / Dash** | `Espacio` o `Shift` (*i-frames* + *buffer* de 120 ms) |
| **Cambiar arma** | `Q` / `E`, `1` / `2` o Rueda del mouse |
| **Compra rápida en tienda** | `F` o permanecer sobre el pedestal |
| **Viaje rápido** | Clic en una sala ya despejada del minimapa |
| **Pausa / Silenciar / Ajustes** | `P` / `Esc` · `M` |
| **Telemetría FPS (Overlay)** | `F3` (conmutable en Ajustes) |

---
## Stack tecnológico

- **Núcleo:** TypeScript estricto, React 19, HTML5 Canvas 2D
- **Estilos e interfaz (HUD):** Tailwind CSS v4
- **Audio:** Web Audio API (síntesis procedural)
- **Compilación y pruebas:** Vite + `tsx` (`node:test`)

---
## Arquitectura del proyecto

```text
public/
└── favicon.svg               # Emblema hexagonal vectorial de Neon Crypt
src/
├── components/
│   ├── ArmoryModal.tsx       # Armería, bestiario y controles
│   ├── EndModal.tsx          # Pantalla de victoria / derrota y métricas de run
│   ├── GameHud.tsx           # Vida, escudo, Data Shards, armas y minimapa interactivo
│   ├── Icons.tsx             # Iconografía vectorial SVG (corazones, armas, mejoras)
│   ├── PauseModal.tsx        # Menú de pausa
│   ├── SettingsModal.tsx     # Ajustes persistentes
│   ├── TitleScreen.tsx       # Pantalla de inicio y menú principal
│   └── UpgradeModal.tsx      # Selección de mejoras pasivas
├── game/
│   ├── audio.ts              # Sintetizador procedural Web Audio API con limpieza de nodos
│   ├── combat.ts             # Armas, proyectiles anti-tunneling, explosiones y daño
│   ├── dungeon.ts            # Generador procedural de pisos, tienda y salas
│   ├── engine.ts             # Orquestador del bucle RAF, fases y ciclo de vida
│   ├── entities.ts           # Jugador, arquetipos de enemigos, jefe y pool de partículas
│   ├── game.test.ts          # Pruebas unitarias de mazmorras, físicas, economía y combate
│   ├── hud.ts                # Construcción pura del snapshot del HUD y minimapa
│   ├── i18n.ts               # Textos en español e inglés
│   ├── input.ts              # Captura de teclado/mouse/resize y limpieza en blur
│   ├── interactions.ts       # Pedestales, tienda, pickups y desbloqueo de recompensas
│   ├── physics.ts            # Colisiones círculo-rectángulo, barrido continuo y raycasts
│   ├── renderer.ts           # Renderizado Canvas 2D optimizado a 60 FPS
│   ├── settings.ts           # Ajustes y récords guardados en localStorage
│   ├── types.ts              # Contratos de estado, entidades y constantes del mundo
│   ├── upgrades.ts           # Catálogo y escalado acumulativo de mejoras pasivas
│   └── weapons.ts            # Catálogo de armas y gestión de inventario dual
├── App.tsx                   # Montaje del canvas y sincronización con React
├── index.css                 # Tokens tipográficos y estilos base
└── main.tsx                  # Punto de entrada de la aplicación
```

---
## Instalación y desarrollo

Requiere Node.js 20.19+ o 22.12+.

```bash
npm ci
npm run dev      # http://localhost:3000
npm run lint     # tsc --noEmit
npm test
npm run build
```

---
## Contribuir, seguridad y licencia

[Guía de contribución](CONTRIBUTING.md) · [Código de conducta](CODE_OF_CONDUCT.md) · [Política de seguridad](SECURITY.md) · [Cambios](CHANGELOG.md) · [Licencia MIT](LICENSE)
