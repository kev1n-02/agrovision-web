// =====================================================================
// Tipos de datos que devuelve la API.
// Coinciden con las respuestas JSON del backend, así TypeScript avisa si
// se usa un campo que no existe.
// =====================================================================

/** Formato común de todas las respuestas de la API. */
export interface Respuesta<T> {
  ok: boolean;
  mensaje: string;
  data: T;
}

export type Rol = 'ADMINISTRADOR' | 'TECNICO' | 'PRODUCTOR';

export interface Usuario {
  id: number;
  cedula: string;
  nombres: string;
  correo: string;
  rol: Rol;
  activo: boolean;
  debeCambiarContrasena: boolean; // true = tiene una contraseña temporal
}

/** Lo mínimo del usuario conectado que se guarda en el navegador. */
export interface UsuarioSesion {
  id: number;
  nombres: string;
  rol: Rol;
  debeCambiarContrasena: boolean;
}

// ---------- Panel de inicio ----------

export interface Alerta {
  tipo: 'diagnostico_sin_revisar' | 'diagnostico_no_concluyente' | 'tratamiento_sin_seguimiento' | 'riesgo_clima';
  nivel: 'riesgo' | 'advertencia' | 'informacion';
  mensaje: string;
  // Para riesgo_clima el recurso es la parcela (y se envía la finca para armar la ruta)
  enlace: { recurso: 'diagnostico' | 'tratamiento' | 'parcela'; id: number; fincaId?: number };
}

/** Un punto del gráfico "Diagnósticos en el tiempo" (por día o por semana). */
export interface PuntoEnElTiempo {
  fecha: string;                              // 'AAAA-MM-DD' (inicio del día o de la semana)
  total: number;
  porEnfermedad: Record<string, number>;      // { scab: 2, rust: 1 }
}

export interface Panel {
  rol: Rol;
  periodoDias: number;
  tarjetas: {
    fincas: number;
    parcelas: number;
    diagnosticosPeriodo: number;
    diagnosticosAnterior: number;    // mismo largo, justo antes (para la variación)
    pendientesRevision: number;
    tratamientosActivos: number;
    informesEmitidos: number;
    informesBorrador?: number; // solo técnico y administrador
    enfermedadMasFrecuente: { enfermedad: string; casos: number } | null;
  };
  distribucion: { enfermedad: string; codigo: string; esSana: boolean; casos: number }[];
  /** Última lectura de sus sensores (menos de 6 horas) o null. */
  climaActual: {
    parcelaId: number; parcela: string; fincaId: number; finca: string;
    fecha: string; temperatura: number | null; humedad: number | null;
  } | null;
  ultimosDiagnosticos: {
    id: number;
    fecha: string;
    finca: string;
    parcelaId: number;
    parcela: string;
    enfermedad: string;
    codigo: string;
    confianza: number;
    estado: 'pendiente' | 'confirmado' | 'corregido';
  }[];
  enElTiempo: { unidad: 'dia' | 'semana'; puntos: PuntoEnElTiempo[] };
  alertas: Alerta[];
  usuariosPorRol?: { rol: Rol; activos: number; inactivos: number }[]; // solo administrador
}

// ---------- Fincas y parcelas ----------

export interface Finca {
  id: number;
  usuarioId: number;      // dueño (productor)
  propietario: string;    // nombre del dueño
  nombre: string;
  provincia: string;
  canton: string;
  direccion: string | null;
  altitud: number | null; // metros sobre el nivel del mar
  activo: boolean;
  fechaCrea: string;
}

/** Datos que se envían al crear o editar una finca. */
export interface FincaDatos {
  nombre: string;
  provincia: string;
  canton: string;
  direccion: string | null;
  altitud: number | null;
  propietarioId?: number; // solo el administrador, al crear
}

export interface Parcela {
  id: number;
  fincaId: number;
  finca: string;                  // nombre de la finca
  codigo: string;                 // ej.: P-01
  variedad: string;
  superficie: number;             // m²
  numeroArboles: number | null;
  fechaPlantacion: string | null; // 'AAAA-MM-DD'
  activo: boolean;
  fechaCrea: string;
}

