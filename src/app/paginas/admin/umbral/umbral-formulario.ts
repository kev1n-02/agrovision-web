// =====================================================================
// Ajustar el umbral de clima de una enfermedad (administrador y técnico).
// Un campo vacío significa "ese criterio no se exige".
// Ruta: /biblioteca/umbrales/:id
// =====================================================================
import { NOMBRE_BIBLIOTECA } from '../../../core/enfermedades';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { ClimaService } from '../../../core/servicios/clima.service';
import { Umbral } from '../../../core/modelos';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';

type Campo = 'tempMin' | 'tempMax' | 'humedadMin' | 'horasMin';

@Component({
  selector: 'app-umbral-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './umbral-formulario.html',
})
export class UmbralFormulario {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly avisos = inject(AvisosService);
  private readonly clima = inject(ClimaService);
  private readonly router = inject(Router);
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  readonly nombreBiblioteca = NOMBRE_BIBLIOTECA;
  readonly umbral = signal<Umbral | null>(null);
  readonly cargando = signal(true);
  readonly errorCarga = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});

  readonly formulario = this.fb.group({
    tempMin: this.fb.control<number | null>(null, [Validators.min(-20), Validators.max(60)]),
    tempMax: this.fb.control<number | null>(null, [Validators.min(-20), Validators.max(60)]),
    humedadMin: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(100)]),
    horasMin: this.fb.control<number | null>(null, [Validators.min(0.5), Validators.max(240)]),
    descripcion: [''],
    provisional: [true],
  });

  private readonly mensajes: Record<Campo, Record<string, string>> = {
    tempMin: { min: 'Entre -20 y 60 °C.', max: 'Entre -20 y 60 °C.' },
    tempMax: { min: 'Entre -20 y 60 °C.', max: 'Entre -20 y 60 °C.' },
    humedadMin: { min: 'Entre 0 y 100 %.', max: 'Entre 0 y 100 %.' },
    horasMin: { min: 'Entre 0,5 y 240 horas.', max: 'Entre 0,5 y 240 horas.' },
  };

  constructor() {
    // La API no tiene GET /umbrales/:id: se busca en la lista.
    this.clima.listarUmbrales().subscribe({
      next: (lista) => {
        const umbral = lista.find((u) => u.id === this.id) ?? null;
        if (!umbral) {
          this.errorCarga.set('El umbral no existe.');
        } else {
          this.umbral.set(umbral);
          this.formulario.patchValue({
            tempMin: umbral.tempMin, tempMax: umbral.tempMax, humedadMin: umbral.humedadMin,
            horasMin: umbral.horasMin, descripcion: umbral.descripcion, provisional: umbral.provisional,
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

  errorDe(campo: Campo): string | null {
    const v = this.formulario.getRawValue();
    if (campo === 'tempMax' && v.tempMin !== null && v.tempMax !== null && v.tempMax < v.tempMin) {
      return 'La máxima debe ser mayor o igual a la mínima.';
    }
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  guardar(): void {
    const v = this.formulario.getRawValue();
    if (this.formulario.invalid || (v.tempMin !== null && v.tempMax !== null && v.tempMax < v.tempMin)) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});
    this.clima.actualizarUmbral(this.id, {
      tempMin: v.tempMin, tempMax: v.tempMax, humedadMin: v.humedadMin, horasMin: v.horasMin,
      descripcion: v.descripcion.trim(), provisional: v.provisional,
    }).subscribe({
      next: () => {
        this.avisos.exito('Umbral actualizado.');
        this.router.navigate(['/biblioteca'], { queryParams: { pestana: 'umbrales' } });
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
