import type { PaletteSwatch } from './types.ts';

/** Muestras sugeridas; se guarda el hex normalizado, no el ID de la muestra. */
export const PALETTE: readonly PaletteSwatch[] = [
  { label: 'Azul señal', hex: '#2D7FF9' },
  { label: 'Cielo', hex: '#4EA3FF' },
  { label: 'Hielo', hex: '#D9E8FF' },
  { label: 'Pizarra', hex: '#28313D' },
  { label: 'Verde oliva', hex: '#4A7C59' },
  { label: 'Arena', hex: '#C4A35A' },
  { label: 'Óxido', hex: '#B55239' },
  { label: 'Carbón', hex: '#1B1F24' },
  { label: 'Blanco tiza', hex: '#F2F4F7' },
  { label: 'Violeta humo', hex: '#6B5B95' },
  { label: 'Ámbar', hex: '#E8A838' },
  { label: 'Verde azulado', hex: '#2A9D8F' },
] as const;
