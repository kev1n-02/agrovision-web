// =====================================================================
// Funciones de apoyo para los gráficos (sin Angular, fáciles de probar).
// =====================================================================

/**
 * Convierte 'AAAA-MM-DD', 'AAAA-MM-DD HH:MM' o 'AAAA-MM-DD HH:MM:SS' en
 * milisegundos, en hora local. Se arma por partes para que el navegador
 * no la tome como hora UTC (en Ecuador mostraría el día anterior).
 */
export function aMilisegundos(texto: string): number {
  const [fecha, hora = '00:00'] = texto.split(' ');
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const [h, m] = hora.split(':').map(Number);
  return new Date(anio, mes - 1, dia, h || 0, m || 0).getTime();
}

/**
 * Marcas "redondas" para un eje: de 0 a 23 → [0, 5, 10, 15, 20, 25].
 * Busca un paso de 1, 2 o 5 (por 10, 100...) que deje unas 4 o 5 marcas.
 */
export function marcasEje(minimo: number, maximo: number, cantidad = 4): number[] {
  if (minimo === maximo) { minimo -= 1; maximo += 1; }
  const bruto = (maximo - minimo) / cantidad;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 5, 10].map((f) => f * potencia).find((p) => p >= bruto) ?? 10 * potencia;
  const desde = Math.floor(minimo / paso) * paso;
  const hasta = Math.ceil(maximo / paso) * paso;
  const marcas: number[] = [];
  for (let v = desde; v <= hasta + paso / 2; v += paso) {
    marcas.push(Math.round(v * 1000) / 1000); // evita 0.30000000004
  }
  return marcas;
}

/** Escala lineal: lleva un valor del rango [d0, d1] al rango [r0, r1] (píxeles). */
export function escalaLineal(d0: number, d1: number, r0: number, r1: number): (v: number) => number {
  const ancho = d1 - d0 || 1;
  return (v: number) => r0 + ((v - d0) / ancho) * (r1 - r0);
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** 1730955600000 → 'lun 3' */
export function diaCorto(ms: number): string {
  const d = new Date(ms);
  return `${DIAS[d.getDay()]} ${d.getDate()}`;
}

/** 1730955600000 → '3 nov' */
export function diaMes(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${MESES[d.getMonth()]}`;
}

/** 1730955600000 → '3 nov, 14:00' */
export function diaHora(ms: number): string {
  const d = new Date(ms);
  return `${diaMes(ms)}, ${String(d.getHours()).padStart(2, '0')}:00`;
}
