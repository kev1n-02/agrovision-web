// =====================================================================
// Página de una parcela: reúne todo lo que pasa en ella.
//   Pestañas: Diagnósticos · Tratamientos · Informes · Clima y sensores
// Desde aquí se diagnostica, se crea un tratamiento o se genera un informe
// con la parcela ya elegida.
// Ruta: /fincas/:fincaId/parcelas/:id
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../../core/servicios/auth.service';
import { DiagnosticoService } from '../../../core/servicios/diagnostico.service';
import { FincaService } from '../../../core/servicios/finca.service';
import { InformeService } from '../../../core/servicios/informe.service';
import { TratamientoService } from '../../../core/servicios/tratamiento.service';
import { Diagnostico, Finca, Informe, Parcela, Tratamiento } from '../../../core/modelos';
import { puedeEditarFinca } from '../../../core/permisos';
import {
  NOMBRE_ESTADO_DIAGNOSTICO, NOMBRE_ESTADO_INFORME, NOMBRE_ESTADO_TRATAMIENTO, colorEnfermedad,
} from '../../../core/enfermedades';
import { enPorcentaje, fecha, fechaHora, haceDias, numero, porcentaje, superficie } from '../../../core/formato';
import { leerError } from '../../../core/errores';
import { ParcelaClima } from '../clima/parcela-clima';

type Pestana = 'diagnosticos' | 'tratamientos' | 'informes' | 'clima';

@Component({
  selector: 'app-parcela-detalle',
  imports: [RouterLink, ParcelaClima],
  templateUrl: './parcela-detalle.html',
})
export class ParcelaDetalle {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fincas = inject(FincaService);
  private readonly diagnosticosServicio = inject(DiagnosticoService);
  private readonly tratamientosServicio = inject(TratamientoService);
  private readonly informesServicio = inject(InformeService);
  private readonly ruta = inject(ActivatedRoute).snapshot;
  private readonly parametros = this.ruta.paramMap;

  readonly fincaId = Number(this.parametros.get('fincaId'));
  readonly id = Number(this.parametros.get('id'));

  readonly finca = signal<Finca | null>(null);
  readonly parcela = signal<Parcela | null>(null);
  readonly diagnosticos = signal<Diagnostico[]>([]);
  readonly tratamientos = signal<Tratamiento[]>([]);
  readonly informes = signal<Informe[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  // Se puede abrir directo en una pestaña: /fincas/1/parcelas/2?pestana=clima
  readonly pestana = signal<Pestana>(
    (['diagnosticos', 'tratamientos', 'informes', 'clima'] as Pestana[]).find((p) => p === this.ruta.queryParamMap.get('pestana')) ?? 'diagnosticos');

  readonly pestanas: { id: Pestana; texto: string }[] = [
    { id: 'diagnosticos', texto: 'Diagnósticos' },
    { id: 'tratamientos', texto: 'Tratamientos' },
    { id: 'informes', texto: 'Informes' },
    { id: 'clima', texto: 'Clima y sensores' },
  ];

  readonly esTecnico = this.auth.tieneRol('ADMINISTRADOR', 'TECNICO');
  readonly puedeEditar = computed(() => {
    const f = this.finca();
    return f !== null && puedeEditarFinca(this.auth.usuario(), f);
  });
  /** Se diagnostica si la finca y la parcela están activas (y el rol puede). */
  readonly puedeDiagnosticar = computed(() =>
    !!this.finca()?.activo && !!this.parcela()?.activo && (this.esTecnico || this.puedeEditar()));

  readonly nombreEstadoDiagnostico = NOMBRE_ESTADO_DIAGNOSTICO;
  readonly nombreEstadoTratamiento = NOMBRE_ESTADO_TRATAMIENTO;
  readonly nombreEstadoInforme = NOMBRE_ESTADO_INFORME;
  readonly colorEnfermedad = colorEnfermedad;
  readonly fecha = fecha;
  readonly fechaHora = fechaHora;
  readonly numero = numero;
  readonly porcentaje = porcentaje;
  readonly enPorcentaje = enPorcentaje;
  readonly superficie = superficie;

  constructor() {
    this.cargar();
  }

  cuantos(p: Pestana): number | null {
    if (p === 'diagnosticos') return this.diagnosticos().length;
    if (p === 'tratamientos') return this.tratamientos().length;
    if (p === 'informes') return this.informes().length;
    return null;
  }

  abrir(ruta: unknown[]): void {
    this.router.navigate(ruta);
  }

  enfermedadFinal(d: Diagnostico): { nombre: string; codigo: string } {
    return d.enfermedadConfirmada
      ? { nombre: d.enfermedadConfirmada, codigo: d.codigoConfirmada ?? '' }
      : { nombre: d.enfermedad, codigo: d.codigo };
  }

  /** Todo se pide al mismo tiempo; los diagnósticos del último año (máximo que permite la API). */
  private cargar(): void {
    forkJoin({
      finca: this.fincas.obtener(this.fincaId),
      parcela: this.fincas.obtenerParcela(this.id),
      diagnosticos: this.diagnosticosServicio.listarPorParcela(this.id, { desde: haceDias(365) }),
      tratamientos: this.tratamientosServicio.listarPorParcela(this.id),
      informes: this.informesServicio.listarPorParcela(this.id),
    }).subscribe({
      next: (datos) => {
        if (datos.parcela.fincaId !== datos.finca.id) {
          this.error.set('La parcela no pertenece a esta finca.');
        } else {
          this.finca.set(datos.finca);
          this.parcela.set(datos.parcela);
          this.diagnosticos.set(datos.diagnosticos);
          this.tratamientos.set(datos.tratamientos);
          this.informes.set(datos.informes);
        }
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }
}
