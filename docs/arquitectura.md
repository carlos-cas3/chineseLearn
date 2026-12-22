# Arquitectura

Estado: 2026-12-14. Recomendación para el backend Go (D12) y el frontend Angular (D12).

## Resumen

- Backend (Go): arquitectura hexagonal, también llamada de puertos y adaptadores. Es la forma práctica de aplicar clean architecture en Go: el dominio y los casos de uso no dependen de HTTP, de PostgreSQL ni de go-fsrs, y esas tecnologías entran por adaptadores que se enchufan en `main.go`.
- Frontend (Angular): capas pragmáticas por pantalla con inversión de dependencias en el borde de la API. No se replica el hexágono completo en el navegador: la app es un cliente del backend, y ahí el costo de tanta ceremonia supera lo que devuelve.

## Backend: hexagonal

```
backend/
├── cmd/api/main.go            Punto de entrada. Único lugar que conoce todas las implementaciones (wiring).
├── internal/
│   ├── config/                Lectura de variables de entorno.
│   ├── domain/                Entidades y reglas puras: Word, Glyph, Card, Review, Rating, State.
│   ├── ports/                 Interfaces que necesitan los casos de uso:
│   │                          WordRepository, CardRepository, ReviewRepository,
│   │                          Transactor, Scheduler, Clock.
│   ├── services/              Casos de uso: listar cola de repaso, registrar un repaso, estadísticas.
│   └── adapters/
│       ├── http/              Entrada. Rutas, handlers y DTO JSON. Traduce HTTP ↔ dominio.
│       ├── postgres/          Salida. Implementa los repositorios con pgx sobre el esquema de db/.
│       └── fsrs/              Salida. Implementa Scheduler con go-fsrs v4 (D7).
└── go.mod
```

Reglas de dependencia:

- `domain` no importa nada fuera de la biblioteca estándar. No conoce HTTP, SQL ni go-fsrs.
- `services` importa `domain` y `ports`. Se prueba con dobles en memoria, sin base de datos ni servidor.
- `adapters` importa `ports` y `domain`; nunca se llama entre sí ni al revés.
- `main.go` construye las implementaciones y las inyecta en los servicios. Cambiar de librería FSRS o de driver de base es cambiar un archivo en `adapters/` y una línea en `main.go`.

Por qué así y no capas clásicas (controller → service → repository): el servicio no depende del repositorio concreto, sino de una interfaz que él mismo define en `ports`; la base y el HTTP dependen del núcleo, no al revés. Eso es lo que clean architecture y hexagonal comparten; hexagonal lo expresa con menos carpetas y encaja con las interfaces implícitas de Go.

### La transacción del repaso (D11)

`services.SubmitReview` recibe tarjeta, calificación, hora y `client_review_id`; pide a `Scheduler` el estado nuevo, y dentro de `Transactor.WithinTx` inserta la fila en `review` y actualiza `card`. El adaptador de Postgres implementa `Transactor` con `pgx.Tx`; los tests del servicio usan un transactor falso.

### Audio (D6, postergado)

El audio es solo un dato: `word.audio_url` (texto, puede ser nulo) y `review.audio_played` (booleano). No lleva puerto ni caso de uso propio. Cuando se generen los mp3, el backend los sirve como archivos estáticos y la tarjeta reproduce si `audio_url` no es nulo. Ningún caso de uso de repaso cambia por eso.

## Frontend: capas por feature

```
frontend/src/app/
├── core/
│   ├── domain/                Tipos del dominio: Word, Card, Review, Direction, Rating, State.
│   └── ports/                 Interfaces e InjectionToken: ReviewApi (lo que la app pide al backend).
├── application/               Servicios de caso de uso y estado de la sesión de repaso (signals).
├── infrastructure/            Adaptadores que implementan los puertos: HttpReviewApi con HttpClient.
├── features/
│   └── review/                Componentes standalone de la pantalla de repaso (frente, reverso, botones).
└── app.config.ts / app.routes.ts
```

Reglas:

- Los componentes de `features` llaman a `application`, nunca a `HttpClient` directamente.
- `application` depende de las interfaces de `core/ports`; `infrastructure` las implementa y se registra en `app.config.ts`.
- `core/domain` son solo tipos; no importa Angular ni infraestructura. `core/ports` solo usa `InjectionToken` de Angular para poder inyectar la implementación.
- Cada pantalla entra con carga diferida (`loadComponent` en `app.routes.ts`), para que su código vaya en su propio chunk y no engrose el bundle inicial.

Así, la pantalla de repaso se prueba con un `ReviewApi` falso y el backend real se cambia sin tocar componentes.

## Peso del build

La arquitectura de carpetas no pesa en el bundle: las interfaces y los tipos de TypeScript se borran al compilar, y un `InjectionToken` es una constante de texto. Lo que pesa es lo que se importa y cómo se reparte. Reglas para que el frontend siga ligero:

- Carga diferida por ruta (`loadComponent`); lo común queda en el bundle inicial y cada pantalla en su chunk.
- Componentes standalone con `OnPush` y signals. Angular 22 ya no usa zone.js.
- Sin frameworks de UI ni librerías de utilidades pesadas: CSS propio y `HttpClient`, que ya viene con `@angular/common`.
- Presupuestos de `angular.json`: `ng build` avisa si el bundle inicial pasa de 500 kB y falla si pasa de 1 MB; lo mismo con 4 kB / 8 kB por hoja de estilo de componente.

Medido el 2026-12-14 con la pantalla de repaso en placeholder: bundle inicial 213,65 kB sin comprimir (59,08 kB de transferencia) y el chunk diferido de la pantalla, 430 bytes. El «costo» de no replicar el hexágono completo en el frontend es de mantenimiento (más archivos y capas para poco código), no de kilobytes.

## Pruebas

- Backend: `go test ./...` desde `backend/`. Los servicios y el dominio corren sin PostgreSQL.
- Frontend: pruebas de componentes y de la capa `application` con un `ReviewApi` falso.

## Estado

Cerrado (2026-12-14): confirmado por el usuario. La estructura de carpetas ya existe (backend compilando y frontend generado) y está registrada como D13 en `docs/decisiones-tecnicas.md`.
