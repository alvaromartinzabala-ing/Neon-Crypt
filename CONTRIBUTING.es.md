# Cómo contribuir a Neon Crypt

[English](CONTRIBUTING.md) · **Español**

Gracias por ayudar a mejorar **Neon Crypt**. A continuación se detalla el flujo de desarrollo, verificación y reglas de código para `v1.2.x`.

## Requisitos previos

- **Node.js:** `20.19+` o `22.12+`
- Árbol de trabajo limpio en una rama creada desde `main` actualizada (`feat/...`, `fix/...`, `docs/...`)

## Comandos de desarrollo y compilación

```bash
npm ci           # instalación limpia de dependencias
npm run dev      # servidor Vite en http://localhost:3000
npm run lint     # verificación estricta de TypeScript (tsc --noEmit)
npm test         # suite node:test con tsx (src/game/game.test.ts)
npm run build    # compilación web de producción en dist/
npm run desktop  # compila dist/ (--base=./) y abre Electron en local
npm run dist     # empaqueta instaladores de Windows / Linux en release/
```

### Pruebas rápidas de Pisos 2 y 3 en desarrollo

Al ejecutar `npm run dev`, el menú principal habilita los botones `DEV · Piso 2` y `DEV · Piso 3` (también accesibles con `?autostart=1&floor=2` o `?autostart=1&floor=3`). Estos accesos dependen de `import.meta.env.DEV`, no graban récords persistentes en `localStorage` y quedan excluidos de las compilaciones de producción web y escritorio.

## Reglas de código y arquitectura

1. **Tipado estricto (`0 any`):** Prohibido usar `any` en `src/` y en `electron/`.
2. **Separación lógica/renderizado:** Mantén estado, físicas y reglas desacopladas del renderizado Canvas 2D y con *delta-time* acotado (`WORLD.MAX_DT = 0.05`).
3. **Protección del Piso 1:** **No** modifiques enemigos, jefe (**The Warden**), salas, precios de tienda, drops ni sensación de mejoras del Piso 1; el test de regresión del Piso 1 en `src/game/game.test.ts` debe pasar intacto.
4. **Paridad ES/EN obligatoria:** Todo texto visible para la persona jugadora debe añadirse en español e inglés en `src/game/i18n.ts`.
5. **Seguridad en Electron:** Mantén `contextIsolation: true`, `nodeIntegration: false` y `sandbox: true` en `electron/main.cjs`, exponiendo únicamente canales IPC mínimos y validados mediante `electron/preload.cjs`.
6. **Validación visual y de escritorio:** Los tests unitarios no detectan errores de maquetación; comprueba los cambios de interfaz en el navegador (y prueba `npm run desktop` si tocas flujo de escritorio/IPC) adjuntando capturas en el PR.

## Flujo de Pull Request

1. Ejecuta `npm run lint && npm test && npm run build` y verifica cero usos de `any` en `src/` y `electron/`.
2. Usa commits limpios (sin archivos `.env*` ni salidas de compilación `dist/` o `release/`) siguiendo [Conventional Commits](https://www.conventionalcommits.org/).
3. Actualiza `CHANGELOG.md` bajo `## [Unreleased]` cuando corresponda.
4. Abre el Pull Request hacia `main` completando la plantilla del repositorio.

La participación se rige por nuestro [Código de conducta](CODE_OF_CONDUCT.es.md). Para vulnerabilidades consulta [SECURITY.es.md](SECURITY.es.md). Las contribuciones se distribuyen bajo la [Licencia MIT](LICENSE).
