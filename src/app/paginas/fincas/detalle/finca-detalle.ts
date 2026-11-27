// =====================================================================
// Detalle de una finca: sus datos y la lista de sus parcelas.
// Ruta: /fincas/:id
// Los botones de editar y agregar parcela solo aparecen si el usuario
// puede modificar la finca (administrador o productor dueño).
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../../core/servicios/auth.service';
import { FincaService } from '../../../core/servicios/finca.service';
import { Finca, Parcela } from '../../../core/modelos';
import { puedeEditarFinca } from '../../../core/permisos';
import { fecha, numero, superficie } from '../../../core/formato';
import { leerError } from '../../../core/errores';

@Component({
  selector: 'app-finca-detalle',
  imports: [RouterLink],
  templateUrl: './finca-detalle.html',
  styleUrl: './finca-detalle.css',
})
export class FincaDetalle {
  private readonly auth = inject(AuthService);
  private readonly fincaServicio = inject(FincaService);
  private readonly fincaId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  readonly finca = signal<Finca | null>(null);
  readonly parcelas = signal<Parcela[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly fecha = fecha;
  readonly numero = numero;
  readonly superficie = superficie;

  readonly puedeEditar = computed(() => {
    const finca = this.finca();
    return finca !== null && puedeEditarFinca(this.auth.usuario(), finca);
  });

  /** Superficie total de las parcelas activas, en m². */
  readonly superficieTotal = computed(() =>
    this.parcelas().filter((p) => p.activo).reduce((suma, p) => suma + p.superficie, 0));

  readonly parcelasActivas = computed(() => this.parcelas().filter((p) => p.activo).length);

  constructor() {
    this.cargar();
  }

  /** Pide la finca y sus parcelas al mismo tiempo (forkJoin espera a las dos). */
  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    forkJoin({
      finca: this.fincaServicio.obtener(this.fincaId),
      parcelas: this.fincaServicio.listarParcelas(this.fincaId),
    }).subscribe({
      next: ({ finca, parcelas }) => {
        this.finca.set(finca);
        // Primero las activas, luego las inactivas; dentro de cada grupo, por código.
        this.parcelas.set([...parcelas].sort((a, b) => Number(b.activo) - Number(a.activo) || a.codigo.localeCompare(b.codigo)));
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }
}
