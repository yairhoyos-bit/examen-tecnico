import { EstadoRenovacion, PolizaResumen } from './poliza.model';

export interface CampoError {
  readonly campo: string;
  readonly mensaje: string;
}

export interface ApiErrorBody {
  readonly codigo: string;
  readonly mensaje: string;
  readonly errores?: readonly CampoError[];
}

export class ApiDomainError extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    override readonly message: string,
    public readonly errores: readonly CampoError[] = [],
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiDomainError';
  }
}

export type OrdenCartera = 'fechaFinVigencia' | 'placa';

export interface FiltroCartera {
  readonly estadoRenovacion?: EstadoRenovacion;
  readonly q?: string;
  readonly campos?: string;
  readonly orden?: OrdenCartera;
  readonly limite?: number;
  readonly cursor?: string | null;
}

export interface RespuestaPaginada<T = PolizaResumen> {
  readonly total: number;
  readonly siguienteCursor: string | null;
  readonly datos: readonly T[];
}