/** Datos que se envían al crear o editar una parcela. */
export interface ParcelaDatos {
  codigo: string;
  variedad: string;
  superficie: number;
  numeroArboles: number | null;
  fechaPlantacion: string | null;
}

// ---------- Catálogo ----------

export interface Enfermedad {
  id: number;
  codigo: string;          // etiqueta del modelo: scab, rust...
  nombre: string;
  agenteCausal: string | null;
  descripcion: string | null;
  condicionesFavorables: string | null;
  esSana: boolean;
}

export type TipoRecomendacion = 'preventiva' | 'cultural' | 'control' | 'monitoreo';

// ---------- Biblioteca agronómica: referencias ----------

export type TipoReferencia = 'articulo' | 'libro' | 'guia_extension' | 'norma';

/** Fuente bibliográfica verificable (DOI o enlace). */
export interface Referencia {
  id: number;
  codigo: string;
  tipo: TipoReferencia;
  autores: string;
  anio: number | null;          // null = sin fecha (s. f.)
  titulo: string;
  publicacion: string;
  doi: string | null;
  url: string | null;
  citaCorta: string;            // Thapa et al. (2020)
  citaApa: string;              // cita completa en APA 7
  enlace: string;               // https://doi.org/... o la URL
  revisadaPares: boolean;
  fechaConsulta: string;
  activo: boolean;
}

export interface ReferenciaDatos {
  codigo: string;
  tipo: TipoReferencia;
  autores: string;
  anio: number | null;
  titulo: string;
  publicacion: string;
  doi: string | null;
  url: string | null;
  citaCorta: string;
  revisadaPares: boolean;
}

/** referencial: medida genérica de la literatura. validada: revisada por un técnico. */
export type EstadoRecomendacion = 'referencial' | 'validada';

export interface Recomendacion {
  id: number;
  enfermedadId: number;
  enfermedad: string;
  tipo: TipoRecomendacion;
  descripcion: string;
  fuente: string;               // cita corta de su referencia
  referencia: Referencia | null;
  estado: EstadoRecomendacion;
  notaTecnico: string | null;   // aporte oficial del técnico
  validadaPor: string | null;
  fechaValidacion: string | null;
  activo: boolean;
}

/** Enfermedad con sus fuentes y sus recomendaciones (GET /enfermedades/:id). */
export interface EnfermedadDetalle extends Enfermedad {
  referencias: Referencia[];
  recomendaciones: Recomendacion[];
}

export interface ModeloIa {
  id: number;
  nombre: string;
  version: string;
  arquitectura: string | null;
  archivo: string | null;
  metrica: number | null;
  umbral: number | null;
  fechaEntrenamiento: string | null;
  activo: boolean;
  /** Métricas por enfermedad en el conjunto de prueba (del notebook). null si no se cargaron. */
  metricas: Record<string, MetricaClase> | null;
}

export interface MetricaClase {
  precision: number;     // 0 a 1
  sensibilidad: number;  // recall
  f1: number;
  soporte?: number;      // hojas de prueba de esa clase
}

// ---------- Diagnósticos ----------

export type EstadoDiagnostico = 'pendiente' | 'confirmado' | 'corregido';

export interface Diagnostico {
  id: number;
  parcelaId: number;
  parcela: string;                 // código: P-01
  fincaId: number;
  finca: string;
  modelo: string;
  usuarioId: number;
  usuario: string;                 // quien tomó la foto
  enfermedadId: number;            // según el modelo
  enfermedad: string;
  codigo: string;
  confianza: number;               // 0 a 1
  concluyente: boolean;            // ¿alguna enfermedad superó su umbral?
  estado: EstadoDiagnostico;
  enfermedadConfirmadaId: number | null;
  enfermedadConfirmada: string | null;
  codigoConfirmada: string | null;
  revisadoPor: string | null;
  fechaRevision: string | null;
  observaciones: string | null;
  advertencias: string[];          // calidad de la foto
  calidad: CalidadFoto | null;     // medidas de la foto (null en diagnósticos antiguos)
  metricasModelo: Record<string, MetricaClase> | null;  // desempeño del modelo en las pruebas
  fecha: string;                   // 'AAAA-MM-DD HH:MM:SS'
}

