# Neon Crypt — Roadmap

Plan de desarrollo por fases. **Ejecutar una fase por rama y abrir PR sin fusionar.**

## Reglas generales (todas las fases)

- **Tipado estricto:** Prohibido usar `any`.
- **Internacionalización:** Todos los textos nuevos deben agregarse en español e inglés en [`src/game/i18n.ts`](src/game/i18n.ts).
- **Ramas y pruebas:** Cada fase se desarrolla en su propia rama, incorporando tests nuevos para toda lógica modificada o agregada.
- **Verificación obligatoria:** Ejecutar `npx tsc --noEmit && npm test && npm run build` y probar la interfaz con `npm run desktop`.
- **Entrega:** Actualizar [`CHANGELOG.md`](CHANGELOG.md), hacer commit, push y abrir un Pull Request en GitHub (sin fusionarlo).

---

## Fase 1 — IA y errores (completada)

- **IA enemiga (`src/game/entities.ts`):**
  - Los enemigos comunes (`rusher`, `shotgunner`, `orbiter`) dejan de buscar cobertura: presionan y flanquean activamente al jugador.
  - Solo los enemigos difíciles (`sniper`, `predictor`, `hex-caster`) utilizan cobertura (cajas/pilares/cobertura baja), durante un máximo de **2 segundos seguidos** y con un **tiempo de pausa (cooldown)** antes de poder volver a cubrirse.
- **Auditoría y corrección de errores:**
  - Auditar el juego buscando errores en colisiones, enemigos trabados, pausa, redimensionado y cambio de idioma.
  - Documentar cada error encontrado y cómo reproducirlo, y corregir todos los confirmados.
  - Agregar tests unitarios/integración que cubran el nuevo comportamiento de cobertura/presión/flanqueo y los bugs corregidos.

---

## Fase 2 — Mapas

- **Tres pisos con progresión:**
  - La partida pasa a tener **3 pisos**. Al vencer al jefe se desciende al siguiente conservando armas, mejoras y Data Shards.
  - **Piso 1 — Cripta:** cajas y barriles explosivos que detonan en cadena.
  - **Piso 2 — Reactor:** suelos electrificados y láseres que se activan por ciclos.
  - **Piso 3 — Vacío:** zonas oscuras con visión limitada y portales que teletransportan.
  - La dificultad aumenta en cada piso. La partida se gana al vencer al jefe del piso 3.
  - Mostrar un cartel con el nombre del piso al entrar.
- **Pisos más grandes y menor repetición:**
  - Ampliar de `10-12` salas a `16-20` salas por piso, ajustando la grilla y el minimapa en `src/game/dungeon.ts`.
  - Al menos **12 diseños de sala** distintos (pilares, pasillos, islas, anillos, asimétricas, etc.).
  - Regla de adyacencia: no repetir el mismo diseño en salas vecinas.
  - **3 temas visuales** (uno por piso) con paleta, suelo y decoración fija propia; dibujar la decoración una sola vez en un canvas aparte.
  - Obstáculos y peligros claramente visibles en los 3 temas, avisando cada peligro antes de que haga daño.
- **Minimapa:**
  - Por defecto simple: muestra solo las salas descubiertas, la posición actual y la salida/jefe al descubrirse.
  - `Tab` alterna entre minimapa simple y ampliado.
  - Debe verse completo también a `960x540`.
  - En Configuración: tamaño, opacidad y activadores para leyenda, tienda, tesoro y número de piso.
- **Validación topológica por test:** Garantizar mediante tests automatizados que todas las puertas y apariciones (spawns) sean alcanzables dentro de cada sala y piso.
- **Internacionalización:** Agregar todos los textos nuevos (nombres de pisos, carteles, minimapa y Configuración) en español e inglés en `src/game/i18n.ts`.

---

## Fase 2.5 — Progresión y jefes

- **Protección del Piso 1:** Conservar intactos sus enemigos, jefe (`Warden`), salas, daño, vida, recompensas y tacto de mejoras, respaldado por un test comparativo contra los valores de `main`.
- **Curva de poder (desde el Piso 2):**
  - Rendimientos decrecientes del 50% por copia repetida de mejoras adquiridas a partir del Piso 2 (sin reducir stats ya obtenidos).
  - Escalado de vida enemiga cercano a `x1.8` en Piso 2 y `x2.8` en Piso 3 respecto al Piso 1, ajustado para lograr TTK `1.5x–2.0x` en Piso 2 y `2.0x–2.5x` en Piso 3 con combinaciones típicas.
  - Menos curación gratuita en props destructibles y precios de tienda más altos en Pisos 2 y 3.
- **Nuevos enemigos y élites:**
  - Piso 2 (Reactor): `Chispa`, `Artillero` y `Blindado`.
  - Piso 3 (Vacío): versiones potenciadas de los del Piso 2 más `Sombra`, `Devorador` y `Eco` (con división al morir).
  - Reducción o eliminación de enemigos comunes del Piso 1 en Pisos 2 y 3, más élites ocasionales con modificadores visibles (`veloz`, `blindado`, `explosivo`).
- **Jefes por piso:**
  - Piso 2 — `Ibera Lord` (3 fases: oleadas de agua electrificada con huecos, embestidas con aviso, invocación limitada de Chispas; mínimo 45 s mediante fases con invulnerabilidad breve).
  - Piso 3 — `Nameless` (4 fases: copias falsas, zonas de vacío que achican la arena, ráfagas en espiral y portales propios; mínimo 75 s mediante fases con invulnerabilidad breve).
