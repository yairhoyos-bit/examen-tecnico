import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { FiltroCartera, RespuestaPaginada } from '../../domain/models/api-error.model';
import { PolizaResumen } from '../../domain/models/poliza.model';
import { PolizaRepository } from '../../domain/ports/poliza.repository';

@Injectable({ providedIn: 'root' })
export class BuscarCarteraUseCase {
  private readonly repository = inject(PolizaRepository);

  ejecutar(filtro: FiltroCartera): Observable<RespuestaPaginada<PolizaResumen>> {
    return this.repository.buscarPolizas({
      ...filtro,
      campos: filtro.campos ?? 'numero,placa,tomador,fechaFinVigencia,estadoRenovacion',
      orden: filtro.orden ?? 'fechaFinVigencia',
    });
  }
}
