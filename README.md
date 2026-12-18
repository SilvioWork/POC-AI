# POC-AI

Prototipo web de artillería arcade por turnos, en un solo dispositivo y sin
cuentas ni backend. Inicio muestra la marca, el estado del guardado local y
tres modos: Arena, Campaña y Laboratorio.

En la Arena dos personas comparten el teclado y juegan un duelo en Dunas de
Ámbar, con revancha. La Campaña recorre dos retos en ese mismo mapa: el jugador
usa su perfil y el rival sigue un guion. El primer éxito de «El arco» abre
«Viento de vuelta» y concede la marca `dune-veteran`. El Laboratorio crea el
perfil —alias, chasis, colores y marca— y lo guarda solo en este navegador.
La apariencia no cambia el combate.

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

## Rutas

- `#/` Inicio.
- `#/arena` duelo local.
- `#/laboratorio` editor del tanque.
- `#/campana` mapa de la Campaña.
- `#/campana/dunes-arc` y `#/campana/dunes-reckoning` preparación de cada reto.
  El combate y el resultado son estados de esa misma pantalla.

Un fragmento desconocido muestra Inicio. Recargar durante un duelo no reanuda
la partida: la Arena vuelve a la preparación y un reto de la Campaña también.
La Campaña pide un perfil guardado; si no hay, ofrece crearlo en el Laboratorio
y volver al mapa. Un nodo bloqueado, abierto por su ruta, vuelve al mapa.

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
  transpilación previa y comprueba el catálogo, el guardado, el núcleo, la
  Arena y la Campaña.
- `build`: genera `dist/`; `npm run preview` permite revisarlo localmente.

Para comprobar la interfaz, navega con Tab y Enter entre Inicio, Arena,
Campaña y Laboratorio. En el Laboratorio, escribe un alias de 3 a 16
caracteres, cambia chasis, color y marca, espera el estado Guardado y recarga:
el perfil debe reaparecer. `dune-veteran` permanece bloqueada hasta completar
«El arco». Verifica el foco visible, el aviso de ancho por debajo de 1024 px
en la Arena y en el combate de la Campaña, y la preferencia de movimiento
reducido. Si el guardado no se puede leer, Inicio conserva el aviso de
recuperación y el documento no se sobrescribe.

## Código y datos

- `src/ui/`: Inicio, Laboratorio, Arena, Campaña y navegación por fragmento.
- `src/laboratorio/`: previsualización SVG por capas y autoguardado del editor.
- `src/arena/`: sesión y campo del duelo local. La presentación está en
  `src/ui/arena.ts` y `src/arena.css`.
- `src/campaign/`: nodos, guion del rival, sesión y avance. La presentación
  provisional está en `src/ui/campaign.ts` y `src/campaign.css`.
- `src/combat/`: núcleo determinista. La Arena y la Campaña consumen sus
  resultados; no recalculan el daño ni el ganador.
- `src/style.css`: tokens de color, tipografía, espaciado y foco.
- `src/catalog/`: catálogo versionado con IDs estables, declaraciones de capas
  y anclajes, paleta y aspecto por defecto.
- `src/types/save.ts` y `src/persistence/`: lectura de los documentos v1 y v2,
  validación, repositorio JSON y adaptadores intercambiables para navegador y
  pruebas. Solo el adaptador de navegador accede a `localStorage`.

El navegador usa un solo documento en la clave `poc-ai.save`. Inicio solo
consulta su estado: no crea perfiles ni escribe al arrancar. Un v1 válido se
lee en memoria como v2, con el avance de campaña vacío y sin conceder
`dune-veteran`. La Campaña escribe esa migración la primera vez que se abre.
Los guardados posteriores, incluido el del Laboratorio, escriben v2 y conservan
el avance y las marcas. Un error de acceso ofrece reintentar. Si el documento
no es válido o su versión es mayor que 2, se conserva hasta que se confirme su
borrado.

Referencias: [spec 00](docs/specs/00_fundamentos.md),
[Laboratorio](docs/specs/01_laboratorio_de_tanques.md),
[Núcleo de combate](docs/specs/02_nucleo_de_combate.md),
[Arena local](docs/specs/03_arena_local.md),
[Campaña offline](docs/specs/04_campana_offline.md),
[plan de fundamentos](docs/plans/step-00-fundamentos.md),
[plan del laboratorio](docs/plans/step-01-laboratorio.md),
[plan del núcleo](docs/plans/step-02-nucleo-combate.md),
[plan de la Arena](docs/plans/step-03-arena-local.md) y
[plan de la Campaña](docs/plans/step-04-campana-offline.md).
