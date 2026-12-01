import { Observable } from 'rxjs';
import { FiltroCartera, RespuestaPaginada } from '../models/api-error.model';
import {
  ActualizarTomadorPayload,
  PolizaConEtag,
  PolizaResumen,
  TomadorActualizadoConEtag,
} from '../models/poliza.model';

/**
 * Puerto de salida (Hexagonal) para el acceso a pólizas.
 * Toda comunicación es reactiva vía Observable (sin async/await).
 */
export abstract class PolizaRepository {
  abstract buscarPolizas(filtro: FiltroCartera): Observable<RespuestaPaginada<PolizaResumen>>;
  abstract obtenerPorNumero(numero: string): Observable<PolizaConEtag>;
  abstract actualizarTomador(
    numero: string,
    payload: ActualizarTomadorPayload,
    etag: string,
  ): Observable<TomadorActualizadoConEtag>;
}
