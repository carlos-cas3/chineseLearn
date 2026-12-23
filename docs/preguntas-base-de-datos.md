# Preguntas frecuentes: base de datos y repaso

Estado: 2026-12-23. Respuestas a las dudas de diseño más frecuentes sobre el esquema de `db/schema.sql`, el flujo de repaso del backend Go y la pantalla de tarjetas del frontend Angular. Los diagramas de la base están en `docs/diagramas/base-de-datos.mdj` (pestañas Conceptual, E-R y Lógico).

## 1. ¿Qué modela cada pestaña de los diagramas?

- **Conceptual**: 8 entidades y 5 relaciones, sin atributos. Nombres de negocio: Palabra, Tarjeta, Repaso, Carácter, Componente, Lectura, PalabraEnLectura y PreajusteFSRS.
- **E-R**: las mismas entidades con atributos, PK y FK, con tipos de negocio (texto, entero, fecha_hora).
- **Lógico**: las tablas y columnas con nombres y tipos de PostgreSQL.

Las tres salen de `db/schema.sql`. La capa siguiente agrega detalle (atributos, claves, tipos) pero no cambia las entidades ni las relaciones de la capa anterior.

| Entidad conceptual | Tabla | Papel en el sistema |
|---|---|---|
| Palabra | `word` | Catálogo: la unidad de estudio (palabra, no carácter). |
| Tarjeta | `card` | Estado de repaso de una palabra en una dirección (`recognition` o `production`). Se actualiza en cada repaso. |
| Repaso | `review` | Historial de solo agregado: una fila por repaso, nunca se edita. |
| Carácter | `glyph` | Diccionario de caracteres individuales (radical, trazos, descomposición IDS, glosa). |
| Componente | `glyph_component` | Piezas de la descomposición de un carácter. |
| Lectura | `reading` | Texto de práctica (título, cuerpo, fuente, licencia). |
| PalabraEnLectura | `reading_word` | Posición de una palabra dentro de una lectura (offsets). |
| PreajusteFSRS | `fsrs_preset` | Configuración del algoritmo FSRS (pesos y retención deseada). |

## 2. ¿Cuáles son las relaciones reales del esquema?

Hay 5 claves foráneas en el DDL, y son las 5 relaciones que se dibujan:

| FK | Cardinalidad | Lectura |
|---|---|---|
| `card.word_id` → `word.id` | 1 palabra — 0..* tarjetas | Cada tarjeta es de una palabra; una palabra puede tener 0 tarjetas. |
| `review.card_id` → `card.id` | 1 tarjeta — 0..* repasos | Cada repaso es de una tarjeta; una tarjeta recién creada no tiene repasos. |
| `reading_word.word_id` → `word.id` | 1 palabra — 0..* apariciones | Cada aparición es de una palabra; una palabra puede no aparecer en lecturas. |
| `reading_word.reading_id` → `reading.id` | 1 lectura — 0..* apariciones | Cada aparición pertenece a una lectura; una lectura puede tener muchas. |
| `glyph_component.parent` → `glyph.hanzi` | 1 carácter — 0..* componentes | Cada componente pertenece a un carácter padre. |

Además:

- `glyph_component.child` referencia otro carácter, pero **no es FK** a propósito: el comentario del schema dice que el hijo puede no estar en `glyph` todavía. Es una relación lógica, no impuesta por la base.
- `fsrs_preset` no tiene ninguna FK entrante ni saliente: por eso aparece aislada.
- `reading_word` es una tabla asociativa que resuelve el muchos-a-muchos entre `reading` y `word`, con datos propios (posición inicial y final); su PK compuesta `(reading_id, start_offset)` permite que la misma palabra aparezca varias veces en una lectura.
- `card` tiene `unique (word_id, direction)` y `direction` admite dos valores: en la práctica una palabra tiene como máximo 2 tarjetas (una por dirección), aunque el diagrama conceptual la muestre como `0..*`.

## 3. ¿Qué es cada bloque y cuál es el "motor" del sistema?

