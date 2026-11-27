// =====================================================================
// Mide el ancho real del gráfico en la pantalla y lo guarda en una señal.
// Así el SVG se dibuja a su tamaño verdadero: los textos del eje no se
// agrandan en pantallas anchas ni se achican en el celular.
// =====================================================================
import { DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';

export function anchoReal(inicial = 640) {
  const ancho = signal(inicial);
  const elemento = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  const destruir = inject(DestroyRef);
  // afterNextRender: solo en el navegador, cuando el componente ya está en pantalla
  afterNextRender(() => {
    const observador = new ResizeObserver((cambios) => {
      const medida = Math.round(cambios[0].contentRect.width);
      if (medida > 0) ancho.set(Math.max(280, medida));
    });
    observador.observe(elemento);
    destruir.onDestroy(() => observador.disconnect());
  });
  return ancho;
}
