// =====================================================================
// Formulario del plan de tratamiento. Tres formas de llegar:
//   /tratamientos/nuevo?diagnostico=ID  → desde un diagnóstico revisado
//                                          (la enfermedad viene del diagnóstico)
//   /tratamientos/nuevo?parcela=ID      → desde una parcela, sin diagnóstico
//                                          (el técnico elige la enfermedad)
//   /tratamientos/:id/editar            → editar un tratamiento en curso
// Solo técnico y administrador (lo controla la ruta y la API).
//
// Tipo de control: cultural, biológico, químico o mixto. Si hay un
// plaguicida (químico o mixto) son obligatorios los datos de la
// etiqueta: producto, ingrediente activo, registro en Agrocalidad,
// dosis y periodo de carencia (Ley Orgánica de Sanidad Agropecuaria y
// Decisión 804 de la CAN). La app no sugiere productos ni dosis.
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { CatalogoService } from '../../../core/servicios/catalogo.service';
import { DiagnosticoService } from '../../../core/servicios/diagnostico.service';
import { FincaService } from '../../../core/servicios/finca.service';
import { TratamientoService } from '../../../core/servicios/tratamiento.service';
import { Enfermedad, TipoControl, TratamientoCompleto, TratamientoDatos } from '../../../core/modelos';
import { NOMBRE_TIPO_CONTROL } from '../../../core/enfermedades';
import { hoy } from '../../../core/formato';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';

type Campo = 'enfermedadId' | 'objetivo' | 'acciones' | 'tipoControl' | 'producto' | 'ingredienteActivo' | 'registroAgrocalidad'
  | 'dosis' | 'carenciaDias' | 'reingresoHoras' | 'epp' | 'fechaInicio' | 'fechaFin';

/** Campos que se vuelven obligatorios cuando hay un plaguicida. */
const CAMPOS_PLAGUICIDA = ['producto', 'ingredienteActivo', 'registroAgrocalidad', 'dosis', 'carenciaDias'] as const;

/** Datos que se muestran arriba del formulario: dónde y qué se trata. */
interface Contexto {
  fincaId: number;
  finca: string;
  parcelaId: number;
  parcela: string;
  enfermedad: string | null; // null = la elige el técnico
}

/** La fecha de fin, si se escribe, no puede ser anterior al inicio. */
function finDespuesDeInicio(grupo: AbstractControl): ValidationErrors | null {
  const inicio = grupo.get('fechaInicio')?.value as string;
  const fin = grupo.get('fechaFin')?.value as string;
  return inicio && fin && fin < inicio ? { finAntesDeInicio: true } : null;
}

@Component({
  selector: 'app-tratamiento-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './tratamiento-formulario.html',
  styleUrl: './tratamiento-formulario.css',
})
export class TratamientoFormulario {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly tratamientos = inject(TratamientoService);
  private readonly diagnosticos = inject(DiagnosticoService);
  private readonly fincas = inject(FincaService);
  private readonly catalogo = inject(CatalogoService);

  private readonly ruta = inject(ActivatedRoute).snapshot;
  /** id del tratamiento a editar (null = nuevo) */
  readonly id = Number(this.ruta.paramMap.get('id')) || null;
  private readonly diagnosticoId = Number(this.ruta.queryParamMap.get('diagnostico')) || null;
  private readonly parcelaId = Number(this.ruta.queryParamMap.get('parcela')) || null;
  readonly esEdicion = this.id !== null;
  /** Sin diagnóstico, el técnico elige la enfermedad. */
  readonly elegirEnfermedad = !this.esEdicion && this.diagnosticoId === null;

