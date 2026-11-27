// =====================================================================
// Funciones para mostrar fechas y números en español de Ecuador.
// =====================================================================

/**
 * '2019-03-15' → '15 mar 2019'
 * Si llega solo la fecha (AAAA-MM-DD), se arma con año, mes y día por
 * separado: new Date('2019-03-15') la tomaría en hora UTC y en Ecuador
 * (UTC-5) mostraría el día anterior.
 * Si llega fecha con hora (fechaCrea), sí se usa new Date: la hora ya
 * trae su zona y el navegador la pasa a la hora de Ecuador.
 */
export function fecha(texto: string | null): string {
  if (!texto) return '—';
  const opciones: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  if (texto.length > 10) {
    return new Date(texto).toLocaleDateString('es-EC', opciones);
  }
  const [anio, mes, dia] = texto.split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-EC', opciones);
}

/** 2500 → '2.500' */
export function numero(valor: number | null, decimales = 0): string {
  if (valor === null || valor === undefined) return '—';
  return valor.toLocaleString('es-EC', { maximumFractionDigits: decimales });
}

/** 2500 → '2.500 m² (0,25 ha)'. 1 hectárea = 10.000 m². */
export function superficie(metros: number): string {
  return `${numero(metros, 2)} m² (${numero(metros / 10000, 2)} ha)`;
}

/** Fecha de hoy como 'AAAA-MM-DD' (para el atributo max de los input date). */
export function hoy(): string {
  const d = new Date();
  const dosDigitos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

/** '2026-11-03 14:05:00' → '3 nov 2026, 14:05' */
export function fechaHora(texto: string | null): string {
  if (!texto) return '—';
  const d = new Date(texto.replace(' ', 'T'));
  return d.toLocaleString('es-EC', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Fecha de hace N días como 'AAAA-MM-DD' (para los filtros de periodo). */
export function haceDias(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  const dosDigitos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

/** 0.9946 → '99,5 %' */
export function porcentaje(valor: number | null, decimales = 1): string {
  if (valor === null || valor === undefined) return '—';
  return `${(valor * 100).toLocaleString('es-EC', { maximumFractionDigits: decimales })} %`;
}

/** Un valor que ya está en porcentaje: 37.5 → '37,5 %' */
export function enPorcentaje(valor: number | null): string {
  if (valor === null || valor === undefined) return '—';
  return `${valor.toLocaleString('es-EC', { maximumFractionDigits: 2 })} %`;
}

/** Descarga un archivo (Blob) en el navegador, por ejemplo el PDF del informe. */
export function descargarArchivo(contenido: Blob, nombre: string): void {
  const url = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}

/**
 * Humedad absoluta (g/m³) con temperatura (°C) y humedad relativa (%).
 * Misma fórmula de Magnus que usa la API (sensores/domain/Medicion.js);
 * aquí solo se usa para mostrar el valor mientras se escribe.
 */
export function humedadAbsoluta(temperatura: number, humedadRelativa: number): number {
  const presionSaturada = 6.112 * Math.exp((17.67 * temperatura) / (temperatura + 243.5));
  return Math.round(((presionSaturada * humedadRelativa * 2.1674) / (273.15 + temperatura)) * 100) / 100;
}
