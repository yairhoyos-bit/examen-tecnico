import {
  HttpErrorResponse,
  HttpHeaders,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, of, throwError } from 'rxjs';
import { SesionService } from '../../application/services/sesion.service';
import { ApiErrorBody, CampoError } from '../../domain/models/api-error.model';
import { ActualizarTomadorPayload, BANCOS_COLOMBIA } from '../../domain/models/poliza.model';
import {
  PolizaInterna,
  construirPolizaCompleta,
  generarCarteraSintetica,
} from './cartera-generator';

const DURACION_SESION_MS = 15 * 60 * 1000;
const CODIGOS_BANCO_VALIDOS = new Set(BANCOS_COLOMBIA.map((b) => b.codigo));
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_CELULAR_CO = /^3\d{9}$/;
const REGEX_CUENTA = /^\d{6,17}$/;

let cacheCartera: PolizaInterna[] | null = null;
let indicePorNumero: Map<string, PolizaInterna> | null = null;
let contadorVersionEtag = 2;

function obtenerCarteraOrdenada(): PolizaInterna[] {
  if (!cacheCartera) {
    cacheCartera = generarCarteraSintetica().sort((a, b) =>
      a.fechaFinVigencia.localeCompare(b.fechaFinVigencia) || a.numero.localeCompare(b.numero),
    );
    indicePorNumero = new Map(cacheCartera.map((p) => [p.numero, p]));
  }
  return cacheCartera;
}

function obtenerIndicePorNumero(): Map<string, PolizaInterna> {
  obtenerCarteraOrdenada();
  return indicePorNumero!;
}

function headersBase(extra?: Record<string, string>): HttpHeaders {
  const expira = new Date(Date.now() + DURACION_SESION_MS).toISOString();
  return new HttpHeaders({
    'X-Sesion-Expira': expira,
    ...(extra ?? {}),
  });
}

function errorHttp(
  status: number,
  body: ApiErrorBody,
  extraHeaders?: Record<string, string>,
) {
  return throwError(
    () =>
      new HttpErrorResponse({
        status,
        statusText: body.codigo,
        error: body,
        headers: new HttpHeaders(extraHeaders),
      }),
  );
}

