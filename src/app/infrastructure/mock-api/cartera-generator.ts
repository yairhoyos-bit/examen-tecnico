import {
  BANCOS_COLOMBIA,
  Cobertura,
  EstadoRenovacion,
  Pago,
  Poliza,
  TipoCuenta,
} from '../../domain/models/poliza.model';
import {
  obtenerFechaHoyColombia,
  restarUnAnioIso,
  sumarDiasFechaIso,
} from '../../domain/utils/fecha-colombia';

export const SEMILLA_CARTERA = 20261201;
export const TOTAL_POLIZAS_CARTERA = 50_000;

export interface PolizaInterna {
  readonly index: number;
  readonly numero: string;
  readonly placa: string;
  readonly vehiculo: {
    readonly marca: string;
    readonly linea: string;
    readonly modelo: number;
    readonly valorAsegurado: number;
  };
  tomador: {
    readonly nombre: string;
    readonly tipoDocumento: string;
    readonly documentoReal: string;
    readonly documentoEnmascarado: string;
    correo: string;
    celular: string;
    autorizaWhatsapp: boolean;
    cuentaDevolucion: {
      readonly codigoBanco: string;
      readonly tipo: TipoCuenta;
      readonly numeroEnmascarado: string;
    } | null;
  };
  readonly fechaInicioVigencia: string;
  readonly fechaFinVigencia: string;
  readonly primaAnual: number;
  readonly estadoRenovacion: EstadoRenovacion;
  readonly cantidadPagos: number;
  etag: string;
}

const LETRAS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const MARCAS_CARRO = [
  { marca: 'Renault', linea: 'Duster Intens', valor: 89_500_000 },
  { marca: 'Chevrolet', linea: 'Onix Turbo', valor: 74_200_000 },
  { marca: 'Mazda', linea: 'CX-30 Touring', valor: 112_000_000 },
  { marca: 'Kia', linea: 'Picanto Zenith', valor: 61_800_000 },
  { marca: 'Toyota', linea: 'Corolla Cross', valor: 134_500_000 },
  { marca: 'Suzuki', linea: 'Swift Híbrido', valor: 78_900_000 },
];
const MARCAS_MOTO = [
  { marca: 'Yamaha', linea: 'FZ 250', valor: 14_500_000 },
  { marca: 'Bajaj', linea: 'Pulsar NS 200', valor: 12_800_000 },
  { marca: 'Honda', linea: 'CB 190R', valor: 13_400_000 },
  { marca: 'AKT', linea: 'NKD 125', valor: 6_900_000 },
];
const NOMBRES_PERSONA = [
  'Carlos Alberto Gómez',
  'María Fernanda Rojas',
  'Andrés Felipe Martínez',
  'Laura Valentina Díaz',
  'Juan Pablo Ramírez',
  'Claudia Patricia Vargas',
  'Santiago Restrepo',
  'Natalia Ospina',
  'Diego Alejandro Castro',
  'Paula Andrea Herrera',
];
const RAZONES_SOCIALES_ESPECIALES = [
  'Lácteos & Derivados <La Vaca Feliz> S.A.S.',
  'Transportes <Rápido & Seguro> Ltda.',
  'Inversiones A&B <Norte> S.A.S.',
  'Comercializadora Sol & Luna <Bogotá>',
  'Distribuidora <El Progreso> & Cía.',
];

