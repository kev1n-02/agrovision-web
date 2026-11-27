// =====================================================================
// Historial de diagnósticos con filtros de estado y periodo.
// El productor ve los de sus fincas; técnico y administrador, todos.
// Ruta: /diagnosticos   (opcional ?estado=pendiente, desde las alertas del inicio)
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DiagnosticoService } from '../../../core/servicios/diagnostico.service';
import { Diagnostico, EstadoDiagnostico } from '../../../core/modelos';
import { NOMBRE_ESTADO_DIAGNOSTICO, colorEnfermedad } from '../../../core/enfermedades';
import { fechaHora, haceDias, porcentaje } from '../../../core/formato';
import { leerError } from '../../../core/errores';

@Component({
  selector: 'app-diagnosticos',
  imports: [RouterLink],
  templateUrl: './diagnosticos.html',
})
export class Diagnosticos {
  private readonly servicio = inject(DiagnosticoService);
  private readonly router = inject(Router);

  readonly periodos = [
    { dias: 7, texto: 'Últimos 7 días' },
    { dias: 30, texto: 'Últimos 30 días' },
    { dias: 90, texto: 'Últimos 90 días' },
    { dias: 365, texto: 'Último año' },
  ];
  readonly estados: { valor: EstadoDiagnostico | ''; texto: string }[] = [
    { valor: '', texto: 'Todos' },
    { valor: 'pendiente', texto: 'Por revisar' },
    { valor: 'confirmado', texto: 'Confirmados' },
    { valor: 'corregido', texto: 'Corregidos' },
  ];

  readonly estado = signal<EstadoDiagnostico | ''>('');
  readonly dias = signal(30);
  readonly lista = signal<Diagnostico[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  readonly nombreEstado = NOMBRE_ESTADO_DIAGNOSTICO;
  readonly colorEnfermedad = colorEnfermedad;
  readonly fechaHora = fechaHora;
  readonly porcentaje = porcentaje;

  /** Ej.: "12 diagnósticos, 3 por revisar" */
  readonly resumen = computed(() => {
    const total = this.lista().length;
    const pendientes = this.lista().filter((d) => d.estado === 'pendiente').length;
    const texto = `${total} ${total === 1 ? 'diagnóstico' : 'diagnósticos'}`;
    return pendientes > 0 ? `${texto}, ${pendientes} por revisar` : texto;
  });

  constructor() {
    const estadoInicial = inject(ActivatedRoute).snapshot.queryParamMap.get('estado');
    if (estadoInicial === 'pendiente' || estadoInicial === 'confirmado' || estadoInicial === 'corregido') {
      this.estado.set(estadoInicial);
      this.dias.set(365);
    }
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.listar({ estado: this.estado(), desde: haceDias(this.dias() - 1) }).subscribe({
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

  cambiarEstado(evento: Event): void {
    this.estado.set((evento.target as HTMLSelectElement).value as EstadoDiagnostico | '');
    this.cargar();
  }

  cambiarPeriodo(evento: Event): void {
    this.dias.set(Number((evento.target as HTMLSelectElement).value));
    this.cargar();
  }

  abrir(id: number): void {
    this.router.navigate(['/diagnosticos', id]);
  }

  /** La enfermedad que vale: la del técnico si la corrigió; si no, la del modelo. */
  enfermedadFinal(d: Diagnostico): { nombre: string; codigo: string } {
    return d.enfermedadConfirmada
      ? { nombre: d.enfermedadConfirmada, codigo: d.codigoConfirmada ?? '' }
      : { nombre: d.enfermedad, codigo: d.codigo };
  }
}
