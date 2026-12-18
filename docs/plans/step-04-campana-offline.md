# Paso 04 — Campaña offline

Base: `main` en `271c6c4` (merge del paso 03b). Rama local `step-04-campana-offline`. No hay remoto, no se fusiona a `main` y no se hace push. Mandan `docs/specs/04_campana_offline.md` y, en lo que reutiliza, las specs 00, 01, 02 y 03. No se toca el vault ni `docs/specs`.

## Decisiones

- **D1.** La campaña vive en `#/campana`. Cada reto tiene ruta propia: `#/campana/dunes-arc` y `#/campana/dunes-reckoning`. La ruta de un reto muestra su preparación; el combate y el resultado son estados de esa pantalla. Un fragmento desconocido, incluido `#/campana/otro`, sigue cayendo en Inicio.
- **D2.** Inicio añade «Entrar a la Campaña» junto a «Entrar a la Arena» y «Entrar al Laboratorio». Se conservan esas entradas y la vuelta a Inicio.
- **D3.** Sin perfil (`empty`) no se muestra el mapa: se ofrece crear el perfil en el Laboratorio (`#/laboratorio`). El Laboratorio muestra «Volver a la Campaña» solo si se llegó desde la campaña en esta visita. Al guardar el perfil y volver, el mapa muestra solo `dunes-arc` disponible.
- **D4.** Si la lectura es `unavailable` (`io`, `invalid` o `unsupported-version`), la campaña muestra los textos de `src/ui/recovery-copy.ts`, permite reintentar la lectura o volver a Inicio, y no escribe ni borra.
- **D5.** Contenido propio en `src/campaign/content.ts` con `CAMPAIGN_CONTENT_VERSION = '1.0.0'`. IDs: `dunes-arc` («El arco»), `dunes-reckoning` («Viento de vuelta»), recompensa `dune-veteran`, mapa `amber-dunes`. La `contentVersion` del escenario de combate sigue en `1.0.0`. `CATALOG_VERSION` sigue en `1.0.0`; la marca nueva entra en ese catálogo.
- **D6.** `dunes-arc` usa viento 0 y `dunes-reckoning` viento −6. En ambos empieza el jugador, sin sorteo. El jugador es `j1` (izquierda) y el rival `j2` (derecha).
- **D7.** Estados derivados, no guardados: `locked` («Bloqueado»), `available` («Disponible»), `completed` («Completado»). `dunes-arc` está disponible salvo que esté completado. `dunes-reckoning` está bloqueado hasta completar `dunes-arc`. Un nodo completado se puede repetir. Un nodo bloqueado abierto por su ruta vuelve al mapa con un aviso. Cada estado lleva texto y una forma, no solo color.
- **D8.** `dunes-arc` se cumple si alguna resolución aceptada de un disparo de `j1` usó `mortar` e hizo daño mayor que 0 a `j2`. Se evalúa al terminar y cuenta aunque el jugador pierda. Un impacto de `standard` o de `basic` no lo cumple.
- **D9.** `dunes-reckoning` se cumple si `result.kind === 'win'` y `result.winnerId === 'j1'`, por KO o por vida al límite de turnos. Un empate o una derrota no bastan.
- **D10.** Los objetivos solo leen resoluciones aceptadas y el estado final del núcleo. Un disparo rechazado no entra en esa lista.
- **D11.** Guion común, provisional, `RIVAL_SCRIPT_VERSION = '1.0.0'`, seis acciones indexadas por los disparos ya aceptados del rival: 1) standard 45° potencia 60; 2) standard 50° potencia 70; 3) standard 40° potencia 75; 4) mortar 50° potencia 65; 5) standard 55° potencia 65; 6) basic 45° potencia 60. El rival dispara solo en su turno, con `resolveShot`, el mismo inventario y las mismas reglas. No tiene física distinta ni bonificaciones. Observación de balística, sin cambiar el guion: con el núcleo actual esas seis acciones son legales en los dos vientos fijos, pero hacen 0 de daño. El duelo se puede ganar por vida o por KO si el jugador impacta, y un doble fallo termina en empate. El rival no puede ganar ni hacer perder al jugador con estos valores. Silvio puede sustituir el guion sin cambiar el alcance.
- **D12.** Un test recorre el guion en los dos nodos con el jugador fallando siempre, acertando siempre y alternando. Incluye el sexto disparo del rival (básico) cuando el jugador falla siempre. Comprueba que cada acción del rival es aceptada, que no dispara fuera de turno ni con munición agotada, y que la partida termina.
- **D13.** `LocalSaveV2`: `{ schemaVersion: 2, profile, unlocks, campaign: { completedNodeIds: string[] } }`. `completedNodeIds` empieza vacío y solo admite IDs del catálogo, sin duplicados. `profile` y `unlocks` no cambian de forma.
- **D14.** La lectura acepta v1 y v2. Un v1 válido se convierte en memoria a v2 con `completedNodeIds: []` y los mismos `profile` y `unlocks`, sin conceder `dune-veteran`. Esa migración se escribe en disco la primera vez que se abre la campaña, en una sola escritura del documento completo. Si la escritura falla, se sigue en memoria, se avisa y se reintenta al volver a abrir la campaña; el v1 queda intacto. Inicio, Laboratorio y Arena leen un v1 sin necesidad de abrir la campaña. Una versión mayor que 2 sigue siendo `unsupported-version`. La carga lista incluye `storedSchemaVersion` para saber si el disco sigue en v1.
- **D15.** Todo guardado posterior escribe v2. El Laboratorio conserva `campaign` del último documento confirmado. Si el disco es v1 y el Laboratorio guarda, escribe v2 con `completedNodeIds: []`. Ningún guardado del Laboratorio borra avance ni premios.
- **D16.** El primer éxito compone un único v2 que añade el nodo y, si el nodo tiene premio, `dune-veteran` en `ownedDecalIds`, con unicidad por ID. Solo `dunes-arc` concede la marca. Se escribe con una sola llamada a `replace`. El avance visible y el premio concedido se actualizan tras confirmar.
- **D17.** Si esa escritura falla, el resultado permanece con el aviso «Resultado sin guardar», «Reintentar guardado» y «Salir sin guardar». No se ofrece el siguiente reto ni se muestra el premio como concedido. Salir sin guardar deja el último guardado confirmado.
- **D18.** Repetir un nodo ya completado muestra el resultado nuevo y no escribe: no duplica la recompensa ni deshace el avance. Reintentar la misma finalización tampoco concede el objeto dos veces.
- **D19.** Perder sin el objetivo, abandonar o recargar durante el duelo no marca el nodo ni escribe. Se conserva el último guardado confirmado y el reto vuelve a empezar desde la preparación. Abandonar un duelo en curso pide confirmación. No se guarda estado del duelo.
- **D20.** `dune-veteran`, etiqueta provisional «Veterano de las dunas», con anclaje sin rotación: scout (40, 38.5, escala 0.86), bulwark (56, 41, escala 1.05), striker (48, 39, escala 0.92). Antes del logro está bloqueada; después se puede equipar. No se equipa sola ni da ventajas. `INITIAL_UNLOCKS` no la incluye. La geometría sale de `Assets/dune-veteran.svg` del vault (solo lectura): centrada en 0,0, relleno `#F4F1E6`, contorno `#141A22`, silueta bloqueada `#9AABC4`, recorte `dune-veteran-clip`. Una prueba comprueba que queda dentro del casco y no pisa la torreta en los tres chasis.
- **D21.** El dibujo vive en un solo sitio de `src/laboratorio/preview.ts` para poder sustituirlo cuando Silvio apruebe el arte.
- **D22.** El combate reutiliza campo, controles, pausa, atajos, aviso de 1024 px y `prefers-reduced-motion` de la Arena, sin cambiar `#/arena`. En el turno del rival el jugador no apunta ni dispara; la interfaz lanza el guion. No hay revancha. Al terminar se muestran el resultado, el objetivo, el avance o el premio confirmado, y las acciones «Siguiente reto» (si está disponible y el guardado está confirmado), «Repetir reto», «Volver al mapa» y, cuando proceda, «Ir al Laboratorio».
- **D23.** El jugador usa el alias y la apariencia guardados. El rival se llama «Rival»: chasis `bulwark`, marca `chevrons`, colores `#E36A4A`, `#F08A70`, `#FFD8CC`, `#28313D`. En pantalla se lee «J1» y «Rival», además del color. Su apariencia no se guarda.
- **D24.** Mapa, preparación, resultado, marca y rival son provisionales y usan los tokens, paneles y botones de la Arena. La presentación queda en `src/ui/campaign.ts` y `src/campaign.css`, con `data-node`, `data-state` y `data-screen` (`campaign-map`, `campaign-no-profile`, `campaign-prep`, `campaign-battle`, `campaign-result`, `campaign-unsaved`).
- **D25.** El balance no cambia: 12 turnos, estándar 4 × 18, mortero 1 × 40, básico 8.
- **D26.** No se añaden paquetes npm.
- **D27.** No se modifican `docs/specs` ni el vault.
- **D28.** La verificación en navegador queda en este plan.

