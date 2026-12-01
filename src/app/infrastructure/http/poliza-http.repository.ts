import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import {
  ApiDomainError,
  ApiErrorBody,
  FiltroCartera,
  RespuestaPaginada,
} from '../../domain/models/api-error.model';
import {
  ActualizarTomadorPayload,
  Poliza,
  PolizaConEtag,
  PolizaResumen,
  Tomador,
  TomadorActualizadoConEtag,
} from '../../domain/models/poliza.model';
import { PolizaRepository } from '../../domain/ports/poliza.repository';

@Injectable()
export class PolizaHttpRepository extends PolizaRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/v1/polizas';

  buscarPolizas(filtro: FiltroCartera): Observable<RespuestaPaginada<PolizaResumen>> {
    let params = new HttpParams();

    if (filtro.estadoRenovacion) {
      params = params.set('estadoRenovacion', filtro.estadoRenovacion);
    }
    if (filtro.q && filtro.q.trim().length > 0) {
      params = params.set('q', filtro.q.trim());
    }
    if (filtro.campos) {
      params = params.set('campos', filtro.campos);
    }
    if (filtro.orden) {
      params = params.set('orden', filtro.orden);
    }
    if (filtro.limite !== undefined) {
      params = params.set('limite', String(filtro.limite));
    }
    if (filtro.cursor) {
      params = params.set('cursor', filtro.cursor);
    }

    return this.http
      .get<RespuestaPaginada<PolizaResumen>>(this.baseUrl, { params })
      .pipe(catchError((err) => throwError(() => this.mapearError(err))));
  }

  obtenerPorNumero(numero: string): Observable<PolizaConEtag> {
    return this.http
      .get<Poliza>(`${this.baseUrl}/${encodeURIComponent(numero)}`, { observe: 'response' })
      .pipe(
        map((resp: HttpResponse<Poliza>) => ({
          poliza: resp.body as Poliza,
          etag: resp.headers.get('ETag') ?? '',
        })),
        catchError((err) => throwError(() => this.mapearError(err))),
      );
  }

  actualizarTomador(
    numero: string,
    payload: ActualizarTomadorPayload,
    etag: string,
  ): Observable<TomadorActualizadoConEtag> {
    const headers = new HttpHeaders({
      'If-Match': etag,
    });

    return this.http
      .put<Tomador>(`${this.baseUrl}/${encodeURIComponent(numero)}/tomador`, payload, {
        headers,
        observe: 'response',
      })
      .pipe(
        map((resp: HttpResponse<Tomador>) => ({
          tomador: resp.body as Tomador,
          etag: resp.headers.get('ETag') ?? '',
        })),
        catchError((err) => throwError(() => this.mapearError(err))),
      );
  }

  private mapearError(err: unknown): ApiDomainError {
    if (err instanceof ApiDomainError) {
      return err;
    }
    if (err instanceof HttpErrorResponse) {
      const body = (err.error ?? {}) as Partial<ApiErrorBody>;
      const retryAfterRaw = err.headers?.get('Retry-After');
      const retryAfter = retryAfterRaw ? Number(retryAfterRaw) : undefined;

      return new ApiDomainError(
        err.status || 0,
        body.codigo ?? `HTTP_${err.status || 0}`,
        body.mensaje ?? err.message ?? 'Error de comunicación con el servidor.',
        body.errores ?? [],
        Number.isFinite(retryAfter) ? retryAfter : undefined,
      );
    }
    return new ApiDomainError(0, 'ERROR_DESCONOCIDO', 'Ocurrió un error inesperado.');
  }
}
