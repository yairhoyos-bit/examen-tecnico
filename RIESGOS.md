# Riesgos técnicos — DS-FE-20261120-yv7g

## 1. Consumo excesivo de memoria o lentitud tras 3–4 horas en tablets de 3 GB
- **Probabilidad:** Media
- **Impacto:** Alto
- **Mitigación:** Lista virtualizada en `CarteraListComponent` (~20 filas en DOM), `ChangeDetectionStrategy.OnPush`, cero temporizadores por fila y consulta mínima con `campos=...`.

## 2. Resultados desordenados al escribir rápido en el buscador (`q`) en red 4G
- **Probabilidad:** Alta
- **Impacto:** Alto
- **Mitigación:** Uso de `debounceTime(250)`, `distinctUntilChanged()` y `switchMap()` en `CarteraListComponent` para cancelar búsquedas anteriores que tarden más.

## 3. Exposición de datos personales en tablets compartidas (Ley 1581 de 2012)
- **Probabilidad:** Media
- **Impacto:** Crítico
- **Mitigación:** Prohibición total de `localStorage`, `sessionStorage` e `IndexedDB`. Al cerrar sesión se limpian los signals y el formulario en memoria.

## 4. Pérdida de cambios si la sesión expira (15 min) mientras se edita
- **Probabilidad:** Alta
- **Impacto:** Medio
- **Mitigación:** El modal de reautenticación se abre encima sin desmontar `TomadorFormComponent`, conservando el borrador en memoria.

## 5. Sobrescribir cambios hechos por otro asesor al mismo tiempo
- **Probabilidad:** Media
- **Impacto:** Medio
- **Mitigación:** Control optimista con `ETag` e `If-Match`; si la póliza cambió en el servidor, se maneja el HTTP `412` avisando al asesor antes de guardar.

## 6. Inyección XSS por razones sociales con `&`, `<` y `>`
- **Probabilidad:** Media
- **Impacto:** Alto
- **Mitigación:** Renderizado exclusivo con interpolación de Angular (`{{ }}`), nunca `innerHTML`.

## 7. Errores intermitentes de red (`503` ~1 %) o límite de peticiones (`429`)
- **Probabilidad:** Alta
- **Impacto:** Medio
- **Mitigación:** Mensajes claros por estado HTTP (incluyendo `Retry-After` en `429`) y botón para reintentar sin perder el contexto.
