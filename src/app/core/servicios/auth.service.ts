// =====================================================================
// Servicio de sesión.
// - Inicia sesión contra la API y guarda el token en sessionStorage
//   (se borra al cerrar el navegador).
// - Guarda lo MÍNIMO del usuario (id, nombres, rol y si debe cambiar la
//   contraseña): la cédula y el correo no se guardan en el navegador.
// - Lo guardado va codificado en Base64 (como en el sistema de ventas).
//   Base64 NO es cifrado: solo evita que se lea a simple vista en F12.
//   La protección real está en la API, que revisa token y rol siempre.
// - Expone el usuario conectado como "signal": cualquier pantalla que lo
//   use se actualiza sola cuando cambia.
// =====================================================================
import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config';
import { Respuesta, Rol, Usuario, UsuarioSesion } from '../modelos';

const CLAVE_TOKEN = 'agv_s';
const CLAVE_USUARIO = 'agv_u';

/** Motivos por los que se cierra la sesión sin que el usuario lo pida. */
export type MotivoCierre = 'expirada' | 'inactividad';

/** Texto → Base64. Pasa por UTF-8 para que las tildes y la ñ no fallen. */
function aBase64(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = '';
  bytes.forEach((b) => (binario += String.fromCharCode(b)));
  return btoa(binario);
}

/** Base64 → texto (lo contrario de aBase64). */
function deBase64(codificado: string): string {
  const binario = atob(codificado);
  const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  /** Usuario conectado (null si no hay sesión). */
  readonly usuario = signal<UsuarioSesion | null>(this.leerUsuarioGuardado());

  /**
   * true si hay usuario y su token sigue vigente.
   * Es un método (no computed) porque la hora cambia: se revisa cada vez que se llama.
   */
  haySesion(): boolean {
    return this.usuario() !== null && this.tokenVigente();
  }

  /** Primer nombre, para el saludo. */
  readonly primerNombre = computed(() => this.usuario()?.nombres.split(' ')[0] ?? '');

  /** true si entró con una contraseña temporal y todavía no la cambia. */
  readonly debeCambiarContrasena = computed(() => this.usuario()?.debeCambiarContrasena === true);

  iniciarSesion(correo: string, contrasena: string): Observable<UsuarioSesion> {
    return this.http
      .post<Respuesta<{ token: string; usuario: Usuario }>>(`${API_URL}/auth/login`, { correo, contrasena })
      .pipe(
        map((respuesta) => {
          const u = respuesta.data.usuario;
          // Solo lo necesario para la pantalla: nada de cédula ni correo.
          const sesion: UsuarioSesion = { id: u.id, nombres: u.nombres, rol: u.rol, debeCambiarContrasena: u.debeCambiarContrasena };
          this.guardar(CLAVE_TOKEN, respuesta.data.token);
          this.guardar(CLAVE_USUARIO, JSON.stringify(sesion));
          this.usuario.set(sesion);
          return sesion;
        }),
      );
  }

  /** Después de cambiar la contraseña temporal, la sesión sigue sin esa marca. */
  marcarContrasenaCambiada(): void {
    const actual = this.usuario();
    if (!actual) return;
    const sesion = { ...actual, debeCambiarContrasena: false };
    this.guardar(CLAVE_USUARIO, JSON.stringify(sesion));
    this.usuario.set(sesion);
  }

  /** Borra la sesión y vuelve al login. Con motivo, el login muestra un aviso. */
  cerrarSesion(motivo?: MotivoCierre): void {
    this.borrar(CLAVE_TOKEN);
    this.borrar(CLAVE_USUARIO);
    this.usuario.set(null);
    this.router.navigate(['/login'], { queryParams: motivo ? { motivo } : {} });
  }

  token(): string | null {
    return this.leer(CLAVE_TOKEN);
  }

  tieneRol(...roles: Rol[]): boolean {
    const usuario = this.usuario();
    return usuario !== null && roles.includes(usuario.rol);
  }

  /**
   * Lee la fecha de expiración (exp) dentro del token. El token tiene tres
   * partes separadas por puntos; la del medio es JSON en base64.
   * Solo sirve para no mostrar pantallas con un token vencido: la API
   * igual verifica la firma en cada petición.
   */
  private tokenVigente(): boolean {
    const token = this.token();
    if (!token) return false;
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const datos = JSON.parse(atob(base64)) as { exp?: number };
      return !datos.exp || datos.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }

  private leerUsuarioGuardado(): UsuarioSesion | null {
    const texto = this.leer(CLAVE_USUARIO);
    try {
      return texto ? (JSON.parse(texto) as UsuarioSesion) : null;
    } catch {
      return null;
    }
  }

  // ---------- sessionStorage con Base64 ----------
  // try/catch: en navegación privada o con el almacenamiento bloqueado,
  // la sesión dura mientras la pestaña esté abierta.

  private guardar(clave: string, valor: string): void {
    try {
      sessionStorage.setItem(clave, aBase64(valor));
    } catch {
      // no se pudo guardar
    }
  }

  private leer(clave: string): string | null {
    try {
      const guardado = sessionStorage.getItem(clave);
      return guardado ? deBase64(guardado) : null;
    } catch {
      return null; // almacenamiento bloqueado o valor dañado
    }
  }

  private borrar(clave: string): void {
    try {
      sessionStorage.removeItem(clave);
    } catch {
      // nada que borrar
    }
  }
}