function crearPrng(semillaInicial: number): () => number {
  let estado = semillaInicial >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function elegirEstado(r: number): EstadoRenovacion {
  if (r < 0.62) return 'PENDIENTE';
  if (r < 0.87) return 'CONTACTADO';
  if (r < 0.97) return 'RENOVADA';
  return 'NO_RENUEVA';
}

function generarPlaca(rand: () => number, esMoto: boolean): string {
  const l1 = LETRAS[Math.floor(rand() * LETRAS.length)];
  const l2 = LETRAS[Math.floor(rand() * LETRAS.length)];
  const l3 = LETRAS[Math.floor(rand() * LETRAS.length)];
  const d1 = Math.floor(rand() * 10);
  const d2 = Math.floor(rand() * 10);
  if (esMoto) {
    const l4 = LETRAS[Math.floor(rand() * LETRAS.length)];
    return `${l1}${l2}${l3}${d1}${d2}${l4}`;
  }
  const d3 = Math.floor(rand() * 10);
  return `${l1}${l2}${l3}${d1}${d2}${d3}`;
}

export function generarCarteraSintetica(
  cantidad: number = TOTAL_POLIZAS_CARTERA,
  semilla: number = SEMILLA_CARTERA,
): PolizaInterna[] {
  const rand = crearPrng(semilla);
  const hoyColombia = obtenerFechaHoyColombia();
  const lista: PolizaInterna[] = new Array(cantidad);

  for (let i = 0; i < cantidad; i++) {
    if (i === 0) {
      lista[i] = {
        index: 0,
        numero: 'AU-2026-0048213',
        placa: 'KJT482',
        vehiculo: {
          marca: 'Renault',
          linea: 'Duster Intens',
          modelo: 2023,
          valorAsegurado: 89_500_000,
        },
        tomador: {
          nombre: 'Lácteos & Derivados <La Vaca Feliz> S.A.S.',
          tipoDocumento: 'NIT',
          documentoReal: '9001234417',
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
        fechaInicioVigencia: restarUnAnioIso(hoyColombia),
        fechaFinVigencia: hoyColombia,
        primaAnual: 2_845_900,
        estadoRenovacion: 'PENDIENTE',
        cantidadPagos: 12,
        etag: '"v1-0048213"',
      };
      continue;
    }

    const esMoto = rand() >= 0.85;
    const placa = generarPlaca(rand, esMoto);
    const catalogo = esMoto ? MARCAS_MOTO : MARCAS_CARRO;
    const vehiculoBase = catalogo[Math.floor(rand() * catalogo.length)];
    const modelo = 2016 + Math.floor(rand() * 11);

    const diasHastaFin = Math.floor(rand() * 41); // 0 a 40 días
    const fechaFin = sumarDiasFechaIso(hoyColombia, diasHastaFin);
    const fechaInicio = restarUnAnioIso(fechaFin);

    const estadoRenovacion = elegirEstado(rand());
    const esEmpresa = rand() < 0.18;
    const nombre = esEmpresa
      ? RAZONES_SOCIALES_ESPECIALES[Math.floor(rand() * RAZONES_SOCIALES_ESPECIALES.length)]
      : `${NOMBRES_PERSONA[Math.floor(rand() * NOMBRES_PERSONA.length)]} #${i}`;

    const docNum = String(1_000_000_000 + Math.floor(rand() * 900_000_000));
    const docEnmascarado = `XXXXXX${docNum.slice(-4)}`;

    const prefijoCel = ['300', '310', '311', '315', '320', '321'][Math.floor(rand() * 6)];
    const restoCel = String(1_000_000 + Math.floor(rand() * 9_000_000));
    const celular = `${prefijoCel}${restoCel}`;

    const tieneCuenta = rand() < 0.82;
    const banco = BANCOS_COLOMBIA[Math.floor(rand() * BANCOS_COLOMBIA.length)];
    const ult4Cuenta = String(1000 + Math.floor(rand() * 9000));

    const numStr = String(100_000 + i).padStart(7, '0');
    const numero = `AU-2026-${numStr}`;

    lista[i] = {
      index: i,
      numero,
      placa,
      vehiculo: {
        marca: vehiculoBase.marca,
        linea: vehiculoBase.linea,
        modelo,
        valorAsegurado: vehiculoBase.valor,
      },
      tomador: {
        nombre,
        tipoDocumento: esEmpresa ? 'NIT' : 'CC',
        documentoReal: docNum,
        documentoEnmascarado: docEnmascarado,
        correo: `contacto${i}@ejemplo.example`,
        celular,
        autorizaWhatsapp: rand() < 0.72,
        cuentaDevolucion: tieneCuenta
          ? {
              codigoBanco: banco.codigo,
              tipo: rand() < 0.75 ? 'AHORROS' : 'CORRIENTE',
              numeroEnmascarado: `XXXXXX${ult4Cuenta}`,
            }
          : null,
      },
      fechaInicioVigencia: fechaInicio,
      fechaFinVigencia: fechaFin,
      primaAnual: Math.round(vehiculoBase.valor * (esMoto ? 0.055 : 0.032)),
      estadoRenovacion,
      cantidadPagos: 1 + Math.floor(rand() * 24),
      etag: `"v1-${numStr}"`,
    };
  }

  return lista;
}

export function construirPolizaCompleta(interna: PolizaInterna): Poliza {
  const valorVehiculo = interna.vehiculo.valorAsegurado;
  const coberturas: Cobertura[] = [
    { codigo: 'RCE', nombre: 'Responsabilidad civil extracontractual', valorAsegurado: 2_000_000_000, deducible: '0 %' },
    { codigo: 'PTD', nombre: 'Pérdida total por daños', valorAsegurado: valorVehiculo, deducible: '10 %' },
    { codigo: 'PPD', nombre: 'Pérdida parcial por daños', valorAsegurado: valorVehiculo, deducible: '1 SMMLV' },
    { codigo: 'PTH', nombre: 'Pérdida total por hurto', valorAsegurado: valorVehiculo, deducible: '10 %' },
    { codigo: 'PPH', nombre: 'Pérdida parcial por hurto', valorAsegurado: valorVehiculo, deducible: '1 SMMLV' },
    { codigo: 'TER', nombre: 'Terremoto y eventos de la naturaleza', valorAsegurado: valorVehiculo, deducible: '10 %' },
    { codigo: 'ASI', nombre: 'Asistencia jurídica y en viaje', valorAsegurado: 15_000_000, deducible: '0 %' },
    { codigo: 'VEH', nombre: 'Vehículo de reemplazo', valorAsegurado: 5_000_000, deducible: '0 %' },
  ];

  const valorCuota = Math.round(interna.primaAnual / interna.cantidadPagos);
  const pagos: Pago[] = [];
  for (let p = 0; p < interna.cantidadPagos; p++) {
    pagos.push({
      fecha: sumarDiasFechaIso(interna.fechaInicioVigencia, p * 30),
      valor: valorCuota,
      estado: 'APLICADO',
    });
  }

  return {
    numero: interna.numero,
    placa: interna.placa,
    vehiculo: interna.vehiculo,
    tomador: {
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
    fechaInicioVigencia: interna.fechaInicioVigencia,
    fechaFinVigencia: interna.fechaFinVigencia,
    primaAnual: interna.primaAnual,
    estadoRenovacion: interna.estadoRenovacion,
    coberturas,
    pagos,
  };
}
