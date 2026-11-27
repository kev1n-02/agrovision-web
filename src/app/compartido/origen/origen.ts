// =====================================================================
// Etiqueta de ORIGEN de un dato. Separa cuatro tipos de información que
// no deben mezclarse:
//   modelo     → predicción de la IA (puede fallar)
//   sensor     → dato medido por los sensores de la parcela
//   literatura → lo que dice una fuente científica u oficial
//   tecnico    → criterio profesional del técnico
// Uso: <app-origen tipo="modelo" />   o con texto propio:
//      <app-origen tipo="tecnico" texto="Validada por el técnico" />
// =====================================================================
import { Component, Input } from '@angular/core';

export type TipoOrigen = 'modelo' | 'sensor' | 'literatura' | 'tecnico';

const ORIGENES: Record<TipoOrigen, { icono: string; texto: string; ayuda: string }> = {
  modelo: { icono: 'bi-cpu', texto: 'Modelo IA', ayuda: 'Predicción del modelo de inteligencia artificial: puede equivocarse.' },
  sensor: { icono: 'bi-broadcast', texto: 'Sensor', ayuda: 'Dato medido por los sensores de la parcela.' },
  literatura: { icono: 'bi-book', texto: 'Literatura', ayuda: 'Tomado de una fuente científica u oficial citada.' },
  tecnico: { icono: 'bi-person-check', texto: 'Técnico', ayuda: 'Criterio profesional del técnico.' },
};

@Component({
  selector: 'app-origen',
  template: `
    <span class="origen origen-{{ tipo }}" [attr.title]="datos.ayuda">
      <i class="bi {{ datos.icono }}" aria-hidden="true"></i>{{ texto || datos.texto }}
    </span>
  `,
  styles: `
    :host { display: inline-flex; vertical-align: middle; }
    .origen {
      display: inline-flex; align-items: center; gap: .3rem;
      padding: .12rem .55rem; border-radius: 999px;
      font-size: .76rem; font-weight: 700; line-height: 1.4; white-space: nowrap;
      border: 1px solid transparent;
    }
    .origen-modelo { background: #ece9fb; color: #3d2f9b; border-color: #d6d0f5; }
    .origen-sensor { background: #e3f0fa; color: #1b4f7a; border-color: #c9dff1; }
    .origen-literatura { background: #f6efe0; color: #6b4a0e; border-color: #ead9b5; }
    .origen-tecnico { background: #e4f1dd; color: #1d5a29; border-color: #c9dfbf; }
  `,
})
export class Origen {
  @Input({ required: true }) tipo!: TipoOrigen;
  /** Texto opcional en lugar del nombre por defecto. */
  @Input() texto = '';

  get datos() {
    return ORIGENES[this.tipo];
  }
}
