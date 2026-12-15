# Especificaciones del juego táctico de tanques

## Visión

Un juego de artillería arcade por turnos en el que cada tiro enseña algo: leer el terreno, elegir el arma y ajustar la puntería hasta dar con el disparo. Los cosméticos hacen reconocible al tanque sin darle ventaja. La primera entrega es el **Laboratorio**; el siguiente hito es un **duelo local mínimo**. La campaña llega cuando el duelo demuestra que hay decisiones tácticas que merece la pena convertir en retos.

Esta carpeta es la fuente de verdad. El contenido y la visión del slice original que no estaban ya cubiertos aquí se han incorporado a estas specs, citando su procedencia: la dirección visual y de interfaz en [Arena local](03_arena_local.md), algunas exclusiones en [Núcleo de combate](02_nucleo_de_combate.md) y el contenido futuro, las decisiones abiertas y las notas de evolución online al final de este README. Su stack, el alcance de cinco mapas y cinco armas y su secuencia de entrega no son requisitos vigentes.

## Secuencia y criterios de salida

1. **00 · [Fundamentos](00_fundamentos.md):** arranque reproducible, catálogos válidos y guardado local recuperable, sin backend.
2. **01 · [Laboratorio de Tanques](01_laboratorio_de_tanques.md):** primera entrega. Equipar un tanque y recuperar exactamente su apariencia y alias tras recargar, sin combate.
3. **02 · [Núcleo de combate](02_nucleo_de_combate.md):** reglas comprobables sin interfaz. Con la misma configuración y acciones se obtiene el mismo resultado; toda partida termina si se consumen sus turnos.
4. **03 · [Arena local](03_arena_local.md):** segundo hito, junto con 02. Duelo completo en un mapa con dos armas y revancha; [playtest táctico](playtest_duelo.md) antes de fijar la campaña.
5. **04 · [Campaña offline](04_campana_offline.md):** recorrido corto reutilizando el combate. Completar un reto, conceder su recompensa una sola vez, recargar y equiparla.
6. **05–08 · [Evolución online](#evolución-online-fichas-de-fase):** perfil en nube, salas privadas, competitivo y social. Son fichas de alcance; se detallan al cumplir su entrada.

Cada fase depende de la salida de la anterior. La campaña reutiliza 02 y solo entra tras verificar 03 y decidir qué se conserva del playtest. Cuando se abra el online, la autoridad de las reglas residirá en el servidor; el proveedor y la infraestructura no se deciden aquí.

## Contratos transversales

- **Datos versionados.** Los catálogos usan IDs estables. Una versión en el guardado controla su esquema; las versiones de reglas y contenido identifican qué se usó en una partida.
- **Identidad, propiedad y progreso separados.** El perfil guarda alias y apariencia equipada. Los desbloqueos se guardan aparte de ese perfil y la campaña guarda su avance por separado, en el mismo guardado local cuando se necesite una actualización indivisible.
- **Apariencia sin poder.** La apariencia equipada viaja a la arena como instantánea visual. Chasis, colores y marcas no modifican hitboxes, salud ni capacidades.
- **Reglas separadas de presentación.** Arena y campaña consumen el mismo núcleo. La interfaz presenta resultados y no decide daño, propiedad ni recompensas.
- **Cada spec activa define** alcance, exclusiones, entradas y salidas, casos límite, criterios de aceptación y pruebas. Las pruebas de producto con personas complementan las funcionales.

## Evolución online: fichas de fase

### 05 · Perfil en nube
- **Objetivo:** iniciar sesión, recuperar la identidad y cosméticos en otro dispositivo y ofrecer migración explícita desde el perfil local.
- **Depende de:** guardado local versionado, Laboratorio y contratos de avance y desbloqueos validados en 04.
- **Entrada:** se verifica el flujo reto → desbloqueo → recarga → equipar y se decide qué datos locales son admisibles al vincular una cuenta. El servidor valida inventario; un guardado local no concede derechos en nube por sí solo.
- **Salida esperada:** un perfil vinculado se recupera en otro dispositivo y un reintento de la migración no duplica datos. Sin partidas en red ni restauraciones que sobrescriban silenciosamente la nube.

### 06 · Salas privadas
- **Objetivo:** dos cuentas juegan un duelo 1v1 por invitación; el servidor valida acciones y produce el resultado autoritativo.
- **Depende de:** perfil en nube y núcleo de combate reproducible.
- **Entrada:** 05 está verificada y una partida se puede reproducir con sus versiones, configuración y acciones.
- **Salida esperada:** un jugador se reconecta a la misma sala, turno y resultado sin duplicar acciones. Sin matchmaking, rango ni temporadas.

### 07 · Competitivo
- **Objetivo:** emparejamiento, historial, MMR y clasificación estacional sobre partidas verificadas por el servidor.
- **Depende de:** cierre fiable de salas privadas, reconexión y resultados autoritativos.
- **Entrada:** 06 está verificada, incluidos abandono y reconexión, y hay señales de que jugadores quieren duelos entre desconocidos.
- **Salida esperada:** un duelo clasificado se registra una sola vez y actualiza historial y clasificación de forma consistente. Sin clubes, presencia ni mundo compartido.

### 08 · Social
- **Objetivo:** empezar por amigos, presencia e invitaciones; evaluar clubes y retos asíncronos según uso.
- **Depende de:** identidad estable, salas privadas y operación del competitivo.
- **Entrada:** 07 está verificada y se han definido visibilidad, bloqueo y moderación para los flujos que se abran.
- **Salida esperada:** se puede invitar a un amigo respetando sus controles de privacidad y bloqueo. Sin hub ni mundo compartido en este alcance.

## Contenido futuro heredado del slice original

Lo siguiente procede del slice original (`SLICE_SPEC_POCKET_TANKS.md`). Es referencia de contenido y visión para iteraciones futuras, **no un compromiso** ni parte del alcance de 00 a 04. Cualquier uso posterior debe respetar los contratos transversales y las exclusiones vigentes.

### Armas candidatas

El duelo mínimo usa cañón estándar, mortero y el disparo básico de respaldo ([Núcleo de combate](02_nucleo_de_combate.md)). El slice proponía además estas armas, hoy fuera del alcance; el núcleo excluye el guiado y los disparos múltiples.

| Arma | Unidades por jugador | Daño máximo | Radio | Comportamiento y papel táctico |
| --- | ---: | ---: | ---: | --- |
| Racimo | 2 | 30 total | 3 × 18 px | Se divide en tres subproyectiles al alcanzar el ápice o tras 1,2 s. Cubre posiciones imprecisas. |
| Perforante | 2 | 28 | 20 px | Proyectil rápido, arco bajo y poca caída. Premia tiros directos y tensos. |
| Misil guiado | 1 | 24 | 28 px | Tras el primer segundo corrige suavemente su dirección hacia el rival. Debe ser visible y limitado. |

El diseño del slice combinaba armas previsibles con recursos escasos de alto impacto, para que el jugador decida cuándo gastar cada una. Proponía ordenar la barra de inventario de menor a mayor impacto y destacar el cañón estándar al inicio para reducir la carga cognitiva. Quedaba pendiente validar si el misil guiado resulta demasiado determinista; posibles ajustes eran menor daño, giro limitado o aparición más tardía.

### Mapas candidatos

El único mapa vigente es Dunas de Ámbar ([Arena local](03_arena_local.md)). El slice describía estos mapas seleccionables:

| Mapa | Identidad visual | Perfil de terreno | Efecto táctico |
| --- | --- | --- | --- |
| Dunas de Ámbar | Desierto cálido, sol bajo y polvo | Ondas suaves con un valle central | Ideal para aprender parábolas y morteros. |
| Garganta Neón | Cañón nocturno con letreros luminosos | Dos mesetas altas y foso profundo | Penaliza tiros cortos; favorece arco alto y racimos. |
| Picos Glaciales | Nieve azul y aurora | Tres picos de altura desigual | Obliga a calcular obstáculos y ángulos altos. |
| Islas Flotantes | Cielo pastel y nubes | Plataformas conectadas visualmente por puentes de roca | Amplios huecos; favorece perforante y misil guiado. |
| Fundición Volcánica | Roca oscura, lava ornamental y humo | Cresta irregular, con una elevación central | Línea de visión cambiante; el centro bloquea tiros directos. |

Criterios del slice para cualquier mapa: plataformas iniciales estables y una separación mínima del 55 % del ancho del campo entre tanques. La decoración nunca debe ocultar el tanque, la trayectoria ni el indicador de impacto, y los elementos ambientales como la lava no causan daño.

### Decisiones abiertas para iteraciones futuras

- Decidir tras pruebas si la siguiente inversión es el terreno destructible o una IA para juego individual.
- Determinar el estilo final de ilustraciones y efectos de sonido una vez validada la jugabilidad.
- El slice dejaba abierta la ampliación a controles táctiles y un audio opcional con degradación silenciosa si faltan recursos. Ninguno es criterio de las entregas actuales.

### Notas de evolución online heredadas del slice

Las fichas 05 a 08 fijan el alcance del online, y el proveedor y la infraestructura siguen sin decidirse. El slice aportaba estas ideas, que se conservan como propuesta histórica y no como decisión:

- El cliente solo expresa intención: seleccionar arma, ajustar puntería y disparar. El servidor valida turno, munición, desbloqueos y límites, ejecuta la simulación y publica el resultado, y el navegador anima el resultado confirmado.
- Las partidas por turnos no necesitan sincronización de 60 FPS: el servidor puede simular al confirmar un disparo y los clientes reciben el evento o la trayectoria resultante.
- Proponía como stack Phaser en el cliente, Node.js con Colyseus para las salas y Supabase (Auth, PostgreSQL, Storage y funciones de servidor) para identidad y datos, con la web estática en CDN y el servidor de partidas en contenedor. No es requisito.
- Esbozaba entidades `profiles`, `player_progress`, `unlocks`, `loadouts`, `campaign_runs`, `matches`, `match_events` y `leaderboard_entries`, con el servidor como único escritor del progreso, los desbloqueos y los resultados.
- Seguridad y observabilidad: control de acceso por fila probado para usuario propio, otro usuario y anónimo; semilla, versión de reglas y secuencia de acciones por partida; límites de ritmo y registro de rechazos; claves de administración solo en servidor; y métricas de cola, abandonos, reconexiones, victorias por arma, latencia y coste por partida.
- Describía mejoras que cambian parámetros controlados, como una ranura de carga o variantes equilibradas. Cualquier mejora de ese tipo sigue sin decidir y no puede contradecir que la apariencia no da ventaja.
