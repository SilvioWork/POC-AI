# Plan · Step 01 · Laboratorio de Tanques

Rama: `step-01-laboratorio`, creada desde `main` en `b15fe55` (`merge: paso 00 Fundamentos`). Spec: `docs/specs/01_laboratorio_de_tanques.md`. Persistencia y catálogos: `docs/specs/00_fundamentos.md`. Sin merge a `main` y sin push. `docs/specs` no se modifica.

## Objetivo

Primera entrega del producto, sin combate: perfil local con alias, tres chasis, color por pieza, marca o sin marca, previsualización SVG inmediata y autoguardado recuperable al recargar.

## Decisiones

| Id | Decisión |
| --- | --- |
| D1 | Se reutilizan `LocalSaveRepository`, los catálogos y la navegación `#/` / `#/laboratorio`. Ningún componente nuevo accede a `localStorage`. |
| D2 | El editor vive en un controlador sin DOM (`src/laboratorio/controller.ts`). La vista solo pinta y traduce eventos. Las pruebas cubren el controlador, el SVG y el alias. |
| D3 | El alias se valida en un solo sitio (`src/persistence/alias.ts`). `validate-save` lo usa; el comportamiento de la versión 1 no cambia. |
| D4 | Los cambios válidos se previsualizan al instante y se escriben 300 ms después. Las escrituras van en serie y, si llega un cambio más nuevo, solo se persiste el último. |
| D5 | Un alias o un color inválido cancela el temporizador. Al salir no se escribe una revisión pendiente anterior: se puede corregir o descartar. |
| D6 | Si el documento no se puede leer, el Laboratorio muestra el mismo aviso que Inicio y no abre el editor. El borrado confirmado sigue en Inicio. |
| D7 | «Sin marca» es un control, no un objeto del catálogo. Se guarda `decalId: null`. |
| D8 | El estado bloqueado se prueba con un fixture que posee `scout`, `bulwark`, `bolt` y `star`, y no el resto del catálogo. Un perfil nuevo recibe `INITIAL_UNLOCKS` y no muestra bloqueos. |
| D9 | Las siluetas comparten el plano de anclajes del catálogo. Cada marca cabe dentro del cuerpo de los tres chasis. No se movieron identificadores ni anclajes. |

## Estructura

```text
src/laboratorio/
├── controller.ts          # borrador, autoguardado y salida
└── preview.ts             # SVG por capas
src/persistence/alias.ts   # alias de 3 a 16 grafemas
src/ui/laboratorio.ts      # editor; sustituye al placeholder
src/ui/recovery-copy.ts    # textos de recuperación compartidos con Inicio
tests/laboratorio.test.ts
docs/plans/step-01-laboratorio.md
```

También se adaptaron `src/main.ts`, `src/ui/navigation.ts`, `src/ui/home.ts`, `src/persistence/validate-save.ts`, `src/style.css` y `README.md`. Se eliminó `src/ui/laboratorio-placeholder.ts`.

## Comandos

```sh
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

Resultado de `npm test` el 15 de diciembre de 2026: 46 pruebas pasadas, 0 fallidas. Las 30 del paso 00 siguen pasando. `typecheck`, `lint` y `build` terminan sin errores.

## Verificación en navegador

15 de diciembre de 2026. `npm run dev` sirvió la aplicación en `http://[::1]:5173/` (el puerto IPv4 5173 lo ocupaba otro proceso). Se usó el navegador del entorno sobre el Laboratorio real.

| Caso | Resultado |
| --- | --- |
| Inicio a 1280 × 720 | Aviso de pantalla estrecha oculto. Enlace «Entrar al Laboratorio». «No hay un perfil guardado» y `localStorage` vacío. |
| Abrir el Laboratorio | Título, alias vacío, Explorador con Rayo y los cuatro colores de `DEFAULT_TANK`. No escribe el perfil. |
| Cambiar a Bastión y a Vanguardia | La previsualización SVG cambia al instante. Las tres siluetas se distinguen: Explorador compacto y cañón fino; Bastión ancho, con placa y cañón corto; Vanguardia con torreta baja y cañón largo. |
| Alias vacío tras cambiar el chasis | Muestra «El alias debe tener entre 3 y 16 caracteres.» y «Cambios sin guardar». El documento sigue vacío. |
| Alias `Nilo` | Tras la pausa, el estado pasa a «Guardado». El documento conserva el UUID, el alias, Vanguardia y Rayo. |
| Color de torreta Óxido | El casco, el cañón y las orugas no cambian. El rótulo del color personalizado pasa a «Torreta». |
| Sin marca | Desaparece `data-layer="decal"` al momento. El estado queda en «Cambios sin guardar» y luego en «Guardado» con `decalId: null`. |
| Salir a Inicio y volver | Inicio dice «Guardado local disponible.». Al volver se restauran alias `Nilo`, Vanguardia, torreta `#B55239`, el resto de colores y sin marca. Estado «Guardado». |
| Restablecer y cancelar | El diálogo se abre con el foco en Cancelar. El chasis y la marca no cambian. |
| Restablecer y confirmar | Vuelve Explorador con Rayo y los colores recomendados. El alias sigue siendo `Nilo`, el UUID no cambia y la propiedad sigue completa. |
| Color `rojo` | Error visible de `#RRGGBB`, `aria-invalid`, el casco sigue `#2D7FF9` y el documento guardado no cambia. |
| Salir con alias `x` y color inválido | Diálogo «No se puede guardar el borrador», foco inicial en Corregir. Corregir devuelve a `#/laboratorio` y enfoca el alias. El documento guardado sigue siendo `Nilo`. |
| Documento `{` | El Laboratorio no muestra el editor. Aviso «El guardado local no es válido…» y «No se ha creado un perfil nuevo.». El texto en `localStorage` sigue siendo `{`. En Inicio aparece «Borrar guardado local». |
| 1024 × 720 | Sin aviso y sin desplazamiento horizontal (`scrollWidth` 1009, igual al ancho útil). |
| 1023 × 720 | Aparece «Pantalla estrecha: se recomienda un ancho de al menos 1024 px.». |
| Foco | El grupo de chasis enfocado muestra anillo sólido. Tab entra en los controles; el diálogo de restablecimiento arranca en Cancelar. |

No aparecieron errores de ventana durante crear, editar, recargar y restablecer. El estado bloqueado de objetos no poseídos se comprobó con el fixture de `tests/laboratorio.test.ts`: elegirlos no cambia el tanque. No hay una pantalla de producto que fabrique ese perfil.

## Fuera de alcance

Combate, recompensas, tienda, cuentas, backend y la fase 02.
