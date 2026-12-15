# Spec 04 — Campaña offline

## Alcance, entradas y salidas

- **Entrada:** [Arena local](03_arena_local.md) verificada, playtest revisado y un perfil local guardado. Si no hay perfil, ofrecer crearlo en el [Laboratorio](01_laboratorio_de_tanques.md) y volver al mapa de campaña.
- **Salida:** recorrido de dos retos que reutiliza el [Núcleo de combate](02_nucleo_de_combate.md) y guarda avance y una recompensa cosmética en el dispositivo.
- **Exclusiones:** economía, compras, armas o estadísticas mediante progresión, IA general, mapas adicionales, partidas online y reanudación a mitad de duelo.

## Recorrido y contenido

Inicio → Campaña → mapa de nodos → preparación con objetivo y viento → combate → resultado → siguiente nodo o Laboratorio. Solo el primer nodo está disponible al inicio. El contenido tiene versión e IDs estables para nodos y recompensa.

| Nodo | Condiciones | Objetivo y salida |
| --- | --- | --- |
| `dunes-arc` · El arco | Dunas de Ámbar, viento 0, empieza el jugador. | Infligir daño con el mortero al menos una vez. Al terminar la partida, el objetivo se cumple aunque se pierda el duelo. El primer éxito abre `dunes-reckoning` y concede la marca `dune-veteran`. |
| `dunes-reckoning` · Viento de vuelta | Dunas de Ámbar, viento −6, empieza el jugador. | Ganar el duelo; un empate no basta. El primer éxito cierra el recorrido. |

El rival sigue una secuencia versionada de armas y punterías válidas para sus turnos, con el mismo inventario y reglas que J1. No usa una física distinta ni recibe bonificaciones. Un test ejecuta el guion para todos sus turnos posibles y comprueba que las acciones son legales. La campaña lee resoluciones aceptadas para sus objetivos; no calcula impactos ni infiere logros a partir de animaciones. Se pueden repetir nodos completados sin perder avance.

## Guardado y recompensa

- Extender el [guardado local](00_fundamentos.md) a `schemaVersion: 2` con `campaign.completedNodeIds`, inicialmente vacío. La migración v1 → v2 preserva el perfil y `unlocks`; no concede la marca por migrar. La disponibilidad de nodos se deriva del catálogo y los completados, no se guarda por duplicado.
- Al terminar con éxito por primera vez, componer un único documento v2 con el nodo completado y, si el catálogo asigna premio, ese ID en `unlocks.ownedDecalIds`. Aplicar unicidad por ID. Guardar ambos cambios juntos y actualizar el avance visible solo tras confirmación. La misma finalización repetida o reintentada no vuelve a conceder el objeto.
- La marca `dune-veteran` se incorpora en esta fase con anclaje en cada chasis. Antes del logro aparece bloqueada; después se puede equipar en el Laboratorio. No se equipa automáticamente ni aporta ventajas.

## Casos límite

- Perder sin alcanzar el objetivo, abandonar o recargar durante el duelo no marca el nodo ni consume recursos persistentes. Se conserva el último guardado confirmado y se vuelve a iniciar el reto completo.
- Si falla el guardado tras un éxito, mantener el resultado en pantalla, mostrar «Resultado sin guardar» y permitir reintentar o salir sin guardar. No ofrecer el siguiente reto ni mostrar el premio como concedido hasta confirmar la escritura.
- Al repetir un nodo ya completado, se muestra el nuevo resultado de combate sin duplicar la recompensa ni deshacer el avance. Ante un guardado incompatible o corrupto, usar la recuperación de Fundamentos sin sobreescribirlo.

## Criterios de aceptación y pruebas

- **Flujo principal:** empezar con un guardado v1, abrir campaña y comprobar la migración. Completar `dunes-arc`, recargar, comprobar que el segundo nodo se abrió y equipar `dune-veteran` en el Laboratorio. Recargar de nuevo y comprobar apariencia y propiedad.
- **Objetivos:** un impacto de estándar no satisface `dunes-arc`; un mortero con daño sí, incluso si se pierde el duelo. En `dunes-reckoning`, una victoria cierra el recorrido y un empate no.
- **Reintento y consistencia:** simular una escritura fallida, verificar que no queda un premio sin avance ni un avance sin premio, reintentar y repetir el reto para comprobar que solo existe un desbloqueo.
- **Sin progreso fantasma:** abandonar o recargar en vuelo no da recompensas. En los dos nodos comprobar que el rival no dispara fuera de turno ni con munición agotada.
