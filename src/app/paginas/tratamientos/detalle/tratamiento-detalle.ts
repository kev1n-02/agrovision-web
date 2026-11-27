// =====================================================================
// Detalle de un tratamiento:
//   - el plan (objetivo, acciones, tipo de control, producto con los datos de su etiqueta, fechas)
//   - la evolución: incidencia de la primera evaluación (línea base)
//     contra la última, con un gráfico simple
//   - las evaluaciones en campo y el formulario para registrar una nueva
//   - cerrar o cancelar el tratamiento
// Ruta: /tratamientos/:id
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/servicios/auth.service';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { TratamientoService } from '../../../core/servicios/tratamiento.service';
import { EvaluacionDatos, TratamientoCompleto } from '../../../core/modelos';
import { ESCALA_SEVERIDAD, NOMBRE_ESTADO_TRATAMIENTO, NOMBRE_TIPO_CONTROL, colorEnfermedad } from '../../../core/enfermedades';
import { enPorcentaje, fecha, hoy, numero } from '../../../core/formato';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';
import { GraficoLineas, SerieLinea } from '../../../compartido/graficos/grafico-lineas';

type CampoEvaluacion = 'fecha' | 'hojasEvaluadas' | 'hojasAfectadas' | 'severidad' | 'observaciones';

