# Spec 03 — Arena local

## Alcance, entradas y salidas

- **Entrada:** [Núcleo de combate](02_nucleo_de_combate.md) verificado y aspecto confirmado del [Laboratorio](01_laboratorio_de_tanques.md), si el jugador creó uno.
- **Salida:** dos personas comparten dispositivo, completan un duelo y juegan una revancha en Dunas de Ámbar con cañón estándar y mortero; el disparo básico solo aparece cuando lo autoriza el núcleo.
- **Exclusiones:** selección entre varios mapas, IA, campaña, red, terreno destructible, guiado y guardado de partidas. Escritorio con teclado y ratón; controles táctiles no son criterio de esta entrega.

## Recorrido

1. **Inicio → Arena → Preparación.** Presentar Dunas de Ámbar y ambos jugadores, con sus armas, roles y nombres. J1 usa el alias y la apariencia del último perfil guardado o «Jugador 1» y el tanque recomendado si no hay guardado disponible. En caso de error de lectura, indicar que se usa el valor recomendado sin escribir datos. J2 es «Invitado» con una variante coral predefinida; su apariencia no se guarda. Identificar con «J1» y «J2» además del color.
2. **Comenzar.** Tomar una instantánea de ambas apariencias. Sortear una vez el primer turno y el viento del núcleo por partida nueva; mostrar dirección e intensidad del viento y quién empieza.
3. **Jugar.** Elegir arma, ajustar ángulo y potencia y disparar. Partir de 45° y 60 al inicio de cada partida; cada jugador recupera su propia puntería al volver a tomar el turno. Mostrar en HUD jugador activo, turnos consumidos sobre 12, vidas y munición. Una guía punteada muestra como máximo los primeros 0,6 s de la trayectoria del arma elegida, truncada si termina antes; ayuda a leer el arco sin resolver todo el disparo.
4. **Resolver.** Bloquear disparo y puntería durante vuelo y efectos. Mostrar impacto en tanque, choque con terreno o salida sin daño, y los puntos de daño cuando existan. Un rótulo anuncia el siguiente turno si la partida continúa. La interfaz nunca calcula daño o consume munición por su cuenta.
5. **Resultado → Revancha o Inicio.** Mostrar ganador o empate, motivo del cierre, vidas y turnos consumidos. Revancha mantiene mapa, viento y apariencias, alterna quién empieza y restablece vida, munición, puntería y turnos; volver a Inicio permite preparar un duelo nuevo con otro sorteo.

## Mapa y presentación

- **Dunas de Ámbar** es un valle claro entre dos plataformas planas. Perfil jugable v1 en coordenadas del núcleo: `(0,390)`, `(160,400)`, `(290,400)`, `(415,444)`, `(500,462)`, `(585,444)`, `(710,400)`, `(840,400)`, `(1000,390)`, con segmentos continuos. Centros horizontales de los tanques: 225 y 775; bases en `y=400`. Orígenes de tiro: `(241,386)` y `(759,386)`, reflejados, fuera de las hitboxes.
- Renderizar el terreno y los tanques 2D en canvas; HUD y controles con HTML semántico. La ilustración no cambia colisiones. Si la silueta se aparta de la hitbox, mostrar una ayuda visual discreta de la zona de impacto sin depender del color.
- Ratón y teclado cubren todas las acciones. Botones, diales y selectores son el camino principal; atajos: 1/2 para armas disponibles (1 para básico cuando es la única opción), flechas para puntería, Espacio para disparar y Escape para pausa. Los atajos globales no pisan controles enfocados ni se aplican fuera de la fase correspondiente. Mostrar foco, etiquetar estados y respetar `prefers-reduced-motion`.
- Objetivo verificable: HUD y campo legibles sin solapamientos a 1280 × 720 y utilizables desde 1024 px de ancho. Por debajo de ese ancho, mostrar aviso con opción de volver a Inicio en lugar de habilitar un campo ilegible.

## Pausa y recuperación visual

- Pausa congela animación y deja la partida en la misma fase. Reanudar no repite acciones, consumo ni daño. Si un cambio de tamaño cruza el mínimo de ancho, pausar, conservar estado y ofrecer continuar cuando se recupere el espacio o salir con confirmación; un cambio de tamaño dentro del rango solo reescala.
- Si una animación no puede terminar, mostrar el resultado ya calculado y avanzar una sola vez. Evitar doble disparo por clic repetido, tecla mantenida o activación simultánea de teclado y ratón.

## Criterios de aceptación y pruebas

- Completar Inicio → Preparación → duelo → resultado → revancha solo con teclado y repetirlo con ratón. Comprobar roles, viento, diferencias de arco y feedback de resultado.
- Disparar con ambos jugadores, comprobar bloqueo de controles y probar un doble clic. Pausar en vuelo y reanudar; redimensionar durante el tiro y comprobar que el estado y la munición no se duplican.
- Terminar por KO, por ventaja de vida al límite y por empate. Verificar que la revancha mantiene mapa y viento, alterna el primer turno y no arrastra datos de la partida anterior.
- Equipar y guardar otro tanque en el Laboratorio y comprobar que el siguiente duelo refleja el cambio para J1 sin modificar la resolución del mismo disparo. Comprobar también entrada sin perfil.
- Antes de empezar Campaña, ejecutar el [playtest táctico](playtest_duelo.md) y decidir qué se conserva o ajusta.

## Dirección visual e interfaz heredadas del slice original

Estas pautas proceden del slice original (`SLICE_SPEC_POCKET_TANKS.md`). Se aplican mientras no contradigan el recorrido, los controles y los criterios anteriores, que prevalecen.

- La interfaz debe sentirse como un juego arcade premium: fondos en capas con parallax sutil, paneles de cristal oscuro, acentos saturados y microanimaciones breves, sin sacrificar la lectura durante el turno.
- Composición de la pantalla de combate: vida de J1 arriba a la izquierda, viento arriba en el centro y vida de J2 arriba a la derecha; el campo de batalla con terreno y decoración en el centro; y abajo el inventario, los controles de ángulo y potencia y el disparo. El inventario del rival puede atenuarse cuando no es su turno.
- Paleta base: azul eléctrico para J1, coral o naranja para J2, fondo oscuro y texto claro con contraste mínimo AA. Cada jugador muestra además «J1» o «J2» y su nombre junto a la vida.
- Tipografía del sistema, o una fuente web solo si tiene licencia y carga fiable. Los números de vida y potencia deben ser monoespaciados o de ancho estable.
- La guía de trayectoria se dibuja punteada y semitransparente, con el límite de 0,6 s indicado arriba.
- Botones y tarjetas tienen estados `hover`, `focus-visible`, activo, deshabilitado y pulsado.
- La animación del impacto dura entre 300 y 600 ms, con destello, anillo expansivo y una sacudida muy leve de cámara, respetando `prefers-reduced-motion`.
- Ninguna información depende solo del color: cada arma muestra nombre, icono y cantidad.
- A 1280 × 720 ningún panel tapa los tanques, la trayectoria ni los indicadores de vida.
- Durante una partida completa no deben aparecer errores no controlados en consola. La simulación debe percibirse fluida en un navegador moderno de escritorio; si baja el rendimiento, se reducen partículas antes que la frecuencia de la simulación.
- Tras un disparo, el slice proponía una pausa breve de presentación antes de actualizar vida e inventario, y mantener el rótulo de cambio de turno alrededor de 1 s. Son tiempos orientativos de presentación y no alteran la resolución del núcleo.
- Un disparo que sale de la zona de juego sin daño puede indicarse con el mensaje «Fuera de alcance».
