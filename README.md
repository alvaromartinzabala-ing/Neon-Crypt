<!-- ![Neon Crypt](./public/banner.png) -->

# NEON CRYPT

**Neon Crypt** es un roguelike arcade twin-stick 2D de ritmo rápido inspirado en *Enter the Gungeon*, desarrollado íntegramente desde cero sobre HTML5 Canvas sin motores de juego externos ni dependencias de APIs en tiempo de ejecución.

**[Jugar en vivo en Vercel →](https://neon-crypt-liard.vercel.app/)**

---

## Características

- **Motor Canvas propio a 60 FPS:** Bucle de juego desacoplado (`requestAnimationFrame` con control de *delta-time*), sacudida de cámara (*screen shake*), efectos de partículas y pausas de impacto (*hitstop*).
- **Generación procedural de mazmorras:** Pisos con múltiples salas interconectadas que incluyen arenas de combate, salas del tesoro, pasillos y una cámara de jefe final.
- **Combate Twin-Stick y mecánicas de esquiva:** Apuntado en 360 grados con el mouse, voltereta/dash con cuadros de invulnerabilidad (`Espacio` / `Shift`) y mejoras pasivas durante la partida.
- **Audio procedural sin archivos externos:** Todos los efectos de sonido y alertas se sintetizan en tiempo real mediante la **Web Audio API** nativa del navegador.
- **100 % del lado del cliente:** Se ejecuta por completo en el navegador sin necesidad de backend ni claves de API externas.

---

## Controles

| Acción | Entrada |
| :--- | :--- |
| **Moverse** | `W` `A` `S` `D` o Flechas de dirección |
| **Apuntar** | Cursor del mouse |
| **Disparar** | Clic izquierdo (mantener presionado) |
| **Esquivar / Dash** | `Espacio` o `Shift` |
| **Pausa / Menú** | `Esc` |

---

## Stack tecnológico

- **Núcleo:** TypeScript, React 19, HTML5 Canvas 2D
- **Estilos e interfaz (HUD):** Tailwind CSS v4
- **Audio:** Web Audio API (síntesis procedural)
- **Compilación y herramientas:** Vite

---

## Arquitectura del proyecto

```text
src/
├── components/
│   └── GameHud.tsx       # Interfaz superpuesta, vida, minimapa y selección de mejoras
├── game/
│   ├── engine.ts         # Bucle principal, máquina de estados, flujo de salas y combate
│   ├── dungeon.ts        # Generador procedural de pisos y grafo de habitaciones
│   ├── entities.ts       # Jugador, arquetipos de enemigos, proyectiles y jefe
│   ├── physics.ts        # Detección de colisiones, hitboxes y resolución de movimiento
│   ├── renderer.ts       # Pipeline de renderizado Canvas 2D, iluminación y partículas
│   ├── upgrades.ts       # Modificadores de partida y escalado de estadísticas
│   ├── audio.ts          # Sintetizador procedural con Web Audio API
│   └── types.ts          # Interfaces compartidas del estado y entidades del juego
├── App.tsx               # Contenedor raíz y ciclo de vida de la vista
└── main.tsx              # Punto de entrada de la aplicación
