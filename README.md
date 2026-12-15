# POC-AI · Fundamentos

Prototipo web de artillería arcade por turnos. La fase 00 incluye Inicio, un
aviso de estado del guardado local y un enlace al Laboratorio de Tanques. El
Laboratorio solo anuncia la fase 01 y permite volver a Inicio. No hay editor,
combate, cuentas ni backend.

## Arranque

Requisitos: Node.js 24 o posterior y npm. No se requieren variables de entorno.
Desde la raíz del proyecto:

```sh
npm install
npm run dev
```

Abre la URL que imprime Vite (habitualmente `http://localhost:5173`). En
Windows PowerShell, si la política de ejecución bloquea `npm.ps1`, usa
`npm.cmd` en lugar de `npm`. Para instalar exactamente las versiones del
lockfile, también puedes usar `npm ci`.

## Verificaciones

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

- `typecheck`: verifica los tipos con `tsc --noEmit`.
- `lint`: ejecuta la misma comprobación y valida que solo el adaptador de
  navegador haga referencia directa a `localStorage`.
- `test`: usa el ejecutor integrado de Node.js. Lee módulos TypeScript sin
  transpilación previa y comprueba el catálogo y los dos adaptadores.
- `build`: genera `dist/`; `npm run preview` permite revisarlo localmente.

Para comprobar la interfaz, navega con Tab y Enter de Inicio al Laboratorio y
de vuelta. Verifica el foco visible, el aviso solo por debajo de 1024 px y la
preferencia de movimiento reducido. La interfaz sigue funcionando si falla la
lectura del guardado.

## Código y datos

- `src/ui/`: Inicio, Laboratorio provisional y navegación por fragmento
  (`#/` y `#/laboratorio`).
- `src/style.css`: tokens de color, tipografía, espaciado y foco.
- `src/catalog/`: catálogo versionado con IDs estables, declaraciones de capas
  y anclajes, paleta y aspecto por defecto. El renderizado SVG corresponde al
  Laboratorio de la fase 01.
- `src/types/save.ts` y `src/persistence/`: contratos v1, validación, repositorio
  JSON y adaptadores intercambiables para navegador y pruebas.

El navegador usa un solo documento en la clave `poc-ai.save`. Inicio solo
consulta su estado: no crea perfiles ni escribe al arrancar. Un error de
acceso ofrece reintentar; si el documento no es válido o su versión es
desconocida, se conserva hasta que se confirme su borrado. No se migra a v2
en esta fase.

Referencias: [spec 00](docs/specs/00_fundamentos.md),
[catálogo inicial](docs/specs/01_laboratorio_de_tanques.md) y
[plan de la fase](docs/plans/step-00-fundamentos.md).
