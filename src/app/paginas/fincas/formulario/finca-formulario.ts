// =====================================================================
// Formulario de finca: el mismo componente sirve para registrar y editar.
//   /fincas/nueva        → registrar
//   /fincas/:id/editar   → editar (y activar o desactivar)
// El administrador, al registrar, elige el productor dueño de la finca.
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/servicios/auth.service';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { FincaService } from '../../../core/servicios/finca.service';
import { Finca, FincaDatos, Usuario } from '../../../core/modelos';
import { puedeEditarFinca } from '../../../core/permisos';
import { PROVINCIAS } from '../../../core/catalogos-fijos';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';

type Campo = 'propietarioId' | 'nombre' | 'provincia' | 'canton' | 'direccion' | 'altitud';

@Component({
  selector: 'app-finca-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './finca-formulario.html',
})
export class FincaFormulario {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly fincaServicio = inject(FincaService);
  private readonly router = inject(Router);

  /** id de la finca a editar; null cuando se está registrando una nueva. */
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || null;
  readonly esEdicion = this.id !== null;
  /** Solo el administrador elige el dueño, y solo al registrar. */
  readonly pedirPropietario = this.auth.tieneRol('ADMINISTRADOR') && !this.esEdicion;

  readonly finca = signal<Finca | null>(null);
  readonly productores = signal<Usuario[]>([]);
  readonly cargando = signal(this.esEdicion || this.pedirPropietario);
  readonly errorCarga = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});
  readonly confirmandoEstado = signal(false);
  readonly cambiandoEstado = signal(false);

  /** Si una finca antigua tiene una provincia escrita distinto, se agrega a la lista para no perderla. */
  readonly provincias = computed(() => {
    const actual = this.finca()?.provincia;
    return actual && !PROVINCIAS.includes(actual) ? [actual, ...PROVINCIAS] : PROVINCIAS;
  });

  readonly formulario = this.fb.group({
    propietarioId: this.fb.control<number | null>(null),
    nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    provincia: ['', [Validators.required]],
    canton: ['', [Validators.required, Validators.maxLength(60)]],
    direccion: [''],
    altitud: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(6000), Validators.pattern(/^\d+$/)]),
  });

  /** Mismo texto que usa la API, para que el usuario vea mensajes coherentes. */
  private readonly mensajes: Record<Campo, Record<string, string>> = {
    propietarioId: { required: 'Seleccione el productor dueño de la finca.' },
    nombre: {
      required: 'Ingrese el nombre de la finca.',
      minlength: 'El nombre debe tener al menos 3 caracteres.',
      maxlength: 'El nombre puede tener máximo 120 caracteres.',
    },
    provincia: { required: 'Seleccione la provincia.' },
    canton: { required: 'Ingrese el cantón.', maxlength: 'El cantón puede tener máximo 60 caracteres.' },
    direccion: {},
    altitud: {
      min: 'La altitud no puede ser negativa.',
      max: 'La altitud máxima es 6000 metros.',
      pattern: 'Ingrese un número entero, sin decimales.',
    },
  };

  constructor() {
    if (this.esEdicion) this.cargarFinca();
    if (this.pedirPropietario) this.cargarProductores();
  }

  errorDe(campo: Campo): string | null {
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched(); // muestra los mensajes de todos los campos
      return;
    }
    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});

    const valores = this.formulario.getRawValue();
    const datos: FincaDatos = {
      nombre: valores.nombre.trim(),
      provincia: valores.provincia,
      canton: valores.canton.trim(),
      direccion: valores.direccion.trim() || null,
      altitud: valores.altitud,
    };
    if (this.pedirPropietario && valores.propietarioId !== null) {
      datos.propietarioId = valores.propietarioId;
    }

    const peticion = this.id !== null
      ? this.fincaServicio.actualizar(this.id, datos)
      : this.fincaServicio.crear(datos);

    peticion.subscribe({
      next: (finca) => {
        this.avisos.exito(this.esEdicion ? 'Finca actualizada.' : 'Finca registrada.');
        this.router.navigate(['/fincas', finca.id]);
      },
      error: (error) => {
        const detalle = leerError(error);
        this.errorGeneral.set(detalle.mensaje);
        this.erroresServidor.set(detalle.campos);
        this.formulario.markAsPristine(); // así se ven los errores de la API hasta que el usuario corrija
        this.guardando.set(false);
      },
    });
  }

  /** Activar o desactivar (borrado lógico). Desactivar pide confirmación antes. */
  cambiarEstado(activo: boolean): void {
    if (this.id === null) return;
    this.cambiandoEstado.set(true);
    this.fincaServicio.cambiarEstado(this.id, activo).subscribe({
      next: () => {
        this.avisos.exito(activo ? 'Finca activada.' : 'Finca desactivada.');
        this.router.navigate(['/fincas', this.id]);
      },
      error: (error) => {
        this.avisos.error(leerError(error).mensaje);
        this.cambiandoEstado.set(false);
        this.confirmandoEstado.set(false);
      },
    });
  }

  private cargarFinca(): void {
    this.fincaServicio.obtener(this.id!).subscribe({
      next: (finca) => {
        if (!puedeEditarFinca(this.auth.usuario(), finca)) {
          this.errorCarga.set('No tiene permiso para editar esta finca.');
        } else {
          this.finca.set(finca);
          this.formulario.patchValue({
            nombre: finca.nombre,
            provincia: finca.provincia,
            canton: finca.canton,
            direccion: finca.direccion ?? '',
            altitud: finca.altitud,
          });
        }
        this.cargando.set(false);
      },
      error: (error) => {
        this.errorCarga.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  private cargarProductores(): void {
    const control = this.formulario.controls.propietarioId;
    control.addValidators(Validators.required);
    control.updateValueAndValidity();

    this.fincaServicio.listarProductores().subscribe({
      next: (productores) => {
        this.productores.set(productores);
        this.cargando.set(false);
      },
      error: (error) => {
        this.errorCarga.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }
}
