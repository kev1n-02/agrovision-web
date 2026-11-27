// =====================================================================
// Calidad de la foto: brillo, nitidez y cuánta hoja se ve.
// Cada medida se dibuja sobre una pista con la zona aceptable sombreada
// (los rangos vistos en las fotos del entrenamiento del modelo) y un
// punto con el valor de esta foto. El estado se dice con ícono y texto,
// no solo con color.
// =====================================================================
import { Component, computed, input } from '@angular/core';
import { CalidadFoto } from '../../core/modelos';

/** Límites del notebook (sección de inferencia), por si el servicio no los envía. */
const LIMITES_NOTEBOOK = { brillo_min: 67, brillo_max: 194, nitidez_min: 10, verde_min: 0.2 };

interface FilaMedidor {
  nombre: string;
  explicacion: string;
  valorTexto: string;
  posicion: number;                 // 0 a 100 (%)
  zona: { desde: number; hasta: number };
  bien: boolean;
  estado: string;
}

@Component({
  selector: 'app-medidor-calidad',
  template: `
    <ul class="medidores">
      @for (f of filas(); track f.nombre) {
        <li class="medidor-fila">
          <div class="medidor-cabeza">
            <span class="fw-bold">{{ f.nombre }}</span>
            <span class="medidor-valor">{{ f.valorTexto }}</span>
          </div>
          <div class="medidor-pista" role="img"
               [attr.aria-label]="f.nombre + ': ' + f.valorTexto + '. ' + f.estado">
            <span class="medidor-zona" [style.left.%]="f.zona.desde" [style.width.%]="f.zona.hasta - f.zona.desde"></span>
            <span class="medidor-punto" [style.left.%]="f.posicion"></span>
          </div>
          <p class="medidor-estado" [class.fuera]="!f.bien">
            <i class="bi" [class.bi-check-circle]="f.bien" [class.bi-exclamation-triangle]="!f.bien" aria-hidden="true"></i>
            {{ f.estado }} <span class="texto-tenue">· {{ f.explicacion }}</span>
          </p>
        </li>
      }
    </ul>
    <p class="grafico-leyenda mb-0"><span class="leyenda-zona" aria-hidden="true"></span>Rango de las fotos con que se entrenó el modelo</p>
  `,
})
export class MedidorCalidad {
  readonly calidad = input.required<CalidadFoto>();

  readonly filas = computed<FilaMedidor[]>(() => {
    const c = this.calidad();
    const l = { ...LIMITES_NOTEBOOK, ...(c.limites ?? {}) };
    const recortar = (v: number) => Math.max(0, Math.min(100, v));

    // Brillo: escala lineal de 0 (negro) a 255 (blanco)
    const brillo: FilaMedidor = {
      nombre: 'Iluminación',
      explicacion: 'brillo medio de 0 (negro) a 255 (blanco)',
      valorTexto: Math.round(c.brillo).toString(),
      posicion: recortar((c.brillo / 255) * 100),
      zona: { desde: (l.brillo_min / 255) * 100, hasta: (l.brillo_max / 255) * 100 },
      bien: c.brillo >= l.brillo_min && c.brillo <= l.brillo_max,
      estado: c.brillo < l.brillo_min ? 'Foto más oscura que las del entrenamiento'
        : c.brillo > l.brillo_max ? 'Foto más clara que las del entrenamiento' : 'Iluminación adecuada',
    };

    // Nitidez: varía muchísimo entre fotos, por eso se usa escala logarítmica (1 a 10 000)
    const log = (v: number) => recortar((Math.log10(Math.max(1, v)) / 4) * 100);
    const nitidez: FilaMedidor = {
      nombre: 'Nitidez',
      explicacion: 'varianza del Laplaciano, en escala logarítmica',
      valorTexto: Math.round(c.nitidez).toLocaleString('es-EC'),
      posicion: log(c.nitidez),
      zona: { desde: log(l.nitidez_min), hasta: 100 },
      bien: c.nitidez >= l.nitidez_min,
      estado: c.nitidez >= l.nitidez_min ? 'Foto nítida' : 'Foto borrosa: puede afectar el resultado',
    };

    // Hoja en la foto: porcentaje de píxeles verdes (índice de exceso de verde)
    const verde: FilaMedidor = {
      nombre: 'Hoja en la foto',
      explicacion: 'parte de la imagen que es vegetación',
      valorTexto: `${Math.round(c.fraccion_verde * 100)} %`,
      posicion: recortar(c.fraccion_verde * 100),
      zona: { desde: l.verde_min * 100, hasta: 100 },
      bien: c.fraccion_verde >= l.verde_min,
      estado: c.fraccion_verde >= l.verde_min ? 'Se ve suficiente hoja' : 'Se ve poca hoja: acérquese más',
    };

    return [brillo, nitidez, verde];
  });
}
