// =====================================================================
// Administración de usuarios (solo administrador).
// Lista con búsqueda y filtro por rol. Crear y editar en el formulario.
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UsuarioService } from '../../../core/servicios/usuario.service';
import { Rol, Usuario } from '../../../core/modelos';
import { NOMBRE_ROL } from '../../../core/enfermedades';
import { leerError } from '../../../core/errores';

@Component({
  selector: 'app-usuarios',
  imports: [RouterLink],
  templateUrl: './usuarios.html',
})
export class Usuarios {
  private readonly servicio = inject(UsuarioService);
  private readonly router = inject(Router);

  readonly lista = signal<Usuario[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly busqueda = signal('');
  readonly rol = signal<Rol | ''>('');

  readonly nombreRol = NOMBRE_ROL;
  readonly roles: Rol[] = ['ADMINISTRADOR', 'TECNICO', 'PRODUCTOR'];

  readonly visibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return this.lista().filter((u) =>
      (!this.rol() || u.rol === this.rol())
      && (!texto || `${u.nombres} ${u.correo} ${u.cedula}`.toLowerCase().includes(texto)));
  });

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.listar().subscribe({
      next: (lista) => {
        this.lista.set(lista);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  buscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
  }

  cambiarRol(evento: Event): void {
    this.rol.set((evento.target as HTMLSelectElement).value as Rol | '');
  }

  abrir(id: number): void {
    this.router.navigate(['/usuarios', id, 'editar']);
  }
}
