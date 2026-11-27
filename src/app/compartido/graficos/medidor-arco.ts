// =====================================================================
// Medidor en arco (medio círculo), para un valor actual con su rango.
// Ejemplo: humedad relativa ahora, con una marca en 90 % (desde ahí la
// hoja se considera mojada y aumenta el riesgo de sarna y roya).
//
// Uso:
//   <app-medidor-arco etiqueta="Humedad relativa" unidad="%" [valor]="64"
//                     [minimo]="0" [maximo]="100" [marca]="90" textoMarca="Hoja mojada" color="#1b4f7a" />
// =====================================================================
import { Component, computed, input } from '@angular/core';

const R = 70;      // radio del arco
const CX = 90;
const CY = 88;

@Component({
  selector: 'app-medidor-arco',
  template: `
    <figure class="arco">
      <svg viewBox="-8 -6 196 118" role="img" [attr.aria-label]="etiqueta() + ': ' + texto()">
        <!-- Pista gris completa y el tramo del valor -->
        <path [attr.d]="camino(0, 1)" class="arco-pista" />
        @if (fraccion() > 0) {
          <path [attr.d]="camino(0, fraccion())" class="arco-valor" [attr.stroke]="color()" />
        }
        <!-- Marca del umbral -->
        @if (marcaFraccion() !== null) {
          <line [attr.x1]="punto(marcaFraccion()!, R - 15).x" [attr.y1]="punto(marcaFraccion()!, R - 15).y"
                [attr.x2]="punto(marcaFraccion()!, R + 15).x" [attr.y2]="punto(marcaFraccion()!, R + 15).y" class="arco-marca" />
        }
        <text [attr.x]="CX" [attr.y]="CY - 12" text-anchor="middle" class="arco-cifra">{{ texto() }}</text>
        <text [attr.x]="CX - R" [attr.y]="CY + 20" text-anchor="middle" class="arco-limite">{{ minimo() }}</text>
        <text [attr.x]="CX + R" [attr.y]="CY + 20" text-anchor="middle" class="arco-limite">{{ maximo() }}</text>
      </svg>
      <figcaption>
        <span class="arco-etiqueta">{{ etiqueta() }}</span>
        @if (marca() !== null) {
          <span class="arco-nota"><span class="leyenda-marca" aria-hidden="true"></span>{{ textoMarca() }}: {{ marca() }} {{ unidad() }}</span>
        }
      </figcaption>
    </figure>
  `,
})
export class MedidorArco {
  readonly etiqueta = input.required<string>();
  readonly unidad = input.required<string>();
  readonly valor = input.required<number | null>();
  readonly minimo = input(0);
  readonly maximo = input(100);
  readonly marca = input<number | null>(null);
  readonly textoMarca = input('Umbral');
  readonly color = input('#18873e');

  readonly R = R;
  readonly CX = CX;
  readonly CY = CY;

  /** Qué parte del arco se llena (0 a 1). */
  readonly fraccion = computed(() => {
    const v = this.valor();
    if (v === null) return 0;
    return Math.max(0, Math.min(1, (v - this.minimo()) / (this.maximo() - this.minimo())));
  });

  readonly marcaFraccion = computed(() => {
    const m = this.marca();
    return m === null ? null : (m - this.minimo()) / (this.maximo() - this.minimo());
  });

  readonly texto = computed(() => {
    const v = this.valor();
    return v === null ? '—' : `${v.toLocaleString('es-EC', { maximumFractionDigits: 1 })} ${this.unidad()}`;
  });

  /** Punto del arco: fracción 0 = izquierda, 1 = derecha (pasando por arriba). */
  punto(fraccion: number, radio = R): { x: number; y: number } {
    const angulo = Math.PI * (1 - fraccion);
    return { x: CX + radio * Math.cos(angulo), y: CY - radio * Math.sin(angulo) };
  }

  camino(desde: number, hasta: number): string {
    const a = this.punto(desde);
    const b = this.punto(hasta);
    return `M${a.x.toFixed(2)},${a.y.toFixed(2)}A${R},${R} 0 0 1 ${b.x.toFixed(2)},${b.y.toFixed(2)}`;
  }
}
