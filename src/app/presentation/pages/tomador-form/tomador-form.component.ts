import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { SesionService } from '../../../application/services/sesion.service';
import { ActualizarTomadorUseCase } from '../../../application/use-cases/actualizar-tomador.use-case';
import { ObtenerPolizaUseCase } from '../../../application/use-cases/obtener-poliza.use-case';
import { ApiDomainError } from '../../../domain/models/api-error.model';
import {
  ActualizarTomadorPayload,
  BANCOS_COLOMBIA,
  Poliza,
  TipoCuenta,
} from '../../../domain/models/poliza.model';

function cuentasCoincidenValidator(group: AbstractControl): ValidationErrors | null {
  const tieneCuenta = group.get('tieneCuentaDevolucion')?.value as boolean;
  if (!tieneCuenta) {
    return null;
  }
  const num = (group.get('numeroCuenta')?.value as string) ?? '';
  const confirm = (group.get('confirmarNumeroCuenta')?.value as string) ?? '';
  if (num && confirm && num !== confirm) {
    return { cuentasNoCoinciden: true };
  }
  return null;
}

@Component({
  selector: 'app-tomador-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './tomador-form.component.html',
  styleUrl: './tomador-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TomadorFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly obtenerPolizaUseCase = inject(ObtenerPolizaUseCase);
  private readonly actualizarTomadorUseCase = inject(ActualizarTomadorUseCase);
  private readonly sesionService = inject(SesionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly bancos = BANCOS_COLOMBIA;

  readonly cargando = signal<boolean>(true);
  readonly guardando = signal<boolean>(false);
  readonly poliza = signal<Poliza | null>(null);
  readonly etag = signal<string>('');
  readonly errorCarga = signal<string | null>(null);
  readonly errorGuardado = signal<string | null>(null);
  readonly mensajeExito = signal<string | null>(null);
  readonly intentoEnvio = signal<boolean>(false);

  readonly nombreBancoActual = computed(() => {
    const cuenta = this.poliza()?.tomador.cuentaDevolucion;
    if (!cuenta) return null;
    const banco = this.bancos.find((b) => b.codigo === cuenta.codigoBanco);
    return banco ? banco.nombre : cuenta.codigoBanco;
  });

  readonly form = this.fb.nonNullable.group(
    {
      correo: ['', [Validators.required, Validators.email]],
      celular: ['', [Validators.required, Validators.pattern(/^3\d{9}$/)]],
      autorizaWhatsapp: [false],
      tieneCuentaDevolucion: [false],
      codigoBanco: [''],
      tipoCuenta: ['AHORROS' as TipoCuenta],
      numeroCuenta: [''],
      confirmarNumeroCuenta: [''],
    },
    { validators: cuentasCoincidenValidator },
  );

  ngOnInit(): void {
    this.configurarValidadoresCuenta();

    this.route.paramMap
      .pipe(
        map((params) => params.get('numero') ?? ''),
        tap(() => {
          this.cargando.set(true);
          this.errorCarga.set(null);
          this.mensajeExito.set(null);
        }),
        switchMap((numero) =>
          this.obtenerPolizaUseCase.ejecutar(numero).pipe(
            catchError((err: unknown) => {
              this.errorCarga.set(
                err instanceof ApiDomainError
                  ? err.message
                  : 'No fue posible cargar la póliza.',
              );
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((resultado) => {
        this.cargando.set(false);
        if (!resultado) return;
        this.poliza.set(resultado.poliza);
        this.etag.set(resultado.etag);
        this.cargarDatosEnFormulario(resultado.poliza);
      });

    // Ley 1581 de 2012: al cerrar sesión explícitamente, limpiar datos personales en memoria
    this.sesionService.alCerrarSesion$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.poliza.set(null);
        this.etag.set('');
        this.form.reset();
      });
  }

  mostrarError(nombreCampo: string): boolean {
    const control = this.form.get(nombreCampo);
    if (!control) return false;
    return control.invalid && (control.dirty || control.touched || this.intentoEnvio());
  }

  mensajeErrorCampo(nombreCampo: string): string | null {
    const control = this.form.get(nombreCampo);
    if (!control || !this.mostrarError(nombreCampo)) {
      if (
        nombreCampo === 'confirmarNumeroCuenta' &&
        this.form.hasError('cuentasNoCoinciden') &&
        (this.form.get('confirmarNumeroCuenta')?.touched || this.intentoEnvio())
      ) {
        return 'Los dos números de cuenta deben coincidir exactamente.';
      }
      return null;
    }

    if (control.hasError('servidor')) {
      return control.getError('servidor') as string;
    }

    switch (nombreCampo) {
      case 'correo':
        if (control.hasError('required')) return 'Ingresa el correo electrónico del tomador.';
        if (control.hasError('email')) return 'Ingresa un correo válido (ejemplo: nombre@dominio.com).';
        break;
      case 'celular':
        if (control.hasError('required')) return 'Ingresa el número celular del tomador.';
        if (control.hasError('pattern')) {
          return 'El celular debe tener 10 dígitos y empezar por 3 (ejemplo: 3104567788).';
        }
        break;
      case 'codigoBanco':
        if (control.hasError('required')) return 'Selecciona el banco de la cuenta de devolución.';
        break;
      case 'numeroCuenta':
        if (control.hasError('required')) return 'Ingresa el número de cuenta.';
        if (control.hasError('pattern')) {
          return 'El número de cuenta debe tener entre 6 y 17 dígitos numéricos, sin espacios ni guiones.';
        }
        break;
      case 'confirmarNumeroCuenta':
        if (control.hasError('required')) return 'Confirma el número de cuenta digitándolo de nuevo.';
        break;
    }
    return 'Revisa este campo.';
  }

  guardar(): void {
    this.intentoEnvio.set(true);
    this.errorGuardado.set(null);
    this.mensajeExito.set(null);
    this.form.markAllAsTouched();

    if (this.form.invalid || !this.poliza()) {
      return;
    }

    const raw = this.form.getRawValue();
    const payload: ActualizarTomadorPayload = {
      correo: raw.correo.trim(),
      celular: raw.celular.trim(),
      autorizaWhatsapp: raw.autorizaWhatsapp,
      cuentaDevolucion: raw.tieneCuentaDevolucion
        ? {
            codigoBanco: raw.codigoBanco,
            tipo: raw.tipoCuenta,
            numero: raw.numeroCuenta.trim(),
          }
        : null,
    };

    this.guardando.set(true);
    this.actualizarTomadorUseCase
      .ejecutar(this.poliza()!.numero, payload, this.etag())
      .pipe(
        catchError((err: unknown) => {
          this.manejarErrorGuardado(err);
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((respuesta) => {
        this.guardando.set(false);
        if (!respuesta) return;

        const polizaActual = this.poliza();
        if (polizaActual) {
          this.poliza.set({
            ...polizaActual,
            tomador: respuesta.tomador,
          });
        }
        this.etag.set(respuesta.etag);

        // Seguridad: nunca mostrar ni retener el número completo de cuenta después de guardar
        this.form.patchValue({
          numeroCuenta: '',
          confirmarNumeroCuenta: '',
        });
        this.form.markAsPristine();
        this.intentoEnvio.set(false);
        this.mensajeExito.set(
          'Datos del tomador actualizados correctamente. La cuenta se muestra enmascarada por seguridad.',
        );
      });
  }

  private cargarDatosEnFormulario(poliza: Poliza): void {
    const cuenta = poliza.tomador.cuentaDevolucion;
    this.form.patchValue({
      correo: poliza.tomador.correo,
      celular: poliza.tomador.celular,
      autorizaWhatsapp: poliza.tomador.autorizaWhatsapp,
      tieneCuentaDevolucion: false,
      codigoBanco: cuenta?.codigoBanco ?? '',
      tipoCuenta: cuenta?.tipo ?? 'AHORROS',
      numeroCuenta: '',
      confirmarNumeroCuenta: '',
    });
  }

  private configurarValidadoresCuenta(): void {
    this.form.controls.tieneCuentaDevolucion.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((activa) => {
        const { codigoBanco, tipoCuenta, numeroCuenta, confirmarNumeroCuenta } = this.form.controls;
        if (activa) {
          codigoBanco.setValidators([Validators.required]);
          tipoCuenta.setValidators([Validators.required]);
          numeroCuenta.setValidators([Validators.required, Validators.pattern(/^\d{6,17}$/)]);
          confirmarNumeroCuenta.setValidators([Validators.required]);
        } else {
          codigoBanco.clearValidators();
          tipoCuenta.clearValidators();
          numeroCuenta.clearValidators();
          confirmarNumeroCuenta.clearValidators();
          numeroCuenta.setValue('');
          confirmarNumeroCuenta.setValue('');
        }
        codigoBanco.updateValueAndValidity();
        tipoCuenta.updateValueAndValidity();
        numeroCuenta.updateValueAndValidity();
        confirmarNumeroCuenta.updateValueAndValidity();
      });
  }

  private manejarErrorGuardado(err: unknown): void {
    if (err instanceof ApiDomainError) {
      if (err.status === 401) {
        this.errorGuardado.set(
          'Tu sesión expiró. Vuelve a ingresar en el modal sin cerrar esta ventana para conservar tus datos y guardar.',
        );
        return;
      }
      if (err.status === 400 && err.errores.length > 0) {
        for (const campoErr of err.errores) {
          const ctrl = this.form.get(campoErr.campo);
          if (ctrl) {
            ctrl.setErrors({ servidor: campoErr.mensaje });
          }
        }
      }
      this.errorGuardado.set(err.message);
      return;
    }
    this.errorGuardado.set('No fue posible guardar los cambios. Intenta nuevamente.');
  }
}
