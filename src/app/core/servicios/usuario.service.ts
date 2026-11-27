// =====================================================================
// API de administración de usuarios, bitácora y cuenta propia.
//   GET   /usuarios               lista (filtro: rol)          · admin
//   GET   /usuarios/:id           un usuario                   · admin
//   POST  /usuarios               crear                        · admin
//   PUT   /usuarios/:id           editar nombres, correo, rol  · admin
//   PATCH /usuarios/:id/estado    activar o desactivar         · admin
//   PATCH /usuarios/:id/restablecer-contrasena  temporal       · admin
//   GET   /bitacora               acciones registradas         · admin
//   GET   /auth/perfil            mis datos                    · todos
//   PATCH /auth/contrasena        cambiar mi contraseña        · todos
// =====================================================================
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config';
import { PaginaBitacora, Respuesta, Usuario, UsuarioDatos } from '../modelos';

export interface FiltroBitacora {
  desde: string;
  hasta: string;
  usuarioId?: number | null;
  accion?: string;
  pagina: number;
}

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);

  listar(): Observable<Usuario[]> {
    return this.http.get<Respuesta<Usuario[]>>(`${API_URL}/usuarios`).pipe(map((r) => r.data));
  }

  obtener(id: number): Observable<Usuario> {
    return this.http.get<Respuesta<Usuario>>(`${API_URL}/usuarios/${id}`).pipe(map((r) => r.data));
  }

  crear(datos: UsuarioDatos): Observable<Usuario> {
    return this.http.post<Respuesta<Usuario>>(`${API_URL}/usuarios`, datos).pipe(map((r) => r.data));
  }

  actualizar(id: number, datos: UsuarioDatos): Observable<Usuario> {
    return this.http.put<Respuesta<Usuario>>(`${API_URL}/usuarios/${id}`, datos).pipe(map((r) => r.data));
  }

  cambiarEstado(id: number, activo: boolean): Observable<Usuario> {
    return this.http.patch<Respuesta<Usuario>>(`${API_URL}/usuarios/${id}/estado`, { activo }).pipe(map((r) => r.data));
  }

  /** Devuelve la contraseña temporal (la API la muestra una sola vez). */
  restablecerContrasena(id: number): Observable<string> {
    return this.http
      .patch<Respuesta<{ contrasenaTemporal: string }>>(`${API_URL}/usuarios/${id}/restablecer-contrasena`, {})
      .pipe(map((r) => r.data.contrasenaTemporal));
  }

  bitacora(filtro: FiltroBitacora): Observable<PaginaBitacora> {
    const params: Record<string, string> = { desde: filtro.desde, hasta: filtro.hasta, pagina: String(filtro.pagina), tamano: '50' };
    if (filtro.usuarioId) params['usuarioId'] = String(filtro.usuarioId);
    if (filtro.accion) params['accion'] = filtro.accion;
    return this.http.get<Respuesta<PaginaBitacora>>(`${API_URL}/bitacora`, { params }).pipe(map((r) => r.data));
  }

  perfil(): Observable<Usuario> {
    return this.http.get<Respuesta<Usuario>>(`${API_URL}/auth/perfil`).pipe(map((r) => r.data));
  }

  cambiarContrasena(actual: string, nueva: string): Observable<string> {
    return this.http
      .patch<Respuesta<null>>(`${API_URL}/auth/contrasena`, { actual, nueva })
      .pipe(map((r) => r.mensaje));
  }
}
