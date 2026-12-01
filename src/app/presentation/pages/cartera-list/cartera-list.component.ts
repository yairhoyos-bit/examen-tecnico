import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  BehaviorSubject,
  Subject,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  of,
  switchMap,
  tap,
} from 'rxjs';
import { SesionService } from '../../../application/services/sesion.service';
import { BuscarCarteraUseCase } from '../../../application/use-cases/buscar-cartera.use-case';
import { ApiDomainError } from '../../../domain/models/api-error.model';
import { EstadoRenovacion, PolizaResumen } from '../../../domain/models/poliza.model';
import {
  calcularDiasParaFinVigencia,
  obtenerFechaHoyColombia,
} from '../../../domain/utils/fecha-colombia';

export interface PolizaFilaView {
  readonly numero: string;
  readonly placa: string;
  readonly nombreTomador: string;
  readonly fechaFinVigencia: string;
  readonly diasParaFinVigencia: number;
  readonly estadoRenovacion: EstadoRenovacion;
}

const ALTURA_FILA_PX = 64;
const OVERSCAN_FILAS = 5;
const LIMITE_INICIAL = 500;
const LIMITE_PAGINA = 1000;

@Component({
  selector: 'app-cartera-list',
  standalone: true,
  templateUrl: './cartera-list.component.html',
  styleUrl: './cartera-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarteraListComponent implements OnInit {
  private readonly buscarCarteraUseCase = inject(BuscarCarteraUseCase);
  private readonly sesionService = inject(SesionService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('viewportRef') viewportRef?: ElementRef<HTMLDivElement>;

  readonly alturaFilaPx = ALTURA_FILA_PX;

  readonly busquedaTexto = signal<string>('');
  readonly estadoFiltro = signal<EstadoRenovacion | ''>('');

  readonly filas = signal<readonly PolizaFilaView[]>([]);
  readonly totalRegistros = signal<number>(0);
  readonly siguienteCursor = signal<string | null>(null);

  readonly cargandoInicial = signal<boolean>(true);
  readonly cargandoMas = signal<boolean>(false);
  readonly errorMensaje = signal<string | null>(null);

  private readonly scrollTopSignal = signal<number>(0);
  private readonly viewportHeightSignal = signal<number>(560);

  private readonly busquedaSubject = new BehaviorSubject<string>('');
  private readonly estadoSubject = new BehaviorSubject<EstadoRenovacion | ''>('');
  private readonly recargarSubject = new Subject<void>();

  readonly alturaTotalPx = computed(() => this.filas().length * ALTURA_FILA_PX);

  readonly rangoVisible = computed(() => {
    const lista = this.filas();
    const scrollTop = this.scrollTopSignal();
    const viewportH = this.viewportHeightSignal();
    const inicio = Math.max(0, Math.floor(scrollTop / ALTURA_FILA_PX) - OVERSCAN_FILAS);
    const fin = Math.min(
      lista.length,
      Math.ceil((scrollTop + viewportH) / ALTURA_FILA_PX) + OVERSCAN_FILAS,
    );
    return {
      inicio,
      fin,
      offsetY: inicio * ALTURA_FILA_PX,
      items: lista.slice(inicio, fin),
    };
  });

  ngOnInit(): void {
    const busquedaDebounced$ = this.busquedaSubject.pipe(
      debounceTime(250),
      distinctUntilChanged(),
    );

    const estado$ = this.estadoSubject.pipe(distinctUntilChanged());

    combineLatest([busquedaDebounced$, estado$, this.recargarSubject.pipe(tap(() => undefined))])
      .pipe(
        tap(() => {
          this.cargandoInicial.set(true);
          this.errorMensaje.set(null);
          this.siguienteCursor.set(null);
          this.scrollTopSignal.set(0);
          if (this.viewportRef?.nativeElement) {
            this.viewportRef.nativeElement.scrollTop = 0;
          }
        }),
        switchMap(([q, estado]) =>
          this.buscarCarteraUseCase
            .ejecutar({
              q: q || undefined,
              estadoRenovacion: estado || undefined,
              limite: LIMITE_INICIAL,
            })
            .pipe(
              catchError((err: unknown) => {
                this.manejarError(err);
                return of(null);
              }),
            ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((respuesta) => {
        this.cargandoInicial.set(false);
        if (!respuesta) {
          this.filas.set([]);
          this.totalRegistros.set(0);
          return;
        }
        const hoyColombia = obtenerFechaHoyColombia();
        this.filas.set(respuesta.datos.map((p) => this.mapearFila(p, hoyColombia)));
        this.totalRegistros.set(respuesta.total);
        this.siguienteCursor.set(respuesta.siguienteCursor);
      });

    // Dispara la carga inicial
    this.recargarSubject.next();

    // Ley 1581 de 2012: limpiar datos en memoria al cerrar sesión
    this.sesionService.alCerrarSesion$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.filas.set([]);
        this.totalRegistros.set(0);
        this.siguienteCursor.set(null);
      });
  }

  alCambiarBusqueda(valor: string): void {
    this.busquedaTexto.set(valor);
    this.busquedaSubject.next(valor);
  }

  alCambiarEstado(valor: string): void {
    const estado = (valor as EstadoRenovacion | '') ?? '';
    this.estadoFiltro.set(estado);
    this.estadoSubject.next(estado);
  }

  reintentar(): void {
    this.recargarSubject.next();
  }

  alHacerScroll(event: Event): void {
    const el = event.target as HTMLDivElement;
    this.scrollTopSignal.set(el.scrollTop);
    if (el.clientHeight > 0 && el.clientHeight !== this.viewportHeightSignal()) {
      this.viewportHeightSignal.set(el.clientHeight);
    }

    const { fin } = this.rangoVisible();
    if (
      fin >= this.filas().length - 25 &&
      this.siguienteCursor() !== null &&
      !this.cargandoMas() &&
      !this.cargandoInicial()
    ) {
      this.cargarSiguienteBloque();
    }
  }

  abrirFormularioTomador(numero: string): void {
    this.router.navigate(['/polizas', numero, 'tomador']);
  }

  etiquetaEstado(estado: EstadoRenovacion): string {
    switch (estado) {
      case 'PENDIENTE':
        return 'Pendiente';
      case 'CONTACTADO':
        return 'Contactado';
      case 'RENOVADA':
        return 'Renovada';
      case 'NO_RENUEVA':
        return 'No renueva';
    }
  }

  etiquetaDias(dias: number): string {
    if (dias <= 0) return 'Vence hoy';
    if (dias === 1) return '1 día';
    return `${dias} días`;
  }

  private cargarSiguienteBloque(): void {
    const cursorActual = this.siguienteCursor();
    if (!cursorActual) return;

    this.cargandoMas.set(true);
    const q = this.busquedaTexto().trim();
    const estado = this.estadoFiltro();

    this.buscarCarteraUseCase
      .ejecutar({
        q: q || undefined,
        estadoRenovacion: estado || undefined,
        limite: LIMITE_PAGINA,
        cursor: cursorActual,
      })
      .pipe(
        catchError((err: unknown) => {
          this.manejarError(err);
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((respuesta) => {
        this.cargandoMas.set(false);
        if (!respuesta) return;
        const hoyColombia = obtenerFechaHoyColombia();
        const nuevas = respuesta.datos.map((p) => this.mapearFila(p, hoyColombia));
        this.filas.update((actuales) => [...actuales, ...nuevas]);
        this.siguienteCursor.set(respuesta.siguienteCursor);
      });
  }

  private mapearFila(poliza: PolizaResumen, hoyColombia: string): PolizaFilaView {
    return {
      numero: poliza.numero,
      placa: poliza.placa,
      nombreTomador: poliza.tomador.nombre,
      fechaFinVigencia: poliza.fechaFinVigencia,
      diasParaFinVigencia: calcularDiasParaFinVigencia(poliza.fechaFinVigencia, hoyColombia),
      estadoRenovacion: poliza.estadoRenovacion,
    };
  }

  private manejarError(err: unknown): void {
    if (err instanceof ApiDomainError) {
      if (err.status === 429 && err.retryAfterSeconds) {
        this.errorMensaje.set(
          `Demasiadas solicitudes. Intenta de nuevo en ${err.retryAfterSeconds} segundos.`,
        );
        return;
      }
      this.errorMensaje.set(err.message);
      return;
    }
    this.errorMensaje.set('No fue posible consultar la cartera. Intenta nuevamente.');
  }
}
