# Paso 02 · Núcleo de combate

Base: `main` en `504eea8`. Rama local: `step-02-nucleo-combate`. Fuentes de verdad: [Núcleo de combate](../specs/02_nucleo_de_combate.md), [Mapa y presentación](../specs/03_arena_local.md#mapa-y-presentación) y [contratos transversales](../specs/README.md#contratos-transversales).

## Decisiones

- **D1.** Núcleo y datos versionados en `src/combat/`, sin dependencias de interfaz, catálogos ni persistencia. El escenario contiene terreno, plataformas implícitas, orígenes y parámetros de armas. El viento y el primer jugador ya vienen resueltos.
- **D2.** `amber-dunes`, reglas y contenido `1.0.0`. Perfil continuo: `(0,390)`, `(160,400)`, `(290,400)`, `(415,444)`, `(500,462)`, `(585,444)`, `(710,400)`, `(840,400)`, `(1000,390)`. Centros `225` y `775`, bases `y=400`, orígenes `(241,386)` y `(759,386)`.
- **D3.** Hitboxes idénticas de `28 × 16`, independientes del chasis. Ambas están entre `y=384` y `y=400`; la izquierda entre `x=211` y `x=239`, la derecha entre `x=761` y `x=789`. Los orígenes quedan fuera de ellas.
- **D4.** La izquierda dispara hacia `+x` y la derecha hacia `−x`. El ángulo es la elevación hacia el rival, de 5° a 85°; la velocidad inicial en `y` es negativa.
- **D5.** Aceleración horizontal `wind × 0,8`, positiva hacia `+x`.
- **D6.** El mortero suma 12° al ángulo indicado, con tope de 85°. Cañón estándar y básico usan el ángulo indicado.
- **D7.** `turnNumber` empieza en 1 y sube con cada acción aceptada, incluso la que cierra. Si no hubo KO tras resolver el turno 12, gana quien tenga más vida o se declara empate. Una partida cerrada no tiene jugador activo ni admite más tiros.
- **D8.** Solo el jugador activo sin `standard` ni `mortar` puede elegir `basic`. Es ilimitado, pero consume el turno.
- **D9.** El proyectil es un punto. Solo la hitbox rival participa en la colisión y solo el rival puede recibir daño.
- **D10.** La trayectoria incluye origen y fin de cada paso; la última muestra es el punto de contacto o la posición al finalizar el vuelo.
- **D11.** Las plataformas son los tramos planos bajo los tanques; no son colisionadores separados.
- **D12.** Los rechazos conservan la misma referencia de estado y devuelven un motivo estable: turno incorrecto, jugador incorrecto, arma no habilitada o desconocida, sin munición, ángulo inválido, potencia inválida o partida cerrada.
- **D13.** La partida conserva en memoria una copia de la configuración y las acciones aceptadas. El registro se reproduce por el mismo resolver y no se persiste.
- **D14.** El daño radial usa `Math.round`; la vida se limita a un mínimo de 0.
- **D15.** Sin paquetes npm nuevos.
- **D16.** Sin cambios en `docs/specs` ni en el vault.

## Fases

1. Verificar la base y crear la rama; registrar estas decisiones antes de escribir el núcleo.
2. Definir tipos y datos del escenario, validar su geometría, armas y versiones, y crear el estado inicial.
3. Implementar barrido del proyectil, resolución de daño y turnos, y reproducción. Sin ruta, controles, render ni cambios en Inicio o Laboratorio.
4. Probar geometría y reglas, reproducción determinista, aislamiento y variedad táctica con ambos jugadores en los tres vientos requeridos.
5. Ejecutar tipos, lint, pruebas y build; registrar los resultados y revisar el alcance del diff antes de dejar el trabajo en la rama local.

## Comprobaciones

Ejecutadas en Node `24.16.0`:

- `npm run typecheck`: correcto.
- `npm run lint`: correcto.
- `npm test`: **76 pasadas, 0 fallidas**. Las 46 pruebas originales siguen pasando; se añadieron 30.
- `npm run build`: correcto. npm emitió un aviso no bloqueante sobre la configuración de entorno `devdir`.

Las pruebas comparan una partida completa y dos reproducciones (trayectoria, consumo, estado y resultado). Verifican el barrido y el orden de desempate de contactos, el daño directo y radial exacto, ambos laterales y el cruce por encima de `y=0`. El límite de 720 pasos se prueba con una velocidad sintética en el trazador interno, sin ampliar las potencias permitidas. Las pruebas de reglas cubren validación, rechazos sin mutación, munición, básico, KO, empate y victoria por vida.

Con ambos jugadores y vientos `−10`, `0` y `+10`, el cañón acierta de forma directa a `20°` y el mortero a `8°` de puntería. La potencia de ambos es `100` con viento extremo en contra y `99` en los demás casos. También se comprueban los `+12°` del mortero y su tope de `85°`.

La API pública está en `src/combat/index.ts`. `createMatch` exige la combinación exacta de mapa y versiones; `resolveShot` devuelve el mismo estado si rechaza, y `replayMatch` reconstruye estado y resoluciones a partir de `state.replay`. Inicio, Laboratorio, dependencias, `docs/specs` y el vault permanecen intactos. No se implementó Arena.
