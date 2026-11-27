// =====================================================================
// Columnas apiladas en el tiempo (diagnósticos por día o por semana).
// Cada columna se divide por enfermedad; entre los pedazos queda una
// separación de 2 px del color del fondo (no se dibujan bordes).
// La leyenda siempre está presente; al pasar el mouse se ve el detalle.
//
// Uso:
//   <app-grafico-columnas titulo="Diagnósticos por día" [puntos]="panel.enElTiempo.puntos"
//                         [categorias]="categorias" unidad="dia" />
// =====================================================================
import { Component, computed, input, signal } from '@angular/core';
import { anchoReal } from './ancho-real';
import { aMilisegundos, diaMes, escalaLineal, marcasEje } from './escala';

export interface CategoriaColumna { codigo: string; nombre: string; color: string }
export interface PuntoColumna { fecha: string; total: number; porEnfermedad: Record<string, number> }

const ANCHO_INICIAL = 640;   // se reemplaza por el ancho real al mostrarse
const IZQ = 34;
const DER = 8;
const ARRIBA = 10;
const ABAJO = 24;
const SEPARACION = 2;        // px entre pedazos apilados
const ANCHO_MAXIMO = 24;     // las columnas nunca son más gruesas que esto

@Component({
  selector: 'app-grafico-columnas',
  template: `
    <figure class="grafico">
      <ul class="grafico-leyenda-lista">
        @for (c of categoriasVisibles(); track c.codigo) {
          <li><span class="leyenda-cuadro" [style.background]="c.color" aria-hidden="true"></span>{{ c.nombre }}</li>
        }
      </ul>
      @if (!verTabla()) {
        <div class="grafico-lienzo">
          <svg [attr.viewBox]="'0 0 ' + ancho() + ' ' + alto()" role="img" [attr.aria-label]="resumen()">
            @for (m of dibujo().marcasY; track m.valor) {
              <line [attr.x1]="izq" [attr.x2]="ancho() - der" [attr.y1]="m.y" [attr.y2]="m.y" class="grafico-reja" />
              <text [attr.x]="izq - 6" [attr.y]="m.y + 4" text-anchor="end" class="grafico-eje">{{ m.valor }}</text>
            }
            @for (m of dibujo().marcasX; track m.x) {
              <text [attr.x]="m.x" [attr.y]="alto() - 7" text-anchor="middle" class="grafico-eje">{{ m.texto }}</text>
            }
            @for (col of dibujo().columnas; track col.fecha; let i = $index) {
              <g (mouseenter)="activa.set(i)" (mouseleave)="activa.set(null)">
                <!-- Zona más ancha que la columna, para que sea fácil señalarla -->
                <rect [attr.x]="col.zona" [attr.y]="arriba" [attr.width]="col.anchoZona" [attr.height]="alto() - arriba - abajo" fill="transparent" />
                @for (p of col.pedazos; track p.codigo) {
                  <path [attr.d]="p.camino" [attr.fill]="p.color" />
                }
              </g>
            }
          </svg>
          @if (activa() !== null) {
            @if (dibujo().columnas[activa()!]; as col) {
              <div class="grafico-tooltip visible" [style.left.%]="col.centro / ancho() * 100" role="status">
                <strong>{{ col.titulo }}</strong>
                <span class="d-block">Total: {{ col.total }}</span>
                @for (p of col.pedazos; track p.codigo) {
                  <span class="d-block"><span class="leyenda-cuadro" [style.background]="p.color" aria-hidden="true"></span>{{ p.nombre }}: {{ p.casos }}</span>
                }
              </div>
            }
          }
        </div>
      } @else {
        <div class="grafico-tabla-caja">
          <table class="table table-sm grafico-tabla">
            <caption class="visually-hidden">{{ titulo() }}</caption>
            <thead><tr><th scope="col">{{ unidad() === 'dia' ? 'Día' : 'Semana del' }}</th>
              @for (c of categoriasVisibles(); track c.codigo) { <th scope="col" class="text-end">{{ c.nombre }}</th> }
              <th scope="col" class="text-end">Total</th></tr></thead>
            <tbody>
              @for (p of puntos(); track p.fecha) {
                <tr><td>{{ textoFecha(p.fecha) }}</td>
                  @for (c of categoriasVisibles(); track c.codigo) { <td class="text-end">{{ p.porEnfermedad[c.codigo] || 0 }}</td> }
                  <td class="text-end fw-bold">{{ p.total }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
      <button type="button" class="btn btn-link btn-sm p-0 grafico-cambiar" (click)="verTabla.set(!verTabla())">
        {{ verTabla() ? 'Ver gráfico' : 'Ver como tabla' }}
      </button>
    </figure>
  `,
})
export class GraficoColumnas {
  readonly titulo = input.required<string>();
  readonly puntos = input.required<PuntoColumna[]>();
  /** En orden fijo (el color sigue a la enfermedad, nunca a su posición en el ranking). */
  readonly categorias = input.required<CategoriaColumna[]>();
  readonly unidad = input<'dia' | 'semana'>('dia');
  readonly alto = input(200);

