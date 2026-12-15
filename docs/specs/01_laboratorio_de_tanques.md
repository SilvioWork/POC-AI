# Spec 01 — Laboratorio de Tanques y perfil local

## Decisión de producto

El Laboratorio permite al jugador crear una identidad visual y equipar su tanque antes de que exista el combate. Es el primer lugar donde el perfil se lee y escribe de forma real. Las opciones iniciales son gratuitas y desbloqueadas; la campaña futura reutilizará el mismo inventario para conceder nuevos elementos.

No se introducirán mejoras de daño, vida, alcance, velocidad ni munición en esta fase. La apariencia debe ser puramente cosmética para no fijar un sistema de balance antes de haber validado las partidas.

## Alcance, entradas y salidas

- **Entrada:** catálogos y `LocalSaveRepository` de [Fundamentos](00_fundamentos.md).
- **Salida:** primera entrega del producto. Se puede equipar una apariencia, guardarla con el alias y recuperarla exactamente al recargar.
- **Exclusiones:** combate, recompensas, tienda, cuentas y edición libre de posición o tamaño de marcas.

- Crear o editar un perfil local con alias de 3 a 16 caracteres.
- Elegir uno de tres chasis de tanque.
- Aplicar un color independiente a casco, torreta, cañón y orugas.
- Seleccionar una marca decorativa o dejar el tanque sin marca.
- Ver una previsualización grande que se actualiza al instante.
- Guardar automáticamente los cambios válidos y mostrar estado “Guardado”.
- Restaurar el aspecto recomendado con una confirmación explícita.
- Conservar la configuración al recargar el navegador.

## Contenido inicial

| Tipo | Id | Diseño | Uso visual |
| --- | --- | --- | --- |
| Chasis | `scout` | Explorador | Casco compacto, orugas cortas y cañón fino. |
| Chasis | `bulwark` | Bastión | Casco ancho, blindaje por capas y cañón corto. |
| Chasis | `striker` | Vanguardia | Casco anguloso, torreta baja y cañón largo. |
| Marca | `bolt` | Rayo | Lateral de la torreta. |
| Marca | `shark` | Tiburón | Frontal del cañón o casco. |
| Marca | `star` | Estrella | Centro de la torreta. |
| Marca | `chevrons` | Galones | Laterales del casco. |
| Marca | `skull` | Calavera estilizada | Lateral del casco. |

«Sin marca» es una sexta opción de interfaz, no un objeto: se guarda como `decalId: null`. La paleta inicial incluye doce colores predefinidos de alto contraste y un selector personalizado `#RRGGBB`. Cada marca se dibuja una sola vez, con posición y escala fijadas por chasis.

## Experiencia e interfaz

```text
┌──────────────── Perfil ────────────────┬──────────────────── Previsualización ────────────────────┐
│ Alias [ Explorador_42              ]    │                                                           │
│                                        │                  tanque equipado                           │
│ Chasis  [Explorador] [Bastión] [...]   │                  vista lateral 2D                          │
│                                        │                                                           │
│ Pieza activa: [Casco] [Torreta] ...    │             [Restablecer]        Guardado ✓               │
│ Paleta / color personalizado           │                                                           │
│                                        ├──────────────────────── Marcas ────────────────────────────┤
│                                        │ [Rayo] [Tiburón] [Estrella] [Galones] [Calavera] [Ninguna] │
└────────────────────────────────────────┴───────────────────────────────────────────────────────────┘
```

- Los controles muestran nombre, muestra de color y estado seleccionado; el color no es el único identificador.
- La previsualización usa SVG por capas. Cada chasis ofrece las mismas cuatro piezas; cambiar de chasis conserva los colores y reubica la marca en su anclaje.
- En primera visita se muestra `DEFAULT_TANK` con alias vacío. Se crea el perfil persistente al ingresar un alias válido; antes de eso se puede editar el aspecto sin guardarlo.
- Los cambios válidos se previsualizan de inmediato y se guardan tras 300 ms sin cambios. Estados visibles: «Cambios sin guardar», «Guardando», «Guardado» y «No se pudo guardar». «Guardado» solo indica que la revisión actual fue confirmada.
- Se serializan las escrituras y se agrupan cambios pendientes, de modo que un guardado lento no sobrescriba uno más reciente. Salir del editor dentro de la app intenta guardar el borrador actual si es válido; si falla, se puede reintentar o salir sin guardar. Si el borrador es inválido, se ofrece corregirlo o descartarlo, sin guardar una revisión anterior pendiente en su lugar. Una recarga abrupta solo garantiza la última revisión confirmada.
- La pantalla funciona con teclado: Tab navega, Enter selecciona, las flechas recorren opciones agrupadas y el diálogo de restablecimiento conserva el foco.

