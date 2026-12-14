-- Esquema inicial de chineseLearn (HSK 1).
-- PostgreSQL 14 o superior. Ejecutar una vez, con la base chinese_learn seleccionada.
-- Convenciones: timestamptz en UTC, texto UTF-8, ids internos bigint.

begin;

create table word (
    id             bigint generated always as identity primary key,
    hanzi          text not null,
    pinyin_toned   text not null,
    pinyin_numeric text,
    pos            text,
    gloss_es       text,
    gloss_en       text,
    audio_url      text,
    hsk_level      smallint not null check (hsk_level between 1 and 9),
    freq_rank      integer,
    notes          text,
    created_at     timestamptz not null default now(),
    constraint word_hanzi_pinyin_key unique (hanzi, pinyin_toned)
);

comment on table word is 'Unidad de estudio: palabra, no carácter.';
comment on column word.pinyin_numeric is 'Pinyin con número de tono, sin marcas: ni3 hao3.';
comment on column word.audio_url is 'Ruta o URL del audio; el archivo no vive en la base.';

create table glyph (
    hanzi        text primary key check (char_length(hanzi) = 1),
    radical      text,
    stroke_count smallint check (stroke_count > 0),
    ids          text,
    gloss        text
);

comment on table glyph is 'Carácter derivado; no es la unidad de estudio.';
comment on column glyph.ids is 'Descomposición IDS, por ejemplo ⿰亻⿱夂彡.';

create table glyph_component (
    parent   text not null references glyph (hanzi) on delete cascade,
    child    text not null,
    position smallint not null check (position >= 0),
    primary key (parent, child, position)
);

comment on table glyph_component is 'Aristas de la descomposición. El hijo puede no estar en glyph todavía.';

create table fsrs_preset (
    id                bigint generated always as identity primary key,
    name              text not null unique,
    parameters        jsonb not null default '[]'::jsonb,
    desired_retention real not null default 0.90
                      check (desired_retention > 0 and desired_retention < 1),
    active            boolean not null default true,
    created_at        timestamptz not null default now()
);

comment on column fsrs_preset.parameters is 'Pesos FSRS como arreglo JSON; vacío = los de la librería.';

create table card (
    id          bigint generated always as identity primary key,
    word_id     bigint not null references word (id) on delete cascade,
    direction   text not null default 'recognition'
                check (direction in ('recognition', 'production')),
    state       smallint not null default 1 check (state in (1, 2, 3)),
    step        smallint check (step >= 0),
    stability   double precision check (stability is null or stability >= 0),
    difficulty  double precision check (difficulty is null or difficulty > 0),
    due         timestamptz not null default now(),
    last_review timestamptz,
    reps        integer not null default 0 check (reps >= 0),
    lapses      integer not null default 0 check (lapses >= 0),
    suspended   boolean not null default false,
    created_at  timestamptz not null default now(),
    constraint card_word_direction_key unique (word_id, direction)
);

comment on table card is 'Estado vigente de una tarjeta; se actualiza en cada repaso.';
comment on column card.state is '1 learning, 2 review, 3 relearning (py-fsrs).';

create table review (
    id               bigint generated always as identity primary key,
    card_id          bigint not null references card (id) on delete cascade,
    client_review_id uuid not null unique,
    rating           smallint not null check (rating between 1 and 4),
    reviewed_at      timestamptz not null,
    elapsed_days     integer check (elapsed_days >= 0),
    scheduled_days   integer check (scheduled_days >= 0),
    duration_ms      integer check (duration_ms >= 0),
    audio_played     boolean not null default false,
    prev_state       smallint check (prev_state in (1, 2, 3)),
    prev_stability   double precision,
    prev_difficulty  double precision,
    created_at       timestamptz not null default now()
);

comment on table review is 'Historial de solo agregado: una fila por repaso, nunca se edita.';
comment on column review.client_review_id is 'Idempotencia: el mismo repaso no se inserta dos veces.';

create table reading (
    id         bigint generated always as identity primary key,
    title      text not null,
    hsk_level  smallint check (hsk_level between 1 and 9),
    body       text not null,
    source     text,
    license    text,
    created_at timestamptz not null default now()
);

create table reading_word (
    reading_id   bigint not null references reading (id) on delete cascade,
    word_id      bigint not null references word (id) on delete cascade,
    start_offset integer not null check (start_offset >= 0),
    end_offset   integer not null,
    primary key (reading_id, start_offset),
    constraint reading_word_span check (end_offset > start_offset)
);

comment on table reading_word is 'Posiciones de cada palabra dentro de una lectura; el estado se deriva de card.';

create index card_due_idx on card (due) where not suspended;
create index card_word_idx on card (word_id);
create index review_card_idx on review (card_id, reviewed_at desc);
create index review_reviewed_at_idx on review (reviewed_at desc);
create index word_hsk_idx on word (hsk_level, freq_rank);
create index glyph_component_child_idx on glyph_component (child);

create view v_due as
select c.id as card_id,
       w.id as word_id,
       w.hanzi,
       w.pinyin_toned,
       w.gloss_es,
       c.direction,
       c.due
from card c
join word w on w.id = c.word_id
where not c.suspended
  and c.due <= now()
order by c.due;

insert into fsrs_preset (name) values ('default');

commit;