  readonly verTabla = signal(false);
  readonly activa = signal<number | null>(null);

  /** Ancho real del gráfico en píxeles (cambia si cambia la pantalla). */
  readonly ancho = anchoReal(ANCHO_INICIAL);
  readonly izq = IZQ;
  readonly der = DER;
  readonly arriba = ARRIBA;
  readonly abajo = ABAJO;

  /** Solo las enfermedades que aparecen en el periodo. */
  readonly categoriasVisibles = computed(() =>
    this.categorias().filter((c) => this.puntos().some((p) => (p.porEnfermedad[c.codigo] ?? 0) > 0)));

  textoFecha(fecha: string): string {
    return diaMes(aMilisegundos(fecha));
  }

  readonly dibujo = computed(() => {
    const puntos = this.puntos();
    const alto = this.alto();
    const marcas = marcasEje(0, Math.max(4, ...puntos.map((p) => p.total)), 4).filter((m) => Number.isInteger(m));
    const y = escalaLineal(0, marcas[marcas.length - 1], alto - ABAJO, ARRIBA);
    const espacio = (this.ancho() - IZQ - DER) / Math.max(1, puntos.length);
    const grosor = Math.min(ANCHO_MAXIMO, espacio * 0.7);

    const columnas = puntos.map((p, i) => {
      const centro = IZQ + espacio * i + espacio / 2;
      const x0 = centro - grosor / 2;
      let base = alto - ABAJO;
      const presentes = this.categorias().filter((c) => (p.porEnfermedad[c.codigo] ?? 0) > 0);
      const pedazos = presentes.map((c, k) => {
        const casos = p.porEnfermedad[c.codigo];
        const altura = (alto - ABAJO) - y(casos);   // alto del pedazo en píxeles
        const tope = base - altura;
        const esUltimo = k === presentes.length - 1;
        // El de arriba lleva las esquinas superiores redondeadas (4 px); el resto, rectos.
        const r = esUltimo ? Math.min(4, altura / 2, grosor / 2) : 0;
        const fondo = base;
        const techo = tope + (esUltimo ? 0 : SEPARACION);
        const camino = `M${x0},${fondo}V${techo + r}` + (r ? `Q${x0},${techo} ${x0 + r},${techo}` : '')
          + `H${x0 + grosor - r}` + (r ? `Q${x0 + grosor},${techo} ${x0 + grosor},${techo + r}` : '') + `V${fondo}Z`;
        base = tope;
        return { codigo: c.codigo, nombre: c.nombre, color: c.color, casos, camino };
      });
      return {
        fecha: p.fecha,
        titulo: (this.unidad() === 'semana' ? 'Semana del ' : '') + this.textoFecha(p.fecha),
        total: p.total, centro, pedazos,
        zona: centro - espacio / 2, anchoZona: espacio,
      };
    });

    // Fechas del eje: como máximo unas 7, repartidas
    const cada = Math.max(1, Math.ceil(puntos.length / 7));
    const marcasX = columnas.filter((_, i) => i % cada === 0).map((c) => ({ x: c.centro, texto: this.textoFecha(c.fecha) }));

    return { columnas, marcasX, marcasY: marcas.map((v) => ({ valor: v, y: y(v) })) };
  });

  readonly resumen = computed(() => {
    const total = this.puntos().reduce((t, p) => t + p.total, 0);
    const maximo = this.puntos().reduce((m, p) => (p.total > m.total ? p : m), { fecha: '', total: 0, porEnfermedad: {} });
    return `${this.titulo()}: ${total} en total` + (maximo.total ? `; el máximo fue ${maximo.total} el ${this.textoFecha(maximo.fecha)}.` : '.');
  });
}
