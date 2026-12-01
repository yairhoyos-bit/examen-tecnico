import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { SesionService } from '../../../application/services/sesion.service';

@Component({
  selector: 'app-sesion-banner',
  standalone: true,
  templateUrl: './sesion-banner.component.html',
  styleUrl: './sesion-banner.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SesionBannerComponent {
  readonly sesionService = inject(SesionService);

  readonly tiempoFormateado = computed(() => {
    const total = this.sesionService.segundosRestantes();
    const min = String(Math.floor(total / 60)).padStart(2, '0');
    const seg = String(total % 60).padStart(2, '0');
    return `${min}:${seg}`;
  });

  reautenticar(): void {
    this.sesionService.reautenticar();
  }

  cerrarSesion(): void {
    this.sesionService.cerrarSesion();
  }
}
