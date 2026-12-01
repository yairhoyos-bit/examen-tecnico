import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PolizaConEtag } from '../../domain/models/poliza.model';
import { PolizaRepository } from '../../domain/ports/poliza.repository';

@Injectable({ providedIn: 'root' })
export class ObtenerPolizaUseCase {
  private readonly repository = inject(PolizaRepository);

  ejecutar(numero: string): Observable<PolizaConEtag> {
    return this.repository.obtenerPorNumero(numero);
  }
}
