// =====================================================================
// Selector de finca y parcela (dos listas encadenadas).
// Se usa en "Diagnosticar" y en "Generar informe".
//
//   <app-selector-parcela [parcelaInicial]="id" [deshabilitado]="enviando()"
//                         (parcelaCambiada)="parcelaId.set($event)" />
//
// Solo muestra fincas y parcelas activas. Si hay una sola opción, la elige sola.
// =====================================================================
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FincaService } from '../../core/servicios/finca.service';
import { Finca, Parcela } from '../../core/modelos';
import { leerError } from '../../core/errores';

@Component({
  selector: 'app-selector-parcela',
  imports: [RouterLink],
  templateUrl: './selector-parcela.html',
})
export class SelectorParcela implements OnInit {
  private readonly fincaServicio = inject(FincaService);

  /** Parcela que ya viene elegida (por ejemplo desde ?parcela=ID). */
  readonly parcelaInicial = input<number | null>(null);
  readonly deshabilitado = input(false);
  /** Avisa al componente padre cada vez que cambia la parcela (null = ninguna). */
  readonly parcelaCambiada = output<number | null>();

  readonly fincas = signal<Finca[]>([]);
  readonly parcelas = signal<Parcela[]>([]);
  readonly fincaId = signal<number | null>(null);
  readonly parcelaId = signal<number | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    // Los input() ya tienen valor en ngOnInit (en el constructor todavía no).
    this.fincaServicio.listar().subscribe({
      next: (fincas) => {
        this.fincas.set(fincas.filter((f) => f.activo));
        const inicial = this.parcelaInicial();
        if (inicial !== null) {
          this.preseleccionar(inicial);
        } else {
          if (this.fincas().length === 1) this.elegirFincaPorId(this.fincas()[0].id);
          this.cargando.set(false);
        }
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  elegirFinca(evento: Event): void {
    this.elegirFincaPorId(Number((evento.target as HTMLSelectElement).value) || null);
  }

  elegirParcela(evento: Event): void {
    this.fijarParcela(Number((evento.target as HTMLSelectElement).value) || null);
  }

  private elegirFincaPorId(id: number | null, parcelaAElegir: number | null = null): void {
    this.fincaId.set(id);
    this.parcelas.set([]);
    this.fijarParcela(null);
    if (id === null) return;
    this.fincaServicio.listarParcelas(id).subscribe({
      next: (parcelas) => {
        const activas = parcelas.filter((p) => p.activo);
        this.parcelas.set(activas);
        if (parcelaAElegir !== null && activas.some((p) => p.id === parcelaAElegir)) this.fijarParcela(parcelaAElegir);
        else if (activas.length === 1) this.fijarParcela(activas[0].id);
      },
      error: (error) => this.error.set(leerError(error).mensaje),
    });
  }

  /** Llegó una parcela elegida: se busca su finca y se dejan las dos marcadas. */
  private preseleccionar(parcelaId: number): void {
    this.fincaServicio.obtenerParcela(parcelaId).subscribe({
      next: (parcela) => {
        this.elegirFincaPorId(parcela.fincaId, parcela.id);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false), // si falla, el usuario la elige a mano
    });
  }

  private fijarParcela(id: number | null): void {
    this.parcelaId.set(id);
    this.parcelaCambiada.emit(id);
  }
}