@Component({
  selector: 'app-tratamiento-detalle',
  imports: [RouterLink, ReactiveFormsModule, GraficoLineas],
  templateUrl: './tratamiento-detalle.html',
  styleUrl: './tratamiento-detalle.css',
})
export class TratamientoDetalle {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly servicio = inject(TratamientoService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  readonly tratamiento = signal<TratamientoCompleto | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly guardando = signal(false);
  readonly errorEvaluacion = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<CampoEvaluacion, string>>>({});

  readonly fechaFin = signal(hoy());
  readonly confirmandoCancelar = signal(false);
  readonly cambiandoEstado = signal(false);

  readonly nombreEstado = NOMBRE_ESTADO_TRATAMIENTO;
  readonly nombreTipoControl = NOMBRE_TIPO_CONTROL;
  readonly colorEnfermedad = colorEnfermedad;
  readonly escala = ESCALA_SEVERIDAD;
  readonly fecha = fecha;
  readonly numero = numero;
  readonly enPorcentaje = enPorcentaje;
  readonly hoy = hoy();

  readonly esTecnico = this.auth.tieneRol('ADMINISTRADOR', 'TECNICO');
  readonly puedeModificar = computed(() => this.esTecnico && this.tratamiento()?.estado === 'activo');

  readonly formulario = this.fb.group({
    fecha: [hoy(), [Validators.required]],
    hojasEvaluadas: this.fb.control<number | null>(null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]),
    hojasAfectadas: this.fb.control<number | null>(null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]),
    severidad: this.fb.control<number | null>(null),
    observaciones: ['', [Validators.maxLength(1000)]],
  });

  private readonly mensajes: Record<CampoEvaluacion, Record<string, string>> = {
    fecha: { required: 'Ingrese la fecha de la evaluación.' },
    hojasEvaluadas: { required: 'Ingrese cuántas hojas revisó.', min: 'Debe revisar al menos 1 hoja.', pattern: 'Número entero, sin decimales.' },
    hojasAfectadas: { required: 'Ingrese cuántas hojas tienen síntomas (0 si ninguna).', min: 'No puede ser negativo.', pattern: 'Número entero, sin decimales.' },
    severidad: {},
    observaciones: { maxlength: 'Máximo 1000 caracteres.' },
  };

  /** Texto de la tendencia para mostrar al usuario. */
  readonly textoTendencia = computed(() => {
    const e = this.tratamiento()?.evolucion;
    if (!e) return '';
    switch (e.tendencia) {
      case 'disminuye': return 'La enfermedad está disminuyendo';
      case 'aumenta': return 'La enfermedad está aumentando';
      case 'sin cambio': return 'La enfermedad se mantiene igual';
      default: return e.evaluaciones === 0
        ? 'Registre la primera evaluación: será la línea base.'
        : 'Con una sola evaluación todavía no hay con qué comparar. Registre otra.';
    }
  });

  /** Serie del gráfico de incidencia (una evaluación por punto). */
  readonly serieIncidencia = computed<SerieLinea[]>(() => {
    const t = this.tratamiento();
    if (!t || t.evolucion.puntos.length === 0) return [];
    return [{
      nombre: 'Incidencia', color: colorEnfermedad(t.codigo),
      puntos: t.evolucion.puntos.map((p) => ({ fecha: p.fecha, valor: p.incidencia })),
    }];
  });

  /** Serie de severidad (0 a 5); vacía si ninguna evaluación la registró. */
  readonly serieSeveridad = computed<SerieLinea[]>(() => {
    const evaluaciones = [...(this.tratamiento()?.evaluaciones ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!evaluaciones.some((e) => e.severidad !== null)) return [];
    return [{
      nombre: 'Severidad', color: '#59645a',
      puntos: evaluaciones.map((e) => ({ fecha: e.fecha.slice(0, 10), valor: e.severidad })),
    }];
  });

  /** Vista previa de la incidencia mientras se escribe la evaluación. */
  incidenciaPrevia(): string | null {
    const { hojasEvaluadas, hojasAfectadas } = this.formulario.getRawValue();
    if (!hojasEvaluadas || hojasEvaluadas <= 0 || hojasAfectadas === null || hojasAfectadas < 0 || hojasAfectadas > hojasEvaluadas) return null;
    return enPorcentaje(Math.round((hojasAfectadas / hojasEvaluadas) * 10000) / 100);
  }

  constructor() {
    this.cargar();
  }

  errorDe(campo: CampoEvaluacion): string | null {
    const v = this.formulario.getRawValue();
    if (campo === 'hojasAfectadas' && this.formulario.controls.hojasAfectadas.touched
        && v.hojasEvaluadas !== null && v.hojasAfectadas !== null && v.hojasAfectadas > v.hojasEvaluadas) {
      return 'Las hojas afectadas no pueden ser más que las evaluadas.';
    }
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  registrarEvaluacion(): void {
    const v = this.formulario.getRawValue();
    if (this.formulario.invalid || (v.hojasAfectadas ?? 0) > (v.hojasEvaluadas ?? 0)) {
      this.formulario.markAllAsTouched();
      return;
    }
    const datos: EvaluacionDatos = {
      fecha: v.fecha,
      hojasEvaluadas: v.hojasEvaluadas!,
      hojasAfectadas: v.hojasAfectadas!,
      severidad: v.severidad,
      observaciones: v.observaciones.trim() || null,
    };
    this.guardando.set(true);
    this.errorEvaluacion.set(null);
    this.erroresServidor.set({});
    this.servicio.registrarEvaluacion(this.id, datos).subscribe({
      next: (tratamiento) => {
        this.tratamiento.set(tratamiento);
        this.formulario.reset({ fecha: hoy(), hojasEvaluadas: null, hojasAfectadas: null, severidad: null, observaciones: '' });
        this.guardando.set(false);
        this.avisos.exito('Evaluación registrada.');
      },
      error: (error) => {
        const detalle = leerError(error);
        this.errorEvaluacion.set(detalle.mensaje);
        this.erroresServidor.set(detalle.campos);
        this.formulario.markAsPristine();
        this.guardando.set(false);
      },
    });
  }

  elegirFechaFin(evento: Event): void {
    this.fechaFin.set((evento.target as HTMLInputElement).value);
  }

  cambiarEstado(estado: 'cerrado' | 'cancelado'): void {
    this.cambiandoEstado.set(true);
    this.servicio.cambiarEstado(this.id, estado, this.fechaFin()).subscribe({
      next: (tratamiento) => {
        this.tratamiento.set(tratamiento);
        this.cambiandoEstado.set(false);
        this.confirmandoCancelar.set(false);
        this.avisos.exito(estado === 'cerrado' ? 'Tratamiento cerrado.' : 'Tratamiento cancelado.');
      },
      error: (error) => {
        this.avisos.error(leerError(error).mensaje);
        this.cambiandoEstado.set(false);
      },
    });
  }

  incidencia(afectadas: number, evaluadas: number): string {
    return enPorcentaje(Math.round((afectadas / evaluadas) * 10000) / 100);
  }

  private cargar(): void {
    this.servicio.obtener(this.id).subscribe({
      next: (tratamiento) => {
        this.tratamiento.set(tratamiento);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }
}
