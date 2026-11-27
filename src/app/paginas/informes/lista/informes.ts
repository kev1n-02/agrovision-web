// =====================================================================
// Lista de informes.
// El técnico y el administrador ven borradores y emitidos; el productor
// solo los emitidos de sus fincas (la API ya lo filtra).
// =====================================================================
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/servicios/auth.service';
import { InformeService } from '../../../core/servicios/informe.service';
import { Informe } from '../../../core/modelos';
import { NOMBRE_ESTADO_INFORME } from '../../../core/enfermedades';
import { enPorcentaje, fecha } from '../../../core/formato';
import { leerError } from '../../../core/errores';

@Component({
  selector: 'app-informes',
  imports: [RouterLink],
  templateUrl: './informes.html',
})
export class Informes {
  private readonly servicio = inject(InformeService);
  private readonly router = inject(Router);

  readonly esTecnico = inject(AuthService).tieneRol('ADMINISTRADOR', 'TECNICO');
  readonly estado = signal<'borrador' | 'emitido' | ''>('');
  readonly lista = signal<Informe[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly nombreEstado = NOMBRE_ESTADO_INFORME;
  readonly fecha = fecha;
  readonly enPorcentaje = enPorcentaje;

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
    this.estado.set((evento.target as HTMLSelectElement).value as 'borrador' | 'emitido' | '');
    this.cargar();
  }

  abrir(id: number): void {
    this.router.navigate(['/informes', id]);
  }
}
