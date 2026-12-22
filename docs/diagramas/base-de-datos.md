# Diagramas de la base de datos

Estado: 2026-12-22. Fuente: `db/schema.sql` (8 tablas y la vista `v_due`). Cuando el esquema cambie, este documento se actualiza en el mismo PR que el cambio.

Los diagramas están en Mermaid: GitHub los dibuja directamente al abrir este archivo. Si se necesita la versión en StarUML para la memoria, se puede portar después sobre el mismo modelo.

## Esquema completo

```mermaid
erDiagram
    word ||--o{ card : "word_id"
    card ||--o{ review : "card_id"
    word ||--o{ reading_word : "word_id"
    reading ||--o{ reading_word : "reading_id"
    glyph ||--o{ glyph_component : "parent (FK)"
    glyph ||..o{ glyph_component : "child (sin FK)"

    word {
        bigint id PK
        text hanzi
        text pinyin_toned
        text pinyin_numeric
        text pos
        text gloss_es
        text gloss_en
        text audio_url
        smallint hsk_level
        integer freq_rank
        text notes
        timestamptz created_at
    }
    glyph {
        text hanzi PK
        text radical
        smallint stroke_count
        text ids
        text gloss
    }
    glyph_component {
        text parent PK
        text child PK
        smallint position PK
    }
    fsrs_preset {
        bigint id PK
        text name
        jsonb parameters
        real desired_retention
        boolean active
        timestamptz created_at
    }
    card {
        bigint id PK
        bigint word_id FK
        text direction
        smallint state
        smallint step
        double stability
        double difficulty
        timestamptz due
        timestamptz last_review
        integer reps
        integer lapses
        boolean suspended
        timestamptz created_at
    }
    review {
        bigint id PK
        bigint card_id FK
        uuid client_review_id
        smallint rating
        timestamptz reviewed_at
        integer elapsed_days
        integer scheduled_days
        integer duration_ms
        boolean audio_played
        smallint prev_state
        double prev_stability
        double prev_difficulty
        timestamptz created_at
    }
    reading {
        bigint id PK
        text title
        smallint hsk_level
        text body
        text source
        text license
        timestamptz created_at
    }
    reading_word {
        bigint reading_id PK
        bigint word_id FK
        integer start_offset PK
        integer end_offset
    }
```

Lectura del diagrama:

- Claves foráneas reales (5): `card.word_id`, `review.card_id`, `reading_word.reading_id`, `reading_word.word_id` y `glyph_component.parent`.
- `glyph_component.child` es una relación lógica sin FK: el carácter hijo puede no existir todavía en `glyph` (así lo dice el comentario del esquema).
- `fsrs_preset` queda aislado: ninguna tabla lo referencia todavía; el esquema lo siembra con `default`.
- Restricciones únicas: `word (hanzi, pinyin_toned)`, `card (word_id, direction)` y `review (client_review_id)`.
- La vista `v_due` no es una tabla: une `card` con `word`, filtra `not suspended` y `due <= now()`, y devuelve `card_id, word_id, hanzi, pinyin_toned, gloss_es, direction, due`.

## Núcleo de la rebanada actual

Lo que ya usan la API y la pantalla de repaso:

```mermaid
erDiagram
    word ||--o{ card : "word_id"
    card ||--o{ review : "card_id"

    word {
        bigint id PK
        text hanzi
        text pinyin_toned
        text gloss_en
        text audio_url
        smallint hsk_level
    }
    card {
        bigint id PK
        bigint word_id FK
        text direction
        smallint state
        double stability
        timestamptz due
        integer reps
        boolean suspended
    }
    review {
        bigint id PK
        bigint card_id FK
        uuid client_review_id
        smallint rating
        timestamptz reviewed_at
        integer duration_ms
        boolean audio_played
    }
```

Las tablas `glyph`, `glyph_component`, `reading` y `reading_word` existen para lo que viene después del piloto (componentes y lecturas cortas, ver `docs/decisiones-tecnicas.md`); `fsrs_preset` guarda los pesos configurables de FSRS.
