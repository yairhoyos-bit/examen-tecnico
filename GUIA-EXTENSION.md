# Guía de extensión

Cómo agregar una nueva pantalla de **detalle de póliza (solo lectura)** manteniendo las convenciones del proyecto.

## Organización del código

- `src/app/domain/`: modelos (`models/`), contratos (`ports/`) y utilidades puras (`utils/`).
- `src/app/application/`: casos de uso (`use-cases/`) y estado de sesión (`services/`).
- `src/app/infrastructure/`: llamadas HTTP reales (`http/`) y API simulada (`mock-api/`).
- `src/app/presentation/`: componentes (`components/`) y pantallas (`pages/`), todos *standalone* con `ChangeDetectionStrategy.OnPush` y RxJS/Signals.

## Pasos para agregar la pantalla de detalle

1. **Reutilizar el caso de uso existente:**  
   `ObtenerPolizaUseCase` (`src/app/application/use-cases/obtener-poliza.use-case.ts`) ya llama a `GET /v1/polizas/{numero}` y devuelve la póliza completa (`vehiculo`, `tomador`, `coberturas` y `pagos`). No hace falta crear otro repositorio ni endpoint.

2. **Crear el componente de la pantalla:**  
   Crea `src/app/presentation/pages/poliza-detalle/poliza-detalle.component.ts` (con su `.html` y `.css`):
   - Marca el componente como `standalone: true` y `changeDetection: ChangeDetectionStrategy.OnPush`.
   - Lee el parámetro `:numero` desde `ActivatedRoute.paramMap` usando `switchMap` y `takeUntilDestroyed`.
   - Maneja los estados de carga (`aria-busy="true"`), error (`role="alert"`) y éxito.
   - Suscríbete a `SesionService.alCerrarSesion$` para limpiar los datos en memoria si se cierra la sesión.
   - Muestra `documentoEnmascarado` y `cuentaDevolucion.numeroEnmascarado`, y usa `{{ }}` para evitar XSS.

3. **Registrar la ruta en `src/app/app.routes.ts`:**

```ts
{
  path: 'polizas/:numero',
  loadComponent: () =>
    import('./presentation/pages/poliza-detalle/poliza-detalle.component').then(
      (m) => m.PolizaDetalleComponent,
    ),
}
```

4. **Probar:**  
   Ejecuta `npm run build` para verificar compilación y agrega un archivo `poliza-detalle.component.spec.ts` corriendo `npx ng test --watch=false`.
