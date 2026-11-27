// =====================================================================
// Bitácora (solo administrador): quién hizo qué y cuándo.
// Filtros: periodo, usuario y acción. Se muestra de 50 en 50.
// =====================================================================
import { Component, inject, signal } from '@angular/core';
import { UsuarioService } from '../../../core/servicios/usuario.service';
import { PaginaBitacora, Usuario } from '../../../core/modelos';
import { fechaHora, haceDias, hoy } from '../../../core/formato';
import { leerError } from '../../../core/errores';

@Component({
  selector: 'app-bitacora',
  templateUrl: './bitacora.html',
})
export class Bitacora {
  private readonly servicio = inject(UsuarioService);

  readonly desde = signal(haceDias(6));
  readonly hasta = signal(hoy());
  readonly usuarioId = signal<number | null>(null);
  readonly accion = signal('');
  readonly pagina = signal(1);
  readonly hoy = hoy();

  readonly resultado = signal<PaginaBitacora | null>(null);
  readonly usuarios = signal<Usuario[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly fechaHora = fechaHora;

  constructor() {
    this.servicio.listar().subscribe({ next: (lista) => this.usuarios.set(lista) });
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.bitacora({
      desde: this.desde(), hasta: this.hasta(), usuarioId: this.usuarioId(),
      accion: this.accion().trim(), pagina: this.pagina(),
    }).subscribe({
      next: (resultado) => {
        this.resultado.set(resultado);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  /** Cada cambio de filtro vuelve a la página 1. */
  filtrar(campo: 'desde' | 'hasta' | 'usuario' | 'accion', evento: Event): void {
    const valor = (evento.target as HTMLInputElement | HTMLSelectElement).value;
    if (campo === 'desde') this.desde.set(valor);
    if (campo === 'hasta') this.hasta.set(valor);
    if (campo === 'usuario') this.usuarioId.set(Number(valor) || null);
    if (campo === 'accion') this.accion.set(valor);
    this.pagina.set(1);
    this.cargar();
  }

  irAPagina(numero: number): void {
    this.pagina.set(numero);
    this.cargar();
  }

  /** 'CREAR_DIAGNOSTICO' → 'Crear diagnostico' */
  textoAccion(accion: string): string {
    const texto = accion.toLowerCase().replace(/_/g, ' ');
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
}
