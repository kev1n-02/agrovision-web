// =====================================================================
// Lista de fincas.
//   - El productor ve solo sus fincas; administrador y técnico ven todas
//     (la API ya devuelve la lista filtrada según el rol).
//   - Búsqueda por nombre, cantón, provincia o propietario.
//   - Las fincas desactivadas se ocultan, salvo que se marque "Mostrar inactivas".
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/servicios/auth.service';
import { FincaService } from '../../../core/servicios/finca.service';
import { Finca } from '../../../core/modelos';
import { puedeCrearFincas } from '../../../core/permisos';
import { numero } from '../../../core/formato';
import { leerError } from '../../../core/errores';

@Component({
  selector: 'app-fincas',
  imports: [RouterLink],
  templateUrl: './fincas.html',
  styleUrl: './fincas.css',
})
export class Fincas {
  private readonly auth = inject(AuthService);
  private readonly fincaServicio = inject(FincaService);

  readonly fincas = signal<Finca[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly busqueda = signal('');
  readonly verInactivas = signal(false);

  readonly numero = numero;
  readonly puedeCrear = puedeCrearFincas(this.auth.usuario());
  /** El productor no necesita ver la columna "Propietario": todas son suyas. */
  readonly verPropietario = !this.auth.tieneRol('PRODUCTOR');

  /** Fincas que se muestran después de aplicar la búsqueda y el filtro de estado. */
  readonly visibles = computed(() => {
    const texto = this.normalizar(this.busqueda());
    return this.fincas().filter((f) => {
      if (!this.verInactivas() && !f.activo) return false;
      if (!texto) return true;
      return this.normalizar(`${f.nombre} ${f.canton} ${f.provincia} ${f.propietario}`).includes(texto);
    });
  });

  readonly totalInactivas = computed(() => this.fincas().filter((f) => !f.activo).length);

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.fincaServicio.listar().subscribe({
      next: (fincas) => {
        this.fincas.set(fincas);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  buscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  cambiarInactivas(evento: Event): void {
    this.verInactivas.set((evento.target as HTMLInputElement).checked);
  }

  /** Quita tildes y mayúsculas para que "pillaro" encuentre "Píllaro". */
  private normalizar(texto: string): string {
    return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
}
