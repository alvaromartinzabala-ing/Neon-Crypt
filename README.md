# NEON CRYPT

**Neon Crypt** es un roguelike arcade twin-stick 2D de ritmo rápido desarrollado sobre HTML5 Canvas 2D puro, React 19 y TypeScript estricto, sin motores externos ni dependencias de APIs en tiempo de ejecución.

**[Jugar en vivo en Vercel →](https://neon-crypt-liard.vercel.app/)**

---

## Características

- **Motor Canvas 2D a 60 FPS:** Bucle desacoplado (`requestAnimationFrame` con *delta-time* acotado a `50 ms`), *hitstop*, sacudida de cámara (*screen shake*), guía láser de apuntado, partículas en *ring buffer* sin fugas de memoria y detección continua anti-*tunneling*.
- **Generación procedural de mazmorras:** Pisos en grilla `7×7` (10 a 12 salas conectadas) con cámaras de combate (pilares, cajas destructibles y barriles explosivos en cadena), salas del tesoro, tienda de Data Shards con *reroll* y cámara del jefe final (**The Warden**).
- **Arsenal e inventario dual:** Arma base infinita (`Pulse Carbine`) más ranura de arma especial (`Railgun` perforante, `Plasma Launcher` explosivo o `Scatter Blaster`) con cambio rápido y recarga por duplicado.
- **Mejoras pasivas y escudo:** 7 mejoras acumulables (*Disparo Múltiple*, *Balas Rebotantes*, *Munición Perforante*, *Balas Teledirigidas*, *Calibre Pesado*, *Overclock*, *Contenedor Extra*) y escudo de energía recargable.
- **Audio procedural nativo:** Efectos de sonido sintetizados en tiempo real mediante **Web Audio API**, con desbloqueo seguro tras interacción del usuario y desconexión automática de nodos.
- **100 % client-side:** Ejecución íntegra en el navegador sin backend, variables de entorno ni claves de API externas.

---

## Controles

| Acción | Entrada |
| :--- | :--- |
| **Moverse** | `W` `A` `S` `D` o Flechas de dirección |
| **Apuntar** | Cursor del mouse |
| **Disparar** | Clic izquierdo (mantener presionado) |
| **Esquivar / Dash** | `Espacio` o `Shift` (*i-frames* + *buffer* de 120 ms) |
| **Cambiar arma** | `Q` / `E`, `1` / `2` o Rueda del mouse |
| **Compra rápida en tienda** | `F` o permanecer sobre el pedestal |
| **Viaje rápido** | Clic en una sala ya despejada del minimapa |
| **Pausa / Silenciar** | `P` / `Esc` · `M` |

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
│   ├── EndModal.tsx          # Pantalla de victoria / derrota y métricas de run
│   ├── GameHud.tsx           # Vida, escudo, Data Shards, armas y minimapa interactivo
│   ├── Icons.tsx             # Iconografía vectorial SVG (corazones, armas, mejoras)
│   ├── PauseModal.tsx        # Menú de pausa
│   ├── TitleScreen.tsx       # Pantalla de inicio y resumen de controles
│   └── UpgradeModal.tsx      # Selección de mejoras pasivas
├── game/
│   ├── audio.ts              # Sintetizador procedural Web Audio API con limpieza de nodos
│   ├── combat.ts             # Armas, proyectiles anti-tunneling, explosiones y daño
│   ├── dungeon.ts            # Generador procedural de pisos, tienda y salas
│   ├── engine.ts             # Orquestador del bucle RAF, fases y ciclo de vida
│   ├── entities.ts           # Jugador, arquetipos de enemigos, jefe y pool de partículas
│   ├── game.test.ts          # Pruebas unitarias de mazmorras, físicas, economía y combate
│   ├── hud.ts                # Construcción pura del snapshot del HUD y minimapa
│   ├── input.ts              # Captura de teclado/mouse/resize y limpieza en blur
│   ├── interactions.ts       # Pedestales, tienda, pickups y desbloqueo de recompensas
│   ├── physics.ts            # Colisiones círculo-rectángulo, barrido continuo y raycasts
│   ├── renderer.ts           # Renderizado Canvas 2D optimizado a 60 FPS
│   ├── types.ts              # Contratos de estado, entidades y constantes del mundo
│   ├── upgrades.ts           # Catálogo y escalado acumulativo de mejoras pasivas
│   └── weapons.ts            # Catálogo de armas y gestión de inventario dual
├── App.tsx                   # Montaje del canvas y sincronización con React
├── index.css                 # Tokens tipográficos y estilos base
└── main.tsx                  # Punto de entrada de la aplicación
```