/** Medidas de la foto que calcula el servicio del modelo. */
export interface CalidadFoto {
  brillo: number;                  // media de gris, 0 a 255
  nitidez: number;                 // varianza del Laplaciano (más alto = más nítida)
  fraccion_verde: number;          // parte de la foto que es hoja, 0 a 1
  limites?: { brillo_min: number; brillo_max: number; nitidez_min: number; verde_min: number } | null;
}

/** Probabilidad de una enfermedad dentro de un diagnóstico (tabla dia_detalle). */
export interface DetalleDiagnostico {
  enfermedadId: number;
  codigo: string;
  nombre: string;
  probabilidad: number;
  detectada: boolean;              // superó el umbral de esa clase
  umbral: number | null;           // umbral de esa clase (null en diagnósticos antiguos)
}

/** Diagnóstico completo (GET /diagnosticos/:id). */
export interface DiagnosticoCompleto extends Diagnostico {
  detalle: DetalleDiagnostico[];
  recomendaciones: Recomendacion[];
  aviso: string;
}

export interface RevisionDatos {
  estado: 'confirmado' | 'corregido';
  enfermedadId?: number;
  observaciones: string | null;
}

// ---------- Tratamientos ----------

export type EstadoTratamiento = 'activo' | 'cerrado' | 'cancelado';

export interface Tratamiento {
  id: number;
  parcelaId: number;
  parcela: string;
  fincaId: number;
  finca: string;
  diagnosticoId: number | null;
  enfermedadId: number;
  enfermedad: string;
  codigo: string;
  responsableId: number;
  responsable: string;
  objetivo: string;
  acciones: string;
  tipoControl: TipoControl;
  producto: string | null;
  ingredienteActivo: string | null;
  registroAgrocalidad: string | null;
  dosis: string | null;
  carenciaDias: number | null;
  reingresoHoras: number | null;
  epp: string | null;
  fechaInicio: string;
  fechaFin: string | null;
  estado: EstadoTratamiento;
  numEvaluaciones: number;
}

export interface Evaluacion {
  id: number;
  tratamientoId: number;
  fecha: string;
  hojasEvaluadas: number;
  hojasAfectadas: number;
  severidad: number | null;        // 0 a 5
  observaciones: string | null;
  registradoPor: string | null;
}

export interface Evolucion {
  evaluaciones: number;
  lineaBase: number | null;        // incidencia de la primera evaluación (%)
  actual: number | null;           // incidencia de la última evaluación (%)
  variacionPuntos: number | null;
  variacionPorcentual: number | null;
  tendencia: 'disminuye' | 'aumenta' | 'sin cambio' | 'sin datos suficientes';
  puntos: { fecha: string; incidencia: number; severidad: number | null }[];
}

export interface TratamientoCompleto extends Tratamiento {
  evaluaciones: Evaluacion[];
  evolucion: Evolucion;
}

/** cultural, biológico, químico o mixto (cultural + químico). */
export type TipoControl = 'cultural' | 'biologico' | 'quimico' | 'mixto';

export interface TratamientoDatos {
  objetivo: string;
  acciones: string;
  tipoControl: TipoControl;
  producto: string | null;
  ingredienteActivo: string | null;
  registroAgrocalidad: string | null;
  dosis: string | null;
  carenciaDias: number | null;
  reingresoHoras: number | null;
  epp: string | null;
  fechaInicio: string;
  fechaFin: string | null;
  enfermedadId?: number;           // solo al crear sin diagnóstico
}

export interface EvaluacionDatos {
  fecha: string;
  hojasEvaluadas: number;
  hojasAfectadas: number;
  severidad: number | null;
  observaciones: string | null;
}

// ---------- Clima y sensores ----------

