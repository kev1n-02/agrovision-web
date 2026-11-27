// =====================================================================
// Generar un informe: elegir la parcela y el periodo.
// La API reúne los diagnósticos, el clima y los tratamientos del periodo
// y guarda un BORRADOR que el técnico revisa antes de emitirlo.
// Ruta: /informes/nuevo   (opcional ?parcela=ID)
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { InformeService } from '../../../core/servicios/informe.service';
import { haceDias, hoy } from '../../../core/formato';
import { leerError } from '../../../core/errores';
import { SelectorParcela } from '../../../compartido/selector-parcela/selector-parcela';

@Component({
  selector: 'app-informe-nuevo',
  imports: [RouterLink, SelectorParcela],
  templateUrl: './informe-nuevo.html',
})
export class InformeNuevo {
  private readonly servicio = inject(InformeService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  readonly parcelaInicial = Number(inject(ActivatedRoute).snapshot.queryParamMap.get('parcela')) || null;
  readonly parcelaId = signal<number | null>(null);
  readonly desde = signal(haceDias(29)); // últimos 30 días, incluido hoy
  readonly hasta = signal(hoy());
  readonly hoy = hoy();
  readonly generando = signal(false);
  readonly error = signal<string | null>(null);

  /** Mensaje si el periodo no es válido (mismas reglas que la API). */
  readonly errorPeriodo = computed(() => {
    const desde = this.desde();
    const hasta = this.hasta();
    if (!desde || !hasta) return 'Indique las dos fechas del periodo.';
    if (desde > hasta) return 'La fecha de inicio debe ser anterior o igual a la de fin.';
    const dias = (Date.parse(hasta) - Date.parse(desde)) / 86400000;
    if (dias > 366) return 'El periodo máximo es de un año (366 días).';
    return null;
  });

  readonly listo = computed(() => this.parcelaId() !== null && this.errorPeriodo() === null && !this.generando());

  cambiarDesde(evento: Event): void {
    this.desde.set((evento.target as HTMLInputElement).value);
  }

  cambiarHasta(evento: Event): void {
    this.hasta.set((evento.target as HTMLInputElement).value);
  }

  generar(): void {
    const parcelaId = this.parcelaId();
    if (parcelaId === null || this.errorPeriodo()) return;
    this.generando.set(true);
    this.error.set(null);
    this.servicio.generar(parcelaId, this.desde(), this.hasta()).subscribe({
      next: (informe) => {
        this.avisos.exito('Informe generado como borrador.');
        this.router.navigate(['/informes', informe.id]);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.generando.set(false);
      },
    });
  }
}