## Datos y reglas

```ts
const DEFAULT_TANK: TankAppearance = {
  chassisId: 'scout',
  colors: {
    hull: '#2D7FF9',
    turret: '#4EA3FF',
    barrel: '#D9E8FF',
    treads: '#28313D'
  },
  decalId: 'bolt'
};
```

- Al crear un perfil, `unlocks` concede `scout`, `bulwark`, `striker` y las cinco marcas `bolt`, `shark`, `star`, `chevrons`, `skull`. «Sin marca» siempre está disponible.
- El alias se valida tras recortar espacios exteriores: entre 3 y 16 grafemas (caracteres percibidos), sin saltos de línea ni caracteres de control. No tiene que ser único. Si un campo tiene un valor inválido, se explica el error, se conserva la última apariencia válida en la previsualización afectada y no se guarda el borrador hasta corregirlo.
- Las opciones que el perfil no posee aparecen bloqueadas y no se pueden equipar. La entrega inicial no muestra bloqueos en perfiles nuevos; probar ese estado con un fixture que conserve los objetos recomendados, pero no todos los del catálogo.
- Restablecer cambia únicamente la apariencia a `DEFAULT_TANK` y sigue el mismo autoguardado. Cancelar no altera el borrador. Si la escritura falla, se conserva el borrador y se permite reintentar.

## Integración y casos límite

- [Arena local](03_arena_local.md) lee la última apariencia confirmada como instantánea. No recibe propiedad cosmética ni modifica el perfil.
- [Campaña](04_campana_offline.md) concede objetos a `unlocks`. El Laboratorio los muestra como disponibles al volver a cargar el guardado, sin equiparlos automáticamente.
- Si no se puede cargar el guardado, usar el flujo de recuperación de Fundamentos. No se crea un perfil nuevo encima de uno no legible.

## Criterios de aceptación

- Se puede crear un perfil con alias válido y, tras mostrar «Guardado» y recargar, se conserva alias, chasis, cuatro colores y marca, incluida la opción sin marca.
- Los tres chasis tienen siluetas claramente distintas y se renderizan correctamente con cualquier combinación de colores.
- Cada una de las cinco marcas se ve en la posición definida para los tres chasis; “Sin marca” elimina la capa decorativa.
- Cambiar una pieza no altera el color de las otras tres.
- Un valor de color inválido o un alias fuera de rango no se guarda y produce una explicación visible.
- Restablecer solicita confirmación y recupera `DEFAULT_TANK` sin borrar el alias ni cambiar la propiedad.
- Una escritura fallida no muestra «Guardado» ni pierde el borrador; reintentar guarda la versión válida más reciente.
- La pantalla es utilizable por teclado y no presenta errores de consola al crear, editar, recargar y restablecer un perfil.

## Pruebas manuales de salida

| Caso | Resultado esperado |
| --- | --- |
| Primera visita | Aparece el diseño recomendado y el perfil no se escribe hasta ingresar un alias válido. |
| Cambiar chasis y colores | La previsualización responde de inmediato y el guardado queda confirmado. |
| Recargar la página | Se reproduce exactamente el último aspecto guardado. |
| Escribir alias o hex no válido | El guardado se detiene, se conserva el dato confirmado y se explica el motivo. |
| Salir con borrador inválido | Se puede volver a corregir o descartar; salir no escribe datos pendientes. |
| Elegir cada marca en cada chasis | No hay capas cortadas ni marcas fuera del tanque. |
| Restablecer y cancelar | No se modifica ningún dato. |
| Restablecer y confirmar | Vuelve el aspecto recomendado y se conserva el alias. |
| Cambios rápidos y escritura fallida | No se confirma un borrador obsoleto; al reintentar y recargar se obtiene la última revisión válida. |
| Abrir un perfil del fixture | El objeto no poseído se ve bloqueado y elegirlo no cambia el tanque. |

