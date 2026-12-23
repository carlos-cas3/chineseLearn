# chineseLearn

Sistema de repaso espaciado para el vocabulario del HSK 1: 300 palabras, tarjetas en una sola dirección, audio y progreso guardado.

Estado al 2026-12-14: rebanada vertical funcionando de punta a punta. Backend Go con la API de repaso (cola de vencidas y registro con FSRS sobre PostgreSQL) y frontend Angular con la tarjeta de repaso conectada; glosas en inglés cargadas desde CC-CEDICT. Falta el audio (mp3) y el pulido previo al piloto.

## Estructura

```
.
├── backend/                   API en Go (hexagonal): cmd/api, internal/{domain,ports,services,adapters}
├── frontend/                  App Angular (capas por feature): core, application, infrastructure, features
├── docs/                      Documentos de trabajo (decisiones, arquitectura, evidencia, plataformas)
├── db/
│   ├── schema.sql             DDL: tablas, índices y vista v_due
│   ├── seed_hsk1.sql          Las 300 palabras del HSK 1 (reejecutable)
│   ├── seed_cards.sql         Una tarjeta de reconocimiento por palabra (D4, fase 1)
│   ├── glosses_cc-cedict.sql  Glosas en inglés desde CC-CEDICT (D5, CC BY-SA 4.0)
│   ├── setup.ps1              Atajo para Windows con PostgreSQL instalado
│   └── README.md              Paso a paso manual y consultas útiles
├── scripts/
│   ├── generate_audio.py      Genera los mp3 de las palabras con Azure Speech (D6)
│   └── import_glosses.py      Genera las glosas desde CC-CEDICT y las aplica con --apply
├── research/
│   └── s2_abstracts.json      Metadatos de Semantic Scholar de las fuentes citadas (16 artículos)
└── docker-compose.yml         PostgreSQL 17 en contenedor, con esquema y semilla ya cargados
```

Lo que se versiona es el esquema y la semilla, nunca los datos de tu base ni tus credenciales. Ver `.gitignore`.

## Crear la base

### Opción A: contenedor (sirve en cualquier sistema)

Necesita Docker en marcha. Escucha en el puerto 5433 para no chocar con un PostgreSQL local en el 5432.

```bash
cp .env.example .env      # cambia la contraseña
docker compose up -d
```

El contenedor ejecuta `db/schema.sql` y `db/seed_hsk1.sql` la primera vez que crea el volumen. Verificar:

```bash
docker compose exec db psql -U postgres -d chinese_learn -c "select count(*) from word;"   -- 300
```

Desde cero (borra los datos del contenedor):

```bash
docker compose down -v && docker compose up -d
```

### Opción B: psql sobre un PostgreSQL ya instalado

```bash
createdb -U postgres chinese_learn
psql -U postgres -d chinese_learn -v ON_ERROR_STOP=1 -f db/schema.sql
psql -U postgres -d chinese_learn -v ON_ERROR_STOP=1 -f db/seed_hsk1.sql
```

### Opción C: Windows con pgAdmin 4

```powershell
powershell -ExecutionPolicy Bypass -File .\db\setup.ps1
```

Crea la base si falta, ejecuta los dos scripts y comprueba que haya 300 palabras. Se puede volver a ejecutar sin duplicar nada. Es un atajo para esta máquina; el paso a paso manual está en `db/README.md`.

Además crea las 300 tarjetas de reconocimiento (`db/seed_cards.sql`). Acepta `-Choose` para elegir de un menú qué ejecutar, o `-Steps` con la lista: `todo`, `schema`, `words`, `cards` (por ejemplo `-Steps cards`).

## Verificar

```sql
select count(*) from word;   -- 300

select count(*) from information_schema.tables
where table_schema = 'public';   -- 8 tablas + v_due
```

## Aplicación (en construcción)

Backend (Go + PostgreSQL): `cd backend && go run ./cmd/api` (escucha en `127.0.0.1:8080`, solo accesible desde esta máquina; lee `DATABASE_URL` del `.env`).

- `GET /healthz` — estado del servicio.
- `GET /api/due` — tarjetas vencidas con su palabra.
- `POST /api/reviews` — registra un repaso (FSRS y transacción review + card; idempotente por `clientReviewId`).

Pruebas del backend: `cd backend && go test ./...`. Integración contra PostgreSQL: `go test -tags=integration ./...` con `TEST_DATABASE_URL` definida (ver `docs/pruebas.md`).

