// =====================================================================
// API de la biblioteca agronómica: enfermedades, referencias,
// recomendaciones y modelos de IA.
//   GET   /enfermedades                        lista
//   GET   /enfermedades/:id                    una enfermedad con sus fuentes y recomendaciones
//   PUT   /enfermedades/:id                    editar textos (admin o técnico)
//   POST  /enfermedades/:id/referencias        agregar una fuente a la enfermedad
//   DELETE /enfermedades/:id/referencias/:ref  quitar una fuente
//   GET   /referencias                         referencias bibliográficas
//   GET   /referencias/:id                     una referencia
//   POST  /referencias                         nueva referencia (admin o técnico)
//   PUT   /referencias/:id                     editar
//   PATCH /referencias/:id/estado              activar o desactivar
//   GET   /enfermedades/:id/recomendaciones    recomendaciones (todas para quien gestiona)
//   POST  /enfermedades/:id/recomendaciones    nueva recomendación
//   PUT   /recomendaciones/:id                 editar
//   PATCH /recomendaciones/:id/estado          activar o desactivar
//   PATCH /recomendaciones/:id/validacion      el técnico la valida con su nota
//   GET   /modelos                             modelos de IA registrados
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';
import { API_URL } from '../config';
import { Enfermedad, EnfermedadDetalle, ModeloIa, Recomendacion, Referencia, ReferenciaDatos, Respuesta, TipoRecomendacion } from '../modelos';

export interface RecomendacionDatos {
  tipo: TipoRecomendacion;
  descripcion: string;
  referenciaId: number;   // la fuente que la respalda
}

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);

  /**
   * Las enfermedades casi no cambian: se piden una vez y se reutilizan
   * (shareReplay guarda la última respuesta para los siguientes que la pidan).
   */
  private enfermedadesGuardadas$: Observable<Enfermedad[]> | null = null;

  listarEnfermedades(): Observable<Enfermedad[]> {
    if (!this.enfermedadesGuardadas$) {
      this.enfermedadesGuardadas$ = this.http
        .get<Respuesta<Enfermedad[]>>(`${API_URL}/enfermedades`)
        .pipe(map((r) => r.data), shareReplay(1));
    }
    return this.enfermedadesGuardadas$;
  }

  obtenerEnfermedad(id: number): Observable<EnfermedadDetalle> {
    return this.http.get<Respuesta<EnfermedadDetalle>>(`${API_URL}/enfermedades/${id}`).pipe(map((r) => r.data));
  }

  vincularReferencia(enfermedadId: number, referenciaId: number): Observable<Referencia[]> {
    return this.http
      .post<Respuesta<Referencia[]>>(`${API_URL}/enfermedades/${enfermedadId}/referencias`, { referenciaId })
      .pipe(map((r) => r.data));
  }

  desvincularReferencia(enfermedadId: number, referenciaId: number): Observable<Referencia[]> {
    return this.http
      .delete<Respuesta<Referencia[]>>(`${API_URL}/enfermedades/${enfermedadId}/referencias/${referenciaId}`)
      .pipe(map((r) => r.data));
  }

  // ---------- Referencias ----------

  listarReferencias(): Observable<Referencia[]> {
    return this.http.get<Respuesta<Referencia[]>>(`${API_URL}/referencias`).pipe(map((r) => r.data));
  }

  obtenerReferencia(id: number): Observable<Referencia> {
    return this.http.get<Respuesta<Referencia>>(`${API_URL}/referencias/${id}`).pipe(map((r) => r.data));
  }

  crearReferencia(datos: ReferenciaDatos): Observable<Referencia> {
    return this.http.post<Respuesta<Referencia>>(`${API_URL}/referencias`, datos).pipe(map((r) => r.data));
  }

  actualizarReferencia(id: number, datos: ReferenciaDatos): Observable<Referencia> {
    return this.http.put<Respuesta<Referencia>>(`${API_URL}/referencias/${id}`, datos).pipe(map((r) => r.data));
  }

  cambiarEstadoReferencia(id: number, activo: boolean): Observable<Referencia> {
    return this.http.patch<Respuesta<Referencia>>(`${API_URL}/referencias/${id}/estado`, { activo }).pipe(map((r) => r.data));
  }

  actualizarEnfermedad(id: number, datos: Pick<Enfermedad, 'nombre' | 'agenteCausal' | 'descripcion' | 'condicionesFavorables'>): Observable<Enfermedad> {
    this.enfermedadesGuardadas$ = null; // la lista guardada ya no está al día
    return this.http.put<Respuesta<Enfermedad>>(`${API_URL}/enfermedades/${id}`, datos).pipe(map((r) => r.data));
  }

  listarRecomendaciones(enfermedadId: number): Observable<Recomendacion[]> {
    return this.http
      .get<Respuesta<Recomendacion[]>>(`${API_URL}/enfermedades/${enfermedadId}/recomendaciones`)
      .pipe(map((r) => r.data));
  }

  crearRecomendacion(enfermedadId: number, datos: RecomendacionDatos): Observable<Recomendacion> {
    return this.http
      .post<Respuesta<Recomendacion>>(`${API_URL}/enfermedades/${enfermedadId}/recomendaciones`, datos)
      .pipe(map((r) => r.data));
  }

  actualizarRecomendacion(id: number, datos: RecomendacionDatos): Observable<Recomendacion> {
    return this.http.put<Respuesta<Recomendacion>>(`${API_URL}/recomendaciones/${id}`, datos).pipe(map((r) => r.data));
  }

  cambiarEstadoRecomendacion(id: number, activo: boolean): Observable<Recomendacion> {
    return this.http
      .patch<Respuesta<Recomendacion>>(`${API_URL}/recomendaciones/${id}/estado`, { activo })
      .pipe(map((r) => r.data));
  }

  /** Solo el técnico: deja su aporte oficial y la recomendación queda "validada". */
  validarRecomendacion(id: number, nota: string): Observable<Recomendacion> {
    return this.http
      .patch<Respuesta<Recomendacion>>(`${API_URL}/recomendaciones/${id}/validacion`, { nota })
      .pipe(map((r) => r.data));
  }

  listarModelos(): Observable<ModeloIa[]> {
    return this.http.get<Respuesta<ModeloIa[]>>(`${API_URL}/modelos`).pipe(map((r) => r.data));
  }
}
