// =====================================================================
// Comunicación con la API de fincas y parcelas.
//   GET    /fincas                     listar (el productor ve solo las suyas)
//   GET    /fincas/:id                 una finca
//   POST   /fincas                     crear
//   PUT    /fincas/:id                 editar
//   PATCH  /fincas/:id/estado          activar o desactivar
//   GET    /fincas/:id/parcelas        parcelas de una finca
//   POST   /fincas/:id/parcelas        crear parcela
//   GET    /parcelas/:id               una parcela
//   PUT    /parcelas/:id               editar parcela
//   PATCH  /parcelas/:id/estado        activar o desactivar parcela
// Cada método devuelve solo "data" de la respuesta { ok, mensaje, data }.
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config';
import { Finca, FincaDatos, Parcela, ParcelaDatos, Respuesta, Usuario } from '../modelos';

@Injectable({ providedIn: 'root' })
export class FincaService {
  private readonly http = inject(HttpClient);

  // ---------- Fincas ----------

  listar(): Observable<Finca[]> {
    return this.http.get<Respuesta<Finca[]>>(`${API_URL}/fincas`).pipe(map((r) => r.data));
  }

  obtener(id: number): Observable<Finca> {
    return this.http.get<Respuesta<Finca>>(`${API_URL}/fincas/${id}`).pipe(map((r) => r.data));
  }

  crear(datos: FincaDatos): Observable<Finca> {
    return this.http.post<Respuesta<Finca>>(`${API_URL}/fincas`, datos).pipe(map((r) => r.data));
  }

  actualizar(id: number, datos: FincaDatos): Observable<Finca> {
    return this.http.put<Respuesta<Finca>>(`${API_URL}/fincas/${id}`, datos).pipe(map((r) => r.data));
  }

  cambiarEstado(id: number, activo: boolean): Observable<Finca> {
    return this.http.patch<Respuesta<Finca>>(`${API_URL}/fincas/${id}/estado`, { activo }).pipe(map((r) => r.data));
  }

  /** Productores activos, para que el administrador elija el dueño de una finca. */
  listarProductores(): Observable<Usuario[]> {
    return this.http
      .get<Respuesta<Usuario[]>>(`${API_URL}/usuarios`, { params: { rol: 'PRODUCTOR' } })
      .pipe(map((r) => r.data.filter((u) => u.activo)));
  }

  // ---------- Parcelas ----------

  listarParcelas(fincaId: number): Observable<Parcela[]> {
    return this.http.get<Respuesta<Parcela[]>>(`${API_URL}/fincas/${fincaId}/parcelas`).pipe(map((r) => r.data));
  }

  obtenerParcela(id: number): Observable<Parcela> {
    return this.http.get<Respuesta<Parcela>>(`${API_URL}/parcelas/${id}`).pipe(map((r) => r.data));
  }

  crearParcela(fincaId: number, datos: ParcelaDatos): Observable<Parcela> {
    return this.http.post<Respuesta<Parcela>>(`${API_URL}/fincas/${fincaId}/parcelas`, datos).pipe(map((r) => r.data));
  }

  actualizarParcela(id: number, datos: ParcelaDatos): Observable<Parcela> {
    return this.http.put<Respuesta<Parcela>>(`${API_URL}/parcelas/${id}`, datos).pipe(map((r) => r.data));
  }

  cambiarEstadoParcela(id: number, activo: boolean): Observable<Parcela> {
    return this.http.patch<Respuesta<Parcela>>(`${API_URL}/parcelas/${id}/estado`, { activo }).pipe(map((r) => r.data));
  }
}