## Fases

1. Plan con decisiones y fases.
2. Guardado v2, migración v1 → v2 y Laboratorio compatible, con pruebas.
3. Catálogo: `dune-veteran`, anclajes y dibujo; `INITIAL_UNLOCKS` sin la marca.
4. Contenido, guion, sesión y objetivos, con pruebas.
5. Avance, escritura atómica, reintento y estados de nodo, con pruebas.
6. Rutas, pantallas provisionales y enlaces desde Inicio y al Laboratorio.
7. Verificación completa y recorridos en navegador, documentados aquí.

## Ajustes de pruebas existentes

- La lectura de un documento listo devuelve siempre un v2 en memoria y añade `storedSchemaVersion` (`1` si el disco sigue en v1, `2` si ya es v2). Las comparaciones que fijaban el resultado completo de `load()` pasan a esperar ese v2.
- `schemaVersion: 2` incompleto es `invalid`. La versión futura de las pruebas de recuperación pasa a `schemaVersion: 3`, que sigue siendo `unsupported-version` y no se sobrescribe.
- El catálogo de marcas incluye `dune-veteran`. `INITIAL_UNLOCKS` conserva las cinco marcas anteriores.
- Un perfil de la Arena usado en pruebas declara `schemaVersion: 2` y `campaign.completedNodeIds` vacío, porque el repositorio ya entrega v2.

