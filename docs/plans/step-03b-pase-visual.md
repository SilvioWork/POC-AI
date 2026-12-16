# Paso 03b — Pase visual de la Arena

Base: `main` en `44e929a`; trabajo en `step-03b-pase-visual`, sin merge ni push. Prevalecen las specs 03 (mapa y presentación) y 02 (núcleo). La Arena compartirá esta presentación con la futura campaña, que no forma parte del paso.

## Decisiones

- **D1.** Solo presentación: se preservan `src/combat/`, física, daño, hitboxes, origen, controles, atajos, paleta J1 `#2D7FF9` / J2 `#E36A4A` y estado del núcleo. No se añade acceso al guardado; la carga de perfil existente no cambia.
- **D2.** `src/arena/visuals.ts` agrupa constantes exportadas y cálculo visual puro para pruebas sin navegador. Las cifras de dibujo quedan abiertas a revisión visual.
- **D3.** Escala del sprite `0,70` respecto a `groundAnchor`, sin escalar centros, etiquetas, hitboxes ni origen. Si la escala compromete la lectura, se registra con captura, sin reajustarla por iniciativa propia.
- **D4.** Sombra adicional elíptica centrada en la base: semieje horizontal de media oruga × `1,1` × escala, semieje vertical `3`, negro de opacidad `0,38` a `0`. Se conserva la sombra del SVG y el punteado superior.
- **D5.** SVG de cuerpo y cañón solo para la Arena, con el mismo `viewBox`; el cañón conserva overlay y contorno. Pivotes scout `(46, 22,25)`, bulwark `(68, 22)` y striker `(58, 26,4)`. Laboratorio y preparación conservan los SVG originales.
- **D6.** Elevar el cañón con `min(MAX_ANGLE, ángulo + addedAngle)` antes del reflejo de J2. En vuelo e impacto usar la acción aceptada y su resolución; el origen sigue fijado por el núcleo.
- **D7.** El activo enseña su selección válida, el otro su última puntería y arma (`45°`/estándar al inicio). En el resultado se conserva cada último ángulo. La consulta por jugador será de solo lectura.
- **D8.** Destello en la boca rotada: `#FFF1BE` y halo `#FFC988`, radio `4–9`, apagado en `100 ms`, ausente con movimiento reducido.
- **D9.** Núcleo `#FFF1BE`, radio `3,5`; estela de hasta 80 muestras reales, `#FFDC9C`, opacidad de `0` a `0,75` y grosor de `1` a `3` hacia el núcleo.
- **D10.** En terreno, conservar el anillo y añadir polvo con 6 círculos `#E1A966`/`#D9A066`, opacidad inicial `0,55`, expansión de unas 22 unidades. Sin polvo en lateral o límite de vuelo.
- **D11.** Impacto directo con destello `#FFF6D6` y borde `#FFC46B`, radio máximo `16` y retroceso suave de `3` unidades solo si hay daño. Se desplazan sprite, sombra y efectos asociados, no el punteado ni la etiqueta.
- **D12.** Conservar `420 ms` de impacto y `300 ms` con movimiento reducido, y la sacudida horizontal leve existente solo en contactos.
- **D13.** Humo con vida `≤60`, fuego adicional con vida `≤30`, también a `0`. El campo comparte las vidas del HUD: anteriores durante el vuelo, resultantes desde el impacto. Sin destrucción.
- **D14.** Tres bocanadas `#AEB6C2`, opacidad `0,45`, radio `4–9`, ascenso `18` y ciclo `2,4 s`; fuego de 2–3 lenguas `#FF9A3C` con núcleo `#FFD36A`, altura `6–10` y ciclo `0,6 s`. Poses fijas con movimiento reducido.
- **D15.** Tercera duna `#8C6273` al `0,55`, crestas entre `300–335`, detrás de las dos originales y con el mismo parallax.
- **D16.** 60 manchas elípticas deterministas `#FFD5981A`/`#6B443322`, recortadas dentro del terreno y bajo la cresta intacta `#FFDB91`.
- **D17.** Diez motas `#FFE6C28C`, radios `1–1,8`, velocidad `6 u/s` hacia la izquierda, oscilación y envoltura horizontal. Detrás de los tanques; el reloj se congela en pausa y se omiten con movimiento reducido.
- **D18.** `Frame` indica movimiento reducido en todas las fases; `impact.still` también fija el fotograma a `0,35`, sin motas, sacudida, retroceso ni destello de boca. El cañón siempre refleja el estado de puntería.
- **D19.** Sin paquetes npm nuevos.
- **D20.** Sin cambios en `docs/specs` ni el vault.
- **D21.** Registrar aquí las comprobaciones en navegador y las capturas a 1280 × 720, fuera de Git.

## Fases

