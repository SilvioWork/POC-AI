# Plan · Step 01 · Diseño de los tanques

Rama: `step-01-diseno-tanques`, creada desde `main` en `e3643ee` (`merge: paso 01 Laboratorio de Tanques`). Spec de comportamiento: `docs/specs/01_laboratorio_de_tanques.md`. Sin merge a `main` y sin push. `docs/specs` no se modifica.

## Objetivo

Corregir solo el dibujo del Laboratorio. Las tres siluetas deben leerse como tanques de artillería arcade, distinguibles en tamaño pequeño, y las cinco marcas deben quedar enteras sobre el casco o sobre la carcasa de la torreta.

## Decisiones

| Id | Decisión |
| --- | --- |
| D1 | Cada chasis sigue teniendo orugas, casco, torreta y cañón, cada uno con su propio `fill`. El volumen, las placas, los rodillos y la boca del cañón son detalles encima de ese color: no reutilizan el color de otra pieza. |
| D2 | El casco y la torreta se dibujan con polígonos de tramos rectos. `decalStaysOnTank` lee ese `d` dibujado y exige que el rectángulo pintado de la marca, incluido el trazo, caiga dentro. Rayo y Estrella solo valen dentro de la torreta y fuera del cañón. Tiburón, Galones y Calavera solo valen dentro del casco y fuera de la torreta. |
| D3 | Las orugas son una banda de extremos redondeados, con surco interior y rodillos. El casco muestra techo, lateral y frente. El Bastión añade tres placas superpuestas con remaches. El cañón sale de la torreta y termina en una boca. |
| D4 | No cambian ids, etiquetas, paleta, aspecto por defecto ni la versión del catálogo. Solo se mueven coordenadas, escala y rotación de `decalAnchors`. |

## Chasis

| Id | Lectura |
| --- | --- |
| `scout` | Explorador. Casco compacto y facetado, orugas cortas con cuatro rodillos, torreta pequeña y cañón fino. |
| `bulwark` | Bastión. Casco ancho, placas superpuestas, siete rodillos, torreta alta y cañón corto y grueso. |
| `striker` | Vanguardia. Casco en cuña, torreta baja, cinco rodillos y cañón largo. |

## Marcas

La posición es el anclaje del catálogo. Ninguna se sale del polígono de su pieza.

| Marca | Pieza | Explorador | Bastión | Vanguardia |
| --- | --- | --- | --- | --- |
| Rayo | Lateral de la torreta | 33, 24 · 0.82 | 44, 24 · 1.05 | 36, 27 · 0.86 |
| Estrella | Centro de la torreta | 37, 23 · 0.88 | 54, 22 · 1.05 | 46, 26 · 0.90 |
| Tiburón | Frontal del casco | 50, 39 · 0.84 | 86, 40 · 0.95 | 72, 39 · 0.84 |
| Galones | Lateral trasero del casco | 32, 41 · 0.90 | 34, 43 · 1.05 | 32, 41 · 0.95 |
| Calavera | Lateral del casco, separada de los galones | 42, 36.5 · 0.86 | 56, 42 · 1.05 | 50, 38.5 · 0.92 |

«Sin marca» no pinta `data-layer="decal"`.

## Comandos

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Resultado el 15 de diciembre de 2026: 46 pruebas pasadas, 0 fallidas. `typecheck`, `lint` y `build` terminan sin errores. La prueba de siluetas falla si una marca sale del casco o de la torreta dibujados.

## Verificación en navegador

15 de diciembre de 2026. `npm run dev` ya servía el Laboratorio en `http://localhost:5173/#/laboratorio`. Se recorrieron los tres chasis con Rayo, Tiburón, Estrella, Galones, Calavera estilizada y Sin marca.

| Caso | Resultado |
| --- | --- |
| 1280 × 720, 18 combinaciones | Cada marca aparece una sola vez en su anclaje. Rayo y Estrella quedan en la torreta. Tiburón, Galones y Calavera quedan en el casco, separadas entre sí. Sin marca quita la capa. Ninguna queda en el cañón, en las orugas, en un hueco o fuera del contorno. No aparece el aviso de pantalla estrecha. `scrollWidth` coincide con el ancho útil (1265). |
| 1024 × 720, las mismas 18 combinaciones | Mismo resultado de colocación. Sin aviso de pantalla estrecha y sin desplazamiento horizontal (`scrollWidth` igual al ancho útil). La página sí se desplaza en vertical: el editor es más alto que 720 px. |
| Colores | Casco, torreta, cañón y orugas conservan los cuatro colores de `DEFAULT_TANK` al cambiar de chasis y de marca. |
| Consola | No hubo errores de página durante el recorrido. |

Explorador se lee compacto y con cañón fino. Bastión se lee ancho, con placas superpuestas y cañón corto y grueso. Vanguardia se lee en cuña, con torreta baja y cañón largo. Las orugas muestran banda redondeada y rodillos en los tres.

## Fuera de alcance

Alias, autoguardado, persistencia, recuperación, navegación, combate y la fase 02.