- **Portal entre pisos y récords:**
  - Al derrotar al jefe aparece primero la recompensa y luego un portal central activable con `F` con transición suave (fundido, nombre del piso, fundido sin ataques).
  - Corrección de récords en `TitleScreen.tsx` y `recordRunResult` (mejor piso `1/2/3/Completado`, salas completadas, bajas y victorias solo al completar los 3 pisos).
  - Acceso exclusivo de desarrollo (`npm run dev`) para iniciar en Piso 2 o 3, ausente en builds publicados.

---

## Fase 3 — Menús (implementada)

- [x] **Bestiario (`src/components/ArmoryModal.tsx`):** Dibujar cada enemigo animado en un `<canvas>` reutilizando su función de dibujo de `src/game/renderer.ts`, mostrando vida, daño y comportamiento.
- [x] **Configuración:** Incorporar opciones reales y persistentes para resolución, pantalla completa, límite de FPS, brillo, intensidad de partículas, volumen de interfaz y reasignación de teclas.
- [x] **Botón Salir:** Agregar botón para salir en el menú principal (visible únicamente en la app de escritorio).
- [x] **Reportar un problema:** Formulario que abra un issue en GitHub prellenado con versión de la app y datos del sistema.
- [x] **Créditos y enlace:** Enlace "GitHub del proyecto" y firma "Zstudio" en una esquina del menú.

---

## Fase 4 — Botón de actualizar (estilo Discord) (implementada)

- [x] **Seguridad Electron (`electron/`):** Implementar `preload` con `contextBridge` e IPC sin activar `nodeIntegration`.
- [x] **Actualizador en UI:** Botón "Buscar actualizaciones" con estados (`buscando`, `al día`, `descargando` con porcentaje, `listo`). Al pulsar "Actualizar", reinicia e instala la actualización. Mostrar la versión actual. Ocultar todo el flujo en la versión web.
- [x] **Versión y lanzamiento:** Subida de versión a `1.2.0` en `package.json` y archivos relacionados, con el tag `v1.2.0` creado y publicado en [GitHub Releases](https://github.com/alvaromartinzabala-ing/Neon-Crypt/releases/tag/v1.2.0).

---

## Próximos pasos (`v1.2.1`+)

- [x] **Rebalanceo de armas especiales en Pisos 2 y 3 (`v1.2.1`):** escalado exclusivo desde el Piso 2 (`floorNumber >= 2`), compensación de `multishot` en armas de disparo único/haz, sinergias reales por arquetipo y mejora de economía de munición sin alterar el Piso 1 ni las duraciones mínimas de jefes.
- [x] **Móvil y PWA (`v1.2.1`):** soporte de PWA instalable offline en Web (`manifest.webmanifest` + Service Worker aislado de Electron), desbloqueo táctil de audio WebKit/Chrome, controles *twin-stick* flotantes multi-touch, aviso de orientación vertical, fixes de capas táctiles (`z-30` en HUD interactivo), caché offline de navegación y resiliencia de `AudioContext`.

---

## v2.0.0 — Salto visual (Arquitectura 2.5D, Sprites e Iluminación)

- [x] **Hito 2.0-A:** Entorno 2.5D con profundidad de muros, tilesets detallados por bioma (Cripta, Reactor, Vacío), destructibles con estados de daño, puertas/pedestales/portales renovados, partículas ambientales, sombras de contacto, sistema de iluminación dinámica 2D (lightmap offscreen) y ajuste `visualQuality` (`high` / `medium` / `low`).
- [x] **Hito 2.0-B:** Atlas de sprites animados pre-horneados (`src/game/sprites.ts`) para el jugador (con arma visible y capa), los 13 enemigos comunes, los 3 jefes multifase con piezas articuladas, sombras de contacto mejoradas y actualización automática del Bestiario animado.
- [x] **Hito 2.0-B.5:** Eliminación de armas especiales/munición a favor de `Pulse Carbine` única + sistema de **Reliquias de Segunda Mano** (`healing_potion`, `aegis_core`, `immortality_totem`, `emp_pulse`) y sala limpia de **Ibera Lord** sin trampas ambientales ni barril `bb0`.
- [x] **Auditoría intensiva pre-2.0.0:** Protección de reliquias equipadas, cooldown de Aegis y limpieza al bajar de piso, `emp_pulse` sobre morteros pendientes, limpieza de memoria en `destroy()`, caché `medium` acotada a `12`, guía dinámica en Armería, purga de claves/constantes huérfanas y bump de versión a `2.0.0` (`CACHE_NAME = 'neon-crypt-v3'`).
- [x] **Cierre y etiquetado `v2.0.0` / `v2.0.1`:** Publicados tags `v2.0.0` y `v2.0.1` (Windows/Linux + PWA), con `Ibera Lord` sin proyectiles y corrección del tope de corazones en HUD.
- [x] **Expansión Piso 4 y Piso 5 (`v2.1.0`):** Campaña completa de 5 pisos con **La Fundición** (`foundry`, `forjador`, `piroclasto`, `brasa`, jefe *The Crucible* con arena limpia) y **Cámara Cero** (`cryo`, `prisma`, `glaciar`, `serafin`, jefe final *Cryo-Seraph* con arena limpia), Bestiario ampliado a 24 entradas, migración segura `completedFloors`, auditoría pre-2.1.0 (limpieza de zonas en `emp_pulse` y cambios de fase, anclaje de `prism_beam`, reset de `frostSlowTimer`, split seguro de `prisma`, contraste de balas claras) y `CACHE_NAME = 'neon-crypt-v5'`.
- [ ] **Backlog de ideas:** Pulido de VFX/portada (`renderTitleBackdrop`), modos de desafío diarios/por semilla, sinergias de reliquias, logros locales y cámara con *look-ahead* sutil hacia la mira.
