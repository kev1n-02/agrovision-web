// =====================================================================
// Formulario de parcela: registrar y editar con el mismo componente.
//   /fincas/:fincaId/parcelas/nueva        → registrar
//   /fincas/:fincaId/parcelas/:id/editar   → editar (y activar o desactivar)
// Se carga también la finca, para mostrar su nombre y revisar permisos.
// =====================================================================
import { Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { AuthService } from '../../../core/servicios/auth.service';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { FincaService } from '../../../core/servicios/finca.service';
import { Finca, Parcela, ParcelaDatos } from '../../../core/modelos';
import { puedeEditarFinca } from '../../../core/permisos';
import { VARIEDADES } from '../../../core/catalogos-fijos';
import { hoy, numero } from '../../../core/formato';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';

type Campo = 'codigo' | 'variedad' | 'superficie' | 'numeroArboles' | 'fechaPlantacion';

/** Validador propio: la fecha de plantación no puede ser posterior a hoy. */
function noFutura(control: AbstractControl): ValidationErrors | null {
  const valor = control.value as string;
  // Las fechas 'AAAA-MM-DD' se pueden comparar como texto.
  return valor && valor > hoy() ? { futura: true } : null;
}

@Component({
  selector: 'app-parcela-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './parcela-formulario.html',
})
export class ParcelaFormulario {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly fincaServicio = inject(FincaService);
  private readonly router = inject(Router);
  private readonly parametros = inject(ActivatedRoute).snapshot.paramMap;

  readonly fincaId = Number(this.parametros.get('fincaId'));
  /** id de la parcela a editar; null cuando se registra una nueva. */
  private readonly id = Number(this.parametros.get('id')) || null;
  readonly esEdicion = this.id !== null;

  readonly variedades = VARIEDADES;
  readonly hoy = hoy();

  readonly finca = signal<Finca | null>(null);
  readonly parcela = signal<Parcela | null>(null);
  readonly cargando = signal(true);
  readonly errorCarga = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});
  readonly confirmandoEstado = signal(false);
  readonly cambiandoEstado = signal(false);

  readonly formulario = this.fb.group({
    codigo: ['', [Validators.required, Validators.maxLength(20)]],
    variedad: ['', [Validators.required, Validators.maxLength(80)]],
    superficie: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    numeroArboles: this.fb.control<number | null>(null, [Validators.min(1), Validators.pattern(/^\d+$/)]),
    fechaPlantacion: ['', [noFutura]],
  });

  private readonly mensajes: Record<Campo, Record<string, string>> = {
    codigo: { required: 'Ingrese el código de la parcela.', maxlength: 'El código puede tener máximo 20 caracteres.' },
    variedad: { required: 'Ingrese la variedad de manzano.', maxlength: 'La variedad puede tener máximo 80 caracteres.' },
    superficie: { required: 'Ingrese la superficie en m².', min: 'La superficie debe ser mayor a 0.' },
    numeroArboles: { min: 'Debe ser al menos 1 árbol.', pattern: 'Ingrese un número entero, sin decimales.' },
    fechaPlantacion: { futura: 'La fecha de plantación no puede ser futura.' },
  };

  constructor() {
    this.cargar();
  }

  errorDe(campo: Campo): string | null {
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  /** Texto de ayuda: la superficie escrita, convertida a hectáreas. */
  hectareas(): string | null {
    const metros = this.formulario.controls.superficie.value;
    return metros && metros > 0 ? `Equivale a ${numero(metros / 10000, 2)} ha.` : null;
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});

    const valores = this.formulario.getRawValue();
    const datos: ParcelaDatos = {
      codigo: valores.codigo.trim().toUpperCase(), // 'p-01' → 'P-01'
      variedad: valores.variedad.trim(),
      superficie: valores.superficie!,            // el validador required asegura que no es null
      numeroArboles: valores.numeroArboles,
      fechaPlantacion: valores.fechaPlantacion || null,
    };

    const peticion = this.id !== null
      ? this.fincaServicio.actualizarParcela(this.id, datos)
      : this.fincaServicio.crearParcela(this.fincaId, datos);

    peticion.subscribe({
      next: (parcela) => {
        this.avisos.exito(this.esEdicion ? `Parcela ${parcela.codigo} actualizada.` : `Parcela ${parcela.codigo} registrada.`);
        this.router.navigate(['/fincas', this.fincaId]);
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

  cambiarEstado(activo: boolean): void {
    if (this.id === null) return;
    this.cambiandoEstado.set(true);
    this.fincaServicio.cambiarEstadoParcela(this.id, activo).subscribe({
      next: (parcela) => {
        this.avisos.exito(activo ? `Parcela ${parcela.codigo} activada.` : `Parcela ${parcela.codigo} desactivada.`);
        this.router.navigate(['/fincas', this.fincaId]);
      },
      error: (error) => {
        this.avisos.error(leerError(error).mensaje);
        this.cambiandoEstado.set(false);
        this.confirmandoEstado.set(false);
      },
    });
  }

  /** Carga la finca y, si se está editando, también la parcela (al mismo tiempo). */
  private cargar(): void {
    forkJoin({
      finca: this.fincaServicio.obtener(this.fincaId),
      parcela: this.id !== null ? this.fincaServicio.obtenerParcela(this.id) : of(null),
    }).subscribe({
      next: ({ finca, parcela }) => {
        this.finca.set(finca);
        this.errorCarga.set(this.revisar(finca, parcela));
        if (parcela) {
          this.parcela.set(parcela);
          this.formulario.patchValue({
            codigo: parcela.codigo,
            variedad: parcela.variedad,
            superficie: parcela.superficie,
            numeroArboles: parcela.numeroArboles,
            fechaPlantacion: parcela.fechaPlantacion ?? '',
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

  /** Devuelve el motivo por el que no se puede usar el formulario, o null si todo está bien. */
  private revisar(finca: Finca, parcela: Parcela | null): string | null {
    if (!puedeEditarFinca(this.auth.usuario(), finca)) return 'No tiene permiso para modificar las parcelas de esta finca.';
    if (parcela && parcela.fincaId !== finca.id) return 'La parcela no pertenece a esta finca.';
    if (!parcela && !finca.activo) return 'No se pueden agregar parcelas a una finca desactivada.';
    return null;
  }
}
