# Registro de decisiones — DS-FE-20261120-yv7g
Inicio: 10:50:48 · Fin de la Parte 1: 11:22:15 · Fin: 12:45:30

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | El usuario ya ingresó por `/portal/ingreso` y tiene la cookie `csrf` disponible. | El enunciado indica que `/portal/ingreso` no hace parte de esta app. | Habría que agregar una pantalla de login o redirección real al portal. |
| S-02 | En la tabla principal basta con mostrar `numero`, `placa`, `tomador.nombre`, `fechaFinVigencia` y `estadoRenovacion`. | Cumple la Parte 1 y evita traer datos personales innecesarios (Ley 1581). | Ajustar los campos solicitados en `BuscarCarteraUseCase`. |
| S-03 | En el formulario, si se marca "Registrar o cambiar cuenta", se digita el número dos veces; si se desmarca, se envía `cuentaDevolucion: null`. | El contrato de `PUT` acepta `null` y el enunciado pide doble digitación. | Agregar una opción explícita para "Mantener cuenta actual sin cambios". |

## Decisiones

### D-01 Arquitectura hexagonal sencilla en 4 carpetas
- **Tema:** arquitectura
- **Contexto:** Se necesita código mantenible y fácil de extender por un junior en 2 horas.
- **Alternativas consideradas:**
  1. Carpeta plana por componente acoplada directo a `HttpClient` (más rápida, pero mezcla lógica y red).
  2. Hexagonal estricta con múltiples mappers por capa (muy pesada para 2 horas).
- **Decisión:** Separar en `domain/`, `application/`, `infrastructure/` y `presentation/` usando un puerto (`PolizaRepository`) y casos de uso simples.
- **Por qué:** Permite cambiar la API simulada por un backend real tocando solo `app.config.ts`, sin complicar el código.
- **Consecuencias y trade-offs:** Algunos archivos extra de casos de uso, pero mucho orden y facilidad para probar con mocks.
- **Dónde se ve:** `src/app/domain/`, `src/app/application/`, `src/app/infrastructure/`, `src/app/presentation/`.

### D-02 Flujo reactivo con RxJS (`switchMap`) y Signals
- **Tema:** patrón
- **Contexto:** Hay búsquedas concurrentes mientras el asesor escribe (`q`) y eventos de sesión.
- **Alternativas consideradas:**
  1. Suscripciones directas en cada evento de teclado (no cancela peticiones anteriores y puede mostrar resultados desordenados).
  2. Flujos declarativos con RxJS (`debounceTime`, `switchMap`, `takeUntilDestroyed`) + Angular Signals.
- **Decisión:** Usar flujos reactivos con RxJS y Signals.
- **Por qué:** `switchMap` cancela automáticamente las búsquedas anteriores en vuelo y evita que una respuesta lenta pise resultados nuevos.
- **Consecuencias y trade-offs:** Requiere manejar observables en los flujos HTTP, pero elimina condiciones de carrera.
- **Dónde se ve:** `src/app/presentation/pages/cartera-list/cartera-list.component.ts`.

### D-03 API simulada con `HttpInterceptorFn` y semilla fija
- **Tema:** datos
- **Contexto:** Simular 3 endpoints con 50.000 pólizas (~95 MB en JSON completo) sin backend real y con carga rápida en 4G.
- **Alternativas consideradas:**
  1. Guardar un JSON de 95 MB en `public/` (inviable para 4G y RAM de tablet de 3 GB).
  2. `HttpInterceptorFn` con un generador determinista (semilla `20261201`) que arma los 50.000 resúmenes en memoria y construye coberturas/pagos solo al abrir una póliza.
- **Decisión:** `mockPolizasInterceptor` + `generarCarteraSintetica`.
- **Por qué:** Los servicios usan `HttpClient` real, el bundle pesa poco y el arranque toma ~360 ms.
- **Consecuencias y trade-offs:** Los cambios no persisten si se recarga la página (lo cual además cumple Ley 1581).
- **Dónde se ve:** `src/app/infrastructure/mock-api/cartera-generator.ts`, `src/app/infrastructure/mock-api/mock-polizas.interceptor.ts`.

### D-04 Lista virtualizada propia y carga incremental por `cursor`
- **Tema:** rendimiento
- **Contexto:** Recorrer 50.000 registros sin paginación en tablets de 3 GB (primera fila < 3 s, INP <= 200 ms).
- **Alternativas consideradas:**
  1. Pintar las 50.000 filas en el HTML (cierra la pestaña por memoria).
  2. Instalar `@angular/cdk/scrolling` (agrega dependencia externa).
  3. Virtualización propia con altura fija (`64 px`) y carga por `cursor` (500 al inicio, luego bloques de 1.000).