export const mockPolizasInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/v1/polizas')) {
    return next(req);
  }

  const sesionService = inject(SesionService);

  if (sesionService.estaExpirada()) {
    return errorHttp(401, {
      codigo: 'SESION_EXPIRADA',
      mensaje: 'Tu sesión expiró. Vuelve a ingresar para continuar.',
    }).pipe(delay(60));
  }

  // Simula 503 intermitente (~1 % de las peticiones según contrato)
  if (Math.random() < 0.01) {
    return errorHttp(503, {
      codigo: 'SERVICIO_NO_DISPONIBLE',
      mensaje: 'El servicio está temporalmente ocupado. Intenta nuevamente.',
    }).pipe(delay(80));
  }

  // 1) GET /v1/polizas
  if (req.method === 'GET' && req.url === '/v1/polizas') {
    const cartera = obtenerCarteraOrdenada();
    const estado = req.params.get('estadoRenovacion');
    const q = (req.params.get('q') ?? '').trim().toUpperCase();
    const orden = req.params.get('orden') ?? 'fechaFinVigencia';
    const camposParam = req.params.get('campos');
    const limiteRaw = Number(req.params.get('limite') ?? '100');
    const limite = Math.min(5000, Math.max(1, Number.isFinite(limiteRaw) ? limiteRaw : 100));
    const cursorRaw = Number(req.params.get('cursor') ?? '0');
    const offset = Number.isFinite(cursorRaw) && cursorRaw >= 0 ? cursorRaw : 0;

    let filtradas = cartera;
    if (estado || q) {
      filtradas = cartera.filter((p) => {
        if (estado && p.estadoRenovacion !== estado) return false;
        if (q) {
          const coincidePlaca = p.placa.includes(q);
          const coincideDoc = p.tomador.documentoReal.toUpperCase().includes(q);
          return coincidePlaca || coincideDoc;
        }
        return true;
      });
    }

    if (orden === 'placa') {
      filtradas = [...filtradas].sort((a, b) => a.placa.localeCompare(b.placa));
    }

    const total = filtradas.length;
    const porcion = filtradas.slice(offset, offset + limite);
    const siguienteOffset = offset + porcion.length;
    const siguienteCursor = siguienteOffset < total ? String(siguienteOffset) : null;

    const camposSet = camposParam
      ? new Set(camposParam.split(',').map((c) => c.trim()))
      : null;

    const datos = porcion.map((p) => {
      if (!camposSet) {
        return construirPolizaCompleta(p);
      }
      const item: Record<string, unknown> = {};
      if (camposSet.has('numero')) item['numero'] = p.numero;
      if (camposSet.has('placa')) item['placa'] = p.placa;
      if (camposSet.has('tomador')) item['tomador'] = { nombre: p.tomador.nombre };
      if (camposSet.has('fechaFinVigencia')) item['fechaFinVigencia'] = p.fechaFinVigencia;
      if (camposSet.has('estadoRenovacion')) item['estadoRenovacion'] = p.estadoRenovacion;
      if (camposSet.has('primaAnual')) item['primaAnual'] = p.primaAnual;
      return item;
    });

    const latenciaMs = q ? 160 : 90;
    return of(
      new HttpResponse({
        status: 200,
        body: { total, siguienteCursor, datos },
        headers: headersBase(),
      }),
    ).pipe(delay(latenciaMs));
  }

  // 2) GET /v1/polizas/{numero}
  const matchDetalle = req.url.match(/^\/v1\/polizas\/([^/]+)$/);
  if (req.method === 'GET' && matchDetalle) {
    const numero = decodeURIComponent(matchDetalle[1]);
    const interna = obtenerIndicePorNumero().get(numero);

    if (!interna) {
      return errorHttp(404, {
        codigo: 'POLIZA_NO_ENCONTRADA',
        mensaje: `No existe la póliza ${numero}.`,
      }).pipe(delay(80));
    }

    return of(
      new HttpResponse({
        status: 200,
        body: construirPolizaCompleta(interna),
        headers: headersBase({ ETag: interna.etag }),
      }),
    ).pipe(delay(90));
  }

  // 3) PUT /v1/polizas/{numero}/tomador
  const matchPut = req.url.match(/^\/v1\/polizas\/([^/]+)\/tomador$/);
  if (req.method === 'PUT' && matchPut) {
    const csrf = req.headers.get('X-CSRF-Token');
    if (!csrf) {
      return errorHttp(403, {
        codigo: 'CSRF_INVALIDO',
        mensaje: 'Falta el encabezado X-CSRF-Token.',
      }).pipe(delay(60));
    }

    const numero = decodeURIComponent(matchPut[1]);
    const interna = obtenerIndicePorNumero().get(numero);
    if (!interna) {
      return errorHttp(404, {
        codigo: 'POLIZA_NO_ENCONTRADA',
        mensaje: `No existe la póliza ${numero}.`,
      }).pipe(delay(60));
    }

    const ifMatch = req.headers.get('If-Match');
    if (!ifMatch || ifMatch !== interna.etag) {
      return errorHttp(412, {
        codigo: 'PRECONDICION_FALLIDA',
        mensaje: 'La póliza fue modificada por otro usuario. Recarga los datos antes de guardar.',
      }).pipe(delay(60));
    }

    const payload = req.body as ActualizarTomadorPayload;
    const errores: CampoError[] = [];

    if (!payload.correo || !REGEX_EMAIL.test(payload.correo.trim())) {
      errores.push({ campo: 'correo', mensaje: 'Ingresa un correo electrónico válido.' });
    }
    if (!payload.celular || !REGEX_CELULAR_CO.test(payload.celular.trim())) {
      errores.push({
        campo: 'celular',
        mensaje: 'El celular debe tener 10 dígitos y empezar por 3.',
      });
    }
    if (payload.cuentaDevolucion) {
      if (!CODIGOS_BANCO_VALIDOS.has(payload.cuentaDevolucion.codigoBanco)) {
        errores.push({ campo: 'codigoBanco', mensaje: 'Selecciona un banco válido.' });
      }
      if (
        payload.cuentaDevolucion.tipo !== 'AHORROS' &&
        payload.cuentaDevolucion.tipo !== 'CORRIENTE'
      ) {
        errores.push({ campo: 'tipo', mensaje: 'Selecciona AHORROS o CORRIENTE.' });
      }
      if (!REGEX_CUENTA.test(payload.cuentaDevolucion.numero.trim())) {
        errores.push({
          campo: 'numeroCuenta',
          mensaje: 'El número de cuenta debe tener entre 6 y 17 dígitos numéricos.',
        });
      }
    }

    if (errores.length > 0) {
      return errorHttp(400, {
        codigo: 'VALIDACION_FALLIDA',
        mensaje: 'Revisa los campos marcados antes de continuar.',
        errores,
      }).pipe(delay(80));
    }

    interna.tomador.correo = payload.correo.trim();
    interna.tomador.celular = payload.celular.trim();
    interna.tomador.autorizaWhatsapp = Boolean(payload.autorizaWhatsapp);
    interna.tomador.cuentaDevolucion = payload.cuentaDevolucion
      ? {
          codigoBanco: payload.cuentaDevolucion.codigoBanco,
          tipo: payload.cuentaDevolucion.tipo,
          numeroEnmascarado: `XXXXXX${payload.cuentaDevolucion.numero.trim().slice(-4)}`,
        }
      : null;

    interna.etag = `"v${contadorVersionEtag++}-${interna.numero}"`;

    return of(
      new HttpResponse({
        status: 200,
        body: {
          nombre: interna.tomador.nombre,
          tipoDocumento: interna.tomador.tipoDocumento,
          documentoEnmascarado: interna.tomador.documentoEnmascarado,
          correo: interna.tomador.correo,
          celular: interna.tomador.celular,
          autorizaWhatsapp: interna.tomador.autorizaWhatsapp,
          cuentaDevolucion: interna.tomador.cuentaDevolucion
            ? { ...interna.tomador.cuentaDevolucion }
            : null,
        },
        headers: headersBase({ ETag: interna.etag }),
      }),
    ).pipe(delay(100));
  }

  return next(req);
};
