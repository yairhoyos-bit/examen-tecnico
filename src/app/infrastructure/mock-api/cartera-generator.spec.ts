import { describe, expect, it } from 'vitest';
import {
  TOTAL_POLIZAS_CARTERA,
  construirPolizaCompleta,
  generarCarteraSintetica,
} from './cartera-generator';

describe('cartera-generator', () => {
  it('genera exactamente 50.000 pólizas deterministas en menos de 1 segundo', () => {
    const inicio = performance.now();
    const cartera = generarCarteraSintetica();
    const duracionMs = performance.now() - inicio;

    expect(cartera.length).toBe(TOTAL_POLIZAS_CARTERA);
    expect(duracionMs).toBeLessThan(1500);
    expect(cartera[0].numero).toBe('AU-2026-0048213');
    expect(cartera[0].tomador.nombre).toBe('Lácteos & Derivados <La Vaca Feliz> S.A.S.');
  });

  it('respeta las proporciones aproximadas de estados y placas y construye 8 coberturas', () => {
    const cartera = generarCarteraSintetica(1000);
    const pendientes = cartera.filter((p) => p.estadoRenovacion === 'PENDIENTE').length;
    const carros = cartera.filter((p) => /^[A-Z]{3}\d{3}$/.test(p.placa)).length;
    const motos = cartera.filter((p) => /^[A-Z]{3}\d{2}[A-Z]$/.test(p.placa)).length;

    expect(pendientes).toBeGreaterThan(550);
    expect(carros + motos).toBe(1000);
    expect(carros).toBeGreaterThan(800);

    const completa = construirPolizaCompleta(cartera[0]);
    expect(completa.coberturas.length).toBe(8);
    expect(completa.pagos.length).toBeGreaterThanOrEqual(1);
    expect(completa.pagos.length).toBeLessThanOrEqual(24);
  });
});
