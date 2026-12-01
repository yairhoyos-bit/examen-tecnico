import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SesionService } from '../../../application/services/sesion.service';
import { ApiDomainError } from '../../../domain/models/api-error.model';
import {
  PolizaConEtag,
  TomadorActualizadoConEtag,
} from '../../../domain/models/poliza.model';
import { PolizaRepository } from '../../../domain/ports/poliza.repository';
import { TomadorFormComponent } from './tomador-form.component';

describe('TomadorFormComponent', () => {
  let obtenerPorNumeroSpy: ReturnType<typeof vi.fn>;
  let actualizarTomadorSpy: ReturnType<typeof vi.fn>;

  const polizaMock: PolizaConEtag = {
    etag: '"v1-0048213"',
    poliza: {
      numero: 'AU-2026-0048213',
      placa: 'KJT482',
      vehiculo: { marca: 'Renault', linea: 'Duster Intens', modelo: 2023, valorAsegurado: 89500000 },
      tomador: {
        nombre: 'Lácteos & Derivados <La Vaca Feliz> S.A.S.',
        tipoDocumento: 'NIT',
        documentoEnmascarado: 'XXXXXX4417',
        correo: 'compras@lacteoslvf.example',
        celular: '3104567788',
        autorizaWhatsapp: true,
        cuentaDevolucion: {
          codigoBanco: '1007',
          tipo: 'AHORROS',
          numeroEnmascarado: 'XXXXXX4521',
        },
      },
      fechaInicioVigencia: '2025-12-01',
      fechaFinVigencia: '2026-12-01',
      primaAnual: 2845900,
      estadoRenovacion: 'PENDIENTE',
      coberturas: [],
      pagos: [],
    },
  };

  beforeEach(() => {
    obtenerPorNumeroSpy = vi.fn().mockReturnValue(of(polizaMock));
    actualizarTomadorSpy = vi.fn().mockReturnValue(
      of<TomadorActualizadoConEtag>({
        etag: '"v2-0048213"',
        tomador: {
          ...polizaMock.poliza.tomador,
          correo: 'nuevo@lacteoslvf.example',
          cuentaDevolucion: {
            codigoBanco: '1007',
            tipo: 'AHORROS',
            numeroEnmascarado: 'XXXXXX9876',
          },
        },
      }),
    );

    TestBed.configureTestingModule({
      imports: [TomadorFormComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ numero: 'AU-2026-0048213' })),
          },
        },
        {
          provide: PolizaRepository,
          useValue: {
            buscarPolizas: vi.fn(),
            obtenerPorNumero: obtenerPorNumeroSpy,
            actualizarTomador: actualizarTomadorSpy,
          },
        },
      ],
    });
  });

  it('carga la póliza, muestra la cuenta actual enmascarada y cumple etiquetas accesibles', () => {
    const fixture = TestBed.createComponent(TomadorFormComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Bancolombia · AHORROS · XXXXXX4521');

    const inputsConId = el.querySelectorAll('input[id], select[id]');
    inputsConId.forEach((control) => {
      const id = control.getAttribute('id');
      const label = el.querySelector(`label[for="${id}"]`);
      expect(label).not.toBeNull();
    });
    fixture.destroy();
  });

  it('valida celular colombiano y coincidencia de doble digitación de cuenta', () => {
    const fixture = TestBed.createComponent(TomadorFormComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.form.patchValue({
      correo: 'correo-invalido',
      celular: '12345',
      tieneCuentaDevolucion: true,
      codigoBanco: '1007',
      tipoCuenta: 'AHORROS',
      numeroCuenta: '12345678',
      confirmarNumeroCuenta: '87654321',
    });
    comp.guardar();
    fixture.detectChanges();

    expect(actualizarTomadorSpy).not.toHaveBeenCalled();
    expect(comp.mensajeErrorCampo('correo')).toContain('correo válido');
    expect(comp.mensajeErrorCampo('celular')).toContain('10 dígitos y empezar por 3');
    expect(comp.mensajeErrorCampo('confirmarNumeroCuenta')).toContain('coincidir exactamente');
    fixture.destroy();
  });

  it('envía ETag en actualización y limpia el número completo de cuenta tras guardar', () => {
    const fixture = TestBed.createComponent(TomadorFormComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.form.patchValue({
      correo: 'nuevo@lacteoslvf.example',
      celular: '3104567788',
      autorizaWhatsapp: true,
      tieneCuentaDevolucion: true,
      codigoBanco: '1007',
      tipoCuenta: 'AHORROS',
      numeroCuenta: '1122339876',
      confirmarNumeroCuenta: '1122339876',
    });
    comp.guardar();
    fixture.detectChanges();

    expect(actualizarTomadorSpy).toHaveBeenCalledWith(
      'AU-2026-0048213',
      {
        correo: 'nuevo@lacteoslvf.example',
        celular: '3104567788',
        autorizaWhatsapp: true,
        cuentaDevolucion: {
          codigoBanco: '1007',
          tipo: 'AHORROS',
          numero: '1122339876',
        },
      },
      '"v1-0048213"',
    );
    expect(comp.form.controls.numeroCuenta.value).toBe('');
    expect(comp.form.controls.confirmarNumeroCuenta.value).toBe('');
    expect(fixture.nativeElement.textContent).toContain('XXXXXX9876');
    fixture.destroy();
  });

  it('conserva los datos digitados en memoria cuando ocurre error 401 de sesión expirada', () => {
    actualizarTomadorSpy.mockReturnValueOnce(
      throwError(() => new ApiDomainError(401, 'SESION_EXPIRADA', 'Sesión expirada')),
    );

    const fixture = TestBed.createComponent(TomadorFormComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.form.patchValue({
      correo: 'borrador@empresa.example',
      celular: '3159998877',
    });
    comp.guardar();
    fixture.detectChanges();

    expect(comp.form.controls.correo.value).toBe('borrador@empresa.example');
    expect(comp.form.controls.celular.value).toBe('3159998877');
    expect(comp.errorGuardado()).toContain('sesión expiró');

    // Al cerrar sesión explícitamente sí limpia la memoria (Ley 1581)
    TestBed.inject(SesionService).cerrarSesion();
    expect(comp.poliza()).toBeNull();
    fixture.destroy();
  });
});
