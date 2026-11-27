// =====================================================================
// Gráfico de dona (anillo): cuánto aporta cada parte al total.
// En el centro va el total; a la derecha, la leyenda con el número y el
// porcentaje de cada parte (así el color nunca es la única pista).
// Entre los pedazos queda una separación del color del fondo.
//
// Uso:
//   <app-grafico-dona titulo="Diagnósticos por enfermedad" textoCentro="diagnósticos"
//                     [partes]="[{ etiqueta: 'Sarna', valor: 5, color: '#2a78d6' }]" />
// =====================================================================
import { Component, computed, input } from '@angular/core';

export interface ParteDona { etiqueta: string; valor: number; color: string }

const RADIO = 58;          // radio del anillo
const GROSOR = 22;         // ancho del anillo
const SEPARACION = 0.025;  // separación entre pedazos (en radianes)

@Component({
  selector: 'app-grafico-dona',
  template: `
    <figure class="dona" [attr.aria-label]="titulo()">
      <svg viewBox="0 0 160 160" class="dona-svg" role="img" [attr.aria-label]="resumen()">
        @if (total() === 0) {
          <circle cx="80" cy="80" [attr.r]="radio" fill="none" stroke="#eef1f4" [attr.stroke-width]="grosor" />
        }
        @for (p of arcos(); track p.etiqueta) {
          <path [attr.d]="p.camino" [attr.stroke]="p.color" [attr.stroke-width]="grosor" fill="none">
            <title>{{ p.etiqueta }}: {{ p.valor }} ({{ p.porcentaje }} %)</title>
          </path>
        }
        <text x="80" y="78" text-anchor="middle" class="dona-total">{{ total() }}</text>
        <text x="80" y="97" text-anchor="middle" class="dona-texto">{{ textoCentro() }}</text>
      </svg>
      <ul class="dona-leyenda">
        @for (p of arcos(); track p.etiqueta) {
          <li>
            <span class="leyenda-cuadro" [style.background]="p.color" aria-hidden="true"></span>
            <span class="dona-etiqueta">{{ p.etiqueta }}</span>
            <strong>{{ p.valor }}</strong>
            <span class="dona-porcentaje">{{ p.porcentaje }} %</span>
          </li>
        }
      </ul>
    </figure>
  `,
})
export class GraficoDona {
  readonly titulo = input.required<string>();
  readonly partes = input.required<ParteDona[]>();
  readonly textoCentro = input('total');

  readonly radio = RADIO;
  readonly grosor = GROSOR;

  readonly total = computed(() => this.partes().reduce((t, p) => t + p.valor, 0));

  /** Calcula el camino de cada pedazo del anillo (empieza arriba, va en sentido del reloj). */
  readonly arcos = computed(() => {
    const total = this.total();
    let angulo = -Math.PI / 2;
    return this.partes().filter((p) => p.valor > 0).map((p, _i, lista) => {
      const tramo = (p.valor / total) * 2 * Math.PI;
      const espacio = lista.length > 1 ? SEPARACION : 0;
      const inicio = angulo + espacio / 2;
      const fin = angulo + tramo - espacio / 2;
      angulo += tramo;
      const punto = (a: number) => `${(80 + RADIO * Math.cos(a)).toFixed(2)},${(80 + RADIO * Math.sin(a)).toFixed(2)}`;
      // Un solo pedazo que ocupa todo: dos medios arcos (un arco SVG no puede cerrar el círculo)
      const camino = lista.length === 1
        ? `M${punto(-Math.PI / 2)}A${RADIO},${RADIO} 0 1 1 ${punto(Math.PI / 2)}A${RADIO},${RADIO} 0 1 1 ${punto(-Math.PI / 2)}`
        : `M${punto(inicio)}A${RADIO},${RADIO} 0 ${fin - inicio > Math.PI ? 1 : 0} 1 ${punto(fin)}`;
      return { ...p, camino, porcentaje: Math.round((p.valor / total) * 100) };
    });
  });

  readonly resumen = computed(() =>
    `${this.titulo()}: ${this.arcos().map((p) => `${p.etiqueta} ${p.valor} (${p.porcentaje} %)`).join(', ')}.`);
}
