# POC-AI · Laboratorio de Tanques

Prototipo web de artillería arcade por turnos. Inicio muestra la marca, el
estado del guardado local y la entrada al Laboratorio. En el Laboratorio se
crea un perfil con alias, se equipa el chasis, los colores y la marca, y el
aspecto se guarda solo en este navegador. No hay combate, cuentas ni backend.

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
de vuelta. En el Laboratorio, escribe un alias de 3 a 16 caracteres, cambia
chasis, color y marca, espera el estado Guardado y recarga: el perfil debe
reaparecer. Verifica el foco visible, el aviso solo por debajo de 1024 px y
la preferencia de movimiento reducido. Si el guardado no se puede leer, Inicio
conserva el aviso de recuperación y el Laboratorio no crea otro perfil.

## Código y datos

- `src/ui/`: Inicio, Laboratorio y navegación por fragmento
  (`#/` y `#/laboratorio`).
- `src/laboratorio/`: previsualización SVG por capas y autoguardado del editor.
- `src/style.css`: tokens de color, tipografía, espaciado y foco.
- `src/catalog/`: catálogo versionado con IDs estables, declaraciones de capas
  y anclajes, paleta y aspecto por defecto.
- `src/types/save.ts` y `src/persistence/`: contratos v1, validación, repositorio
  JSON y adaptadores intercambiables para navegador y pruebas. Solo el adaptador
  de navegador accede a `localStorage`.

El navegador usa un solo documento en la clave `poc-ai.save`. Inicio solo
consulta su estado: no crea perfiles ni escribe al arrancar. Un error de
acceso ofrece reintentar; si el documento no es válido o su versión es
desconocida, se conserva hasta que se confirme su borrado. No se migra a v2
en esta fase.

Referencias: [spec 00](docs/specs/00_fundamentos.md),
[Laboratorio](docs/specs/01_laboratorio_de_tanques.md),
[plan de fundamentos](docs/plans/step-00-fundamentos.md) y
[plan del laboratorio](docs/plans/step-01-laboratorio.md).
