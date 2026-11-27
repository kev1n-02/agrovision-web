// =====================================================================
// Gráfico de líneas en el tiempo (temperatura, humedad, incidencia...).
//   - Un solo eje vertical: si hay dos medidas con unidades distintas,
//     se dibujan dos gráficos, uno debajo del otro (nunca dos ejes).
//   - "franja": rango horizontal sombreado, ej. 16 a 24 °C que favorece
//     a la sarna.
//   - "bandas": periodos sombreados, ej. horas en que se cumplió el umbral.
//   - Al pasar el mouse (o con las flechas del teclado) aparece una línea
//     vertical y un cuadro con los valores de ese momento.
//
// Uso:
//   <app-grafico-lineas titulo="Temperatura" unidad="°C" [series]="series"
//                       [franja]="{ min: 16, max: 24, texto: 'Favorece a la sarna' }"
//                       [bandas]="periodos" [huecoMaximoHoras]="1" />
// =====================================================================
import { Component, computed, input, signal } from '@angular/core';
import { anchoReal } from './ancho-real';
import { aMilisegundos, diaCorto, diaHora, diaMes, escalaLineal, marcasEje } from './escala';

export interface SerieLinea {
  nombre: string;
  color: string;
  puntos: { fecha: string; valor: number | null }[];   // fecha 'AAAA-MM-DD[ HH:MM]'
}

export interface FranjaGrafico { min: number | null; max: number | null; texto: string }
export interface BandaGrafico { inicio: string; fin: string }

// Medidas del dibujo (en unidades del viewBox; el SVG se adapta al ancho).
const ANCHO_INICIAL = 640;   // se reemplaza por el ancho real al mostrarse
const IZQ = 44;      // espacio para los números del eje
const DER = 12;
const ARRIBA = 12;
const ABAJO = 26;    // espacio para las fechas

