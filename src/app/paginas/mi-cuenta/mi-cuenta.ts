// =====================================================================
// Mi cuenta: los datos del usuario conectado y el cambio de contraseña.
// Disponible para todos los roles. Los datos se piden a la API (el
// navegador no guarda la cédula ni el correo).
// =====================================================================
import { Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { AuthService } from '../../core/servicios/auth.service';
import { AvisosService } from '../../core/servicios/avisos.service';
import { UsuarioService } from '../../core/servicios/usuario.service';
import { Usuario } from '../../core/modelos';
import { NOMBRE_ROL } from '../../core/enfermedades';
import { leerError } from '../../core/errores';
import { mensajeDeError } from '../../compartido/formulario';

type Campo = 'actual' | 'nueva' | 'repetir';

/** La contraseña nueva y su repetición deben ser iguales. */
function coinciden(grupo: AbstractControl): ValidationErrors | null {
  return grupo.get('nueva')?.value === grupo.get('repetir')?.value ? null : { noCoinciden: true };
}

@Component({
  selector: 'app-mi-cuenta',
  imports: [ReactiveFormsModule],
  templateUrl: './mi-cuenta.html',
})
export class MiCuenta {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly avisos = inject(AvisosService);
  private readonly servicio = inject(UsuarioService);
  readonly auth = inject(AuthService);

  readonly nombreRol = NOMBRE_ROL;
  readonly perfil = signal<Usuario | null>(null);
  readonly guardando = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});
  readonly ver = signal(false);

  readonly formulario = this.fb.group({
    actual: ['', [Validators.required]],
    nueva: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
    repetir: ['', [Validators.required]],
  }, { validators: coinciden });

  private readonly mensajes: Record<Campo, Record<string, string>> = {
    actual: { required: 'Ingrese su contraseña actual.' },
    nueva: {
      required: 'Ingrese la contraseña nueva.',
      minlength: 'Mínimo 8 caracteres, con letras y números.',
      pattern: 'Mínimo 8 caracteres, con letras y números.',
    },
    repetir: { required: 'Repita la contraseña nueva.' },
  };

  constructor() {
    this.servicio.perfil().subscribe({ next: (usuario) => this.perfil.set(usuario) });
  }

  errorDe(campo: Campo): string | null {
    if (campo === 'repetir' && this.formulario.controls.repetir.touched && this.formulario.errors?.['noCoinciden']
        && this.formulario.controls.repetir.value) {
      return 'Las contraseñas no coinciden.';
    }
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  cambiar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { actual, nueva } = this.formulario.getRawValue();
    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});
    this.servicio.cambiarContrasena(actual, nueva).subscribe({
      next: () => {
        this.formulario.reset();
        this.guardando.set(false);
        this.avisos.exito('Contraseña cambiada. Úsela la próxima vez que ingrese.');
      },
      error: (error) => {
        const detalle = leerError(error);
        this.errorGeneral.set(detalle.mensaje);
        this.erroresServidor.set(detalle.campos);
        this.formulario.markAsPristine();
        this.guardando.set(false);
      },
    });
  }
}
