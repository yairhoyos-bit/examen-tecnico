import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./presentation/pages/cartera-list/cartera-list.component').then(
        (m) => m.CarteraListComponent,
      ),
  },
  {
    path: 'polizas/:numero/tomador',
    loadComponent: () =>
      import('./presentation/pages/tomador-form/tomador-form.component').then(
        (m) => m.TomadorFormComponent,
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
