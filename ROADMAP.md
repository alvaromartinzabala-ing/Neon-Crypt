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

## Fase 3 — Menús

- **Bestiario (`src/components/ArmoryModal.tsx`):** Dibujar cada enemigo animado en un `<canvas>` reutilizando su función de dibujo de `src/game/renderer.ts`, mostrando vida, daño y comportamiento.
- **Configuración:** Incorporar opciones reales y persistentes para resolución, pantalla completa, límite de FPS, brillo, intensidad de partículas, volumen de interfaz y reasignación de teclas.
- **Botón Salir:** Agregar botón para salir en el menú principal (visible únicamente en la app de escritorio).
- **Reportar un problema:** Formulario que abra un issue en GitHub prellenado con versión de la app y datos del sistema.
- **Créditos y enlace:** Enlace "GitHub del proyecto" y firma "Zstudio" en una esquina del menú.

---

## Fase 4 — Botón de actualizar (estilo Discord)

- **Seguridad Electron (`electron/`):** Implementar `preload` con `contextBridge` e IPC sin activar `nodeIntegration`.
- **Actualizador en UI:** Botón "Buscar actualizaciones" con estados (`buscando`, `al día`, `descargando` con porcentaje, `listo`). Al pulsar "Actualizar", reinicia e instala la actualización. Mostrar la versión actual. Ocultar todo el flujo en la versión web.
- **Versión:** Subir la versión en `package.json` (y archivos relacionados) a `1.2.0` sin crear aún el tag git.
