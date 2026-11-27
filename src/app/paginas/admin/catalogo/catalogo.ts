// =====================================================================
// Biblioteca agronómica (administrador y técnico): los datos de
// referencia del sistema, cada uno con su fuente.
//   - Enfermedades que reconoce el modelo y sus recomendaciones.
//   - Referencias bibliográficas (artículos, guías, libros y normas).
//   - Umbrales de clima tomados de la literatura.
//   - Modelos de IA registrados.
// Ruta: /biblioteca (antes /catalogo; la ruta vieja redirige aquí).
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CatalogoService } from '../../../core/servicios/catalogo.service';
import { ClimaService } from '../../../core/servicios/clima.service';
import { Enfermedad, ModeloIa, Referencia, TipoReferencia, Umbral } from '../../../core/modelos';
import { NOMBRE_BIBLIOTECA, NOMBRE_TIPO_REFERENCIA, colorEnfermedad } from '../../../core/enfermedades';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { AuthService } from '../../../core/servicios/auth.service';
import { fecha, numero } from '../../../core/formato';
import { leerError } from '../../../core/errores';

type Pestana = 'enfermedades' | 'referencias' | 'umbrales' | 'modelos';

@Component({
  selector: 'app-catalogo',
  imports: [RouterLink],
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.css',
})
export class Catalogo {
  private readonly catalogo = inject(CatalogoService);
  private readonly clima = inject(ClimaService);
  private readonly avisos = inject(AvisosService);
  readonly auth = inject(AuthService);

  readonly enfermedades = signal<Enfermedad[]>([]);
  readonly umbrales = signal<Umbral[]>([]);
  readonly modelos = signal<ModeloIa[]>([]);
  readonly referencias = signal<Referencia[]>([]);
  readonly errorReferencias = signal<string | null>(null);
  /** Filtro de la pestaña de referencias ('' = todas). */
  readonly filtroTipo = signal<TipoReferencia | ''>('');
  readonly referenciasFiltradas = computed(() =>
    this.referencias().filter((r) => this.filtroTipo() === '' || r.tipo === this.filtroTipo()));
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  /** Cada sección se carga por separado: si una falla, las otras se ven igual. */
  readonly errorUmbrales = signal<string | null>(null);
  readonly errorModelos = signal<string | null>(null);
  // Se puede abrir en una pestaña concreta: /biblioteca?pestana=referencias
  readonly pestana = signal<Pestana>(
    (['enfermedades', 'referencias', 'umbrales', 'modelos'] as Pestana[])
      .find((p) => p === inject(ActivatedRoute).snapshot.queryParamMap.get('pestana')) ?? 'enfermedades');

  readonly pestanas: { id: Pestana; texto: string }[] = [
    { id: 'enfermedades', texto: 'Enfermedades' },
    { id: 'referencias', texto: 'Referencias' },
    { id: 'umbrales', texto: 'Umbrales de clima' },
    { id: 'modelos', texto: 'Modelos de IA' },
  ];

  readonly colorEnfermedad = colorEnfermedad;
  readonly numero = numero;
  readonly nombreBiblioteca = NOMBRE_BIBLIOTECA;
  readonly nombreTipoReferencia = NOMBRE_TIPO_REFERENCIA;
  readonly tiposReferencia: TipoReferencia[] = ['articulo', 'libro', 'guia_extension', 'norma'];
  /** Las métricas por enfermedad se muestran en este orden. */
  readonly clasesModelo = ['healthy', 'scab', 'rust', 'powdery_mildew', 'frog_eye_leaf_spot', 'complex'];
  readonly fecha = fecha;

  constructor() {
    this.catalogo.listarEnfermedades().subscribe({
      next: (lista) => {
        this.enfermedades.set(lista);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
    this.clima.listarUmbrales().subscribe({
      next: (lista) => this.umbrales.set(lista),
      error: (error) => this.errorUmbrales.set(leerError(error).mensaje),
    });
    this.catalogo.listarReferencias().subscribe({
      next: (lista) => this.referencias.set(lista),
      error: (error) => this.errorReferencias.set(leerError(error).mensaje),
    });
    this.catalogo.listarModelos().subscribe({
      next: (lista) => this.modelos.set(lista),
      error: (error) => this.errorModelos.set(leerError(error).mensaje),
    });
  }

  /** Cuántas referencias hay de cada tipo (para el filtro). */
  cantidad(tipo: TipoReferencia): number {
    return this.referencias().filter((r) => r.tipo === tipo).length;
  }

  cambiarEstadoReferencia(r: Referencia): void {
    this.catalogo.cambiarEstadoReferencia(r.id, !r.activo).subscribe({
      next: (actualizada) => {
        this.referencias.update((lista) => lista.map((x) => (x.id === actualizada.id ? actualizada : x)));
        this.avisos.exito(actualizada.activo ? 'Referencia activada.' : 'Referencia desactivada: ya no se puede elegir para nuevas recomendaciones.');
      },
      error: (error) => this.avisos.error(leerError(error).mensaje),
    });
  }

  /** Nombre en español de una clase del modelo, desde la lista de enfermedades. */
  nombreClase(codigo: string): string {
    return this.enfermedades().find((e) => e.codigo === codigo)?.nombre ?? codigo;
  }

  /** Muestra un valor del umbral o "no se exige" si es null. */
  valor(n: number | null, unidad: string): string {
    return n === null ? 'No se exige' : `${numero(n, 1)} ${unidad}`;
  }
}