- **Estudio y memoria**: `word` → `card` → `review`. `word` es el catálogo; `card` guarda el estado vigente y `review` la bitácora de cada repaso.
- **Práctica en contexto**: `reading` → `reading_word` ← `word`. Sirve para leer textos; el estado de aprendizaje de la palabra sigue viviendo en `card` (el comentario de `reading_word` lo dice: "el estado se deriva de card").
- **Diccionario de caracteres**: `glyph` → `glyph_component`. No participa del repaso.
- **Configuración**: `fsrs_preset`, todavía sin uso en el código.
- **Vista**: `v_due` no es una tabla; es una consulta guardada (ver pregunta 13).

## 4. ¿Cómo se guarda el progreso cuando repaso una tarjeta?

1. Al entrar a la pantalla de repaso, el frontend pide `GET /api/due` una sola vez (`frontend/src/app/features/review/review-page.ts:216` → `review-session.ts:30`). El backend devuelve **todas las tarjetas vencidas** con los campos de su palabra, en una única consulta con `join word` (`backend/internal/adapters/postgres/card_repo.go:52`). El frontend guarda la cola en memoria y avanza localmente con un índice (`review-session.ts:77`): ver la siguiente tarjeta no hace otra consulta.
2. Cuando calificas, el frontend envía `POST /api/reviews` con `cardId`, `rating`, `reviewedAt`, `durationMs`, `audioPlayed` y un `clientReviewId` UUID que se conserva si hay reintento (`review-session.ts:64-76`).
3. `SubmitReview` hace todo en una transacción (`backend/internal/services/submit_review.go:46`): bloquea la fila de la tarjeta (`select ... for update`), comprueba que ese `client_review_id` no se haya registrado, llama al planificador FSRS, inserta una fila en `review` con una foto del estado anterior (`prev_state`, `prev_stability`, `prev_difficulty`) y actualiza la misma fila de `card` con el estado nuevo.
4. Si algo falla, se revierte todo. Si se reintenta el mismo repaso con el mismo `clientReviewId`, no se duplica la fila ni se mueve la tarjeta otra vez (`submit_review.go:89`).

Resultado: `review` crece (solo insert), `card` se reescribe (update). El progreso actual es la tarjeta; el historial es el repaso.

## 5. ¿De dónde sale el texto de la tarjeta? ¿De glyph?

De `word`, no de `glyph`. `card` guarda un `word_id` y la consulta de la cola hace `join word` para traer `hanzi`, `pinyin_toned`, glosa, `audio_url`, etc. La palabra no está copiada dentro de la tarjeta: si cambia la glosa en `word`, todas las tarjetas la muestran actualizada.

`glyph` y `glyph_component` existen en el esquema pero hoy no se usan: no tienen semilla, ni consultas en el backend, ni pantalla en el frontend. Son material de consulta posterior (radicales, trazos, descomposición).

## 6. ¿Por qué glyph y glyph_component están separados de word y card?

Porque son responsabilidades distintas:

- `word` es la unidad de estudio: una palabra con su pinyin y glosa (puede tener uno o varios caracteres: 我, 你好, 谢谢).
- `glyph` es el carácter individual (PK `hanzi` con `char_length = 1`): se guarda una sola vez por carácter y sirve para cualquier palabra que lo contenga. Si la descomposición colgara de `word`, se repetiría en cada palabra.
- `glyph_component` guarda las piezas de un carácter (`parent`, `child`, `position`); la PK compuesta `(parent, child, position)` admite la misma pieza repetida en posiciones distintas.
- No hay tarjetas de caracteres: la unidad que se repasa es la palabra. La conexión palabra → carácter es lógica: se parte `word.hanzi` en caracteres y se busca cada uno en `glyph` en tiempo de ejecución (eso todavía no está implementado).

## 7. ¿Qué es "due"?

Es la fecha y hora en que la tarjeta debe volver a mostrarse (`card.due`, `timestamptz not null default now()`, `db/schema.sql:68`). No es un booleano: "toca repasar" se deriva de comparar `due <= ahora`.

- Una tarjeta nueva nace con `due = now()`, por eso aparece de inmediato.
- En cada repaso, FSRS calcula el nuevo `due` y se guarda en el update de la tarjeta.
- La cola filtra `where not c.suspended and c.due <= $1` y ordena por `due` (`card_repo.go:52-60`); el índice parcial `card_due_idx` (`db/schema.sql:120`) cubre ese filtro.
- `suspended = true` saca la tarjeta de la cola sin tocar `due`.
- No confundir con `card.last_review` (cuándo se repasó) ni con `review.reviewed_at` (fecha de cada repaso en el historial).
- Todo se guarda y compara en UTC.

