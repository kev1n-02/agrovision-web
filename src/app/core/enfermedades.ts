// =====================================================================
// Colores y nombres que se repiten en toda la app.
// Los colores por enfermedad son los MISMOS de los gráficos del notebook
// (ProyectoAnalisisPlantas), para que la app y el análisis coincidan.
// =====================================================================
import { Rol } from './modelos';

export const COLOR_ENFERMEDAD: Record<string, string> = {
  healthy: '#008300',
  scab: '#2a78d6',
  frog_eye_leaf_spot: '#eb6834',
  rust: '#6250d6',
  powdery_mildew: '#eda100',
  complex: '#e87ba4',
};

/** Color de una enfermedad por su código; gris si no se conoce. */
export function colorEnfermedad(codigo: string): string {
  return COLOR_ENFERMEDAD[codigo] ?? '#8a8f84';
}

export const NOMBRE_ROL: Record<Rol, string> = {
  ADMINISTRADOR: 'Administrador',
  TECNICO: 'Técnico',
  PRODUCTOR: 'Productor',
};

export const NOMBRE_ESTADO_DIAGNOSTICO: Record<string, string> = {
  pendiente: 'Por revisar',
  confirmado: 'Confirmado',
  corregido: 'Corregido',
};

export const NOMBRE_ESTADO_TRATAMIENTO: Record<string, string> = {
  activo: 'En curso',
  cerrado: 'Cerrado',
  cancelado: 'Cancelado',
};

export const NOMBRE_ESTADO_INFORME: Record<string, string> = {
  borrador: 'Borrador',
  emitido: 'Emitido',
};

export const NOMBRE_TIPO_RECOMENDACION: Record<string, string> = {
  preventiva: 'Prevención',
  cultural: 'Manejo cultural',
  control: 'Control',
  monitoreo: 'Monitoreo',
};

/** Escala de severidad que se usa en las evaluaciones de campo. */
export const ESCALA_SEVERIDAD = [
  { valor: 0, texto: '0: sin síntomas' },
  { valor: 1, texto: '1: muy leve' },
  { valor: 2, texto: '2: leve' },
  { valor: 3, texto: '3: moderada' },
  { valor: 4, texto: '4: fuerte' },
  { valor: 5, texto: '5: muy fuerte' },
];

/**
 * Nombre de la sección de datos de referencia (antes "Catálogo").
 * Para cambiarlo en el menú y los títulos basta con editar esta línea.
 */
export const NOMBRE_BIBLIOTECA = 'Biblioteca agronómica';

export const NOMBRE_TIPO_REFERENCIA: Record<string, string> = {
  articulo: 'Artículo científico',
  libro: 'Libro',
  guia_extension: 'Guía de extensión',
  norma: 'Norma oficial',
};

export const NOMBRE_TIPO_CONTROL: Record<string, string> = {
  cultural: 'Cultural',
  biologico: 'Biológico',
  quimico: 'Químico',
  mixto: 'Cultural y químico',
};
