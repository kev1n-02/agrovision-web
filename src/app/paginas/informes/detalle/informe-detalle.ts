// =====================================================================
// Detalle de un informe. Muestra el contenido guardado al generarlo
// (una "foto" de los datos: aunque luego cambien, el informe no cambia).
//   1. Identificación            5. Tratamiento (recomendaciones + aporte del técnico)
//   2. Diagnóstico (fotos y gráfico)  6. Propuesta de estudio
//   3. Clima (gráficos diarios)  7. Dictamen y firma del técnico
//   4. Resumen del diagnóstico   8. Referencias (APA 7)
// Cada sección lleva la etiqueta de origen de sus datos.
// Mientras es borrador, el técnico ajusta la propuesta y escribe su dictamen;
// sin dictamen no se puede emitir.
// Ruta: /informes/:id
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FotoHoja } from '../../../compartido/foto-hoja/foto-hoja';
import { Origen } from '../../../compartido/origen/origen';
import { BarraGrafico, GraficoBarras } from '../../../compartido/graficos/grafico-barras';
import { GraficoLineas, SerieLinea } from '../../../compartido/graficos/grafico-lineas';
import { AuthService } from '../../../core/servicios/auth.service';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { InformeService } from '../../../core/servicios/informe.service';
import { InformeCompleto, PropuestaDatos } from '../../../core/modelos';
import {
  NOMBRE_ESTADO_INFORME, NOMBRE_ESTADO_TRATAMIENTO, NOMBRE_TIPO_CONTROL, NOMBRE_TIPO_RECOMENDACION, colorEnfermedad,
} from '../../../core/enfermedades';
import { descargarArchivo, enPorcentaje, fecha, fechaHora, numero, porcentaje, superficie } from '../../../core/formato';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';

type CampoPropuesta = 'hipotesis' | 'intervencion' | 'indicador' | 'meta' | 'comparacion' | 'frecuencia' | 'duracion' | 'observaciones';

