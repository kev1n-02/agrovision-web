// =====================================================================
// Ayudante para los mensajes de error de los formularios.
//
// Un campo puede tener dos tipos de error:
//   1. Del navegador (Validators): campo vacío, muy largo, número fuera de rango.
//   2. De la API: por ejemplo "El código P-01 ya está en uso".
// El error de la API se muestra hasta que el usuario vuelve a escribir en
// ese campo (control "pristine" = todavía no lo ha modificado).
// =====================================================================
import { AbstractControl } from '@angular/forms';

/**
 * @param control   El campo del formulario.
 * @param mensajes  Texto para cada validador, ej.: { required: 'Ingrese el nombre.' }
 * @param servidor  Mensaje que envió la API para este campo (si hubo).
 */
export function mensajeDeError(
  control: AbstractControl,
  mensajes: Record<string, string>,
  servidor?: string,
): string | null {
  if (control.touched && control.errors) {
    for (const clave of Object.keys(control.errors)) {
      if (mensajes[clave]) return mensajes[clave];
    }
  }
  return control.pristine && servidor ? servidor : null;
}
