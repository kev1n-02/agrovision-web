// =====================================================================
// Pestaña "Clima y sensores" de una parcela.
//   - Resumen del clima del periodo (temperatura, humedad, luz).
//   - Por enfermedad: si hubo condiciones favorables según los umbrales
//     de la literatura (asociación, no causa).
//   - Sensores de la parcela y registro manual de mediciones mientras
//     no esté instalado el ESP32.
// =====================================================================
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService } from '../../../core/servicios/avisos.service';
import { ClimaService } from '../../../core/servicios/clima.service';
import { AnalisisClima, CondicionClima, Sensor } from '../../../core/modelos';
import { fechaHora, haceDias, hoy, humedadAbsoluta, numero } from '../../../core/formato';
import { leerError } from '../../../core/errores';

/** Fecha y hora actual para el input datetime-local: 'AAAA-MM-DDTHH:MM' */
function ahora(): string {
  const d = new Date();
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

@Component({
  selector: 'app-parcela-clima',
  imports: [ReactiveFormsModule],
  templateUrl: './parcela-clima.html',
  styleUrl: './parcela-clima.css',
})
export class ParcelaClima implements OnInit {
  private readonly clima = inject(ClimaService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly parcelaId = input.required<number>();
  /** Administrador o productor dueño, con la parcela activa. */
  readonly puedeEditar = input(false);

  readonly periodos = [7, 14, 30, 90];
  readonly dias = signal(14);
  readonly analisis = signal<AnalisisClima | null>(null);
  readonly cargandoClima = signal(true);
  readonly errorClima = signal<string | null>(null);

  readonly sensores = signal<Sensor[]>([]);
  readonly cargandoSensores = signal(true);
  readonly sensoresActivos = computed(() => this.sensores().filter((s) => s.activo));

  /** La clave del ESP32 se muestra UNA vez, justo después de crearla. */
  readonly claveNueva = signal<{ codigo: string; clave: string } | null>(null);
  readonly agregandoSensor = signal(false);
  readonly guardandoSensor = signal(false);
  readonly errorSensor = signal<string | null>(null);
  readonly guardandoMedicion = signal(false);
  readonly errorMedicion = signal<string | null>(null);

  readonly numero = numero;
  readonly fechaHora = fechaHora;
  readonly maximoFecha = ahora();

  readonly formularioSensor = this.fb.group({
    codigo: ['', [Validators.required, Validators.maxLength(30)]],
    descripcion: ['', [Validators.maxLength(100)]],
    tipo: this.fb.control<'manual' | 'automatico'>('manual'),
  });

  readonly formularioMedicion = this.fb.group({
    sensorId: this.fb.control<number | null>(null, [Validators.required]),
    fecha: [ahora(), [Validators.required]],
    temperatura: this.fb.control<number | null>(null, [Validators.min(-20), Validators.max(60)]),
    humedad: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(100)]),
    humedadAbsoluta: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(200)]),
    luminosidad: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(200000)]),
  });

  ngOnInit(): void {
    this.cargarClima();
    this.cargarSensores();
  }

  cambiarPeriodo(evento: Event): void {
    this.dias.set(Number((evento.target as HTMLSelectElement).value));
    this.cargarClima();
  }

  /** '16 a 24 °C, humedad ≥ 90 %, 6 h seguidas' */
  textoUmbral(c: CondicionClima): string {
    const u = c.umbral;
    const partes: string[] = [];
    if (u.tempMin !== null && u.tempMax !== null) partes.push(`${numero(u.tempMin, 1)} a ${numero(u.tempMax, 1)} °C`);
    else if (u.tempMin !== null) partes.push(`desde ${numero(u.tempMin, 1)} °C`);
    else if (u.tempMax !== null) partes.push(`hasta ${numero(u.tempMax, 1)} °C`);
    if (u.humedadMin !== null) partes.push(`humedad ≥ ${numero(u.humedadMin)} %`);
    if (u.horasMin !== null) partes.push(`${numero(u.horasMin, 1)} h seguidas`);
    return partes.length ? partes.join(', ') : 'Sin criterios definidos';
  }

  // ---------- Sensores ----------

  guardarSensor(): void {
    if (this.formularioSensor.invalid) {
      this.formularioSensor.markAllAsTouched();
      this.errorSensor.set('Ingrese el código del sensor (máximo 30 caracteres).');
      return;
    }
    const v = this.formularioSensor.getRawValue();
    this.guardandoSensor.set(true);
    this.errorSensor.set(null);
    this.clima.crearSensor(this.parcelaId(), { codigo: v.codigo.trim(), descripcion: v.descripcion.trim() || null, tipo: v.tipo }).subscribe({
      next: ({ sensor, clave }) => {
        this.sensores.update((lista) => [...lista, sensor]);
        if (clave) this.claveNueva.set({ codigo: sensor.codigo, clave });
        this.formularioSensor.reset({ codigo: '', descripcion: '', tipo: 'manual' });
        this.agregandoSensor.set(false);
        this.guardandoSensor.set(false);
        this.avisos.exito(`Sensor ${sensor.codigo} registrado.`);
      },
      error: (error) => {
        this.errorSensor.set(leerError(error).mensaje);
        this.guardandoSensor.set(false);
      },
    });
  }

  regenerarClave(sensor: Sensor): void {
    this.clima.regenerarClave(sensor.id).subscribe({
      next: ({ clave }) => {
        if (clave) this.claveNueva.set({ codigo: sensor.codigo, clave });
        this.avisos.exito('Clave nueva generada. La anterior ya no funciona.');
      },
      error: (error) => this.avisos.error(leerError(error).mensaje),
    });
  }

  cambiarEstadoSensor(sensor: Sensor): void {
    this.clima.cambiarEstadoSensor(sensor.id, !sensor.activo).subscribe({
      next: (actualizado) => {
        this.sensores.update((lista) => lista.map((s) => (s.id === actualizado.id ? actualizado : s)));
        this.avisos.exito(actualizado.activo ? 'Sensor activado.' : 'Sensor desactivado.');
      },
      error: (error) => this.avisos.error(leerError(error).mensaje),
    });
  }

  copiarClave(): void {
    const clave = this.claveNueva()?.clave;
    if (!clave) return;
    navigator.clipboard.writeText(clave).then(
      () => this.avisos.exito('Clave copiada.'),
      () => this.avisos.error('No se pudo copiar. Selecciónela y cópiela a mano.'),
    );
  }

  // ---------- Medición manual ----------

  /** Ayuda bajo el campo: la humedad absoluta que calculará la API si se deja vacía. */
  humedadCalculada(): string | null {
    const { temperatura, humedad } = this.formularioMedicion.getRawValue();
    if (temperatura === null || humedad === null || humedad < 0 || humedad > 100) return null;
    return `Si la deja vacía se calcula: ${numero(humedadAbsoluta(temperatura, humedad), 2)} g/m³.`;
  }

  guardarMedicion(): void {
    const v = this.formularioMedicion.getRawValue();
    if (this.formularioMedicion.invalid) {
      this.formularioMedicion.markAllAsTouched();
      this.errorMedicion.set('Revise los valores: temperatura de -20 a 60 °C, humedad relativa de 0 a 100 %, humedad absoluta de 0 a 200 g/m³ y luz de 0 a 200 000 lux.');
      return;
    }
    if (v.temperatura === null && v.humedad === null && v.humedadAbsoluta === null && v.luminosidad === null) {
      this.errorMedicion.set('Ingrese al menos un valor: temperatura, humedad o luz.');
      return;
    }
    this.guardandoMedicion.set(true);
    this.errorMedicion.set(null);
    this.clima.registrarMedicion(v.sensorId!, {
      fecha: v.fecha, temperatura: v.temperatura, humedad: v.humedad, humedadAbsoluta: v.humedadAbsoluta, luminosidad: v.luminosidad,
    }).subscribe({
      next: () => {
        this.formularioMedicion.reset({ sensorId: v.sensorId, fecha: ahora(), temperatura: null, humedad: null, humedadAbsoluta: null, luminosidad: null });
        this.guardandoMedicion.set(false);
        this.avisos.exito('Medición registrada.');
        this.cargarClima(); // el resumen se actualiza con la nueva lectura
      },
      error: (error) => {
        this.errorMedicion.set(leerError(error).mensaje);
        this.guardandoMedicion.set(false);
      },
    });
  }

  private cargarClima(): void {
    this.cargandoClima.set(true);
    this.errorClima.set(null);
    this.clima.analizar(this.parcelaId(), haceDias(this.dias() - 1), hoy()).subscribe({
      next: (analisis) => {
        this.analisis.set(analisis);
        this.cargandoClima.set(false);
      },
      error: (error) => {
        this.errorClima.set(leerError(error).mensaje);
        this.cargandoClima.set(false);
      },
    });
  }

  private cargarSensores(): void {
    this.clima.listarSensores(this.parcelaId()).subscribe({
      next: (sensores) => {
        this.sensores.set(sensores);
        const activos = sensores.filter((s) => s.activo);
        if (activos.length === 1) this.formularioMedicion.patchValue({ sensorId: activos[0].id });
        this.cargandoSensores.set(false);
      },
      error: (error) => {
        this.avisos.error(leerError(error).mensaje);
        this.cargandoSensores.set(false);
      },
    });
  }
}