@Component({
  selector: 'app-grafico-lineas',
  template: `
    <figure class="grafico">
      <figcaption class="grafico-titulo">{{ titulo() }} <span class="texto-tenue">({{ unidad() }})</span></figcaption>
      @if (series().length > 1) {
        <ul class="grafico-leyenda-lista">
          @for (s of series(); track s.nombre) {
            <li><span class="leyenda-linea" [style.background]="s.color" aria-hidden="true"></span>{{ s.nombre }}</li>
          }
        </ul>
      }
      @if (!verTabla()) {
        <div class="grafico-lienzo">
          <svg [attr.viewBox]="'0 0 ' + ancho() + ' ' + alto()" role="img" tabindex="0"
               [attr.aria-label]="resumen()" (keydown)="teclado($event)" (blur)="activo.set(null)">
            <!-- Franja del umbral (rango horizontal) -->
            @if (dibujo().franja; as f) {
              <rect [attr.x]="izq" [attr.y]="f.y" [attr.width]="ancho() - izq - der" [attr.height]="f.alto" class="lineas-franja" />
            }
            <!-- Periodos sombreados -->
            @for (b of dibujo().bandas; track $index) {
              <rect [attr.x]="b.x" [attr.y]="arriba" [attr.width]="b.ancho" [attr.height]="alto() - arriba - abajo" class="lineas-banda" />
            }
            <!-- Cuadrícula y números del eje vertical -->
            @for (m of dibujo().marcasY; track m.valor) {
              <line [attr.x1]="izq" [attr.x2]="ancho() - der" [attr.y1]="m.y" [attr.y2]="m.y" class="grafico-reja" />
              <text [attr.x]="izq - 6" [attr.y]="m.y + 4" text-anchor="end" class="grafico-eje">{{ m.texto }}</text>
            }
            <!-- Fechas del eje horizontal -->
            @for (m of dibujo().marcasX; track m.x) {
              <text [attr.x]="m.x" [attr.y]="alto() - 8" text-anchor="middle" class="grafico-eje">{{ m.texto }}</text>
            }
            <!-- Líneas -->
            @for (s of dibujo().lineas; track s.nombre) {
              <path [attr.d]="s.camino" [attr.stroke]="s.color" class="lineas-trazo" />
              <!-- Un punto solitario (sin vecinos) no forma línea: se dibuja un círculo -->
              @for (p of s.sueltos; track $index) {
                <circle [attr.cx]="p.x" [attr.cy]="p.y" r="3" [attr.fill]="s.color" />
              }
            }
            <!-- Línea vertical y puntos del momento puntoActivo -->
            @if (puntoActivo(); as a) {
              <line [attr.x1]="a.x" [attr.x2]="a.x" [attr.y1]="arriba" [attr.y2]="alto() - abajo" class="lineas-cruz" />
              @for (v of a.valores; track v.nombre) {
                @if (v.y !== null) {
                  <circle [attr.cx]="a.x" [attr.cy]="v.y" r="4.5" [attr.fill]="v.color" class="lineas-punto" />
                }
              }
            }
            <!-- Zona invisible que captura el mouse -->
            <rect [attr.x]="izq" [attr.y]="arriba" [attr.width]="ancho() - izq - der" [attr.height]="alto() - arriba - abajo"
                  fill="transparent" (mousemove)="mover($event)" (mouseleave)="activo.set(null)" />
          </svg>
          @if (puntoActivo(); as a) {
            <div class="grafico-tooltip visible" [style.left.%]="a.x / ancho() * 100" role="status">
              <strong>{{ a.fecha }}</strong>
              @for (v of a.valores; track v.nombre) {
                <span class="d-block">
                  <span class="leyenda-linea" [style.background]="v.color" aria-hidden="true"></span>
                  {{ v.nombre }}: {{ v.texto }}
                </span>
              }
            </div>
          }
        </div>
        @if (franja() || bandas().length) {
          <p class="grafico-leyenda">
            @if (franja()) { <span class="leyenda-franja" aria-hidden="true"></span>{{ franja()?.texto }} }
            @if (bandas().length) { <span class="leyenda-banda" aria-hidden="true"></span>{{ textoBandas() }} }
          </p>
        }
      } @else {
        <div class="grafico-tabla-caja">
          <table class="table table-sm grafico-tabla">
            <caption class="visually-hidden">{{ titulo() }}</caption>
            <thead><tr><th scope="col">Fecha</th>
              @for (s of series(); track s.nombre) { <th scope="col" class="text-end">{{ s.nombre }} ({{ unidad() }})</th> }</tr></thead>
            <tbody>
              @for (fila of tabla(); track fila.fecha) {
                <tr><td>{{ fila.fecha }}</td>
                  @for (v of fila.valores; track $index) { <td class="text-end">{{ v }}</td> }</tr>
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
export class GraficoLineas {
  readonly titulo = input.required<string>();
  readonly unidad = input.required<string>();
  readonly series = input.required<SerieLinea[]>();
  readonly franja = input<FranjaGrafico | null>(null);
  readonly bandas = input<BandaGrafico[]>([]);
  readonly textoBandas = input('Periodo favorable');
  readonly alto = input(190);
  readonly decimales = input(1);
  /** Si entre dos puntos pasan más horas que esto, la línea se corta (faltan datos). */
  readonly huecoMaximoHoras = input<number | null>(null);
  /** Mostrar la hora en el cuadro (clima) o solo el día (evaluaciones). */
  readonly conHora = input(true);

  readonly verTabla = signal(false);
  readonly activo = signal<number | null>(null);   // índice del momento puntoActivo

  // Constantes para la plantilla
  /** Ancho real del gráfico en píxeles (cambia si cambia la pantalla). */
  readonly ancho = anchoReal(ANCHO_INICIAL);
  readonly izq = IZQ;
  readonly der = DER;
  readonly arriba = ARRIBA;
  readonly abajo = ABAJO;

  /** Todas las fechas distintas de todas las series, ordenadas (en milisegundos). */
  private readonly momentos = computed(() => {
    const todos = new Set<number>();
    for (const s of this.series()) for (const p of s.puntos) todos.add(aMilisegundos(p.fecha));
    return [...todos].sort((a, b) => a - b);
  });

  /** Calcula las escalas y todo lo que se dibuja. */
  readonly dibujo = computed(() => {
    const momentos = this.momentos();
    const alto = this.alto();
    const t0 = momentos[0] ?? 0;
    const t1 = momentos[momentos.length - 1] ?? 1;
    const x = escalaLineal(t0, t1 === t0 ? t0 + 1 : t1, IZQ, this.ancho() - DER);

    // Rango vertical: los valores y la franja (para que la franja se vea completa)
    const valores = this.series().flatMap((s) => s.puntos.map((p) => p.valor)).filter((v): v is number => v !== null);
    const f = this.franja();
    if (f?.min !== null && f?.min !== undefined) valores.push(f.min);
    if (f?.max !== null && f?.max !== undefined) valores.push(f.max);
    const marcas = marcasEje(Math.min(...valores, Infinity) === Infinity ? 0 : Math.min(...valores), Math.max(...valores, 1));
    const y = escalaLineal(marcas[0], marcas[marcas.length - 1], alto - ABAJO, ARRIBA);

    // Franja: si falta el máximo (ej. humedad ≥ 90 %), llega hasta arriba
    let franja: { y: number; alto: number } | null = null;
    if (f) {
      const arriba = y(f.max ?? marcas[marcas.length - 1]);
      const abajo = y(f.min ?? marcas[0]);
      franja = { y: arriba, alto: Math.max(0, abajo - arriba) };
    }

    // Líneas: se cortan en los valores vacíos y en los huecos de tiempo
    const hueco = this.huecoMaximoHoras();
    const lineas = this.series().map((s) => {
      let camino = '';
      const sueltos: { x: number; y: number }[] = [];
      let tramo: { x: number; y: number }[] = [];
      let anterior: number | null = null;
      const cerrar = () => {
        if (tramo.length === 1) sueltos.push(tramo[0]);
        if (tramo.length > 1) camino += tramo.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('');
        tramo = [];
      };
      for (const p of s.puntos) {
        const t = aMilisegundos(p.fecha);
        if (p.valor === null) { cerrar(); anterior = null; continue; }
        if (hueco !== null && anterior !== null && (t - anterior) / 3_600_000 > hueco) cerrar();
        tramo.push({ x: x(t), y: y(p.valor) });
        anterior = t;
      }
      cerrar();
      return { nombre: s.nombre, color: s.color, camino, sueltos };
    });

    // Fechas del eje: un día por marca si son pocos días; si no, unas 6 marcas
    const dias = (t1 - t0) / 86_400_000;
    const marcasX: { x: number; texto: string }[] = [];
    if (dias <= 10 && this.conHora()) {
      const inicio = new Date(t0); inicio.setHours(12, 0, 0, 0);   // mediodía: la etiqueta queda centrada en el día
      for (let t = inicio.getTime(); t <= t1; t += 86_400_000) {
        if (t >= t0) marcasX.push({ x: x(t), texto: diaCorto(t) });
      }
    } else {
      const cantidad = Math.min(6, momentos.length);
      for (let i = 0; i < cantidad; i++) {
        const t = t0 + ((t1 - t0) * i) / Math.max(1, cantidad - 1);
        marcasX.push({ x: x(t), texto: diaMes(t) });
      }
    }

    const bandas = this.bandas().map((b) => {
      const x0 = x(aMilisegundos(b.inicio));
      const x1 = x(aMilisegundos(b.fin));
      return { x: x0, ancho: Math.max(2, x1 - x0) };
    });

    return {
      x, y, franja, lineas, bandas, marcasX,
      marcasY: marcas.map((v) => ({ valor: v, y: y(v), texto: v.toLocaleString('es-EC') })),
    };
  });

  /** Datos del momento puntoActivo (para la línea vertical y el cuadro). */
  readonly puntoActivo = computed(() => {
    const i = this.activo();
    const momentos = this.momentos();
    if (i === null || !momentos.length) return null;
    const t = momentos[i];
    const { x, y } = this.dibujo();
    return {
      x: x(t),
      fecha: this.conHora() ? diaHora(t) : diaMes(t),
      valores: this.series().map((s) => {
        const p = s.puntos.find((q) => aMilisegundos(q.fecha) === t);
        const v = p?.valor ?? null;
        return {
          nombre: s.nombre, color: s.color,
          y: v === null ? null : y(v),
          texto: v === null ? 'sin dato' : `${v.toLocaleString('es-EC', { maximumFractionDigits: this.decimales() })} ${this.unidad()}`,
        };
      }),
    };
  });

  /** Frase para lectores de pantalla: mínimo y máximo de cada serie. */
  readonly resumen = computed(() => {
    const partes = this.series().map((s) => {
      const v = s.puntos.map((p) => p.valor).filter((n): n is number => n !== null);
      return v.length ? `${s.nombre}: de ${Math.min(...v)} a ${Math.max(...v)} ${this.unidad()}` : `${s.nombre}: sin datos`;
    });
    return `${this.titulo()}. ${partes.join('. ')}. Use las flechas para recorrer los valores.`;
  });

  readonly tabla = computed(() => this.momentos().map((t) => ({
    fecha: this.conHora() ? diaHora(t) : diaMes(t),
    valores: this.series().map((s) => {
      const p = s.puntos.find((q) => aMilisegundos(q.fecha) === t);
      return p?.valor === null || p?.valor === undefined ? '—' : p.valor.toLocaleString('es-EC', { maximumFractionDigits: this.decimales() });
    }),
  })));

  /** Mouse: busca el momento más cercano a la posición del puntero. */
  mover(evento: MouseEvent): void {
    const svg = (evento.target as SVGElement).ownerSVGElement;
    if (!svg) return;
    const caja = svg.getBoundingClientRect();
    const xVista = ((evento.clientX - caja.left) / caja.width) * this.ancho();
    const { x } = this.dibujo();
    let mejor = 0;
    let distancia = Infinity;
    this.momentos().forEach((t, i) => {
      const d = Math.abs(x(t) - xVista);
      if (d < distancia) { distancia = d; mejor = i; }
    });
    this.activo.set(mejor);
  }

  /** Teclado: flechas izquierda y derecha recorren los valores. */
  teclado(evento: KeyboardEvent): void {
    const total = this.momentos().length;
    if (!total) return;
    const actual = this.activo() ?? -1;
    if (evento.key === 'ArrowRight') this.activo.set(Math.min(total - 1, actual + 1));
    else if (evento.key === 'ArrowLeft') this.activo.set(Math.max(0, actual < 0 ? total - 1 : actual - 1));
    else if (evento.key === 'Escape') this.activo.set(null);
    else return;
    evento.preventDefault();
  }
}