export interface Umbral {
  id: number;
  enfermedadId: number;
  enfermedad: string;
  codigo: string;
  tempMin: number | null;
  tempMax: number | null;
  humedadMin: number | null;
  horasMin: number | null;
  descripcion: string;
  fuente: string;
  referencia: { citaCorta: string; enlace: string } | null;
  provisional: boolean;
}

export interface Estadistica {
  promedio: number | null;
  minimo: number | null;
  maximo: number | null;
  lecturas: number;
}

export interface ResumenClima {
  lecturas: number;
  primera: string | null;
  ultima: string | null;
  temperatura: Estadistica;
  humedad: Estadistica;              // relativa, %
  humedadAbsoluta?: Estadistica;     // g/m³ (no existe en informes generados antes de agregarla)
  luminosidad: Estadistica;
}

export interface CondicionClima {
  enfermedad: string;
  codigo: string;
  favorable: boolean;
  horasFavorables: number;
  periodos: { inicio: string; fin: string; horas: number }[];
  umbral: {
    tempMin: number | null; tempMax: number | null; humedadMin: number | null; horasMin: number | null;
    provisional: boolean; fuente: string; referencia?: { citaCorta: string; enlace: string } | null;
  };
}

export interface AnalisisClima {
  parcela: { id: number; codigo: string; finca: string };
  periodo: { desde: string; hasta: string };
  resumen: ResumenClima;
  serie: PuntoClima[];          // promedio por hora (para el gráfico)
  condiciones: CondicionClima[];
  nota: string;
}

/** Promedio de una hora de lecturas del sensor. */
export interface PuntoClima {
  hora: string;                 // 'AAAA-MM-DD HH:00'
  temperatura: number | null;
  humedad: number | null;
  humedadAbsoluta: number | null;
}

export interface Sensor {
  id: number;
  parcelaId: number;
  parcela: string;
  codigo: string;
  descripcion: string | null;
  tipo: 'manual' | 'automatico';
  activo: boolean;
  tieneClave: boolean;
  fechaCrea: string;
}

export interface Medicion {
  id: number;
  sensorId: number;
  fecha: string;                   // 'AAAA-MM-DD HH:MM:SS'
  temperatura: number | null;
  humedad: number | null;            // relativa, %
  humedadAbsoluta: number | null;    // g/m³
  luminosidad: number | null;
  origen: 'manual' | 'sensor' | 'prueba';
}

// ---------- Informes ----------

export interface Informe {
  id: number;
  parcelaId: number;
  parcela: string;
  finca: string;
  enfermedadId: number | null;
  enfermedad: string | null;
  desde: string;
  hasta: string;
  totalDiagnosticos: number;
  temperaturaPromedio: number | null;
  humedadPromedio: number | null;
  luminosidadPromedio: number | null;
  incidenciaInicial: number | null;
  incidenciaFinal: number | null;
  estado: 'borrador' | 'emitido';
  generadoPor: string;
  fechaCrea: string;
  emitidoPor: string | null;
  fechaEmision: string | null;
  dictamen: string | null;          // conclusión del técnico (obligatoria para emitir)
}

export interface PropuestaEstudio {
  enfermedad: string | null;
  hipotesis: string;
  intervencion: string;
  indicador: string;
  lineaBase: number | null;
  meta: number | null;
  resultado: { incidenciaActual: number; variacionPuntos: number; variacionPorcentual: number | null; tendencia: string } | null;
  comparacion: string;
  frecuencia: string;
  duracion: string;
  observaciones: string | null;
  editadoPorTecnico: boolean;
}