1. Rama y plan con decisiones.
2. Constantes visuales, escala y sombra.
3. Separación del cañón, pivotes y selección por jugador.
4. Destello de boca, núcleo y estela.
5. Polvo de impacto, destello directo y retroceso.
6. Humo y fuego por vida.
7. Dunas, textura, motas y reloj de movimiento reducido.
8. Pruebas de regresión, verificación en Vite y capturas.

## Verificación y capturas

Arranque: `npm run dev -- --host 127.0.0.1 --port 5183`. Se usó `http://127.0.0.1:5183/`; el servicio ajeno en `5173` quedó intacto. Pasaron `npm run typecheck`, `npm run lint`, `npm test` y `npm run build`: **97 pruebas pasadas, 0 fallidas** (88 previas, 9 nuevas).

En Edge/Chromium, a 1280 × 720, se comprobaron Inicio, preparación, duelo y revancha, sin errores ni avisos de consola. Durante la puntería, los límites verticales de marcador (`72–165`), canvas (`174–573`) y mandos (`616–714`) no se cruzan: no se tapan las vidas, los tanques ni el arco dentro del campo. El duelo por ratón llegó a KO con básico en el turno 11; con el reloj real, un duelo por teclado llegó a empate en el 12 y su revancha por ratón se cerró por ventaja de vida (`82/100`). La revancha alternó el primer turno, conservó el viento y restableció vidas y munición.

Se comprobó la pausa en vuelo comparando que el canvas no cambia, la disponibilidad del campo a 1024 px, la pausa automática a 1000 px, la recuperación al restaurar la ventana y que el doble clic no consume un segundo tiro. El HUD y el tanque mostraron la vida anterior durante el vuelo y la vida resultante desde el impacto. En reducido se comprobó el salto directo a impacto y que el canvas no cambia durante su fotograma fijo, con humo y fuego visibles. Se conservaron las trayectorias completas, el daño y el resultado de la base en la prueba de `replayMatch`. Los SVG de Laboratorio y preparación conservaron sus huellas de la base para los tres chasis; en el navegador, el SVG de J1 en preparación coincidió con el del Laboratorio.

**Ajuste de lectura observado:** con la posición anterior (`baseY - 47`), el rótulo quedaba por delante de la punta del cañón elevado (72° y 85°). Se elevó el rótulo una distancia fija por chasis, sin cambiar escala (`0,70`), centros, guía, zonas punteadas ni paleta. El rótulo no acompaña al retroceso. Las capturas 03 y 10 muestran la separación final. Queda pendiente únicamente la comparación con las láminas de Figma, a cargo de DEV-Bot y DESIGN-Bot.

### Capturas a 1280 × 720

Carpeta fuera del repositorio: `C:\Users\silvi\AppData\Local\Temp\poc-ai-03b-capturas\`. `verificacion.json` contiene los límites de los paneles y los datos recogidos del HUD. El sorteo se hizo determinista para las capturas: viento en calma (`0`) y J1 inicial. En el vuelo y los impactos se avanzó el reloj visual de forma controlada desde el navegador para capturar el fotograma; la física y los disparos fueron los de la aplicación.

1. `01-inicio-45.png` — J1 y J2 a 45°, estándar; viento 0; vidas J1/J2 100/100.
2. `02-estandar-60.png` — J1 a 60° (efectivo 60°), estándar; viento 0; vidas 100/100.
3. `03-mortero-72.png` — J1 a 60° (efectivo 72°), mortero; viento 0; vidas 100/100.
4. `04-vuelo.png` — J1 a 45°, estándar; núcleo y estela; viento 0; vidas 100/100.
5. `05-impacto-suelo.png` — J1 a 45°, estándar; anillo y nube de polvo, sin daño; viento 0; vidas 100/100.
6. `06-impacto-tanque.png` — J1 a 8° (efectivo 20°), mortero; destello y retroceso de J2; viento 0; vidas 100/60.
7. `07-humo.png` — J2 a 45°, estándar visible; viento 0; vidas 100/60; J2 con humo.
8. `08-humo-fuego.png` — J2 a 45°, estándar visible; viento 0; vidas 100/24; J2 con humo y fuego.
9. `09-impacto-reducido.png` — J1 a 20°, estándar; viento 0; vidas 100/6; humo y fuego estáticos, sin motas ni sacudida.
10. `10-tope-mortero-85.png` — J1 a 85° (efectivo 85°), mortero; viento 0; vidas 100/100.
11. `11-destello-de-boca.png` — J1 a 45°, estándar; destello de boca al inicio del vuelo; viento 0; vidas 100/100.
12. `12-resultado-ko.png` — Último disparo J1 a 20°, básico (controles ocultos en resultado); viento 0; vidas 100/0.
13. `13-revancha.png` — J2 inicial a 45°, estándar; viento 0; vidas 100/100.
