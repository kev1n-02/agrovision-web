// =====================================================================
// API de diagnósticos.
//   POST  /parcelas/:id/diagnosticos   enviar la foto (campo "imagen")
//   GET   /diagnosticos                historial (filtros: estado, desde, hasta)
//   GET   /parcelas/:id/diagnosticos   historial de una parcela
//   GET   /diagnosticos/:id            diagnóstico completo
//   GET   /diagnosticos/:id/imagen     la foto (requiere token)
//   PATCH /diagnosticos/:id/revision   confirmar o corregir (técnico)
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config';
import { Diagnostico, DiagnosticoCompleto, EstadoDiagnostico, Respuesta, RevisionDatos } from '../modelos';

export interface FiltroDiagnosticos {
  estado?: EstadoDiagnostico | '';
  desde?: string;
  hasta?: string;
}

@Injectable({ providedIn: 'root' })
export class DiagnosticoService {
  private readonly http = inject(HttpClient);

  /** La foto se envía como FormData (multipart), igual que un formulario con archivo. */
  crear(parcelaId: number, imagen: File): Observable<DiagnosticoCompleto> {
    const datos = new FormData();
    datos.append('imagen', imagen);
    return this.http
      .post<Respuesta<DiagnosticoCompleto>>(`${API_URL}/parcelas/${parcelaId}/diagnosticos`, datos)
      .pipe(map((r) => r.data));
  }

  listar(filtro: FiltroDiagnosticos = {}): Observable<Diagnostico[]> {
    return this.http
      .get<Respuesta<Diagnostico[]>>(`${API_URL}/diagnosticos`, { params: this.parametros(filtro) })
      .pipe(map((r) => r.data));
  }

  listarPorParcela(parcelaId: number, filtro: FiltroDiagnosticos = {}): Observable<Diagnostico[]> {
    return this.http
      .get<Respuesta<Diagnostico[]>>(`${API_URL}/parcelas/${parcelaId}/diagnosticos`, { params: this.parametros(filtro) })
      .pipe(map((r) => r.data));
  }

  obtener(id: number): Observable<DiagnosticoCompleto> {
    return this.http.get<Respuesta<DiagnosticoCompleto>>(`${API_URL}/diagnosticos/${id}`).pipe(map((r) => r.data));
  }

  /**
   * La foto está protegida con token, por eso no se puede poner la URL
   * directo en <img src>. Se descarga como Blob (con el interceptor que
   * agrega el token) y luego se muestra con URL.createObjectURL.
   */
  imagen(id: number): Observable<Blob> {
    return this.http.get(`${API_URL}/diagnosticos/${id}/imagen`, { responseType: 'blob' });
  }

  revisar(id: number, datos: RevisionDatos): Observable<DiagnosticoCompleto> {
    return this.http
      .patch<Respuesta<DiagnosticoCompleto>>(`${API_URL}/diagnosticos/${id}/revision`, datos)
      .pipe(map((r) => r.data));
  }

  /** Solo se envían los filtros que tienen valor. */
  private parametros(filtro: FiltroDiagnosticos): Record<string, string> {
    const params: Record<string, string> = {};
    if (filtro.estado) params['estado'] = filtro.estado;
    if (filtro.desde) params['desde'] = filtro.desde;
    if (filtro.hasta) params['hasta'] = filtro.hasta;
    return params;
  }
}
