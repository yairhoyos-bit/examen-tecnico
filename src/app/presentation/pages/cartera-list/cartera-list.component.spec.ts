import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiDomainError, RespuestaPaginada } from '../../../domain/models/api-error.model';
import { PolizaResumen } from '../../../domain/models/poliza.model';
import { PolizaRepository } from '../../../domain/ports/poliza.repository';
import { CarteraListComponent } from './cartera-list.component';

describe('CarteraListComponent', () => {
  let buscarPolizasSpy: ReturnType<typeof vi.fn>;

  const crearListaMuestra = (cantidad: number): PolizaResumen[] =>
    Array.from({ length: cantidad }, (_, i) => ({
      numero: `AU-2026-${String(i).padStart(7, '0')}`,
      placa: i === 0 ? 'KJT482' : `ABC${String(100 + i)}`,
      tomador: {
        nombre:
          i === 0
            ? 'Lácteos & Derivados <La Vaca Feliz> S.A.S.'
            : `Tomador Prueba ${i}`,
      },
      fechaFinVigencia: '2026-12-05',
      estadoRenovacion: 'PENDIENTE',
    }));

  beforeEach(() => {
    vi.useFakeTimers();
    buscarPolizasSpy = vi.fn().mockReturnValue(
      of<RespuestaPaginada<PolizaResumen>>({
        total: 500,
        siguienteCursor: null,
        datos: crearListaMuestra(500),
      }),
    );

    TestBed.configureTestingModule({
      imports: [CarteraListComponent],
      providers: [
        provideRouter([]),
        {
          provide: PolizaRepository,
          useValue: {
            buscarPolizas: buscarPolizasSpy,
            obtenerPorNumero: vi.fn(),
            actualizarTomador: vi.fn(),
          },
        },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra estado de carga y luego renderiza solo la ventana virtualizada de filas', () => {
    const respuesta$ = new Subject<RespuestaPaginada<PolizaResumen>>();
    buscarPolizasSpy.mockReturnValue(respuesta$.asObservable());

    const fixture = TestBed.createComponent(CarteraListComponent);
    fixture.detectChanges();
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();

    const datos = crearListaMuestra(500);
    respuesta$.next({ total: 500, siguienteCursor: null, datos });
    respuesta$.complete();
    fixture.detectChanges();

    const filasDom = el.querySelectorAll('.poliza-fila');
    expect(filasDom.length).toBeGreaterThan(0);
    expect(filasDom.length).toBeLessThan(30);
    expect(filasDom[0].textContent).toContain('Lácteos & Derivados <La Vaca Feliz> S.A.S.');
    fixture.destroy();
  });

  it('muestra el estado vacío cuando no hay pólizas que coincidan', () => {
    buscarPolizasSpy.mockReturnValue(
      of<RespuestaPaginada<PolizaResumen>>({
        total: 0,
        siguienteCursor: null,
        datos: [],
      }),
    );

    const fixture = TestBed.createComponent(CarteraListComponent);
    fixture.detectChanges();
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('No se encontraron pólizas con los filtros actuales.');
    fixture.destroy();
  });

  it('muestra el estado de error (incluyendo 429 con Retry-After) y permite reintentar', () => {
    buscarPolizasSpy.mockReturnValueOnce(
      throwError(() => new ApiDomainError(429, 'RATE_LIMIT', 'Límite alcanzado', [], 12)),
    );

    const fixture = TestBed.createComponent(CarteraListComponent);
    fixture.detectChanges();
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const alerta = el.querySelector('[role="alert"]');
    expect(alerta?.textContent).toContain('12 segundos');
    expect(el.querySelector('.btn-reintentar')).not.toBeNull();
    fixture.destroy();
  });

  it('descarta respuestas obsoletas de búsquedas concurrentes mediante switchMap', () => {
    const primeraBusqueda$ = new Subject<RespuestaPaginada<PolizaResumen>>();
    const segundaBusqueda$ = new Subject<RespuestaPaginada<PolizaResumen>>();

    buscarPolizasSpy
      .mockReturnValueOnce(
        of<RespuestaPaginada<PolizaResumen>>({
          total: 1,
          siguienteCursor: null,
          datos: crearListaMuestra(1),
        }),
      )
      .mockReturnValueOnce(primeraBusqueda$.asObservable())
      .mockReturnValueOnce(segundaBusqueda$.asObservable());

    const fixture = TestBed.createComponent(CarteraListComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();
    vi.advanceTimersByTime(300);
    fixture.detectChanges();

    comp.alCambiarBusqueda('ABC');
    vi.advanceTimersByTime(260);
    comp.alCambiarBusqueda('KJT482');
    vi.advanceTimersByTime(260);

    // Llega tarde la primera búsqueda: no debe mostrarse
    primeraBusqueda$.next({
      total: 1,
      siguienteCursor: null,
      datos: [
        {
          numero: 'AU-2026-9999999',
          placa: 'ABC999',
          tomador: { nombre: 'Obsoleto' },
          fechaFinVigencia: '2026-12-10',
          estadoRenovacion: 'PENDIENTE',
        },
      ],
    });
    fixture.detectChanges();

    segundaBusqueda$.next({
      total: 1,
      siguienteCursor: null,
      datos: crearListaMuestra(1),
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('KJT482');
    expect(el.textContent).not.toContain('Obsoleto');
    fixture.destroy();
  });
});
