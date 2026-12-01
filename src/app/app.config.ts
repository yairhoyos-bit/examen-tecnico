import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { PolizaRepository } from './domain/ports/poliza.repository';
import { csrfSesionInterceptor } from './infrastructure/http/csrf-sesion.interceptor';
import { PolizaHttpRepository } from './infrastructure/http/poliza-http.repository';
import { mockPolizasInterceptor } from './infrastructure/mock-api/mock-polizas.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([csrfSesionInterceptor, mockPolizasInterceptor])),
    { provide: PolizaRepository, useClass: PolizaHttpRepository },
  ],
};
