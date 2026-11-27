// =====================================================================
// Cambio obligatorio de la contraseña temporal.
// Aparece cuando el usuario entra con la contraseña que le dio el
// administrador (cuenta nueva o contraseña restablecida). Hasta que la
// cambie, la API no le permite hacer nada más.
// Usa el mismo diseño que el login (login.css).
// =====================================================================
import { Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/servicios/auth.service';
import { AvisosService } from '../../core/servicios/avisos.service';
import { UsuarioService } from '../../core/servicios/usuario.service';
import { leerError } from '../../core/errores';
import { mensajeDeError } from '../../compartido/formulario';

type Campo = 'actual' | 'nueva' | 'repetir';

/** La contraseña nueva y su repetición deben ser iguales. */
function coinciden(grupo: AbstractControl): ValidationErrors | null {
  return grupo.get('nueva')?.value === grupo.get('repetir')?.value ? null : { noCoinciden: true };
}

@Component({
  selector: 'app-cambiar-contrasena',
  imports: [ReactiveFormsModule],
  templateUrl: './cambiar-contrasena.html',
  styleUrl: '../login/login.css',
})
export class CambiarContrasena {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  private readonly usuarios = inject(UsuarioService);
  readonly auth = inject(AuthService);

  readonly guardando = signal(false);
  readonly ver = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});

  readonly formulario = this.fb.group({
    actual: ['', [Validators.required]],
    nueva: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
    repetir: ['', [Validators.required]],
  }, { validators: coinciden });

  private readonly mensajes: Record<Campo, Record<string, string>> = {
    actual: { required: 'Ingrese la contraseña temporal que le entregaron.' },
    nueva: {
      required: 'Ingrese su contraseña nueva.',
      minlength: 'Mínimo 8 caracteres, con letras y números.',
      pattern: 'Mínimo 8 caracteres, con letras y números.',
    },
    repetir: { required: 'Repita la contraseña nueva.' },
  };

  constructor() {
    // Si no tiene contraseña temporal, no hay nada que hacer aquí.
    if (!this.auth.debeCambiarContrasena()) this.router.navigate(['/inicio']);
  }

  errorDe(campo: Campo): string | null {
    if (campo === 'repetir' && this.formulario.controls.repetir.touched && this.formulario.errors?.['noCoinciden']
        && this.formulario.controls.repetir.value) {
      return 'Las contraseñas no coinciden.';
    }
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const { actual, nueva } = this.formulario.getRawValue();
    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});
    this.usuarios.cambiarContrasena(actual, nueva).subscribe({
      next: () => {
        this.auth.marcarContrasenaCambiada();
        this.avisos.exito('Contraseña creada. Ya puede usar el sistema.');
        this.router.navigate(['/inicio']);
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

  salir(): void {
    this.auth.cerrarSesion();
  }
}