/** "Foto" de los datos guardada al generar el informe (inf_contenido). */
export interface ContenidoInforme {
  version?: number;                 // 2 = informe con 8 secciones; los anteriores no lo tienen
  identificacion: {
    finca: string; provincia: string; canton: string; propietario: string;
    parcela: string; variedad: string; superficie: number; numeroArboles: number | null;
    periodo: { desde: string; hasta: string };
  };
  diagnosticos: {
    resumen: {
      total: number; revisados: number; pendientes: number; noConcluyentes: number; conAdvertencias: number;
      porEnfermedad: {
        enfermedadId: number; enfermedad: string; casos: number; primerDiagnostico: string;
        codigo?: string | null; confianzaPromedio?: number;   // desde la versión 2
      }[];
    };
    lista: {
      id: number; fecha: string; enfermedad: string; confianza: number; concluyente: boolean; estado: string;
      enfermedadConfirmada: string | null; codigo?: string; advertencias?: string[];
    }[];
  };
  fichas?: FichaInforme[];
  enfermedadPrincipal: { enfermedadId: number; enfermedad: string } | null;
  recomendaciones: {
    enfermedadId: number; enfermedad: string; tipo: TipoRecomendacion; descripcion: string; fuente: string;
    estado?: EstadoRecomendacion; notaTecnico?: string | null; validadaPor?: string | null; referenciaId?: number | null;
  }[];
  tratamientos: {
    id: number; enfermedad: string; codigo?: string; objetivo: string; acciones: string; producto: string | null;
    fechaInicio: string; fechaFin: string | null; estado: EstadoTratamiento; responsable: string; evolucion: Evolucion;
    tipoControl?: TipoControl; ingredienteActivo?: string | null; registroAgrocalidad?: string | null;
    dosis?: string | null; carenciaDias?: number | null; reingresoHoras?: number | null; epp?: string | null;
    evaluaciones?: { fecha: string; hojasEvaluadas: number; hojasAfectadas: number; severidad: number | null }[];
  }[];
  aporteTratamiento?: string | null;   // aporte oficial del técnico (sección 5)
  clima: {
    resumen: ResumenClima;
    serieDiaria?: { fecha: string; temperatura: number | null; humedad: number | null }[];
    ventanaConsultada: { desde: string; hasta: string };
    condiciones: {
      enfermedad: string; favorable: boolean; horasFavorables: number; periodos: number;
      umbral?: { referencia?: { citaCorta: string; enlace: string } | null; fuente?: string };
    }[];
    relacion: { disponible: boolean; texto: string };
  };
  propuesta: PropuestaEstudio;
  referencias?: ReferenciaInforme[];
  aviso: string;
}

/** Ficha de una enfermedad en el informe (sección 4), tomada de la biblioteca agronómica. */
export interface FichaInforme {
  enfermedadId: number;
  enfermedad: string;
  codigo: string;
  agenteCausal: string | null;
  sintomas: string | null;
  condiciones: string | null;
  fuentes: string[];               // citas cortas: Thapa et al. (2020)
}

/** Referencia de la bibliografía del informe (sección 8). */
export interface ReferenciaInforme {
  id: number;
  citaCorta: string;
  citaApa: string;
  enlace: string;
  tipo: TipoReferencia;
  revisadaPares: boolean;
}

/** Lo que escribe el técnico antes de emitir. */
export interface DictamenDatos {
  dictamen: string;
  aporteTratamiento: string | null;
}

export interface InformeCompleto extends Informe {
  contenido: ContenidoInforme;
}

/** Campos de la propuesta que el técnico puede cambiar mientras el informe es borrador. */
export type PropuestaDatos = Partial<Pick<PropuestaEstudio,
  'hipotesis' | 'intervencion' | 'indicador' | 'meta' | 'comparacion' | 'frecuencia' | 'duracion' | 'observaciones'>>;

// ---------- Administración ----------

export interface UsuarioDatos {
  cedula?: string;                 // solo al crear
  nombres: string;
  correo: string;
  rol: Rol;
  contrasena?: string;             // solo al crear
}

export interface RegistroBitacora {
  id: number;
  usuarioId: number | null;
  usuario: string | null;
  accion: string;
  tabla: string | null;
  registroId: number | null;
  resultado: 'exito' | 'fallo';
  detalle: string | null;
  ip: string | null;
  fecha: string;
}

export interface PaginaBitacora {
  pagina: number;
  tamano: number;
  total: number;
  paginas: number;
  registros: RegistroBitacora[];
}