## Verificación de código

Node 24. Ejecutados en `step-04-campana-offline` el 18 de diciembre de 2026:

- `npm run typecheck` termina sin errores.
- `npm run lint` responde «Lint OK: tipos y reglas propias.»
- `npm test` : 116 pruebas pasadas, 0 fallidas. Las 97 de `main` siguen pasando con los ajustes de la sección anterior. Las 19 nuevas están en `tests/campaign.test.ts` y `tests/persistence-v2.test.ts`.
- `npm run build` termina sin errores (`tsc` y Vite).

## Verificación en navegador

Servidor ya en marcha: `npm run dev -- --host 127.0.0.1 --port 5174 --strictPort` (Vite 7.3.8, http://127.0.0.1:5174/). No se detuvo. Recorrido el 18 de diciembre de 2026, ventana de 1245 px y, para el aviso, 800 px.

- Inicio muestra «Entrar a la Arena», «Entrar a la Campaña» y «Entrar al Laboratorio». Sin perfil, `#/campana` muestra «Hace falta un perfil» y el enlace al Laboratorio. Desde ese enlace el Laboratorio muestra «Volver a la Campaña». `dune-veteran` aparece como «Bloqueado» y el control está deshabilitado.
- Crear el alias «Nilo» y volver guarda un v2 con `completedNodeIds` vacío y sin `dune-veteran`. El mapa deja `dunes-arc` en `available` («Disponible», círculo) con «Abrir reto», y `dunes-reckoning` en `locked` («Bloqueado», cuadrado) sin enlace.
- `#/campana/dunes-arc` abre la preparación: objetivo, «Viento: calma (0). Empieza J1.», tanques Nilo y Rival. Comenzar entra en el combate (`data-screen` `campaign-battle`). Un mortero a 8° y potencia 99 deja al rival en 60/100. El rival dispara solo a continuación (estándar ×3) y el choque es sin daño. En su turno los controles del jugador quedan deshabilitados.
- Abandonar pide confirmación. «Quedarme» restaura `#/campana/dunes-arc` y el duelo. «Abandonar el reto» vuelve a Inicio y el guardado sigue sin nodos ni `dune-veteran`.
- Recargar `#/campana/dunes-arc` muestra la preparación, no un duelo a medias.
- `#/campana/dunes-reckoning` vuelve a `#/campana` con el aviso «Ese reto está bloqueado.». `#/campana/otro` muestra Inicio.
- Por debajo de 1024 px la preparación deshabilita «Comenzar» y avisa «Amplía la ventana hasta 1024 px para comenzar el reto.». En combate el campo se oculta y aparece «Hace falta más espacio para el campo»; el duelo queda en pausa.
- Un JSON corrupto muestra el texto de recuperación `invalid` y no se sobrescribe. Un `schemaVersion: 3` muestra el texto `unsupported-version` y tampoco se sobrescribe. Un v1 válido, al abrir la campaña, queda en disco como v2 con el mismo alias, la marca `bolt` y sin `dune-veteran`.
- `#/arena` sigue presentando a J2 como «Invitado».
- Al abrir el Laboratorio desde Inicio no aparece «Volver a la Campaña».
- No hubo errores de consola en la recarga ni en el recorrido posterior a instalar el capturador.
- El marcador dice «J1 Nilo» y «Rival», sin repetir el nombre del rival.

No se simuló en el navegador una escritura fallida del adaptador: el navegador no ofrece un fallo de `localStorage` a voluntad. Ese caso, el reintento y la idempotencia quedan cubiertos por `tests/campaign.test.ts` con el adaptador en memoria. El cierre completo de `dunes-reckoning` por vida o por KO también queda en esas pruebas: el guion provisional no hace daño, así que un duelo real contra este rival no termina en derrota.
