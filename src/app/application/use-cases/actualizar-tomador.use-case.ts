import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ActualizarTomadorPayload,
  TomadorActualizadoConEtag,
} from '../../domain/models/poliza.model';
import { PolizaRepository } from '../../domain/ports/poliza.repository';

@Injectable({ providedIn: 'root' })
export class ActualizarTomadorUseCase {
  private readonly repository = inject(PolizaRepository);

  ejecutar(
    numero: string,
    payload: ActualizarTomadorPayload,
    etag: string,
  ): Observable<TomadorActualizadoConEtag> {
    return this.repository.actualizarTomador(numero, payload, etag);
  }
}
