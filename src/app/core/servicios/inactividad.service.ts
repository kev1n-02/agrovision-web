// =====================================================================
// Cierre de sesión por inactividad (hallazgo W3 de la auditoría).
// Si nadie mueve el mouse, toca la pantalla ni escribe durante 30
// minutos, la sesión se cierra: así nadie usa una sesión abierta en una
// computadora compartida.
// Se inicia desde la estructura (solo existe con sesión iniciada).
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';

const MINUTOS_PERMITIDOS = 30;
const EVENTOS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];

@Injectable({ providedIn: 'root' })
export class InactividadService {
  private readonly auth = inject(AuthService);
  private ultimaActividad = Date.now();
  private revision: ReturnType<typeof setInterval> | null = null;

  /** Cualquier interacción del usuario reinicia el contador. */
  private readonly registrar = () => {
    this.ultimaActividad = Date.now();
  };

  iniciar(): void {
    this.detener();
    this.ultimaActividad = Date.now();
    EVENTOS.forEach((e) => window.addEventListener(e, this.registrar, { passive: true }));
    // Se revisa una vez por minuto (no hace falta más precisión).
    this.revision = setInterval(() => {
      if (Date.now() - this.ultimaActividad > MINUTOS_PERMITIDOS * 60 * 1000) {
        this.detener();
        this.auth.cerrarSesion('inactividad');
      }
    }, 60 * 1000);
  }

  detener(): void {
    EVENTOS.forEach((e) => window.removeEventListener(e, this.registrar));
    if (this.revision) clearInterval(this.revision);
    this.revision = null;
  }
}
