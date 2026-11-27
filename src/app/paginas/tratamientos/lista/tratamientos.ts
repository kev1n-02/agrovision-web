// =====================================================================
// Lista de tratamientos con filtro de estado.
// El productor ve los de sus fincas; técnico y administrador, todos.
// Los tratamientos se crean desde un diagnóstico revisado o desde una parcela.
// =====================================================================
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TratamientoService } from '../../../core/servicios/tratamiento.service';
import { EstadoTratamiento, Tratamiento } from '../../../core/modelos';
import { NOMBRE_ESTADO_TRATAMIENTO, colorEnfermedad } from '../../../core/enfermedades';
import { fecha } from '../../../core/formato';
import { leerError } from '../../../core/errores';

@Component({
  selector: 'app-tratamientos',
  imports: [RouterLink],
  templateUrl: './tratamientos.html',
})
export class Tratamientos {
  private readonly servicio = inject(TratamientoService);
  private readonly router = inject(Router);

  readonly estados: { valor: EstadoTratamiento | ''; texto: string }[] = [
    { valor: '', texto: 'Todos' },
    { valor: 'activo', texto: 'En curso' },
    { valor: 'cerrado', texto: 'Cerrados' },
    { valor: 'cancelado', texto: 'Cancelados' },
  ];

  readonly estado = signal<EstadoTratamiento | ''>('activo');
  readonly lista = signal<Tratamiento[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly nombreEstado = NOMBRE_ESTADO_TRATAMIENTO;
  readonly colorEnfermedad = colorEnfermedad;
  readonly fecha = fecha;

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.listar(this.estado()).subscribe({
      next: (lista) => {
        this.lista.set(lista);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  cambiarEstado(evento: Event): void {
    this.estado.set((evento.target as HTMLSelectElement).value as EstadoTratamiento | '');
    this.cargar();
  }

  abrir(id: number): void {
    this.router.navigate(['/tratamientos', id]);
  }
}
