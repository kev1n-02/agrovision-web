// =====================================================================
// Diagnosticar: elegir la parcela, tomar o subir la foto de una hoja y
// enviarla al modelo. Al terminar se abre el detalle del diagnóstico.
// Ruta: /diagnosticar   (opcional ?parcela=ID para llegar con la parcela elegida)
// =====================================================================
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { DiagnosticoService } from '../../../core/servicios/diagnostico.service';
import { leerError } from '../../../core/errores';
import { SelectorParcela } from '../../../compartido/selector-parcela/selector-parcela';

/** Mismo límite y tipos que revisa la API (domain/imagen.js). */
const TAMANO_MAXIMO = 10 * 1024 * 1024; // 10 MB
const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png'];

@Component({
  selector: 'app-diagnosticar',
  imports: [SelectorParcela],
  templateUrl: './diagnosticar.html',
  styleUrl: './diagnosticar.css',
})
export class Diagnosticar {
  private readonly diagnosticoServicio = inject(DiagnosticoService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  /** Parcela que llega en la URL (?parcela=ID), para dejarla elegida. */
  readonly parcelaInicial = Number(inject(ActivatedRoute).snapshot.queryParamMap.get('parcela')) || null;
  readonly parcelaId = signal<number | null>(null);

  readonly archivo = signal<File | null>(null);
  readonly vistaPrevia = signal<string | null>(null);  // URL temporal para mostrar la foto
  readonly errorArchivo = signal<string | null>(null);

  readonly enviando = signal(false);
  readonly errorEnvio = signal<string | null>(null);
  readonly problemas = signal<string[]>([]);           // motivos por los que el modelo rechazó la foto

  readonly listo = computed(() => this.parcelaId() !== null && this.archivo() !== null && !this.enviando());

  constructor() {
    // Al salir de la pantalla se libera la URL temporal de la foto.
    inject(DestroyRef).onDestroy(() => this.liberarVistaPrevia());
  }

  /** Revisa la foto en el navegador antes de enviarla (tipo y tamaño). */
  elegirFoto(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0] ?? null;
    entrada.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    this.errorEnvio.set(null);
    this.problemas.set([]);
    if (!TIPOS_PERMITIDOS.includes(archivo.type)) {
      this.errorArchivo.set('La foto debe ser JPG o PNG.');
      return;
    }
    if (archivo.size > TAMANO_MAXIMO) {
      this.errorArchivo.set('La foto pesa más de 10 MB. Tome otra con menor resolución.');
      return;
    }
    this.errorArchivo.set(null);
    this.liberarVistaPrevia();
    this.archivo.set(archivo);
    this.vistaPrevia.set(URL.createObjectURL(archivo));
  }

  quitarFoto(): void {
    this.liberarVistaPrevia();
    this.archivo.set(null);
    this.problemas.set([]);
    this.errorEnvio.set(null);
  }

  enviar(): void {
    const parcelaId = this.parcelaId();
    const archivo = this.archivo();
    if (parcelaId === null || archivo === null) return;

    this.enviando.set(true);
    this.errorEnvio.set(null);
    this.problemas.set([]);
    this.diagnosticoServicio.crear(parcelaId, archivo).subscribe({
      next: (diagnostico) => {
        this.avisos.exito('Diagnóstico registrado.');
        this.router.navigate(['/diagnosticos', diagnostico.id]);
      },
      error: (error) => {
        const detalle = leerError(error);
        this.errorEnvio.set(detalle.mensaje);
        this.problemas.set(detalle.detalles);
        this.enviando.set(false);
      },
    });
  }

  private liberarVistaPrevia(): void {
    const url = this.vistaPrevia();
    if (url) URL.revokeObjectURL(url);
    this.vistaPrevia.set(null);
  }
}
