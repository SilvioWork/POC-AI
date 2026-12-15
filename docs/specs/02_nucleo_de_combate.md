# Spec 02 — Núcleo de combate

## Alcance, entradas y salidas

- **Entrada:** base TypeScript de [Fundamentos](00_fundamentos.md) y contrato de apariencia confirmado en el [Laboratorio](01_laboratorio_de_tanques.md).
- **Salida:** módulo TypeScript puro que crea una partida y resuelve disparos sin DOM, canvas, red, reloj de pared ni acceso a almacenamiento. [Arena](03_arena_local.md) y [Campaña](04_campana_offline.md) consumen el mismo módulo.
- **Exclusiones:** terreno destructible, guiado, disparos múltiples, daño propio, movimiento de tanques, bots en el núcleo y persistencia de partidas. También quedan fuera, según el slice original, los rebotes complejos, los líquidos y el teletransporte.

## Contrato de resolución

- **Configuración:** `rulesVersion`, `contentVersion`, `mapId`, dos `playerId` distintos, `firstPlayerId` y viento entero de −10 a +10. El escenario versionado contiene terreno, plataformas y parámetros de armas. El núcleo recibe valores resueltos, no sortea condiciones.
- **Estado:** vida e inventario por jugador, jugador activo, número de turno y, al cerrar, ganador o empate con motivo. Estado inicial: 100 de vida por tanque, munición completa y turno 1.
- **Acción:** `FireAction { turnNumber, playerId, weaponId, angle, power }`. Aceptar solo si coincide con el turno y jugador activos, existe munición, el arma está habilitada y los parámetros son enteros en rango. Un rechazo identifica el motivo y no cambia estado ni inventario.
- **Resultado aceptado:** devuelve el siguiente estado y una resolución con muestras de trayectoria, causa y posición del final de vuelo, daño, consumo y resultado si terminó. El disparo se resuelve de una vez; el cliente representa ese resultado y bloquea la entrada mientras lo anima. Ajustar puntería y pausar son acciones de presentación, no del núcleo.
- **Reproducción:** conservar configuración y acciones aceptadas durante la sesión. Misma versión, configuración y secuencia ⇒ mismas resoluciones y estado final. La apariencia viaja en un registro visual separado; el núcleo no la recibe ni la consulta.

## Reglas del primer duelo

| Regla | Valor inicial |
| --- | --- |
| Puntería | Ángulo entero de 5° a 85° hacia el rival; potencia entera de 20 a 100. |
| Cañón estándar (`standard`) | 4 unidades; daño máximo 18; radio 30. Usa el ángulo indicado. |
| Mortero (`mortar`) | 1 unidad; daño máximo 40; radio 55. Usa el ángulo indicado más 12°, con tope de 85°, para favorecer arcos altos. |
| Disparo básico (`basic`) | Respaldo ilimitado solo tras agotar ambas armas; daño máximo 8; radio 20. Usa el ángulo indicado. No es una tercera elección inicial. |
| Cierre | Victoria inmediata si el rival llega a 0. Si nadie cae, el turno 12 completa la partida: gana quien conserve más vida; con vida igual, empate. Seis acciones aceptadas como máximo por jugador. |

Cada acción aceptada consume una unidad del arma si es finita, incluso si falla. Después de resolver, avanza al rival una sola vez si la partida sigue abierta. Un duplicado con número de turno anterior, una acción fuera de turno o cualquier acción posterior al cierre se rechaza. Solo el rival recibe daño; no hay doble KO en este corte.

## Simulación y casos límite

- Usar coordenadas lógicas en un campo de 1000 × 500 con `y` creciente hacia abajo. Paso fijo de 1/120 s; el render no interviene. La salida tiene velocidad `power × 5` unidades/s, gravedad `320` y aceleración horizontal `wind × 0,8` en el eje del campo. Por paso se actualiza primero la velocidad y luego la posición. El origen se fija por jugador en el escenario, no por el largo del cañón dibujado.
- Usar hitboxes rectangulares idénticas de 28 × 16, apoyadas en sus plataformas, aunque los chasis dibujados se vean distintos. Barrer el segmento de cada paso contra terreno, hitbox rival y límites laterales; tomar el contacto más cercano. Si coinciden exactamente, la hitbox rival precede al terreno, y el terreno al límite lateral.
- El contacto directo aplica daño máximo. Una explosión en terreno usa la distancia más corta al rectángulo rival: redondear al entero más cercano `damage × max(0, 1 − distance / radius)` y no bajar la vida de 0. Salir por un lateral o superar 720 pasos sin contacto no produce daño. Pasar por encima de la vista no termina el vuelo.
- El resolver valida mapas y configuraciones antes de iniciar. No se sustituye silenciosamente un arma o escenario inválido. El turno solo se consume cuando la acción fue aceptada; perder el foco, pausar o redimensionar no modifica la simulación.

## Criterios de aceptación y pruebas

- **Reproducción:** ejecutar dos veces el mismo registro y comparar trayectorias, consumo y resultado, con animación rápida o lenta sin alterar el estado.
- **Colisiones y daño:** ensayar impacto directo, explosión en borde y fuera del radio, segmento que atraviesa una cresta o hitbox, salida lateral y límite de vuelo. Verificar daño exacto y ausencia de daño propio.
- **Reglas:** validar extremos de ángulo/potencia/viento, munición finita, activación del básico, rechazos sin mutación y KO. Resolver 12 fallos iguales para obtener empate y resolver una partida al límite con vidas distintas para obtener ganador; un disparo adicional se rechaza.
- **Variedad táctica:** probar en el mapa inicial con vientos −10, 0 y +10 que cada jugador tiene al menos un tiro de daño posible con cada arma principal; comparar ambos arcos con la misma puntería. La preferencia real entre armas se mide en el playtest.
