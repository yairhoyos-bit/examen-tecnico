export type EstadoRenovacion = 'PENDIENTE' | 'CONTACTADO' | 'RENOVADA' | 'NO_RENUEVA';

export type TipoCuenta = 'AHORROS' | 'CORRIENTE';

export interface BancoInfo {
  readonly codigo: string;
  readonly nombre: string;
}

export const BANCOS_COLOMBIA: readonly BancoInfo[] = [
  { codigo: '1001', nombre: 'Banco de Bogotá' },
  { codigo: '1002', nombre: 'Banco Popular' },
  { codigo: '1006', nombre: 'Itaú' },
  { codigo: '1007', nombre: 'Bancolombia' },
  { codigo: '1009', nombre: 'Citibank' },
  { codigo: '1012', nombre: 'Banco GNB Sudameris' },
  { codigo: '1013', nombre: 'BBVA Colombia' },
  { codigo: '1019', nombre: 'Scotiabank Colpatria' },
  { codigo: '1023', nombre: 'Banco de Occidente' },
  { codigo: '1032', nombre: 'Banco Caja Social' },
  { codigo: '1040', nombre: 'Banco Agrario' },
  { codigo: '1051', nombre: 'Davivienda' },
  { codigo: '1052', nombre: 'Banco AV Villas' },
  { codigo: '1062', nombre: 'Banco Falabella' },
] as const;

export interface Vehiculo {
  readonly marca: string;
  readonly linea: string;
  readonly modelo: number;
  readonly valorAsegurado: number;
}

export interface CuentaDevolucionEnmascarada {
  readonly codigoBanco: string;
  readonly tipo: TipoCuenta;
  readonly numeroEnmascarado: string;
}

export interface CuentaDevolucionInput {
  readonly codigoBanco: string;
  readonly tipo: TipoCuenta;
  readonly numero: string;
}

export interface Tomador {
  readonly nombre: string;
  readonly tipoDocumento: string;
  readonly documentoEnmascarado: string;
  readonly correo: string;
  readonly celular: string;
  readonly autorizaWhatsapp: boolean;
  readonly cuentaDevolucion: CuentaDevolucionEnmascarada | null;
}

export interface Cobertura {
  readonly codigo: string;
  readonly nombre: string;
  readonly valorAsegurado: number;
  readonly deducible: string;
}

export interface Pago {
  readonly fecha: string;
  readonly valor: number;
  readonly estado: string;
}

export interface Poliza {
  readonly numero: string;
  readonly placa: string;
  readonly vehiculo: Vehiculo;
  readonly tomador: Tomador;
  readonly fechaInicioVigencia: string;
  readonly fechaFinVigencia: string;
  readonly primaAnual: number;
  readonly estadoRenovacion: EstadoRenovacion;
  readonly coberturas: readonly Cobertura[];
  readonly pagos: readonly Pago[];
}

/**
 * Proyección mínima para la lista de cartera (Ley 1581 de 2012: solo datos necesarios).
 */
export interface PolizaResumen {
  readonly numero: string;
  readonly placa: string;
  readonly tomador: Pick<Tomador, 'nombre'>;
  readonly fechaFinVigencia: string;
  readonly estadoRenovacion: EstadoRenovacion;
}

export interface ActualizarTomadorPayload {
  readonly correo: string;
  readonly celular: string;
  readonly autorizaWhatsapp: boolean;
  readonly cuentaDevolucion: CuentaDevolucionInput | null;
}

export interface PolizaConEtag {
  readonly poliza: Poliza;
  readonly etag: string;
}

export interface TomadorActualizadoConEtag {
  readonly tomador: Tomador;
  readonly etag: string;
}
