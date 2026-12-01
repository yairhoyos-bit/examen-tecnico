import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, tap, throwError } from 'rxjs';
import { SesionService } from '../../application/services/sesion.service';

const METODOS_MUTACION = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const csrfSesionInterceptor: HttpInterceptorFn = (req, next) => {
  const sesionService = inject(SesionService);

  let reqModificada = req;
  if (METODOS_MUTACION.has(req.method.toUpperCase())) {
    const csrfToken = sesionService.obtenerTokenCsrf();
    if (csrfToken) {
      reqModificada = req.clone({
        setHeaders: {
          'X-CSRF-Token': csrfToken,
        },
      });
    }
  }

  return next(reqModificada).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) {
        const expira = event.headers.get('X-Sesion-Expira');
        if (expira) {
          sesionService.registrarActividad(expira);
        }
      }
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        sesionService.marcarExpirada();
      }
      return throwError(() => error);
    }),
  );
};
