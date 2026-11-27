// =====================================================================
// Gráfico de barras horizontales (por ejemplo, probabilidad de cada
// enfermedad). Cada barra lleva su nombre a la izquierda y su valor a la
// derecha, así el color nunca es la única forma de reconocerla.
// Opcional: una marca vertical por barra (el umbral de esa enfermedad).
//
// Uso:
//   <app-grafico-barras titulo="Probabilidad por enfermedad" [barras]="lista"
//                       nombreMarca="Umbral de detección" />
// =====================================================================
import { Component, computed, input, signal } from '@angular/core';

export interface BarraGrafico {
  etiqueta: string;
  valor: number;
  color: string;
  marca?: number | null;   // posición de la marca (mismo rango que el valor)
  insignia?: string;       // texto corto junto a la etiqueta, ej. 'Detectada'
  nota?: string;           // texto extra para el cuadro al pasar el mouse
}

@Component({
  selector: 'app-grafico-barras',
  template: `
    <figure class="grafico" [attr.aria-label]="titulo()">
      @if (!verTabla()) {
        <ul class="barras">
          @for (b of filas(); track b.etiqueta) {
            <li class="barra-fila" tabindex="0"
                [attr.aria-label]="b.etiqueta + ': ' + formato()(b.valor) + (b.marca !== null ? ', ' + nombreMarca().toLowerCase() + ' ' + formato()(b.marca) : '')">
              <span class="barra-etiqueta">
                {{ b.etiqueta }}
                @if (b.insignia) { <span class="insignia insignia-confirmado ms-1">{{ b.insignia }}</span> }
              </span>
              <span class="barra-pista" aria-hidden="true">
                <span class="barra-relleno" [style.width.%]="b.ancho" [style.background]="b.color"></span>
                @if (b.marca !== null) {
                  <span class="barra-marca" [style.left.%]="b.posicionMarca"></span>
                }
              </span>
              <strong class="barra-valor">{{ formato()(b.valor) }}</strong>
              <!-- Cuadro que aparece al pasar el mouse o al enfocar con el teclado -->
              <span class="grafico-tooltip" role="tooltip">
                <strong>{{ b.etiqueta }}</strong>: {{ formato()(b.valor) }}
                @if (b.marca !== null) { <br>{{ nombreMarca() }}: {{ formato()(b.marca) }} }
                @if (b.nota) { <br>{{ b.nota }} }
              </span>
            </li>
          }
        </ul>
        @if (hayMarcas()) {
          <p class="grafico-leyenda"><span class="leyenda-marca" aria-hidden="true"></span>{{ nombreMarca() }}</p>
        }
      } @else {
        <table class="table table-sm grafico-tabla">
          <caption class="visually-hidden">{{ titulo() }}</caption>
          <thead><tr><th scope="col">Nombre</th><th scope="col" class="text-end">Valor</th>
            @if (hayMarcas()) { <th scope="col" class="text-end">{{ nombreMarca() }}</th> }</tr></thead>
          <tbody>
            @for (b of filas(); track b.etiqueta) {
              <tr><td>{{ b.etiqueta }}</td><td class="text-end">{{ formato()(b.valor) }}</td>
                @if (hayMarcas()) { <td class="text-end">{{ b.marca !== null ? formato()(b.marca) : '—' }}</td> }</tr>
            }
          </tbody>
        </table>
      }
      <button type="button" class="btn btn-link btn-sm p-0 grafico-cambiar" (click)="verTabla.set(!verTabla())">
        {{ verTabla() ? 'Ver gráfico' : 'Ver como tabla' }}
      </button>
    </figure>
  `,
})
export class GraficoBarras {
  readonly titulo = input.required<string>();
  readonly barras = input.required<BarraGrafico[]>();
  readonly maximo = input(1);   // valor que llena toda la barra
  readonly nombreMarca = input('Umbral');
  /** Cómo se escribe un valor. Por defecto, como porcentaje (0,42 → 42 %). */
  readonly formato = input<(v: number) => string>((v) => `${Math.round(v * 100)} %`);

  readonly verTabla = signal(false);

  /** Calcula el ancho de cada barra (mínimo 1 % para que se vea). */
  readonly filas = computed(() => this.barras().map((b) => ({
    ...b,
    marca: b.marca ?? null,
    ancho: Math.max(1, Math.min(100, (b.valor / this.maximo()) * 100)),
    posicionMarca: Math.min(100, ((b.marca ?? 0) / this.maximo()) * 100),
  })));

  readonly hayMarcas = computed(() => this.filas().some((b) => b.marca !== null));
}