Ejemplo: tarjeta con `due = 10:00`; entras a las 10:05 y la ves. Si calificas Bien en una tarjeta en aprendizaje, el siguiente `due` puede ser 10:15; a las 10:10 ya no aparece, a las 10:15 vuelve.

## 8. ¿Cómo se calcula el próximo repaso? ¿Qué es el planificador FSRS?

El planificador es código en el backend (`backend/internal/adapters/fsrs/scheduler.go`), que envuelve la librería `go-fsrs` v4 (FSRS-6). Recibe la tarjeta, la hora actual y la calificación, y devuelve la tarjeta nueva (con `due`, `stability`, `difficulty`, `state`, `step`, `reps`, `lapses`, `last_review`) más el registro del repaso. La retención objetivo es 0.90 (`backend/cmd/api/main.go:22`).

No es una tabla. La tabla `fsrs_preset` es configuración (ver pregunta 12).

## 9. ¿Para qué sirven los botones Otra vez / Difícil / Bien / Fácil?

Son tu autoinforme de si recordaste la palabra **antes** de revelar la respuesta (calificaciones 1 a 4):

- Otra vez (1): no la recordé. La tarjeta pasa a relearning y vuelve pronto.
- Difícil (2): la recordé con esfuerzo; el intervalo crece poco.
- Bien (3): la recordé bien; el intervalo crece de forma normal.
- Fácil (4): me salió al instante; el intervalo crece más.

La palabra nueva no saldría siempre "Bien": lo esperable es "Otra vez" la primera vez que la ves. FSRS tiene pasos de aprendizaje dentro del mismo día (por defecto 1 min y 10 min en go-fsrs): una tarjeta nueva con Bien queda en `learning` con `due = ahora + 10 minutos`; con Fácil se gradúa a `review` y pasa a días; con Otra vez vuelve en el primer paso. Calificar "Bien" sin haber recordado le miente al algoritmo y hace que el intervalo salte antes de tiempo.

Cada calificación se guarda en `review.rating`; sirve para medir retención y, más adelante, para reoptimizar los pesos de FSRS con el propio historial.

## 10. ¿El tiempo que tardo mirando la tarjeta influye en el próximo repaso?

No. El planificador recibe solo la tarjeta, la hora y la calificación (`scheduler.go:24`). El frontend mide `durationMs` desde que apareció la tarjeta (`review-session.ts:71`) y el backend lo guarda en `review.duration_ms`, igual que `audio_played`; ambos son métricas para analizar después, no entradas del cálculo.

Lo que sí entra al cálculo: la calificación, los días transcurridos entre `last_review` y el repaso actual (se calculan con fechas), `stability`, `difficulty`, `state`, `step`, `reps`, `lapses` y la retención objetivo 0.90.

## 11. ¿Qué son stability y difficulty? ¿Quién las calcula?

Son los dos números del modelo de memoria de FSRS, guardados en `card.stability` y `card.difficulty` (nullable; empiezan en NULL hasta el primer repaso). Los calcula siempre el planificador; ninguna persona los escribe.

- **stability** (días): tiempo tras el cual la probabilidad de recordar la palabra baja a la retención objetivo (0.90). Más alta = olvidas más lento = intervalos más largos. Sube con los aciertos y baja con los fallos.
- **difficulty** (escala aproximada de 1 a 10, más alto = más difícil): cuánto le cuesta esa palabra al usuario; modula cuánto crece la stability. Se inicializa con la primera calificación y se ajusta en cada repaso.

Ejemplo de las pruebas: una tarjeta en `review` con stability 10, repasada 5 días después con Bien, termina con stability mayor que 10 y `due` más lejos (`scheduler_test.go:72`).

## 12. ¿Qué es fsrs_preset y por qué aparece aislada?

