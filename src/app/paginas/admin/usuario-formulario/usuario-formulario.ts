// =====================================================================
// Crear o editar un usuario (solo administrador).
//   /usuarios/nuevo        → cédula, nombres, correo, rol y contraseña
//   /usuarios/:id/editar   → nombres, correo y rol (la cédula no cambia)
// El administrador no puede cambiar su propio rol ni desactivarse.
// Al editar a otro usuario puede restablecer su contraseña: la API genera
// una temporal que se muestra UNA sola vez y el usuario debe cambiarla al
// entrar.
// =====================================================================
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/servicios/auth.service';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { UsuarioService } from '../../../core/servicios/usuario.service';
import { Rol, Usuario, UsuarioDatos } from '../../../core/modelos';
import { NOMBRE_ROL } from '../../../core/enfermedades';
import { leerError } from '../../../core/errores';
import { mensajeDeError } from '../../../compartido/formulario';

type Campo = 'cedula' | 'nombres' | 'correo' | 'rol' | 'contrasena';

@Component({
  selector: 'app-usuario-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './usuario-formulario.html',
})
export class UsuarioFormulario {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly servicio = inject(UsuarioService);
  private readonly router = inject(Router);

  readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id')) || null;
  readonly esEdicion = this.id !== null;
  /** ¿Está editando su propia cuenta? */
  readonly esUnoMismo = this.id !== null && this.id === this.auth.usuario()?.id;

  readonly usuario = signal<Usuario | null>(null);
  readonly cargando = signal(this.esEdicion);
  readonly errorCarga = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly errorGeneral = signal<string | null>(null);
  readonly erroresServidor = signal<Partial<Record<Campo, string>>>({});
  readonly verContrasena = signal(false);
  readonly confirmandoEstado = signal(false);
  readonly cambiandoEstado = signal(false);

  // Restablecer contraseña
  readonly confirmandoClave = signal(false);
  readonly restableciendo = signal(false);
  readonly claveTemporal = signal<string | null>(null);
  readonly copiada = signal(false);

  readonly nombreRol = NOMBRE_ROL;
  readonly roles: { valor: Rol; ayuda: string }[] = [
    { valor: 'PRODUCTOR', ayuda: 'Registra sus fincas y parcelas, diagnostica y ve sus informes emitidos.' },
    { valor: 'TECNICO', ayuda: 'Revisa diagnósticos, crea tratamientos y genera informes de todas las fincas.' },
    { valor: 'ADMINISTRADOR', ayuda: 'Todo lo anterior, más usuarios, biblioteca agronómica y bitácora.' },
  ];

  readonly formulario = this.fb.group({
    cedula: ['', this.esEdicion ? [] : [Validators.required, Validators.pattern(/^\d{10}$/)]],
    nombres: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    correo: ['', [Validators.required, Validators.email]],
    rol: this.fb.control<Rol>('PRODUCTOR'),
    contrasena: ['', this.esEdicion ? [] : [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)]],
  });

  private readonly mensajes: Record<Campo, Record<string, string>> = {
    cedula: { required: 'Ingrese la cédula.', pattern: 'La cédula debe tener 10 dígitos.' },
    nombres: { required: 'Ingrese los nombres.', minlength: 'Mínimo 3 caracteres.', maxlength: 'Máximo 150 caracteres.' },
    correo: { required: 'Ingrese el correo.', email: 'El correo no tiene un formato válido.' },
    rol: {},
    contrasena: {
      required: 'Ingrese una contraseña.',
      minlength: 'La contraseña debe tener al menos 8 caracteres, con letras y números.',
      pattern: 'La contraseña debe tener al menos 8 caracteres, con letras y números.',
    },
  };

  constructor() {
    if (this.id !== null) {
      this.servicio.obtener(this.id).subscribe({
        next: (u) => {
          this.usuario.set(u);
          this.formulario.patchValue({ nombres: u.nombres, correo: u.correo, rol: u.rol });
          if (this.esUnoMismo) this.formulario.controls.rol.disable();
          this.cargando.set(false);
        },
        error: (error) => {
          this.errorCarga.set(leerError(error).mensaje);
          this.cargando.set(false);
        },
      });
    }
  }

  errorDe(campo: Campo): string | null {
    return mensajeDeError(this.formulario.controls[campo], this.mensajes[campo], this.erroresServidor()[campo]);
  }

  guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const datos: UsuarioDatos = { nombres: v.nombres.trim(), correo: v.correo.trim(), rol: v.rol };
    if (!this.esEdicion) {
      datos.cedula = v.cedula.trim();
      datos.contrasena = v.contrasena;
    }

    this.guardando.set(true);
    this.errorGeneral.set(null);
    this.erroresServidor.set({});
    const peticion = this.id !== null ? this.servicio.actualizar(this.id, datos) : this.servicio.crear(datos);
    peticion.subscribe({
      next: () => {
        this.avisos.exito(this.esEdicion ? 'Usuario actualizado.' : 'Usuario creado.');
        this.router.navigate(['/usuarios']);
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

  restablecerContrasena(): void {
    if (this.id === null) return;
    this.restableciendo.set(true);
    this.servicio.restablecerContrasena(this.id).subscribe({
      next: (clave) => {
        this.claveTemporal.set(clave);
        this.restableciendo.set(false);
        this.confirmandoClave.set(false);
        this.usuario.update((u) => (u ? { ...u, debeCambiarContrasena: true } : u));
      },
      error: (error) => {
        this.avisos.error(leerError(error).mensaje);
        this.restableciendo.set(false);
      },
    });
  }

  /** Copia la contraseña temporal al portapapeles. */
  copiarClave(): void {
    const clave = this.claveTemporal();
    if (!clave) return;
    navigator.clipboard.writeText(clave).then(
      () => this.copiada.set(true),
      () => this.avisos.error('No se pudo copiar. Selecciónela y cópiela a mano.'),
    );
  }

  cambiarEstado(activo: boolean): void {
    if (this.id === null) return;
    this.cambiandoEstado.set(true);
    this.servicio.cambiarEstado(this.id, activo).subscribe({
      next: (u) => {
        this.usuario.set(u);
        this.cambiandoEstado.set(false);
        this.confirmandoEstado.set(false);
        this.avisos.exito(activo ? 'Usuario activado.' : 'Usuario desactivado: ya no puede ingresar.');
      },
      error: (error) => {
        this.avisos.error(leerError(error).mensaje);
        this.cambiandoEstado.set(false);
      },
    });
  }
}