- **Decisión:** Virtualización propia + carga por `cursor`.
- **Por qué:** Mantiene solo ~20 filas en el DOM, sin librerías extra.
- **Consecuencias y trade-offs:** Las filas deben tener altura fija de `64 px`.
- **Dónde se ve:** `src/app/presentation/pages/cartera-list/cartera-list.component.ts`.

### D-05 Cálculo único de días y un solo timer global
- **Tema:** rendimiento
- **Contexto:** El incidente `INC-2026-0412` ocurrió por crear un `setInterval` y un listener en `document` por cada fila.
- **Alternativas consideradas:**
  1. Timer por fila limpiado en `ngOnDestroy`.
  2. Calcular los días una sola vez al recibir la lista y tener un único `interval(1000)` global para la sesión.
- **Decisión:** Cálculo único en `fecha-colombia.ts` + un solo timer en `SesionService`.
- **Por qué:** Elimina por completo las fugas de temporizadores y evita re-renderizados masivos.
- **Consecuencias y trade-offs:** Si la pantalla queda abierta pasando la medianoche, se actualiza al volver a filtrar o recargar.
- **Dónde se ve:** `src/app/domain/utils/fecha-colombia.ts`, `src/app/application/services/sesion.service.ts`.

### D-06 Sin almacenamiento local (Ley 1581) y borrador en memoria al expirar sesión
- **Tema:** seguridad
- **Contexto:** Tablets compartidas; prohibido guardar datos en `localStorage`, `sessionStorage` o `IndexedDB`, pero sin perder lo escrito si expira la sesión.
- **Alternativas consideradas:**
  1. Guardar borrador temporal en `sessionStorage` (incumple Ley 1581).
  2. Dejar el formulario montado en memoria y mostrar un modal de reingreso encima cuando expire la sesión; limpiar todo al cerrar sesión.
- **Decisión:** Estado solo en memoria + modal superpuesto + limpieza al cerrar sesión.
- **Por qué:** Protege los datos personales y evita que el asesor pierda su trabajo.
- **Consecuencias y trade-offs:** Si recargan el navegador manualmente, el borrador se pierde (comportamiento seguro).
- **Dónde se ve:** `src/app/presentation/components/sesion-banner/`, `src/app/presentation/pages/tomador-form/tomador-form.component.ts`.

### D-07 Accesibilidad WCAG 2.2 AA y prevención de XSS
- **Tema:** diseño
- **Contexto:** Razones sociales con `&`, `<`, `>`; uso con teclado/lectores de pantalla en Chrome, Edge y Firefox.
- **Alternativas consideradas:** Librería UI externa vs HTML semántico nativo.
- **Decisión:** HTML semántico (`<header>`, `<main>`, `<fieldset>`, `<label for>`), `aria-invalid`, `aria-describedby`, `role="alert"`, `:focus-visible` e interpolación `{{ }}` de Angular.
- **Por qué:** Menor peso, compatibilidad directa entre navegadores y escape automático contra XSS.
- **Consecuencias y trade-offs:** CSS propio mantenido en cada componente.
- **Dónde se ve:** `src/styles.css`, `src/app/presentation/`.

## Lo que dejé fuera y por qué
- Pantalla de detalle de póliza (solo lectura): no era obligatoria y se documentó en `GUIA-EXTENSION.md`.
- Backend real y despliegue: excluidos en el enunciado.

## Si tuviera más tiempo
- Probar manualmente con un lector de pantalla (NVDA) y perfilar memoria en Chrome DevTools durante 1 hora de scroll continuo.

## Verificación (qué probé, qué no y por qué)
- **Compilación (`npm run build`):** Exitoso; bundle inicial de 282,68 kB con carga perezosa por ruta.
- **Pruebas unitarias (`npx ng test --watch=false`):** 5 archivos, 15 pruebas aprobadas en Vitest (fechas Colombia, generador de 50.000 pólizas, `CarteraListComponent`, `TomadorFormComponent` y `App`).
- **Rendimiento y accesibilidad automatizados:** Se validó en pruebas que generar 50.000 pólizas toma < 1 s (~364 ms a ~900 ms según carga), que la lista virtualizada renderiza < 30 nodos DOM y que todos los controles del formulario tienen `<label for>` y alertas con `role="alert"`.
- **Qué no probé:** Pruebas E2E en navegador real ni auditoría automática con `axe-core` por el límite de 2 horas.