Es una tabla de configuración del algoritmo: `name` único, `parameters` (arreglo JSON de pesos FSRS; vacío = los de la librería), `desired_retention` (0.90 por defecto, entre 0 y 1), `active` y `created_at`. La semilla crea una fila llamada `default` (`db/schema.sql:141`).

Hoy el backend no la lee: la retención está fija en 0.90 y se usan los pesos por defecto de go-fsrs. Tampoco hay FK que la conecte con `card` ni con `review`; por eso en el diagrama conceptual está aislada y eso refleja fielmente el DDL actual. Si más adelante se quiere que gobierne el cálculo, hay que decidir cómo se conecta (por ejemplo una columna `fsrs_preset_id` en `card`, o leer el preset activo global) y actualizar el esquema y los diagramas.

## 13. ¿Qué es v_due y por qué no va como entidad?

Es una vista: `select` de `card` con `join word` que devuelve tarjeta, palabra, dirección y `due` para las no suspendidas con `due <= now()`, ordenadas por `due` (`db/schema.sql:127-139`). No guarda datos propios, así que no es entidad en ningún diagrama. Expresa la misma consulta que usa la cola (`card_repo.go:52`) y sirve para consultarla desde pgAdmin o psql.

## 14. ¿Se traen todas las tarjetas de una? ¿Y si crece el catálogo o hay .mp4?

`GET /api/due` trae todas las tarjetas **vencidas** (no todo el catálogo) con sus palabras. El tamaño de la cola depende de lo programado para hoy, no de cuántas palabras existan en `word`. Para las 300 del HSK 1 son del orden de 100 KB de JSON; además el audio viaja solo como URL y se descarga cuando se pulsa "Escuchar".

Cuando la cola vencida crezca (cientos o miles de tarjetas) o el DTO engorde, la evolución recomendada es paginar por keyset con `limit` y cursor `(due, id)` —no por `offset`, porque la cola cambia— fijando el `now` de la primera página como techo, y prefetchear la página siguiente en segundo plano. No hace falta lanzar consultas en paralelo: repartir la misma data en varios pedidos suma carga y no acelera la primera tarjeta.

Los binarios (mp3, mp4) no van en la base ni en el JSON: la tabla guarda una ruta o URL, el archivo vive en un bucket o servidor estático y el navegador lo pide solo cuando se usa (para mp4, con soporte de rangos para streaming). Si en el futuro hay video de lecturas, la URL vive en `reading` (o una tabla de medios asociada) y se reproduce en la pantalla de lectura; la cola de repaso de `card`/`review` no cambia.

## 15. ¿Qué reglas del esquema no se ven en el diagrama conceptual?

El conceptual solo tiene entidades y relaciones; el resto de reglas vive en el DDL y en la lógica del backend:

- `unique (hanzi, pinyin_toned)` en `word`; `unique (word_id, direction)` en `card`; `unique (client_review_id)` en `review`; `name` único en `fsrs_preset`.
- PK compuestas: `glyph_component (parent, child, position)` y `reading_word (reading_id, start_offset)`.
- Checks: `hsk_level` entre 1 y 9; `state` en 1, 2 o 3; `rating` entre 1 y 4; `direction` en `recognition` o `production`; `glyph.hanzi` de un solo carácter; `position >= 0`; `desired_retention` entre 0 y 1; contadores no negativos.
- `review` es de solo agregado: se inserta y nunca se edita ni se borra.
- Índices: parcial `card_due_idx (due) where not suspended`, más índices por `word_id`, `card_id + reviewed_at`, `reviewed_at` y `hsk_level + freq_rank`.
- La vista `v_due`.

## 16. ¿Qué queda pendiente en los diagramas?

- En las pestañas E-R y Lógico, `glyph_component.parent` y `reading_word.reading_id` son PK y FK en el DDL, pero en el borrador actual solo están marcadas como PK. Falta marcarles `foreignKey`.
- Los `unique` y `check` no se dibujan en esas pestañas; si StarUML no ofrece el campo, conviene dejarlos como nota o en la documentación del diagrama.
- El lado `child` de `glyph_component` no es FK; si se quiere mostrar, debe ir como relación lógica con nota, no como FK.
- `Palabra — Tarjeta` se dibuja como `0..*`; la regla real es como máximo 2 (una por dirección), lo que puede anotarse como regla de negocio.
