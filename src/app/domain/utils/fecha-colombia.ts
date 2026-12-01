const MS_POR_DIA = 86_400_000;
const OFFSET_COLOMBIA_MS = -5 * 60 * 60 * 1000;

/**
 * Retorna la fecha calendario actual en Colombia (UTC-5, sin horario de verano) en formato AAAA-MM-DD.
 */
export function obtenerFechaHoyColombia(ahora: Date = new Date()): string {
  const col = new Date(ahora.getTime() + OFFSET_COLOMBIA_MS);
  const year = col.getUTCFullYear();
  const month = String(col.getUTCMonth() + 1).padStart(2, '0');
  const day = String(col.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calcula los días calendario entre la fecha actual en Colombia y fechaFinVigencia (AAAA-MM-DD).
 * 0 significa que vence hoy y sigue vigente hasta las 24:00 hora Colombia.
 */
export function calcularDiasParaFinVigencia(
  fechaFinVigencia: string,
  fechaHoyColombia: string = obtenerFechaHoyColombia(),
): number {
  const finMs = parsearFechaUtcMs(fechaFinVigencia);
  const hoyMs = parsearFechaUtcMs(fechaHoyColombia);
  return Math.round((finMs - hoyMs) / MS_POR_DIA);
}

export function sumarDiasFechaIso(fechaIso: string, dias: number): string {
  const ms = parsearFechaUtcMs(fechaIso) + dias * MS_POR_DIA;
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function restarUnAnioIso(fechaIso: string): string {
  const [y, m, d] = fechaIso.split('-').map(Number);
  return `${y - 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parsearFechaUtcMs(fechaIso: string): number {
  const [y, m, d] = fechaIso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