  readonly contexto = signal<Contexto | null>(null);
  readonly enfermedades = signal<Enfermedad[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});

  /** Una hoja sana no se trata: se ofrecen solo las enfermedades. */
  readonly opcionesEnfermedad = computed(() => this.enfermedades().filter((e) => !e.esSana));

  readonly formulario = this.fb.group({
    enfermedadId: this.fb.control<number | null>(null),
    objetivo: ['', [Validators.required, Validators.minLength(5)]],
    acciones: ['', [Validators.required, Validators.minLength(5)]],
    tipoControl: this.fb.control<TipoControl>('cultural'),
    producto: ['', [Validators.maxLength(120)]],
    ingredienteActivo: ['', [Validators.maxLength(120)]],
    registroAgrocalidad: ['', [Validators.maxLength(40)]],
    dosis: ['', [Validators.maxLength(80)]],
    carenciaDias: ['', [Validators.pattern(/^\d{1,4}$/)]],
    reingresoHoras: ['', [Validators.pattern(/^\d{1,4}$/)]],
    epp: [''],
    fechaInicio: [hoy(), [Validators.required]],
    fechaFin: [''],
  }, { validators: finDespuesDeInicio });

  private readonly mensajes: Record<Campo, Record<string, string>> = {
    enfermedadId: { required: 'Seleccione la enfermedad a tratar.' },
    objetivo: { required: 'Describa el objetivo.', minlength: 'El objetivo debe tener al menos 5 caracteres.' },
    acciones: { required: 'Describa las acciones.', minlength: 'Las acciones deben tener al menos 5 caracteres.' },
    tipoControl: {},
    producto: { required: 'Indique el nombre comercial del producto.', maxlength: 'Máximo 120 caracteres.' },
    ingredienteActivo: { required: 'Indique el ingrediente activo.', maxlength: 'Máximo 120 caracteres.' },
    registroAgrocalidad: { required: 'Indique el número de registro en Agrocalidad.', maxlength: 'Máximo 40 caracteres.' },
    dosis: { required: 'Indique la dosis tal como dice la etiqueta.', maxlength: 'Máximo 80 caracteres.' },
    carenciaDias: { required: 'Indique el periodo de carencia que dice la etiqueta.', pattern: 'Escriba un número entero de días.' },
    reingresoHoras: { pattern: 'Escriba un número entero de horas.' },
    epp: {},
    fechaInicio: { required: 'Ingrese la fecha de inicio.' },
    fechaFin: {},
  };

  readonly nombreTipoControl = NOMBRE_TIPO_CONTROL;
  readonly tiposControl: TipoControl[] = ['cultural', 'biologico', 'quimico', 'mixto'];

  /** Tipo de control elegido, como signal para mostrar u ocultar los datos del producto. */
  readonly tipoControl = toSignal(this.formulario.controls.tipoControl.valueChanges, { initialValue: 'cultural' as TipoControl });
  readonly conPlaguicida = computed(() => this.tipoControl() === 'quimico' || this.tipoControl() === 'mixto');
  readonly conProducto = computed(() => this.tipoControl() !== 'cultural');

  constructor() {
    // Con plaguicida, los datos de la etiqueta pasan a ser obligatorios.
    this.formulario.controls.tipoControl.valueChanges.subscribe((tipo) => {
      const obligatorio = tipo === 'quimico' || tipo === 'mixto';
      for (const campo of CAMPOS_PLAGUICIDA) {
        const control = this.formulario.controls[campo];
        if (obligatorio) control.addValidators(Validators.required);
        else control.removeValidators(Validators.required);
        control.updateValueAndValidity();
      }
    });

    if (this.elegirEnfermedad) {
      const control = this.formulario.controls.enfermedadId;
      control.addValidators(Validators.required);
      control.updateValueAndValidity();
      this.catalogo.listarEnfermedades().subscribe({ next: (lista) => this.enfermedades.set(lista) });
    }
    this.cargar();
  }

  errorDe(campo: Campo): string | null {
    // El error de fechas es del formulario completo; se muestra en "fecha de fin".
    if (campo === 'fechaFin' && this.formulario.errors?.['finAntesDeInicio'] && this.formulario.controls.fechaFin.touched) {
      return 'La fecha de fin no puede ser anterior a la de inicio.';
    }
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});

    const v = this.formulario.getRawValue();
    const datos: TratamientoDatos = {
      objetivo: v.objetivo.trim(),
      acciones: v.acciones.trim(),
      tipoControl: v.tipoControl,
      // Si es cultural no se envían datos de producto.
      producto: v.tipoControl === 'cultural' ? null : v.producto.trim() || null,
      ingredienteActivo: v.tipoControl === 'cultural' ? null : v.ingredienteActivo.trim() || null,
      registroAgrocalidad: v.tipoControl === 'cultural' ? null : v.registroAgrocalidad.trim() || null,
      dosis: v.tipoControl === 'cultural' ? null : v.dosis.trim() || null,
      carenciaDias: v.tipoControl === 'cultural' || v.carenciaDias === '' ? null : Number(v.carenciaDias),
      reingresoHoras: v.tipoControl === 'cultural' || v.reingresoHoras === '' ? null : Number(v.reingresoHoras),
      epp: v.tipoControl === 'cultural' ? null : v.epp.trim() || null,
      fechaInicio: v.fechaInicio,
      fechaFin: v.fechaFin || null,
    };

    let peticion: Observable<TratamientoCompleto>;
    if (this.id !== null) {
      peticion = this.tratamientos.actualizar(this.id, datos);
    } else if (this.diagnosticoId !== null) {
      peticion = this.tratamientos.crearDesdeDiagnostico(this.diagnosticoId, datos);
    } else {
      peticion = this.tratamientos.crearEnParcela(this.parcelaId!, { ...datos, enfermedadId: v.enfermedadId! });
    }

    peticion.subscribe({
      next: (tratamiento) => {
        this.avisos.exito(this.esEdicion ? 'Tratamiento actualizado.' : 'Tratamiento creado.');
        this.router.navigate(['/tratamientos', tratamiento.id]);
      },
      error: (error) => {
        const detalle = leerError(error);
        this.errorGeneral.set(detalle.mensaje);
        this.erroresServidor.set(detalle.campos);
        this.formulario.markAsPristine();
        this.guardando.set(false);
      },
    });
  }

  /** Enlace de "Cancelar": vuelve a donde estaba el usuario. */
  volver(): unknown[] {
    if (this.id !== null) return ['/tratamientos', this.id];
    if (this.diagnosticoId !== null) return ['/diagnosticos', this.diagnosticoId];
    const c = this.contexto();
    return c ? ['/fincas', c.fincaId, 'parcelas', c.parcelaId] : ['/tratamientos'];
  }

  private cargar(): void {
    const terminar = () => this.cargando.set(false);
    const fallar = (error: unknown) => {
      this.errorCarga.set(leerError(error).mensaje);
      terminar();
    };

    if (this.id !== null) {
      // Editar: se rellena el formulario con el plan actual.
      this.tratamientos.obtener(this.id).subscribe({
        next: (t) => {
          if (t.estado !== 'activo') {
            this.errorCarga.set('Este tratamiento ya no está en curso: no se puede editar.');
          }
          this.contexto.set({ fincaId: t.fincaId, finca: t.finca, parcelaId: t.parcelaId, parcela: t.parcela, enfermedad: t.enfermedad });
          this.formulario.patchValue({
            objetivo: t.objetivo, acciones: t.acciones,
            tipoControl: t.tipoControl, producto: t.producto ?? '', ingredienteActivo: t.ingredienteActivo ?? '',
            registroAgrocalidad: t.registroAgrocalidad ?? '', dosis: t.dosis ?? '',
            carenciaDias: t.carenciaDias === null ? '' : String(t.carenciaDias),
            reingresoHoras: t.reingresoHoras === null ? '' : String(t.reingresoHoras), epp: t.epp ?? '',
            fechaInicio: t.fechaInicio, fechaFin: t.fechaFin ?? '',
          });
          terminar();
        },
        error: fallar,
      });
    } else if (this.diagnosticoId !== null) {
      // Desde un diagnóstico: se proponen textos a partir de sus recomendaciones.
      this.diagnosticos.obtener(this.diagnosticoId).subscribe({
        next: (d) => {
          if (d.estado === 'pendiente') {
            this.errorCarga.set('Primero revise el diagnóstico (confírmelo o corríjalo) antes de crear un tratamiento.');
          }
          const enfermedad = d.enfermedadConfirmada ?? d.enfermedad;
          this.contexto.set({ fincaId: d.fincaId, finca: d.finca, parcelaId: d.parcelaId, parcela: d.parcela, enfermedad });
          const acciones = d.recomendaciones
            .filter((r) => r.tipo === 'cultural' || r.tipo === 'control')
            .map((r) => `- ${r.descripcion}`)
            .join('\n');
          this.formulario.patchValue({
            objetivo: `Reducir la incidencia de ${enfermedad} en la parcela ${d.parcela}.`,
            acciones,
          });
          terminar();
        },
        error: fallar,
      });
    } else if (this.parcelaId !== null) {
      this.fincas.obtenerParcela(this.parcelaId).subscribe({
        next: (p) => {
          this.contexto.set({ fincaId: p.fincaId, finca: p.finca, parcelaId: p.id, parcela: p.codigo, enfermedad: null });
          terminar();
        },
        error: fallar,
      });
    } else {
      this.errorCarga.set('Abra este formulario desde un diagnóstico o desde una parcela.');
      terminar();
    }
  }
}
