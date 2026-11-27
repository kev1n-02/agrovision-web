// =====================================================================
// Detalle de un diagnóstico:
//   - la foto y el resultado del modelo
//   - métricas del análisis en gráficos: probabilidad de cada enfermedad con
//     su umbral, calidad de la foto y qué tan bien reconoce el modelo cada
//     enfermedad en las pruebas
//   - avisos de calidad de la foto y si el resultado es concluyente
//   - el clima de la parcela en los 7 días antes de la foto y si favoreció
//     a la enfermedad detectada (el clima también ayuda a diagnosticar),
//     con gráficos de temperatura y humedad hora por hora
// Cada dato lleva su etiqueta de origen: Modelo IA, Sensor, Literatura o Técnico.
//   - qué hacer: recomendaciones de la enfermedad
//   - revisión del técnico (confirmar o corregir)
//   - botón para crear un tratamiento cuando ya fue revisado
// Ruta: /diagnosticos/:id
// =====================================================================
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/servicios/auth.service';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { CatalogoService } from '../../../core/servicios/catalogo.service';
import { DiagnosticoService } from '../../../core/servicios/diagnostico.service';
import { ClimaService } from '../../../core/servicios/clima.service';
import { AnalisisClima, CondicionClima, DiagnosticoCompleto, Enfermedad, Recomendacion, RevisionDatos } from '../../../core/modelos';
import { Origen } from '../../../compartido/origen/origen';
import { BarraGrafico, GraficoBarras } from '../../../compartido/graficos/grafico-barras';
import { FranjaGrafico, GraficoLineas, SerieLinea } from '../../../compartido/graficos/grafico-lineas';
import { MedidorCalidad } from '../../../compartido/graficos/medidor-calidad';
import { NOMBRE_ESTADO_DIAGNOSTICO, NOMBRE_TIPO_RECOMENDACION, colorEnfermedad } from '../../../core/enfermedades';
import { fecha, fechaHora, numero, porcentaje } from '../../../core/formato';
import { leerError } from '../../../core/errores';

/** Orden en que se muestran las recomendaciones. */
const ORDEN_TIPOS = ['preventiva', 'cultural', 'control', 'monitoreo'];

/** Días de clima que se revisan antes de la foto (incluye el día de la foto). */
const DIAS_CLIMA = 7;

/** Qué dice el clima sobre el resultado. El tipo decide el color y el ícono. */
interface LecturaClima {
  tipo: 'respalda' | 'atencion' | 'tranquilo' | 'neutro';
  titulo: string;
  texto: string;
}

