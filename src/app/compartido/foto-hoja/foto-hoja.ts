// =====================================================================
// Foto de la hoja de un diagnóstico, lista para usar en cualquier página:
//   <app-foto-hoja [diagnosticoId]="d.id" alt="Hoja con roya" />
//
// La foto no es un enlace público: la API la entrega solo con el token
// (GET /diagnosticos/:id/imagen). Por eso se descarga como "blob" y se
// muestra con una dirección temporal (URL.createObjectURL), que se
// libera al salir de la página para no gastar memoria.
// El tamaño lo decide la página que la usa (ancho y alto en su CSS).
// =====================================================================
import { Component, Input, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { DiagnosticoService } from '../../core/servicios/diagnostico.service';

@Component({
  selector: 'app-foto-hoja',
  template: `
    @if (url(); as direccion) {
      <img [src]="direccion" [alt]="alt" loading="lazy">
    } @else {
      <span class="sin-foto" [attr.title]="fallo() ? 'No se pudo cargar la foto' : null">
        <i class="bi" [class.bi-image]="!fallo()" [class.bi-image-alt]="fallo()" aria-hidden="true"></i>
      </span>
    }
  `,
  styles: `
    :host { display: block; overflow: hidden; background: #e4ebe0; }
    img { display: block; width: 100%; height: 100%; object-fit: cover; }
    .sin-foto { display: grid; place-items: center; width: 100%; height: 100%; min-height: 3rem; color: #8a9a88; font-size: 1.3rem; }
  `,
})
export class FotoHoja implements OnInit, OnDestroy {
  private readonly servicio = inject(DiagnosticoService);

  @Input({ required: true }) diagnosticoId!: number;
  @Input() alt = 'Foto de la hoja';

  readonly url = signal<string | null>(null);
  readonly fallo = signal(false);

  ngOnInit(): void {
    this.servicio.imagen(this.diagnosticoId).subscribe({
      next: (blob) => this.url.set(URL.createObjectURL(blob)),
      error: () => this.fallo.set(true),
    });
  }

  ngOnDestroy(): void {
    const direccion = this.url();
    if (direccion) URL.revokeObjectURL(direccion);
  }
}
