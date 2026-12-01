import { describe, expect, it } from 'vitest';
import {
  calcularDiasParaFinVigencia,
  obtenerFechaHoyColombia,
  restarUnAnioIso,
  sumarDiasFechaIso,
} from './fecha-colombia';

describe('fecha-colombia', () => {
  it('calcula la fecha actual en Colombia (UTC-5) sin desfase de medianoche UTC', () => {
    const antesMedianocheCol = new Date('2026-12-01T04:59:00.000Z');
    const despuesMedianocheCol = new Date('2026-12-01T05:00:00.000Z');

    expect(obtenerFechaHoyColombia(antesMedianocheCol)).toBe('2026-11-30');
    expect(obtenerFechaHoyColombia(despuesMedianocheCol)).toBe('2026-12-01');
  });

  it('retorna 0 cuando la póliza vence el mismo día en Colombia', () => {
    expect(calcularDiasParaFinVigencia('2026-12-01', '2026-12-01')).toBe(0);
    expect(calcularDiasParaFinVigencia('2026-12-15', '2026-12-01')).toBe(14);
  });

  it('suma días y resta un año en formato ISO correctamente', () => {
    expect(sumarDiasFechaIso('2026-12-01', 40)).toBe('2027-01-10');
    expect(restarUnAnioIso('2026-12-01')).toBe('2025-12-01');
  });
});