Frontend (Angular): `cd frontend && npm start` (http://localhost:4200). Necesita el backend corriendo: `ng serve` reenvía `/api` a `127.0.0.1:8080` con `proxy.conf.json`. La pantalla `/review` muestra el carácter al frente; al tocarlo aparecen pinyin, glosa y los cuatro botones de calificación.

La arquitectura de ambos está en `docs/arquitectura.md`.

## Glosas

Las glosas en inglés están en `db/glosses_cc-cedict.sql` (300 palabras; CC-CEDICT, CC BY-SA 4.0; versión y nota de cambios en `LICENSE-DATA`). Se regeneran con:

```bash
python scripts/import_glosses.py --cedict cedict_ts.u8.txt --apply
```

El archivo de CC-CEDICT se descarga de https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz (sirve .txt o .txt.gz). `--apply` ejecuta el SQL en la base apuntada por `DATABASE_URL` (entorno o `.env`); sin `--apply` solo escribe el archivo.

## Audio

Los mp3 no se versionan: se generan una vez en local. `scripts/generate_audio.py` usa Azure Speech con un recurso Standard S0 —el plan gratuito F0 no concede derecho a publicar el audio— y escribe `audio/hsk1/{id}.mp3`, más `audio/provenance.json` con proveedor, voz y fecha.

```bash
export AZURE_SPEECH_KEY=...        # en PowerShell: $env:AZURE_SPEECH_KEY="..."
export AZURE_SPEECH_REGION=eastus
python scripts/generate_audio.py --dry-run   # plan y costo, sin llamar a Azure
python scripts/generate_audio.py             # genera y llena word.audio_url
```

Es reejecutable: omite los archivos que ya existen, y `--force` regenera. `--limit 5` sirve para probar la voz antes de gastar los 482 caracteres del lote completo.

La clave también puede ir en un `.env` en la raíz del repositorio, que está ignorado por git; el script lo lee si existe.

## Conexión

```
postgresql://postgres:<clave>@localhost:5433/chinese_learn
```

La clave va en `.env`, que no se versiona. Si tiene caracteres como `@`, `/`, `#`, `:` o `?`, en la URL de conexión hay que codificarlos (`@` → `%40`, `/` → `%2F`, `#` → `%23`); la alternativa sin codificar es usar el formato `clave=valor` de pgx:

```
DATABASE_URL=host=localhost port=5432 user=postgres password=TU_CLAVE dbname=chinese_learn sslmode=disable
```

Si la clave tiene espacios, va entre comillas simples dentro de ese formato (`password='mi clave'`); una comilla simple o una barra invertida dentro de la clave se escapa con `\`.

## Documentos

- `docs/decisiones-tecnicas.md` — trece decisiones con su estado; es el registro que manda sobre el código.
- `docs/arquitectura.md` — estructura del backend y del frontend, con las reglas de dependencia.
- `docs/pruebas.md` — niveles de prueba, matriz por decisión y comandos.
- `docs/flujo-trabajo.md` — ramas, protección de `main`, entornos por etiqueta y qué corre la CI.
- `docs/evidencia-y-busquedas.md` — qué sostiene la evidencia y qué no, con las búsquedas hechas.
- `docs/plataformas-comparadas.md` — plataformas y librerías comparadas.
- `docs/diagramas/base-de-datos.mdj` — primer boceto de la base de datos en StarUML, con tres pestañas (Conceptual, E-R y Lógico); vistas previas en `docs/diagramas/` (`conceptual.png`, `er.png`, `logico.png`).
- `research/s2_abstracts.json` — metadatos de las fuentes (título, año, citas, resumen), por DOI.
- `docs/preguntas-base-de-datos.md` — preguntas frecuentes sobre el esquema, el flujo de repaso y FSRS.
- `docs/plan-curacion-glosas.md` — plan (no implementado) para curar la glosa principal de cada palabra.

## Orden de construcción

1. Rebanada vertical: una dirección, FSRS, audio y progreso guardado.
2. Piloto de cuatro semanas con registro completo.
3. Después: segunda dirección, lecturas cortas y componentes.

El detalle está en `docs/decisiones-tecnicas.md`.

## Licencias

Código bajo MIT (`LICENSE`). Datos bajo CC BY-SA 4.0 (`LICENSE-DATA`): la lista de palabras del HSK 1, y las glosas de CC-CEDICT cuando se importen, con atribución a cc-cedict.org e indicación de cambios. El audio se genera con Azure Speech (plan Standard S0), cuyos términos conceden el derecho a usar y distribuir la salida.
