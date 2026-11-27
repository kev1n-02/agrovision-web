// =====================================================================
// API de clima, sensores y mediciones.
//   GET   /parcelas/:id/clima            análisis del clima (desde, hasta)
//   GET   /umbrales                      condiciones favorables por enfermedad
//   PUT   /umbrales/:id                  ajustar un umbral (técnico o admin)
//   GET   /parcelas/:id/sensores         sensores de una parcela
//   POST  /parcelas/:id/sensores         registrar sensor (devuelve la clave una sola vez)
//   POST  /sensores/:id/regenerar-clave  nueva clave para el ESP32
//   PATCH /sensores/:id/estado           activar o desactivar
//   GET   /sensores/:id/mediciones       lecturas (desde, hasta)
//   POST  /sensores/:id/mediciones       registrar una lectura a mano
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config';
import { AnalisisClima, Medicion, Respuesta, Sensor, Umbral } from '../modelos';

/** Al crear un sensor automático, la API devuelve la clave UNA sola vez. */
export interface SensorConClave {
  sensor: Sensor;
  clave: string | null;
}

@Injectable({ providedIn: 'root' })
export class ClimaService {
  private readonly http = inject(HttpClient);

  analizar(parcelaId: number, desde: string, hasta: string): Observable<AnalisisClima> {
    return this.http
      .get<Respuesta<AnalisisClima>>(`${API_URL}/parcelas/${parcelaId}/clima`, { params: { desde, hasta } })
      .pipe(map((r) => r.data));
  }

  listarUmbrales(): Observable<Umbral[]> {
    return this.http.get<Respuesta<Umbral[]>>(`${API_URL}/umbrales`).pipe(map((r) => r.data));
  }

  actualizarUmbral(id: number, datos: Partial<Umbral>): Observable<Umbral> {
    return this.http.put<Respuesta<Umbral>>(`${API_URL}/umbrales/${id}`, datos).pipe(map((r) => r.data));
  }

  listarSensores(parcelaId: number): Observable<Sensor[]> {
    return this.http.get<Respuesta<Sensor[]>>(`${API_URL}/parcelas/${parcelaId}/sensores`).pipe(map((r) => r.data));
  }

  crearSensor(parcelaId: number, datos: { codigo: string; descripcion: string | null; tipo: 'manual' | 'automatico' }): Observable<SensorConClave> {
    return this.http.post<Respuesta<SensorConClave>>(`${API_URL}/parcelas/${parcelaId}/sensores`, datos).pipe(map((r) => r.data));
  }

  regenerarClave(sensorId: number): Observable<SensorConClave> {
    return this.http.post<Respuesta<SensorConClave>>(`${API_URL}/sensores/${sensorId}/regenerar-clave`, {}).pipe(map((r) => r.data));
  }

  cambiarEstadoSensor(sensorId: number, activo: boolean): Observable<Sensor> {
    return this.http.patch<Respuesta<Sensor>>(`${API_URL}/sensores/${sensorId}/estado`, { activo }).pipe(map((r) => r.data));
  }

  listarMediciones(sensorId: number, desde: string, hasta: string): Observable<Medicion[]> {
    return this.http
      .get<Respuesta<Medicion[]>>(`${API_URL}/sensores/${sensorId}/mediciones`, { params: { desde, hasta } })
      .pipe(map((r) => r.data));
  }

  registrarMedicion(sensorId: number, datos: {
    fecha: string; temperatura: number | null; humedad: number | null; humedadAbsoluta: number | null; luminosidad: number | null;
  }): Observable<Medicion> {
    return this.http.post<Respuesta<Medicion>>(`${API_URL}/sensores/${sensorId}/mediciones`, datos).pipe(map((r) => r.data));
  }
}
