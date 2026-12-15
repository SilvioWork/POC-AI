# Plan · Step 00 · Fundamentos

Rama: `step-00-fundamentos` · Spec: `docs/specs/00_fundamentos.md` · Catálogos: `docs/specs/01_laboratorio_de_tanques.md` · Prompt: decisiones D1–D12.

## Objetivo

Aplicación web TypeScript/Vite reproducible: pantalla de inicio, navegación al Laboratorio (placeholder), tokens CSS, controles HTML accesibles y persistencia local intercambiable. Sin backend ni combate. No modificar `docs/specs`. Sin merge a `main` ni push. Solo paquetes npm `vite` y `typescript`.

## Decisiones aplicadas

| Id | Decisión |
| --- | --- |
| D1 | Solo `vite` y `typescript` como devDependencies. Pruebas con `node --test`. |
| D2 | `lint` = `tsc --noEmit` + reglas propias (p. ej. ningún componente toca `localStorage`). Documentado en README. |
| D3 | Pruebas `.mjs` con `node --test` (Node 24+); importan el TypeScript sin precompilar ni añadir paquetes. |
| D4 | Commits pequeños por fase en `step-00-fundamentos`. Sin merge/push. |
| D5 | Inicio: marca «POC-AI», enlace «Laboratorio», instrucción breve, créditos 2026. |
| D6 | Placeholder Laboratorio: título, aviso fase 01, enlace a Inicio. |
| D7 | Hash `#/` y `#/laboratorio`. Teclado + foco visible. |
| D8 | Chasis `scout`/`bulwark`/`striker`; marcas `bolt`/`shark`/`star`/`chevrons`/`skull`; `decalId: null` = sin marca; capas `hull`/`turret`/`barrel`/`treads`; anclajes por marca; versión de catálogo. |
| D9 | `LocalSaveRepository` con adaptadores `localStorage` e in-memory (errores simulables). Clave `poc-ai.save`. Componentes sin `localStorage`. |
| D10 | `empty` ≠ error de lectura. Vacío, JSON corrupto, versión futura, referencia inválida, IO inaccesible y escritura fallida no rompen arranque ni pisan el último guardado confirmado. Aviso en Inicio; borrado solo con confirmación. |
| D11 | CSS respeta `prefers-reduced-motion`. |
| D12 | UI y README en español. |

## Estructura del paso

```text
/
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── README.md
├── scripts/
│   └── lint.mjs                 # tsc + reglas propias
├── src/
│   ├── main.ts
│   ├── style.css                # tokens + reduced-motion
│   ├── vite-env.d.ts
│   ├── types/
│   │   └── save.ts              # contratos del documento
│   ├── catalog/
│   │   ├── types.ts
│   │   ├── chassis.ts
│   │   ├── decals.ts
│   │   ├── palette.ts
│   │   ├── defaults.ts          # DEFAULT_TANK, unlocks iniciales
│   │   ├── index.ts
│   │   └── validate.ts
│   ├── persistence/
│   │   ├── local-save-repository.ts
│   │   ├── validate-save.ts
│   │   ├── memory-adapter.ts
│   │   └── local-storage-adapter.ts
│   └── ui/
│       ├── home.ts
│       ├── laboratorio-placeholder.ts
│       └── navigation.ts
├── tests/
│   ├── catalog.test.mjs
│   ├── local-storage-adapter.test.mjs
│   └── memory-adapter.test.mjs
└── docs/plans/step-00-fundamentos.md
```

## Fases y commits

### Fase 0 — Plan
- Este documento.
- Commit: `docs: plan del step 00 fundamentos`

### Fase 1 — Scaffold Vite + TypeScript
- `package.json` con scripts `dev`, `build`, `typecheck`, `lint`, `test`.
- Vite + TS en raíz; `index.html`, `src/main.ts`, tokens CSS básicos, tipografía/foco.
- Commit: `chore: scaffold vite typescript y tokens css`

### Fase 2 — Catálogos y validador
- Tipos de piezas, chasis (4 capas + anclajes), marcas, paleta, `DEFAULT_TANK`, versión de catálogo.
- Validador: IDs únicos, hex `#RRGGBB`, capas completas, anclajes requeridos.
- Commit: `feat: catalogos versionados y validador`

### Fase 3 — Persistencia
- Contratos `LocalSaveV1` / `LocalSaveRepository` / `LocalLoadResult`.
- Adaptador memoria (errores simulables) y `localStorage` (`poc-ai.save`).
- Validación de documento completo en escritura; fallo no sustituye el último confirmado.
- Commit: `feat: repositorio de guardado local intercambiable`

### Fase 4 — UI y navegación
- Router por hash; Inicio (D5) y Laboratorio placeholder (D6).
- Aviso de recuperación en Inicio; borrado local solo con confirmación.
- Accesibilidad: foco visible, teclado, `prefers-reduced-motion`.
- Commit: `feat: pantalla de inicio y placeholder del laboratorio`

### Fase 5 — Pruebas, lint y README
- Pruebas memoria: ida/vuelta, vacío, JSON corrupto, versión futura, referencia inválida, IO inaccesible, escritura fallida.
- Pruebas catálogo: ID duplicado, hex incorrecto, capa ausente, anclaje ausente.
- `scripts/lint.mjs` + README en español.
- Ejecutar `npm install`, `typecheck`, `lint`, `test`, `build`; corregir hasta pasar.
- Commit: `test: pruebas de catalogo y persistencia con lint y readme`

## Verificación de cierre

- Ejecutar `npm install`, `npm run dev`, `npm run typecheck`, `npm run lint`,
  `npm test` y `npm run build` en una copia limpia.
- Comprobar Inicio y Laboratorio con teclado y foco, el umbral de 1024 px y
  el movimiento reducido.
- Comprobar que la recuperación conserva el documento al abrirlo, cancelar
  el borrado o fallar la operación, y solo lo elimina al confirmar.
- Verificar que `docs/specs` no cambió y que el árbol de trabajo queda limpio
  en `step-00-fundamentos`; sin push ni merge.

## Fuera de alcance

Laboratorio completo, combate, cuentas, economía, API remota, sync entre pestañas, multijugador, Vitest/ESLint u otros paquetes npm.
