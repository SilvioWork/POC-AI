# Paso 03 — Arena local

Base: `main` en `bb95ef2`; rama local `step-03-arena-local`. Mandan las specs 03, 02 y 01. No se toca el vault, no se fusiona a `main` y no se hace push.

## Decisiones

- **D1.** Ruta `#/arena`, con enlace «Entrar a la Arena» en Inicio; se conservan Laboratorio e Inicio.
- **D2.** `j1`/J1 ocupa la izquierda; `j2`/J2, la derecha. Se rotulan las plazas además de distinguirlas por color.
- **D3.** J1 toma el último alias y aspecto guardados o «Jugador 1» y `DEFAULT_TANK`. Si falla la lectura, se avisa y no se escribe.
- **D4.** J2 es «Invitado», scout con `#E36A4A`, `#F08A70`, `#FFD8CC`, `#28313D` y sin marca. No se guarda.
- **D5.** «Comenzar» crea una instantánea independiente de ambas apariencias.
- **D6.** La Arena sortea una vez por duelo nuevo quién empieza y el viento entero de −10 a +10. Se muestran el primer jugador, dirección (+x a la derecha) e intensidad, o calma.
- **D7.** La revancha conserva mapa, viento y apariencias, alterna el primer turno y reinicia vida, munición, puntería y turnos. Desde Inicio se prepara un duelo nuevo con otro sorteo.
- **D8.** Ambos empiezan a 45° y potencia 60 en cada partida; cada uno recupera su propia puntería.
- **D9.** El HUD muestra jugador activo, acciones aceptadas sobre 12, vidas y munición.
- **D10.** El básico solo se ofrece al jugador activo cuando el núcleo lo habilita tras agotar estándar y mortero; el atajo es `1`.
- **D11.** Cada disparo aceptado llama una sola vez a `resolveShot`. Se anima el resultado devuelto; si la animación falla, se presenta y avanza una sola vez.
- **D12.** Guía punteada de hasta 72 pasos (0,6 s) usando `simulateShot`, truncada al terminar el vuelo, sin cambiar reglas.
- **D13.** `1`/`2` seleccionan armas, las flechas ajustan la puntería, Espacio dispara y Escape pausa. Se respetan los controles enfocados y las fases.
- **D14.** Bajo 1024 px se muestra un aviso sin campo. Cruzar el mínimo pausa y conserva el duelo: se puede continuar al recuperar el ancho o salir con confirmación. Dentro del rango solo se reescala.
- **D15.** La pausa congela la fase y su animación; reanudar no repite consumo, daño ni acciones.
- **D16.** Se bloquean puntería y disparo durante vuelo y efectos, con barrera sincrónica contra activaciones duplicadas.
- **D17.** Canvas para escenario y siluetas del Laboratorio, apoyadas en sus plataformas y orientadas al rival. Contorno discreto de hitbox independiente del color.
- **D18.** Se distinguen impactos en tanque, terreno y salidas sin daño; se indica el daño real y el próximo turno, cuando lo haya.
- **D19.** Impacto de 300–600 ms, adaptado a `prefers-reduced-motion`.
- **D20.** Duelo en memoria; la Arena solo lee `LocalSaveRepository`.
- **D21.** Sin playtest humano, campaña ni fases posteriores.
- **D22.** Sin nuevos paquetes npm.
- **D23.** No se modifican `docs/specs` ni el vault.
- **D24.** Resultados de la comprobación en navegador en este plan.

## Fases de trabajo

1. Preparación: revisar las specs y contratos existentes, crear rama y registrar decisiones.
2. Sesión: lectura y snapshot de perfiles, sorteo y revancha, puntería, flujo de disparo/pausa/resultado y guía; combate delegado a `src/combat`.
3. Presentación: ruta, preparación, HUD y controles semánticos, canvas, efectos, pausa y ancho mínimo. Flujo de pantalla: preparación → puntería → vuelo → impacto → puntería o resultado. La pausa se superpone sin sustituir la fase.
4. Verificación: pruebas TypeScript, cuatro comprobaciones npm y recorridos de teclado y ratón en el servidor Vite.

## Verificación de código

- Node 24.16.0: `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` correctos.
- 88 pruebas TypeScript aprobadas: 76 previas y 12 de Arena; 0 fallos.

## Verificación en navegador

Servidor local: `npm run dev -- --host 127.0.0.1 --port 5183 --strictPort`. Microsoft Edge de escritorio automatizado con Playwright desde un contexto aislado, sin dependencias nuevas. Flujo verificado: Inicio → preparación con el perfil local → sesión en memoria y resolución del núcleo → presentación del resultado → revancha o Inicio. Vite sirve los módulos; no hay API, variables de entorno ni persistencia del duelo.

- **Solo teclado, movimiento normal:** duelo y revancha completos (empate a 12 turnos en ambos). Se verificaron los atajos, las flechas nativas del deslizador enfocado, la recuperación de puntería por lado, el básico al agotar ambas armas y el bloqueo con Espacio mantenido. Escape durante el vuelo congeló el canvas; se redujo el ancho, se canceló la salida y se reanudó el mismo tiro sin duplicar la acción ni el consumo.
- **Solo ratón, movimiento reducido:** KO de J1 en 9 turnos, y revancha con J2 primero y victoria por vida (100–82) a los 12. Se comprobaron el doble clic (un solo tiro y 40 de daño), la pausa automática al cruzar el mínimo, la reanudación a 1024 px y los rótulos de impacto directo, choque con terreno y salida sin daño.
- **Perfil y recuperación:** J1 recomendado y J2 coral sin guardado; alias y chasis Vanguardia guardados desde el Laboratorio y leídos en la siguiente preparación. Un guardado de prueba corrupto se conservó intacto con aviso y tanque recomendado. Un fallo de render simulado mostró el resultado y avanzó una sola vez. No hubo escrituras del duelo.
- **Encuadre:** a 1280 × 720, marcador, campo y controles quedan en franjas separadas, sin solaparse; el borde inferior de los controles quedó en y=714 px. A 900 px, la ruta muestra el aviso y la opción de volver, sin campo habilitado.
- **Consola y red:** 0 errores de consola, 0 excepciones sin capturar y 0 solicitudes fallidas en la ejecución final de los cuatro duelos y las pruebas de perfil.
