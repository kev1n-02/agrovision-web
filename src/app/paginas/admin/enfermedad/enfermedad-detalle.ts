// =====================================================================
// Ficha de una enfermedad en la biblioteca (administrador y técnico):
//   - ficha: agente causal, síntomas y condiciones (de la literatura)
//   - fuentes que respaldan la ficha (referencias en APA)
//   - recomendaciones de manejo, cada una con su referencia:
//       referencial → genérica, tomada de la literatura
//       validada    → el técnico la revisó y dejó su aporte oficial
// Solo el TÉCNICO puede validar. Si una recomendación validada se
// edita, vuelve a "referencial" (la API lo hace).
// Ruta: /biblioteca/enfermedades/:id
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { AuthService } from '../../../core/servicios/auth.service';
import { CatalogoService, RecomendacionDatos } from '../../../core/servicios/catalogo.service';
import { EnfermedadDetalle as Ficha, Recomendacion, Referencia, TipoRecomendacion } from '../../../core/modelos';
import { NOMBRE_BIBLIOTECA, NOMBRE_TIPO_RECOMENDACION, NOMBRE_TIPO_REFERENCIA, colorEnfermedad } from '../../../core/enfermedades';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';
import { Origen } from '../../../compartido/origen/origen';

@Component({
  selector: 'app-enfermedad-detalle',
  imports: [ReactiveFormsModule, RouterLink, NgTemplateOutlet, Origen],
  templateUrl: './enfermedad-detalle.html',
  styleUrl: './enfermedad-detalle.css',
})
export class EnfermedadDetalle {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly avisos = inject(AvisosService);
  private readonly catalogo = inject(CatalogoService);
  readonly auth = inject(AuthService);
  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  readonly ficha = signal<Ficha | null>(null);
  readonly fuentes = signal<Referencia[]>([]);
  readonly recomendaciones = signal<Recomendacion[]>([]);
  /** Todas las referencias activas, para elegir en los formularios. */
  readonly referenciasActivas = signal<Referencia[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  // Ficha
  readonly editandoFicha = signal(false);
  readonly guardandoEnfermedad = signal(false);
  readonly errorEnfermedad = signal<string | null>(null);

  // Fuentes
  readonly fuenteNueva = signal<number | null>(null);
  /** Referencias que todavía no están en la lista de fuentes. */
  readonly fuentesDisponibles = computed(() => {
    const usadas = new Set(this.fuentes().map((f) => f.id));
    return this.referenciasActivas().filter((r) => !usadas.has(r.id));
  });

  /** null = formulario cerrado; 0 = recomendación nueva; otro número = id que se edita. */
  readonly editandoRecomendacion = signal<number | null>(null);
  readonly guardandoRecomendacion = signal(false);
  readonly errorRecomendacion = signal<string | null>(null);
  readonly erroresRecomendacion = signal<Record<string, string>>({});

  // Validación del técnico
  readonly validando = signal<number | null>(null);
  readonly notaValidacion = signal('');
  readonly enviandoValidacion = signal(false);
  readonly errorValidacion = signal<string | null>(null);

  readonly nombreBiblioteca = NOMBRE_BIBLIOTECA;
  readonly colorEnfermedad = colorEnfermedad;
  readonly nombreTipo = NOMBRE_TIPO_RECOMENDACION;
  readonly nombreTipoReferencia = NOMBRE_TIPO_REFERENCIA;
  readonly tipos: TipoRecomendacion[] = ['preventiva', 'cultural', 'control', 'monitoreo'];
  readonly esTecnico = this.auth.tieneRol('TECNICO');

  readonly formularioEnfermedad = this.fb.group({
    nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    agenteCausal: ['', [Validators.maxLength(120)]],
    descripcion: [''],
    condicionesFavorables: [''],
  });

  readonly formularioRecomendacion = this.fb.group({
    tipo: this.fb.control<TipoRecomendacion>('preventiva'),
    referenciaId: this.fb.control<number | null>(null, Validators.required),
    descripcion: ['', [Validators.required, Validators.minLength(10)]],
  });

  constructor() {
    forkJoin({
      ficha: this.catalogo.obtenerEnfermedad(this.id),
      referencias: this.catalogo.listarReferencias(),
    }).subscribe({
      next: ({ ficha, referencias }) => {
        this.ficha.set(ficha);
        this.fuentes.set(ficha.referencias);
        this.recomendaciones.set(ficha.recomendaciones);
        this.referenciasActivas.set(referencias.filter((r) => r.activo));
        this.rellenarFicha();
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  // ---------- Ficha ----------

  errorNombre(): string | null {
    return mensajeDeError(this.formularioEnfermedad.controls.nombre, {
      required: 'Ingrese el nombre.', minlength: 'Mínimo 3 caracteres.', maxlength: 'Máximo 80 caracteres.',
    });
  }

  cancelarFicha(): void {
    this.rellenarFicha();
    this.editandoFicha.set(false);
  }

  guardarEnfermedad(): void {
    if (this.formularioEnfermedad.invalid) {
      this.formularioEnfermedad.markAllAsTouched();
      return;
    }
    const v = this.formularioEnfermedad.getRawValue();
    this.guardandoEnfermedad.set(true);
    this.errorEnfermedad.set(null);
    this.catalogo.actualizarEnfermedad(this.id, {
      nombre: v.nombre.trim(),
      agenteCausal: v.agenteCausal.trim() || null,
      descripcion: v.descripcion.trim() || null,
      condicionesFavorables: v.condicionesFavorables.trim() || null,
    }).subscribe({
      next: (enfermedad) => {
        this.ficha.update((f) => (f ? { ...f, ...enfermedad } : f));
        this.guardandoEnfermedad.set(false);
        this.editandoFicha.set(false);
        this.avisos.exito('Ficha actualizada.');
      },
      error: (error) => {
        this.errorEnfermedad.set(leerError(error).mensaje);
        this.guardandoEnfermedad.set(false);
      },
    });
  }

  // ---------- Fuentes ----------

  agregarFuente(): void {
    const referenciaId = this.fuenteNueva();
    if (!referenciaId) return;
    this.catalogo.vincularReferencia(this.id, referenciaId).subscribe({
      next: (lista) => {
        this.fuentes.set(lista);
        this.fuenteNueva.set(null);
        this.avisos.exito('Fuente agregada.');
      },
      error: (error) => this.avisos.error(leerError(error).mensaje),
    });
  }

  quitarFuente(r: Referencia): void {
    this.catalogo.desvincularReferencia(this.id, r.id).subscribe({
      next: (lista) => {
        this.fuentes.set(lista);
        this.avisos.exito('Fuente quitada de la ficha (la referencia sigue en la biblioteca).');
      },
      error: (error) => this.avisos.error(leerError(error).mensaje),
    });
  }

  // ---------- Recomendaciones ----------

  errorRec(campo: 'descripcion' | 'referenciaId'): string | null {
    const mensajes: Record<string, string> = campo === 'descripcion'
      ? { required: 'Describa la recomendación.', minlength: 'Mínimo 10 caracteres.' }
      : { required: 'Elija la referencia que la respalda.' };
    return mensajeDeError(this.formularioRecomendacion.controls[campo], mensajes, this.erroresRecomendacion()[campo]);
  }

  nuevaRecomendacion(): void {
    this.formularioRecomendacion.reset({ tipo: 'preventiva', referenciaId: null, descripcion: '' });
    this.abrirFormulario(0);
  }

  editarRecomendacion(r: Recomendacion): void {
    this.formularioRecomendacion.reset({ tipo: r.tipo, referenciaId: r.referencia?.id ?? null, descripcion: r.descripcion });
    this.abrirFormulario(r.id);
  }

  guardarRecomendacion(): void {
    if (this.formularioRecomendacion.invalid) {
      this.formularioRecomendacion.markAllAsTouched();
      return;
    }
    const v = this.formularioRecomendacion.getRawValue();
    const datos: RecomendacionDatos = { tipo: v.tipo, descripcion: v.descripcion.trim(), referenciaId: v.referenciaId! };
    const editando = this.editandoRecomendacion();
    const peticion = editando ? this.catalogo.actualizarRecomendacion(editando, datos) : this.catalogo.crearRecomendacion(this.id, datos);

    this.guardandoRecomendacion.set(true);
    this.errorRecomendacion.set(null);
    peticion.subscribe({
      next: (guardada) => {
        this.recomendaciones.update((lista) => editando
          ? lista.map((r) => (r.id === guardada.id ? guardada : r))
          : [...lista, guardada]);
        this.editandoRecomendacion.set(null);
        this.guardandoRecomendacion.set(false);
        this.avisos.exito(editando ? 'Recomendación actualizada: queda como referencial hasta que el técnico la valide.' : 'Recomendación agregada.');
      },
      error: (error) => {
        const detalle = leerError(error);
        this.errorRecomendacion.set(detalle.mensaje);
        this.erroresRecomendacion.set(detalle.campos);
        this.formularioRecomendacion.markAsPristine();
        this.guardandoRecomendacion.set(false);
      },
    });
  }

  cambiarEstado(r: Recomendacion): void {
    this.catalogo.cambiarEstadoRecomendacion(r.id, !r.activo).subscribe({
      next: (actualizada) => {
        this.recomendaciones.update((lista) => lista.map((x) => (x.id === actualizada.id ? actualizada : x)));
        this.avisos.exito(actualizada.activo ? 'Recomendación activada.' : 'Recomendación desactivada: ya no se muestra en los diagnósticos.');
      },
      error: (error) => this.avisos.error(leerError(error).mensaje),
    });
  }

  // ---------- Validación del técnico ----------

  abrirValidacion(r: Recomendacion): void {
    this.validando.set(r.id);
    this.notaValidacion.set('');
    this.errorValidacion.set(null);
  }

  validar(r: Recomendacion): void {
    const nota = this.notaValidacion().trim();
    if (nota.length < 10) {
      this.errorValidacion.set('Explique en al menos 10 caracteres cómo se aplica en la zona (época, frecuencia, cuidados).');
      return;
    }
    this.enviandoValidacion.set(true);
    this.catalogo.validarRecomendacion(r.id, nota).subscribe({
      next: (validada) => {
        this.recomendaciones.update((lista) => lista.map((x) => (x.id === validada.id ? validada : x)));
        this.validando.set(null);
        this.enviandoValidacion.set(false);
        this.avisos.exito('Recomendación validada con su aporte.');
      },
      error: (error) => {
        this.errorValidacion.set(leerError(error).mensaje);
        this.enviandoValidacion.set(false);
      },
    });
  }

  private rellenarFicha(): void {
    const f = this.ficha();
    if (!f) return;
    this.formularioEnfermedad.reset({
      nombre: f.nombre,
      agenteCausal: f.agenteCausal ?? '',
      descripcion: f.descripcion ?? '',
      condicionesFavorables: f.condicionesFavorables ?? '',
    });
  }

  private abrirFormulario(id: number): void {
    this.errorRecomendacion.set(null);
    this.erroresRecomendacion.set({});
    this.editandoRecomendacion.set(id);
  }
}
