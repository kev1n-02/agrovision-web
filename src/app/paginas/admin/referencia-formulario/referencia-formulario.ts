// =====================================================================
// Nueva referencia o editar una existente (administrador y técnico).
// Rutas: /biblioteca/referencias/nueva  y  /biblioteca/referencias/:id
//
// Mientras se escribe, se muestra cómo quedará la cita en formato APA 7
// (la misma regla que usa la API para armarla).
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { CatalogoService } from '../../../core/servicios/catalogo.service';
import { ReferenciaDatos, TipoReferencia } from '../../../core/modelos';
import { NOMBRE_BIBLIOTECA, NOMBRE_TIPO_REFERENCIA } from '../../../core/enfermedades';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';

type Campo = 'codigo' | 'tipo' | 'autores' | 'anio' | 'titulo' | 'publicacion' | 'doi' | 'url' | 'citaCorta';

const sinPunto = (v: string) => v.trim().replace(/\.+$/, '');

@Component({
  selector: 'app-referencia-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './referencia-formulario.html',
})
export class ReferenciaFormulario {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  private readonly catalogo = inject(CatalogoService);
  private readonly idTexto = inject(ActivatedRoute).snapshot.paramMap.get('id');
  readonly id = this.idTexto && this.idTexto !== 'nueva' ? Number(this.idTexto) : null;
  readonly esEdicion = this.id !== null;

  readonly nombreBiblioteca = NOMBRE_BIBLIOTECA;
  readonly nombreTipo = NOMBRE_TIPO_REFERENCIA;
  readonly tipos: TipoReferencia[] = ['articulo', 'libro', 'guia_extension', 'norma'];

  readonly cargando = signal(this.esEdicion);
  readonly guardando = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});

  readonly formulario = this.fb.group({
    codigo: ['', [Validators.required, Validators.pattern(/^[a-z0-9_]{3,40}$/)]],
    tipo: this.fb.control<TipoReferencia>('articulo'),
    autores: ['', [Validators.required, Validators.minLength(2)]],
    anio: [''],
    titulo: ['', [Validators.required, Validators.minLength(3)]],
    publicacion: ['', [Validators.required, Validators.minLength(3)]],
    doi: [''],
    url: ['', [Validators.pattern(/^https?:\/\/\S+$/i)]],
    citaCorta: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    revisadaPares: [false],
  });

  private readonly valores = toSignal(this.formulario.valueChanges, { initialValue: this.formulario.getRawValue() });

  /** Vista previa de la cita APA, igual a la que arma la API. */
  readonly vistaPrevia = computed(() => {
    const v = { ...this.formulario.getRawValue(), ...this.valores() };
    if (!v.autores || !v.titulo) return '';
    const doi = (v.doi ?? '').trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
    const enlace = doi ? `https://doi.org/${doi}` : (v.url ?? '').trim();
    return `${sinPunto(v.autores ?? '')}. (${(v.anio ?? '').trim() || 's. f.'}). ${sinPunto(v.titulo ?? '')}. ${sinPunto(v.publicacion ?? '')}. ${enlace}`;
  });

  readonly esArticulo = computed(() => (this.valores().tipo ?? this.formulario.controls.tipo.value) === 'articulo');

  private readonly mensajes: Record<Campo, Record<string, string>> = {
    codigo: { required: 'Ingrese un código corto.', pattern: 'De 3 a 40 letras minúsculas, números o guion bajo (ej.: thapa2020).' },
    tipo: {},
    autores: { required: 'Indique los autores o la institución.', minlength: 'Mínimo 2 caracteres.' },
    anio: {},
    titulo: { required: 'Indique el título.', minlength: 'Mínimo 3 caracteres.' },
    publicacion: { required: 'Indique la revista, editorial o institución.', minlength: 'Mínimo 3 caracteres.' },
    doi: {},
    url: { pattern: 'El enlace debe empezar con http:// o https://.' },
    citaCorta: { required: 'Indique cómo se cita en el texto.', minlength: 'Mínimo 3 caracteres.', maxlength: 'Máximo 80 caracteres.' },
  };

  constructor() {
    if (this.id !== null) {
      this.catalogo.obtenerReferencia(this.id).subscribe({
        next: (r) => {
          this.formulario.patchValue({
            codigo: r.codigo, tipo: r.tipo, autores: r.autores, anio: r.anio === null ? '' : String(r.anio),
            titulo: r.titulo, publicacion: r.publicacion, doi: r.doi ?? '', url: r.url ?? '',
            citaCorta: r.citaCorta, revisadaPares: r.revisadaPares,
          });
          this.cargando.set(false);
        },
        error: (error) => {
          this.errorGeneral.set(leerError(error).mensaje);
          this.cargando.set(false);
        },
      });
    }
  }

  errorDe(campo: Campo): string | null {
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const datos: ReferenciaDatos = {
      codigo: v.codigo.trim(),
      tipo: v.tipo,
      autores: v.autores.trim(),
      anio: v.anio.trim() === '' ? null : Number(v.anio),
      titulo: v.titulo.trim(),
      publicacion: v.publicacion.trim(),
      doi: v.doi.trim() || null,
      url: v.url.trim() || null,
      citaCorta: v.citaCorta.trim(),
      revisadaPares: v.tipo === 'articulo' && v.revisadaPares,
    };
    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});
    const peticion = this.id !== null ? this.catalogo.actualizarReferencia(this.id, datos) : this.catalogo.crearReferencia(datos);
    peticion.subscribe({
      next: () => {
        this.avisos.exito(this.esEdicion ? 'Referencia actualizada.' : 'Referencia registrada.');
        this.router.navigate(['/biblioteca'], { queryParams: { pestana: 'referencias' } });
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
}