/** 'AAAA-MM-DD' de un objeto Date (hora local). */
function aTexto(d: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

@Component({
  selector: 'app-diagnostico-detalle',
  imports: [RouterLink, ReactiveFormsModule, Origen, GraficoBarras, GraficoLineas, MedidorCalidad],
  templateUrl: './diagnostico-detalle.html',
  styleUrl: './diagnostico-detalle.css',
})
export class DiagnosticoDetalle {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly servicio = inject(DiagnosticoService);
  private readonly catalogo = inject(CatalogoService);
  private readonly climaServicio = inject(ClimaService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  readonly diagnostico = signal<DiagnosticoCompleto | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly foto = signal<string | null>(null);
  readonly errorFoto = signal<string | null>(null);

  // Clima de la parcela antes de la foto
  readonly clima = signal<AnalisisClima | null>(null);
  readonly cargandoClima = signal(true);
  readonly errorClima = signal<string | null>(null);

  readonly enfermedades = signal<Enfermedad[]>([]);
  readonly revisando = signal(false);     // formulario de revisión abierto
  readonly guardando = signal(false);
  readonly errorRevision = signal<string | null>(null);

  readonly nombreEstado = NOMBRE_ESTADO_DIAGNOSTICO;
  readonly colorEnfermedad = colorEnfermedad;
  readonly porcentaje = porcentaje;
  readonly fechaHora = fechaHora;
  readonly fecha = fecha;
  readonly numero = numero;
  readonly diasClima = DIAS_CLIMA;
  readonly redondear = Math.round;
  /** El puntaje F1 se muestra con dos decimales (0,91). */
  readonly formatoF1 = (v: number) => v.toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /** Solo técnico y administrador revisan y crean tratamientos. */
  readonly esTecnico = this.auth.tieneRol('ADMINISTRADOR', 'TECNICO');

  readonly formulario = this.fb.group({
    estado: this.fb.control<'confirmado' | 'corregido'>('confirmado'),
    enfermedadId: this.fb.control<number | null>(null),
    observaciones: ['', [Validators.maxLength(1000)]],
  });

  /** Enfermedad que vale: la del técnico si la corrigió; si no, la del modelo. */
  readonly final = computed(() => {
    const d = this.diagnostico();
    if (!d) return null;
    return d.enfermedadConfirmada
      ? { nombre: d.enfermedadConfirmada, codigo: d.codigoConfirmada ?? '' }
      : { nombre: d.enfermedad, codigo: d.codigo };
  });

  readonly esSana = computed(() => this.final()?.codigo === 'healthy');

  /** Umbral de clima de la enfermedad final (no hay para hoja sana ni infección mixta). */
  readonly condicion = computed<CondicionClima | null>(() =>
    this.clima()?.condiciones.find((c) => c.codigo === this.final()?.codigo) ?? null);

  /**
   * Lectura conjunta de la foto y el clima, en palabras.
   * El clima no prueba la enfermedad: indica si las condiciones la favorecían.
   */
  readonly lectura = computed<LecturaClima | null>(() => {
    const clima = this.clima();
    const final = this.final();
    if (!clima || !final || clima.resumen.lecturas === 0) return null;

    if (this.esSana()) {
      const favorables = clima.condiciones.filter((c) => c.favorable).map((c) => c.enfermedad.toLowerCase());
      return favorables.length === 0
        ? { tipo: 'tranquilo', titulo: 'Clima sin riesgo', texto: 'La hoja está sana y en esos días el clima no favoreció ninguna enfermedad.' }
        : { tipo: 'atencion', titulo: 'Conviene vigilar', texto: `La hoja está sana, pero el clima favoreció ${favorables.join(', ')}. Revise otras hojas de la parcela.` };
    }

    const condicion = this.condicion();
    if (!condicion) {
      return { tipo: 'neutro', titulo: 'Sin umbral de clima', texto: `No hay un umbral de clima registrado para ${final.nombre.toLowerCase()}.` };
    }
    if (condicion.favorable) {
      return {
        tipo: 'respalda',
        titulo: 'El clima respalda el resultado',
        texto: `Hubo ${numero(condicion.horasFavorables, 1)} h con condiciones favorables para ${final.nombre.toLowerCase()} en los ${DIAS_CLIMA} días antes de la foto.`,
      };
    }
    return {
      tipo: 'atencion',
      titulo: 'El clima no coincide',
      texto: `En esos días el clima no favoreció a ${final.nombre.toLowerCase()}. No descarta el resultado, pero conviene que un técnico lo confirme.`,
    };
  });

  // ---------- Datos para los gráficos ----------

  /** Barras de probabilidad, con la marca del umbral de cada enfermedad. */
  readonly barrasProbabilidad = computed<BarraGrafico[]>(() =>
    (this.diagnostico()?.detalle ?? []).map((p) => ({
      etiqueta: p.nombre,
      valor: p.probabilidad,
      color: colorEnfermedad(p.codigo),
      marca: p.umbral,
      insignia: p.detectada ? 'Detectada' : undefined,
      nota: p.umbral === null ? undefined
        : (p.detectada ? 'Superó su umbral: se considera detectada.' : 'No llegó a su umbral.'),
    })));

  /**
   * Desempeño del modelo en el conjunto de prueba (F1 por enfermedad).
   * Solo aparece si el administrador cargó las métricas del notebook.
   */
  readonly barrasModelo = computed<BarraGrafico[]>(() => {
    const d = this.diagnostico();
    const metricas = d?.metricasModelo;
    if (!d || !metricas) return [];
    return d.detalle
      .filter((p) => metricas[p.codigo])
      .map((p) => {
        const m = metricas[p.codigo];
        return {
          etiqueta: p.nombre,
          valor: m.f1,
          color: colorEnfermedad(p.codigo),
          nota: `Precisión ${porcentaje(m.precision)} · Sensibilidad ${porcentaje(m.sensibilidad)}`
            + (m.soporte ? ` · ${m.soporte} hojas de prueba` : ''),
        };
      })
      .sort((a, b) => b.valor - a.valor);
  });

  /** Métricas del modelo para la enfermedad final (para la frase de ayuda). */
  readonly metricaFinal = computed(() => {
    const codigo = this.final()?.codigo;
    return codigo ? this.diagnostico()?.metricasModelo?.[codigo] ?? null : null;
  });

  /** Serie de temperatura hora por hora (sensores). */
  readonly serieTemperatura = computed<SerieLinea[]>(() => [{
    nombre: 'Temperatura', color: '#a8461a',
    puntos: (this.clima()?.serie ?? []).map((p) => ({ fecha: p.hora, valor: p.temperatura })),
  }]);

  /** Serie de humedad relativa hora por hora (sensores). */
  readonly serieHumedad = computed<SerieLinea[]>(() => [{
    nombre: 'Humedad relativa', color: '#1b4f7a',
    puntos: (this.clima()?.serie ?? []).map((p) => ({ fecha: p.hora, valor: p.humedad })),
  }]);

  /** Rango de temperatura que favorece a la enfermedad final (franja del gráfico). */
  readonly franjaTemperatura = computed<FranjaGrafico | null>(() => {
    const c = this.condicion();
    if (!c || (c.umbral.tempMin === null && c.umbral.tempMax === null)) return null;
    return { min: c.umbral.tempMin, max: c.umbral.tempMax, texto: `Favorece a ${c.enfermedad.toLowerCase()}` };
  });

  readonly franjaHumedad = computed<FranjaGrafico | null>(() => {
    const c = this.condicion();
    if (!c || c.umbral.humedadMin === null) return null;
    return { min: c.umbral.humedadMin, max: null, texto: `Favorece a ${c.enfermedad.toLowerCase()}` };
  });

  /** Periodos en que se cumplió el umbral completo (temperatura + humedad + horas seguidas). */
  readonly bandasFavorables = computed(() => this.condicion()?.periodos.map((p) => ({ inicio: p.inicio, fin: p.fin })) ?? []);

  /** Para corregir, se ofrecen las enfermedades distintas a la del modelo. */
  readonly opcionesCorreccion = computed(() =>
    this.enfermedades().filter((e) => e.id !== this.diagnostico()?.enfermedadId));

  /** Recomendaciones agrupadas por tipo: [{ tipo: 'Prevención', lista: [...] }, ...] */
  readonly recomendaciones = computed(() => {
    const todas = this.diagnostico()?.recomendaciones ?? [];
    return ORDEN_TIPOS
      .map((tipo) => ({ tipo: NOMBRE_TIPO_RECOMENDACION[tipo], lista: todas.filter((r: Recomendacion) => r.tipo === tipo) }))
      .filter((grupo) => grupo.lista.length > 0);
  });

  constructor() {
    this.cargar();
    this.cargarFoto();
    if (this.esTecnico) {
      this.catalogo.listarEnfermedades().subscribe({ next: (lista) => this.enfermedades.set(lista) });
    }
    inject(DestroyRef).onDestroy(() => {
      const url = this.foto();
      if (url) URL.revokeObjectURL(url);
    });
  }

  abrirRevision(): void {
    const d = this.diagnostico();
    this.formulario.reset({
      estado: d?.estado === 'corregido' ? 'corregido' : 'confirmado',
      enfermedadId: d?.estado === 'corregido' ? d.enfermedadConfirmadaId : null,
      observaciones: d?.observaciones ?? '',
    });
    this.errorRevision.set(null);
    this.revisando.set(true);
  }

  guardarRevision(): void {
    const { estado, enfermedadId, observaciones } = this.formulario.getRawValue();
    if (estado === 'corregido' && enfermedadId === null) {
      this.errorRevision.set('Seleccione la enfermedad correcta.');
      return;
    }
    if (this.formulario.invalid) {
      this.errorRevision.set('Las observaciones no pueden superar 1000 caracteres.');
      return;
    }
    const datos: RevisionDatos = { estado, observaciones: observaciones.trim() || null };
    if (estado === 'corregido' && enfermedadId !== null) datos.enfermedadId = enfermedadId;

    this.guardando.set(true);
    this.errorRevision.set(null);
    this.servicio.revisar(this.id, datos).subscribe({
      next: (diagnostico) => {
        this.diagnostico.set(diagnostico);
        this.revisando.set(false);
        this.guardando.set(false);
        this.avisos.exito(estado === 'confirmado' ? 'Diagnóstico confirmado.' : 'Diagnóstico corregido.');
      },
      error: (error) => {
        this.errorRevision.set(leerError(error).mensaje);
        this.guardando.set(false);
      },
    });
  }

  /** Condiciones que favorecen a la enfermedad, en palabras: "entre 11 y 25 °C, humedad ≥ 90 %, 8 h seguidas". */
  textoUmbral(c: CondicionClima): string {
    const u = c.umbral;
    const partes: string[] = [];
    if (u.tempMin !== null && u.tempMax !== null) partes.push(`entre ${numero(u.tempMin, 1)} y ${numero(u.tempMax, 1)} °C`);
    else if (u.tempMin !== null) partes.push(`desde ${numero(u.tempMin, 1)} °C`);
    else if (u.tempMax !== null) partes.push(`hasta ${numero(u.tempMax, 1)} °C`);
    if (u.humedadMin !== null) partes.push(`humedad relativa de ${numero(u.humedadMin, 0)} % o más`);
    if (u.horasMin !== null) partes.push(`durante ${numero(u.horasMin, 1)} h seguidas`);
    return partes.length ? partes.join(', ') : 'sin valores definidos';
  }

  /** Ancho de la barra de probabilidad (mínimo 2 % para que se vea). */
  ancho(probabilidad: number): number {
    return Math.max(2, Math.round(probabilidad * 100));
  }

  private cargar(): void {
    this.servicio.obtener(this.id).subscribe({
      next: (diagnostico) => {
        this.diagnostico.set(diagnostico);
        this.cargando.set(false);
        this.cargarClima(diagnostico);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  /** Clima de la parcela desde 6 días antes de la foto hasta el día de la foto. */
  private cargarClima(d: DiagnosticoCompleto): void {
    const [anio, mes, dia] = d.fecha.slice(0, 10).split('-').map(Number);
    const hasta = new Date(anio, mes - 1, dia);
    const desde = new Date(anio, mes - 1, dia - (DIAS_CLIMA - 1));
    this.climaServicio.analizar(d.parcelaId, aTexto(desde), aTexto(hasta)).subscribe({
      next: (clima) => {
        this.clima.set(clima);
        this.cargandoClima.set(false);
      },
      error: (error) => {
        this.errorClima.set(leerError(error).mensaje);
        this.cargandoClima.set(false);
      },
    });
  }

  private cargarFoto(): void {
    this.servicio.imagen(this.id).subscribe({
      next: (blob) => this.foto.set(URL.createObjectURL(blob)),
      error: (error) => this.errorFoto.set(
        error?.status === 409
          ? 'La foto no coincide con la registrada: pudo haber sido modificada.'
          : 'No se pudo cargar la foto.'),
    });
  }
}
