// =====================================================================
// API de informes.
//   POST /parcelas/:id/informes    generar (body: { desde, hasta }) → borrador
//   GET  /informes                 lista (el productor solo ve emitidos)
//   GET  /parcelas/:id/informes    informes de una parcela
//   GET  /informes/:id             informe completo (con su contenido)
//   PUT  /informes/:id/propuesta   ajustar la propuesta de estudio (borrador)
//   PUT  /informes/:id/dictamen    dictamen y aporte del técnico (borrador)
//   POST /informes/:id/emitir      versión final (exige el dictamen)
//   GET  /informes/:id/pdf         descarga del PDF
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config';
import { DictamenDatos, Informe, InformeCompleto, PropuestaDatos, Respuesta } from '../modelos';

@Injectable({ providedIn: 'root' })
export class InformeService {
  private readonly http = inject(HttpClient);

  generar(parcelaId: number, desde: string, hasta: string): Observable<InformeCompleto> {
    return this.http
      .post<Respuesta<InformeCompleto>>(`${API_URL}/parcelas/${parcelaId}/informes`, { desde, hasta })
      .pipe(map((r) => r.data));
  }

  listar(estado: 'borrador' | 'emitido' | '' = ''): Observable<Informe[]> {
    const params: Record<string, string> = estado ? { estado } : {};
    return this.http.get<Respuesta<Informe[]>>(`${API_URL}/informes`, { params }).pipe(map((r) => r.data));
  }

  listarPorParcela(parcelaId: number): Observable<Informe[]> {
    return this.http.get<Respuesta<Informe[]>>(`${API_URL}/parcelas/${parcelaId}/informes`).pipe(map((r) => r.data));
  }

  obtener(id: number): Observable<InformeCompleto> {
    return this.http.get<Respuesta<InformeCompleto>>(`${API_URL}/informes/${id}`).pipe(map((r) => r.data));
  }

  actualizarPropuesta(id: number, datos: PropuestaDatos): Observable<InformeCompleto> {
    return this.http.put<Respuesta<InformeCompleto>>(`${API_URL}/informes/${id}/propuesta`, datos).pipe(map((r) => r.data));
  }

  guardarDictamen(id: number, datos: DictamenDatos): Observable<InformeCompleto> {
    return this.http.put<Respuesta<InformeCompleto>>(`${API_URL}/informes/${id}/dictamen`, datos).pipe(map((r) => r.data));
  }

  emitir(id: number): Observable<InformeCompleto> {
    return this.http.post<Respuesta<InformeCompleto>>(`${API_URL}/informes/${id}/emitir`, {}).pipe(map((r) => r.data));
  }

  pdf(id: number): Observable<Blob> {
    return this.http.get(`${API_URL}/informes/${id}/pdf`, { responseType: 'blob' });
  }
}