@Component({
  selector: 'app-informe-detalle',
  imports: [RouterLink, ReactiveFormsModule, FotoHoja, Origen, GraficoBarras, GraficoLineas],
  templateUrl: './informe-detalle.html',
  styleUrl: './informe-detalle.css',
})
export class InformeDetalle {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly servicio = inject(InformeService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  readonly informe = signal<InformeCompleto | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly descargando = signal(false);
  readonly confirmandoEmision = signal(false);
  readonly emitiendo = signal(false);

  readonly editando = signal(false);
  readonly guardando = signal(false);
  readonly errorPropuesta = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<CampoPropuesta, string>>>({});

  readonly nombreEstado = NOMBRE_ESTADO_INFORME;
  readonly nombreEstadoTratamiento = NOMBRE_ESTADO_TRATAMIENTO;
  readonly nombreTipo = NOMBRE_TIPO_RECOMENDACION;
  readonly nombreControl = NOMBRE_TIPO_CONTROL;
  readonly colorEnfermedad = colorEnfermedad;
  readonly fecha = fecha;
  readonly fechaHora = fechaHora;
  readonly numero = numero;
  readonly superficie = superficie;
  readonly enPorcentaje = enPorcentaje;
  readonly porcentaje = porcentaje;

  readonly esTecnico = this.auth.tieneRol('ADMINISTRADOR', 'TECNICO');
  readonly esBorrador = computed(() => this.informe()?.estado === 'borrador');
  /** Informes generados antes de las 8 secciones: no tienen fichas ni bibliografía. */
  readonly esAnterior = computed(() => this.informe()?.contenido.version !== 2);

  // ---------- Dictamen del técnico (sección 7) ----------
  readonly editandoDictamen = signal(false);
  readonly guardandoDictamen = signal(false);
  readonly errorDictamen = signal<string | null>(null);
  readonly formularioDictamen = this.fb.group({
    dictamen: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(3000)]],
    aporteTratamiento: ['', [Validators.maxLength(2000)]],
  });

  // ---------- Datos de los gráficos ----------

  /** Casos por enfermedad (sección 2). El nombre y el número van escritos junto a cada barra. */
  readonly barrasCasos = computed<BarraGrafico[]>(() => {
    const lista = this.informe()?.contenido.diagnosticos.resumen.porEnfermedad ?? [];
    return lista.map((e) => ({
      etiqueta: e.enfermedad,
      valor: e.casos,
      color: colorEnfermedad(e.codigo ?? ''),
      nota: e.confianzaPromedio ? `Confianza promedio del modelo: ${porcentaje(e.confianzaPromedio)}` : undefined,
    }));
  });
  readonly maximoCasos = computed(() => Math.max(1, ...this.barrasCasos().map((b) => b.valor)));
  readonly formatoCasos = (v: number) => `${v} ${v === 1 ? 'caso' : 'casos'}`;

  /** Temperatura y humedad promedio por día (sección 3): un gráfico por medida. */
  readonly serieTemperatura = computed<SerieLinea[]>(() => [{
    nombre: 'Temperatura media', color: '#a8461a',
    puntos: (this.informe()?.contenido.clima.serieDiaria ?? []).map((p) => ({ fecha: p.fecha, valor: p.temperatura })),
  }]);
  readonly serieHumedad = computed<SerieLinea[]>(() => [{
    nombre: 'Humedad relativa media', color: '#1b4f7a',
    puntos: (this.informe()?.contenido.clima.serieDiaria ?? []).map((p) => ({ fecha: p.fecha, valor: p.humedad })),
  }]);
  readonly franjaHojaMojada = { min: 90, max: null, texto: 'Humedad de 90 % o más (aprox. hoja mojada)' };

  /** Ficha de cada enfermedad con la foto de mayor confianza de esa enfermedad (sección 4). */
  readonly fichas = computed(() => {
    const c = this.informe()?.contenido;
    if (!c?.fichas) return [];
    return c.fichas.map((f) => {
      const foto = c.diagnosticos.lista
        .filter((d) => (d.enfermedadConfirmada ?? d.enfermedad) === f.enfermedad)
        .sort((a, b) => b.confianza - a.confianza)[0];
      return { ...f, fotoId: foto?.id ?? null };
    });
  });

  /** Curva de incidencia de un tratamiento (sección 5). */
  serieIncidencia(t: { codigo?: string; evaluaciones?: { fecha: string; hojasEvaluadas: number; hojasAfectadas: number }[] }): SerieLinea[] {
    return [{
      nombre: 'Incidencia', color: colorEnfermedad(t.codigo ?? ''),
      puntos: (t.evaluaciones ?? []).map((e) => ({ fecha: e.fecha, valor: Math.round((e.hojasAfectadas / e.hojasEvaluadas) * 1000) / 10 })),
    }];
  }

  /** Recomendaciones agrupadas por enfermedad. */
  readonly recomendacionesPorEnfermedad = computed(() => {
    const lista = this.informe()?.contenido.recomendaciones ?? [];
    const grupos = new Map<string, typeof lista>();
    for (const r of lista) {
      grupos.set(r.enfermedad, [...(grupos.get(r.enfermedad) ?? []), r]);
    }
    return [...grupos.entries()].map(([enfermedad, recomendaciones]) => ({ enfermedad, recomendaciones }));
  });

  /**
   * Fotos que se muestran (hasta 4): primero las de la enfermedad principal
   * y, entre ellas, las de mayor confianza. Es la misma regla del PDF.
   */
  readonly fotos = computed(() => {
    const contenido = this.informe()?.contenido;
    if (!contenido) return [];
    const principal = contenido.enfermedadPrincipal?.enfermedad ?? null;
    return contenido.diagnosticos.lista
      .map((d) => ({ ...d, final: d.enfermedadConfirmada ?? d.enfermedad }))
      .sort((a, b) => Number(b.final === principal) - Number(a.final === principal) || b.confianza - a.confianza)
      .slice(0, 4);
  });

  readonly formulario = this.fb.group({
    hipotesis: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(600)]],
    intervencion: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(1000)]],
    indicador: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    meta: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(100)]),
    comparacion: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(400)]],
    frecuencia: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    duracion: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    observaciones: ['', [Validators.maxLength(1000)]],
  });

  private readonly mensajes: Record<CampoPropuesta, Record<string, string>> = {
    hipotesis: { required: 'Escriba la hipótesis.', minlength: 'Mínimo 10 caracteres.', maxlength: 'Máximo 600 caracteres.' },
    intervencion: { required: 'Describa la intervención.', minlength: 'Mínimo 5 caracteres.', maxlength: 'Máximo 1000 caracteres.' },
    indicador: { required: 'Indique el indicador.', minlength: 'Mínimo 3 caracteres.', maxlength: 'Máximo 150 caracteres.' },
    meta: { min: 'La meta debe estar entre 0 y 100 %.', max: 'La meta debe estar entre 0 y 100 %.' },
    comparacion: { required: 'Indique cómo se comparará.', minlength: 'Mínimo 5 caracteres.', maxlength: 'Máximo 400 caracteres.' },
    frecuencia: { required: 'Indique la frecuencia.', minlength: 'Mínimo 3 caracteres.', maxlength: 'Máximo 150 caracteres.' },
    duracion: { required: 'Indique la duración.', minlength: 'Mínimo 3 caracteres.', maxlength: 'Máximo 150 caracteres.' },
    observaciones: { maxlength: 'Máximo 1000 caracteres.' },
  };

  constructor() {
    this.cargar();
  }

  errorDe(campo: CampoPropuesta): string | null {
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  abrirEdicion(): void {
    const p = this.informe()?.contenido.propuesta;
    if (!p) return;
    this.formulario.reset({
      hipotesis: p.hipotesis, intervencion: p.intervencion, indicador: p.indicador, meta: p.meta,
      comparacion: p.comparacion, frecuencia: p.frecuencia, duracion: p.duracion, observaciones: p.observaciones ?? '',
    });
    this.errorPropuesta.set(null);
    this.erroresServidor.set({});
    this.editando.set(true);
  }

  guardarPropuesta(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const datos: PropuestaDatos = {
      hipotesis: v.hipotesis.trim(), intervencion: v.intervencion.trim(), indicador: v.indicador.trim(),
      comparacion: v.comparacion.trim(), frecuencia: v.frecuencia.trim(), duracion: v.duracion.trim(),
      observaciones: v.observaciones.trim() || null,
    };
    if (v.meta !== null) datos.meta = v.meta;

    this.guardando.set(true);
    this.errorPropuesta.set(null);
    this.servicio.actualizarPropuesta(this.id, datos).subscribe({
      next: (informe) => {
        this.informe.set(informe);
        this.editando.set(false);
        this.guardando.set(false);
        this.avisos.exito('Propuesta actualizada.');
      },
      error: (error) => {
        const detalle = leerError(error);
        this.errorPropuesta.set(detalle.mensaje);
        this.erroresServidor.set(detalle.campos);
        this.formulario.markAsPristine();
        this.guardando.set(false);
      },
    });
  }

  abrirDictamen(): void {
    const i = this.informe();
    this.formularioDictamen.reset({ dictamen: i?.dictamen ?? '', aporteTratamiento: i?.contenido.aporteTratamiento ?? '' });
    this.errorDictamen.set(null);
    this.editandoDictamen.set(true);
  }

  guardarDictamen(): void {
    if (this.formularioDictamen.invalid) {
      this.formularioDictamen.markAllAsTouched();
      this.errorDictamen.set('El dictamen debe tener entre 20 y 3000 caracteres.');
      return;
    }
    const v = this.formularioDictamen.getRawValue();
    this.guardandoDictamen.set(true);
    this.errorDictamen.set(null);
    this.servicio.guardarDictamen(this.id, { dictamen: v.dictamen.trim(), aporteTratamiento: v.aporteTratamiento.trim() || null }).subscribe({
      next: (informe) => {
        this.informe.set(informe);
        this.editandoDictamen.set(false);
        this.guardandoDictamen.set(false);
        this.avisos.exito('Dictamen guardado.');
      },
      error: (error) => {
        this.errorDictamen.set(leerError(error).mensaje);
        this.guardandoDictamen.set(false);
      },
    });
  }

  emitir(): void {
    this.emitiendo.set(true);
    this.servicio.emitir(this.id).subscribe({
      next: (informe) => {
        this.informe.set(informe);
        this.emitiendo.set(false);
        this.confirmandoEmision.set(false);
        this.avisos.exito('Informe emitido. El productor ya puede verlo.');
      },
      error: (error) => {
        this.avisos.error(leerError(error).mensaje);
        this.emitiendo.set(false);
      },
    });
  }

  descargarPdf(): void {
    const i = this.informe();
    if (!i) return;
    this.descargando.set(true);
    this.servicio.pdf(this.id).subscribe({
      next: (archivo) => {
        descargarArchivo(archivo, `informe-${i.id}-${i.parcela}-${i.hasta}.pdf`);
        this.descargando.set(false);
      },
      error: () => {
        this.avisos.error('No se pudo descargar el PDF. Intente nuevamente.');
        this.descargando.set(false);
      },
    });
  }

  textoTendencia(tendencia: string): string {
    if (tendencia === 'disminuye') return 'disminuye';
    if (tendencia === 'aumenta') return 'aumenta';
    if (tendencia === 'sin cambio') return 'se mantiene';
    return 'sin datos suficientes';
  }

  private cargar(): void {
    this.servicio.obtener(this.id).subscribe({
      next: (informe) => {
        this.informe.set(informe);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }
}
