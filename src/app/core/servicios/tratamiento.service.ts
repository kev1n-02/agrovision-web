// =====================================================================
// API de tratamientos y evaluaciones de seguimiento.
//   POST  /diagnosticos/:id/tratamientos   crear a partir de un diagnóstico revisado
//   POST  /parcelas/:id/tratamientos       crear sin diagnóstico (con enfermedadId)
//   GET   /tratamientos                    lista (filtro: estado)
//   GET   /parcelas/:id/tratamientos       tratamientos de una parcela
//   GET   /tratamientos/:id                tratamiento + evaluaciones + evolución
//   PUT   /tratamientos/:id                editar el plan
//   PATCH /tratamientos/:id/estado         cerrar o cancelar
//   POST  /tratamientos/:id/seguimientos   registrar una evaluación
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config';
import { EstadoTratamiento, EvaluacionDatos, Respuesta, Tratamiento, TratamientoCompleto, TratamientoDatos } from '../modelos';

@Injectable({ providedIn: 'root' })
export class TratamientoService {
  private readonly http = inject(HttpClient);

  crearDesdeDiagnostico(diagnosticoId: number, datos: TratamientoDatos): Observable<TratamientoCompleto> {
    return this.http
      .post<Respuesta<TratamientoCompleto>>(`${API_URL}/diagnosticos/${diagnosticoId}/tratamientos`, datos)
      .pipe(map((r) => r.data));
  }

  crearEnParcela(parcelaId: number, datos: TratamientoDatos): Observable<TratamientoCompleto> {
    return this.http
      .post<Respuesta<TratamientoCompleto>>(`${API_URL}/parcelas/${parcelaId}/tratamientos`, datos)
      .pipe(map((r) => r.data));
  }

  listar(estado: EstadoTratamiento | '' = ''): Observable<Tratamiento[]> {
    const params: Record<string, string> = estado ? { estado } : {};
    return this.http.get<Respuesta<Tratamiento[]>>(`${API_URL}/tratamientos`, { params }).pipe(map((r) => r.data));
  }

  listarPorParcela(parcelaId: number): Observable<Tratamiento[]> {
    return this.http.get<Respuesta<Tratamiento[]>>(`${API_URL}/parcelas/${parcelaId}/tratamientos`).pipe(map((r) => r.data));
  }

  obtener(id: number): Observable<TratamientoCompleto> {
    return this.http.get<Respuesta<TratamientoCompleto>>(`${API_URL}/tratamientos/${id}`).pipe(map((r) => r.data));
  }

  actualizar(id: number, datos: TratamientoDatos): Observable<TratamientoCompleto> {
    return this.http.put<Respuesta<TratamientoCompleto>>(`${API_URL}/tratamientos/${id}`, datos).pipe(map((r) => r.data));
  }

  cambiarEstado(id: number, estado: 'cerrado' | 'cancelado', fechaFin: string): Observable<TratamientoCompleto> {
    return this.http
      .patch<Respuesta<TratamientoCompleto>>(`${API_URL}/tratamientos/${id}/estado`, { estado, fechaFin })
      .pipe(map((r) => r.data));
  }

  registrarEvaluacion(id: number, datos: EvaluacionDatos): Observable<TratamientoCompleto> {
    return this.http
      .post<Respuesta<TratamientoCompleto>>(`${API_URL}/tratamientos/${id}/seguimientos`, datos)
      .pipe(map((r) => r.data));
  }
}
