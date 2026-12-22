# Plan de pruebas

Estado: 2026-12-14. Acompaña a `docs/arquitectura.md` (D13). Se escriben al construir, no al final: cada comportamiento nuevo nace con una prueba que primero falla (TDD).

## Niveles

| Nivel | Qué prueba | Dónde | Herramienta | Cuándo corre |
|---|---|---|---|---|
| Unidad | Reglas de dominio y casos de uso, sin base ni servidor | `backend/internal/domain`, `backend/internal/services`; `frontend/src/app/**/*.spec.ts` | `go test`, Vitest | En cada ciclo rojo-verde y antes de cada commit |
| Integración | Adaptadores contra PostgreSQL real y contra HTTP real (httptest) | `backend/internal/adapters/postgres`, `backend/internal/adapters/http`; `frontend` adaptador HTTP con `HttpTestingController` | `go test -tags=integration`, Vitest | Antes de cerrar cada rebanada |
| Contrato | Forma exacta del JSON de la API (nombres de campos, nulos, fechas) | Prueba del handler Go con JSON esperado; prueba del adaptador Angular con el mismo ejemplo | `go test`, Vitest | Con cada cambio de DTO |
| Regresión | Todo lo anterior acumulado; cada bug corregido deja una prueba con el nombre del comportamiento | Mismas suites | Las mismas | Siempre |
| E2E | Flujo real en navegador: ver frente, revelar, calificar, recargar y comprobar que el repaso quedó | `e2e/` | Playwright | Antes de cerrar cada rebanada y antes del piloto |

No se persigue un porcentaje de cobertura. Se cubre cada regla de `docs/decisiones-tecnicas.md` en el nivel más barato que la demuestre de verdad.

## Backend

- Unidad: dominio y servicios con dobles en memoria de los puertos (`CardRepository`, `ReviewRepository`, `Transactor`, `Scheduler`, `Clock`). Sin PostgreSQL, sin red, deterministas: reloj fijo y `client_review_id` fijo.
- Integración: base de datos de prueba separada, `chinese_learn_test`, nunca la base de desarrollo. Antes de correr se aplica `db/schema.sql` y una semilla mínima de fixture (5 palabras). Tests activados con `-tags=integration` y `TEST_DATABASE_URL`; si la variable no está, se saltan con aviso (no fallan el `go test ./...` normal). Si Docker está corriendo, la alternativa es Testcontainers.
- La prueba de integración crítica es D11: insertar `review` y actualizar `card` en una transacción; dos envíos con el mismo `client_review_id` dejan una sola fila y un solo cambio de estado.
- El adaptador FSRS se prueba con casos conocidos (tarjeta nueva + calificación → estado y `due` esperados) y el servicio con un `Scheduler` falso, para que un cambio de librería no rompa los tests de negocio.
- `go vet ./...` y `go test -race ./...` en la pasada previa al commit.

## Frontend

- Unidad: componentes con `TestBed` (frente muestra solo el carácter; el toque revela pinyin y glosa; el botón de audio existe solo si `audioUrl` no es nula), servicios de `application` con un `ReviewApi` falso, y `HttpReviewApi` con `HttpTestingController`.
- Integración: `ReviewPage` + servicio + `ReviewApi` falso completo, con `provideRouter`.
- El build de producción corre en la verificación: los presupuestos de `angular.json` son parte de la prueba (falla si el bundle inicial supera 1 MB).

## E2E

- Playwright con Chromium sobre backend real apuntando a `chinese_learn_test` y frontend servido por `ng serve`. `globalSetup` reinicia el esquema y carga la fixture.
- Flujo mínimo: `/review` → carácter visible y pinyin oculto → clic revela → calificar "Bien" → siguiente tarjeta → `select count(*) from review` = 1 y `card.reps` = 1.
- Se añade un caso por flujo nuevo (por ejemplo, reintento idempotente o contador de reconocidas).

## Matriz por decisión

| Decisión | Nivel | Comportamiento que fija |
|---|---|---|
| D3 | Unidad frontend | Frente solo carácter; revelado al toque; audio en el reverso |
| D4 | Unidad backend | Fase 1 crea solo tarjetas de reconocimiento; producción se crea con reconocimiento ya estable |
| D7 | Unidad backend + integración | Calificación produce estado FSRS y fila de historial coherentes |
| D8 | Unidad backend (ya existe `Card.Recognized`); integración | Reconocida = estabilidad ≥ 30 días; dominada exige acierto en producción |
| D10 | Unidad backend + integración | Todo repaso guarda calificación, latencia, hora y `audio_played` |
| D11 | Integración | Transacción única e idempotencia por `client_review_id` |
| D6 (al final) | Unidad backend + frontend | `audio_url` nulo no muestra botón; con URL se reproduce y `audio_played` viaja en el repaso |

## Comandos

```bash
# Backend: unidades y vet (siempre verde antes de commit)
cd backend && go test ./... && go vet ./...

# Backend: integración (necesita TEST_DATABASE_URL en el entorno)
cd backend && go test -tags=integration ./...

# Frontend: unidades e integración
cd frontend && npm test && npm run build

# E2E
cd frontend && npx playwright test
```

## Reglas para no volverlas frágiles

- Nada de `sleep` ni horas reales: `Clock` fijo en pruebas; en E2E se espera por estado visible.
- Cada bug reproducido convierte su caso en prueba permanente antes de corregirlo.
- Las pruebas no dependen del orden entre sí; la integración reinicia el esquema en cada corrida.
- Los datos de prueba viven en fixtures versionados; la base de desarrollo no se toca.
