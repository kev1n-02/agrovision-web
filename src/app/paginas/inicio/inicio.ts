// =====================================================================
// Página de inicio: muestra el panel que arma la API (GET /panel).
// Orden pensado para el trabajo diario:
//   1. Saludo, clima actual del sensor y periodo (7, 30 o 90 días)
//   2. Riesgo por clima (avisa antes de que aparezcan síntomas)
//   3. Tarjetas: diagnósticos (con la variación), por revisar,
//      tratamientos activos y parcelas
//   4. Diagnósticos en el tiempo + dona de enfermedades
//   5. Últimos diagnósticos con su foto + medidores del clima ahora
//   6. Por atender, como tabla de tareas
// =====================================================================
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FotoHoja } from '../../compartido/foto-hoja/foto-hoja';
import { Origen } from '../../compartido/origen/origen';
import { CategoriaColumna, GraficoColumnas } from '../../compartido/graficos/grafico-columnas';
import { GraficoDona, ParteDona } from '../../compartido/graficos/grafico-dona';
import { MedidorArco } from '../../compartido/graficos/medidor-arco';
import { AuthService } from '../../core/servicios/auth.service';
import { PanelService } from '../../core/servicios/panel.service';
import { Alerta, Panel } from '../../core/modelos';
import { COLOR_ENFERMEDAD, NOMBRE_ESTADO_DIAGNOSTICO, NOMBRE_ROL, colorEnfermedad } from '../../core/enfermedades';
import { leerError } from '../../core/errores';
import { fechaHora, numero } from '../../core/formato';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, FotoHoja, Origen, GraficoColumnas, GraficoDona, MedidorArco],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio {
  readonly auth = inject(AuthService);
  private readonly panelServicio = inject(PanelService);

  readonly periodos = [7, 30, 90];
  readonly dias = signal(30);
  readonly panel = signal<Panel | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  // Funciones y textos que usa la plantilla
  readonly colorEnfermedad = colorEnfermedad;
  readonly nombreEstado = NOMBRE_ESTADO_DIAGNOSTICO;
  readonly nombreRol = NOMBRE_ROL;
  readonly fechaHora = fechaHora;
  readonly numero = numero;

  readonly saludo = computed(() => {
    const hora = new Date().getHours();
    if (hora < 12) return 'Buenos días';
    if (hora < 19) return 'Buenas tardes';
    return 'Buenas noches';
  });

  /** Pedazos de la dona, en el orden FIJO de los colores de cada enfermedad. */
  readonly partesDona = computed<ParteDona[]>(() => {
    const casos = new Map((this.panel()?.distribucion ?? []).map((d) => [d.codigo, d]));
    return Object.keys(COLOR_ENFERMEDAD)
      .filter((codigo) => casos.has(codigo))
      .map((codigo) => ({ etiqueta: casos.get(codigo)!.enfermedad, valor: casos.get(codigo)!.casos, color: colorEnfermedad(codigo) }));
  });

  /**
   * Variación de diagnósticos frente al periodo anterior del mismo largo.
   * Sin diagnósticos antes no se puede calcular un porcentaje: no se muestra.
   */
  readonly variacion = computed(() => {
    const t = this.panel()?.tarjetas;
    if (!t || !t.diagnosticosAnterior) return null;
    const cambio = ((t.diagnosticosPeriodo - t.diagnosticosAnterior) / t.diagnosticosAnterior) * 100;
    const texto = `${cambio > 0 ? '+' : ''}${cambio.toLocaleString('es-EC', { maximumFractionDigits: 0 })} %`;
    return { texto, sube: cambio >= 0 };
  });

  /** Alertas de riesgo por clima (van arriba, separadas de las demás). */
  readonly riesgos = computed(() => (this.panel()?.alertas ?? []).filter((a) => a.tipo === 'riesgo_clima'));
  readonly otrasAlertas = computed(() => (this.panel()?.alertas ?? []).filter((a) => a.tipo !== 'riesgo_clima'));

  /**
   * Enfermedades del gráfico, en el orden FIJO de los colores (el color
   * sigue a la enfermedad aunque cambie el periodo). El nombre sale de la
   * distribución del panel.
   */
  readonly categorias = computed<CategoriaColumna[]>(() => {
    const nombres = new Map((this.panel()?.distribucion ?? []).map((d) => [d.codigo, d.enfermedad]));
    return Object.keys(COLOR_ENFERMEDAD)
      .filter((codigo) => nombres.has(codigo))
      .map((codigo) => ({ codigo, nombre: nombres.get(codigo)!, color: colorEnfermedad(codigo) }));
  });

  constructor() {
    this.cargar();
  }

  /** Ruta del botón de cada alerta. */
  rutaAlerta(alerta: Alerta): (string | number)[] {
    const e = alerta.enlace;
    if (e.recurso === 'parcela') return ['/fincas', e.fincaId ?? 0, 'parcelas', e.id];
    return [e.recurso === 'diagnostico' ? '/diagnosticos' : '/tratamientos', e.id];
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.panelServicio.obtener(this.dias()).subscribe({
      next: (panel) => {
        this.panel.set(panel);
        this.cargando.set(false);
      },
      error: (error) => {
        this.error.set(leerError(error).mensaje);
        this.cargando.set(false);
      },
    });
  }

  cambiarPeriodo(dias: number): void {
    if (dias === this.dias()) return;
    this.dias.set(dias);
    this.cargar();
  }

  /** '2026-11-25 19:58:00' → 'hace 5 min' */
  hace(fecha: string): string {
    const minutos = Math.max(0, Math.round((Date.now() - new Date(fecha.replace(' ', 'T')).getTime()) / 60000));
    if (minutos < 1) return 'hace un momento';
    if (minutos < 60) return `hace ${minutos} min`;
    return `hace ${Math.round(minutos / 60)} h`;
  }

  /** Nombre corto del tipo de asunto, para la columna "Tipo". */
  tipoAlerta(alerta: Alerta): string {
    if (alerta.tipo === 'diagnostico_sin_revisar') return 'Sin revisar';
    if (alerta.tipo === 'diagnostico_no_concluyente') return 'No concluyente';
    if (alerta.tipo === 'tratamiento_sin_seguimiento') return 'Sin seguimiento';
    return 'Riesgo';
  }

  /** 0.9946 → "99,5 %" */
  confianza(valor: number): string {
    return `${(valor * 100).toLocaleString('es-EC', { maximumFractionDigits: 1 })} %`;
  }

  iconoAlerta(alerta: Alerta): string {
    if (alerta.tipo === 'riesgo_clima') return 'bi-cloud-drizzle';
    if (alerta.tipo === 'tratamiento_sin_seguimiento') return 'bi-clipboard2-pulse';
    if (alerta.tipo === 'diagnostico_no_concluyente') return 'bi-question-circle';
    return 'bi-hourglass-split';
  }
}
