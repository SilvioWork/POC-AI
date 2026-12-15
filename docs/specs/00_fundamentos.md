# Spec 00 — Fundamentos del producto

## Alcance, entradas y salidas

- **Entrada:** catálogos y valores iniciales acordados con el [Laboratorio](01_laboratorio_de_tanques.md).
- **Salida:** aplicación web TypeScript/Vite con inicio, navegación al Laboratorio, tokens CSS, controles HTML accesibles y persistencia local intercambiable. Un entorno limpio puede instalar, arrancar, compilar y ejecutar tipos, lint y pruebas con los comandos documentados.
- **Pantalla de inicio:** según el slice original, presenta la marca del juego, la entrada principal, una instrucción breve y créditos mínimos.
- **Exclusiones:** combate, cuentas, economía, API remota, sincronización entre pestañas y multijugador. La UI de contenido bloqueado se valida en el Laboratorio con datos de prueba; no necesita una ruta propia.

## Catálogos y contratos

Cada chasis y marca tiene ID estable. Renombrar una etiqueta o cambiar un SVG no cambia su ID. Cada chasis declara las cuatro capas de pieza y un anclaje por marca admitida. Validar en pruebas IDs únicos, capas completas, anclajes iniciales y colores `#RRGGBB`. Las muestras de paleta son sugerencias visuales: se guarda el hex normalizado en mayúsculas, no el ID de una muestra; el color personalizado no requiere pertenecer al catálogo.

```ts
type TankPart = 'hull' | 'turret' | 'barrel' | 'treads';

interface TankAppearance {
  chassisId: string;
  colors: Record<TankPart, string>;
  decalId: string | null;
}

interface PlayerProfile {
  id: string;
  displayName: string;
  selectedTank: TankAppearance;
}

interface CosmeticUnlocks {
  ownedChassisIds: string[];
  ownedDecalIds: string[];
}

interface LocalSaveV1 {
  schemaVersion: 1;
  profile: PlayerProfile;
  unlocks: CosmeticUnlocks;
}

type LocalLoadResult =
  | { kind: 'empty' }
  | { kind: 'ready'; save: LocalSaveV1 }
  | { kind: 'unavailable'; reason: 'io' | 'invalid' | 'unsupported-version' };

interface LocalSaveRepository {
  load(): Promise<LocalLoadResult>;
  save(snapshot: LocalSaveV1): Promise<void>;
  clear(): Promise<void>;
}
```

El ID del perfil es un UUID local estable, no una identidad autenticada. `null` representa ausencia de marca: no se registra como objeto concedido. La apariencia guardada debe referenciar objetos existentes y poseídos. [Campaña](04_campana_offline.md) amplía este mismo guardado con `campaign` en v2 sin mover `unlocks` al perfil.

## Persistencia y casos límite

- El repositorio de navegador lee, valida y escribe un único documento JSON en `localStorage`; los componentes no acceden directamente al almacenamiento. Un adaptador en memoria permite simular errores en pruebas. Cada escritura valida el documento completo; un fallo no reemplaza el último documento confirmado.
- Ausencia de datos y error de lectura son estados distintos. Un documento inválido, con referencias no reparables o de versión desconocida no rompe el arranque ni se sobreescribe automáticamente. Mostrar aviso y, según el caso, reintento de lectura o borrado local explícito y confirmado para volver a empezar.
- Migrar solo versiones conocidas y probar que se conservan identidad, apariencia y propiedad. Una migración fallida deja intacto el original. La spec 00 no presupone una versión anterior ya distribuida; v1 → v2 se introduce en la 04.

## Criterios de aceptación y pruebas

- **Arranque limpio:** instalación, compilación, tipos, lint y pruebas pasan; Inicio y Laboratorio se alcanzan con teclado, muestran foco y respetan movimiento reducido.
- **Catálogo inválido:** un fixture con ID duplicado, hex incorrecto, capa ausente o anclaje requerido ausente falla en pruebas.
- **Ida y vuelta:** guardar, recargar y leer produce el mismo perfil y la misma propiedad; limpiar solo con confirmación en el flujo de recuperación.
- **Recuperación:** probar documento vacío, JSON corrupto, versión futura, referencia inválida, almacenamiento inaccesible y escritura fallida. Ninguno provoca un arranque en blanco ni pérdida silenciosa del último guardado confirmado.

