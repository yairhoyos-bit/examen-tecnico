import { Injectable, OnDestroy, computed, signal } from '@angular/core';
import { Subject, Subscription, interval } from 'rxjs';

const DURACION_SESION_MS = 15 * 60 * 1000;
const UMBRAL_ADVERTENCIA_SEG = 120;

@Injectable({ providedIn: 'root' })
export class SesionService implements OnDestroy {
  private readonly expiraEnMsSignal = signal<number>(Date.now() + DURACION_SESION_MS);
  private readonly ahoraMsSignal = signal<number>(Date.now());
  private readonly expiradaSignal = signal<boolean>(false);

  private readonly cierreSesionSubject = new Subject<void>();
  readonly alCerrarSesion$ = this.cierreSesionSubject.asObservable();

  private readonly tickSubscription: Subscription;

  readonly segundosRestantes = computed(() => {
    if (this.expiradaSignal()) {
      return 0;
    }
    const diff = Math.floor((this.expiraEnMsSignal() - this.ahoraMsSignal()) / 1000);
    return Math.max(0, diff);
  });

  readonly estaExpirada = computed(
    () => this.expiradaSignal() || this.segundosRestantes() <= 0,
  );

  readonly proximaAExpirar = computed(
    () => !this.estaExpirada() && this.segundosRestantes() <= UMBRAL_ADVERTENCIA_SEG,
  );

  constructor() {
    this.asegurarCookieCsrf();
    // Un único temporizador global para toda la aplicación (previene fuga de timers).
    this.tickSubscription = interval(1000).subscribe(() => {
      const ahora = Date.now();
      this.ahoraMsSignal.set(ahora);
      if (ahora >= this.expiraEnMsSignal() && !this.expiradaSignal()) {
        this.expiradaSignal.set(true);
      }
    });
  }

  registrarActividad(fechaExpiraIso: string | null): void {
    const parsed = fechaExpiraIso ? Date.parse(fechaExpiraIso) : NaN;
    const nuevaExpiracion = Number.isFinite(parsed) ? parsed : Date.now() + DURACION_SESION_MS;
    this.expiraEnMsSignal.set(nuevaExpiracion);
    this.ahoraMsSignal.set(Date.now());
    this.expiradaSignal.set(false);
  }

  marcarExpirada(): void {
    this.expiradaSignal.set(true);
  }

  /**
   * Simula el reingreso en /portal/ingreso?retorno=... manteniendo el estado en memoria del formulario.
   */
  reautenticar(): void {
    this.asegurarCookieCsrf();
    this.expiraEnMsSignal.set(Date.now() + DURACION_SESION_MS);
    this.ahoraMsSignal.set(Date.now());
    this.expiradaSignal.set(false);
  }

  cerrarSesion(): void {
    this.expiradaSignal.set(true);
    this.limpiarCookieCsrf();
    this.cierreSesionSubject.next();
  }

  obtenerTokenCsrf(): string {
    const match = document.cookie.match(/(?:^|;\s*)csrf=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
  }

  private asegurarCookieCsrf(): void {
    if (!this.obtenerTokenCsrf() && typeof document !== 'undefined') {
      const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
      document.cookie = `csrf=${encodeURIComponent(token)}; path=/; SameSite=Strict`;
    }
  }

  private limpiarCookieCsrf(): void {
    if (typeof document !== 'undefined') {
      document.cookie = 'csrf=; path=/; Max-Age=0; SameSite=Strict';
    }
  }

  ngOnDestroy(): void {
    this.tickSubscription.unsubscribe();
    this.cierreSesionSubject.complete();
  }
}
