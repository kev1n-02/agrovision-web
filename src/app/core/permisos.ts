// =====================================================================
// Reglas de permisos para mostrar u ocultar botones en el front.
// Son las MISMAS reglas que aplica la API (Finca.puedeEditar). Aquí solo
// sirven para no mostrar botones que darían error: la API vuelve a
// revisar el permiso en cada petición.
// =====================================================================
import { Finca, UsuarioSesion } from './modelos';

/** Registrar fincas: administrador y productor (el técnico solo consulta). */
export function puedeCrearFincas(usuario: UsuarioSesion | null): boolean {
  return usuario?.rol === 'ADMINISTRADOR' || usuario?.rol === 'PRODUCTOR';
}

/** Editar una finca y sus parcelas: el administrador o el productor dueño. */
export function puedeEditarFinca(usuario: UsuarioSesion | null, finca: Finca): boolean {
  if (!usuario) return false;
  return usuario.rol === 'ADMINISTRADOR' || (usuario.rol === 'PRODUCTOR' && finca.usuarioId === usuario.id);
}
