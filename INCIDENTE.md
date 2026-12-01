# Análisis del incidente INC-2026-0412

En la versión 2.8.0 de Cartera Móvil, la aplicación se vuelve lenta (INP p75 sube de 110 ms a 950 ms) y la pestaña se cierra sola tras 60–70 minutos de uso continuo en las tablets Android de 3 GB.

## Hipótesis descartadas

- **Cambio de caché en la CDN (líneas 02, 03, 30):** El pico de latencia de estáticos (1,8 s) duró solo 6 minutos y la carga inicial apenas subió de 2,1 s a 2,2 s (línea 12). Además, las sesiones de menos de 10 minutos no fallan (línea 13) y al volver a la versión 2.7.4 el problema desapareció sin cambiar la CDN (línea 37).
- **Banner de sesión con cuenta regresiva (líneas 01, 32):** En laboratorio se deshabilitó el banner y el consumo de memoria creció exactamente igual (de 52 MB a 410 MB en 60 minutos).
- **Falta de RAM en las tablets / subir a 6 GB (líneas 29, 34, 35):** En un portátil de 16 GB con Firefox 132 el heap también subió a 380 MB y el INP a 600 ms (línea 34). En cambio, con la versión 2.7.4 en las mismas tablets el heap se mantuvo estable en 55 MB (línea 33). Aumentar RAM solo retrasaría el cierre.
- **Red o API `/v1/polizas` (líneas 15, 36):** Todas las peticiones respondieron 200 en menos de 400 ms, sin errores de red ni aumento de errores JS.

## Causa raíz

El problema está en el componente `FilaPoliza` introducido en la versión 2.8.0 (línea 24):

1. Al montarse cada fila, crea un `setInterval` de 60 s y registra un listener `visibilitychange` en `document`, pero **no los limpia al desmontarse**.
2. Como la lista virtualizada monta y desmonta filas constantemente mientras el asesor hace scroll (~1.000 filas por minuto, líneas 27–28), en una hora se acumulan **61.240 `setInterval` activos**, **61.180 listeners en `document`** y **1.250 nodos `HTMLDivElement` sueltos en memoria** (líneas 20–22).
3. El heap crece de 52 MB a **410 MB** en 60 minutos (líneas 17–19) hasta que Android cierra la pestaña al acercarse a ~450 MB (línea 35).
4. Adicionalmente, cada intervalo actualiza `ultimoRecalculo` en el estado global y obliga a re-renderizar todas las filas visibles (líneas 14, 25–26), bloqueando el hilo principal (INP de 950 ms).

## Prevención aplicada en esta solución

- **Sin temporizadores ni listeners por fila:** Las filas de la cartera no crean `setInterval` ni escuchan eventos en `document`.
- **Cálculo único de vigencia:** Los días para el fin de vigencia se calculan una sola vez al recibir los datos de la API en `calcularDiasParaFinVigencia` (`src/app/domain/utils/fecha-colombia.ts`), igual que en la versión estable 2.7.4 (línea 31).
- **Un solo timer global para la sesión:** `SesionService` (`src/app/application/services/sesion.service.ts`) usa un único `interval(1000)` para toda la aplicación y lo cancela en `ngOnDestroy`.
- **Lista virtualizada ligera:** `CarteraListComponent` usa `ChangeDetectionStrategy.OnPush` y renderiza únicamente las ~20 filas visibles en pantalla, manteniendo estable la memoria en jornadas de 3 a 4 horas.
