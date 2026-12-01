import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SesionBannerComponent } from './presentation/components/sesion-banner/sesion-banner.component';

@Component({
  imports: [RouterOutlet, SesionBannerComponent],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly title = signal('Seguros Cordillera · Cartera Móvil');
}
