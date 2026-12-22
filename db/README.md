# Base de datos local (PostgreSQL + pgAdmin 4)

Si solo quieres la base funcionando, usa el contenedor de la raíz del repositorio (`docker compose up -d`): ya trae el esquema y la semilla. Lo de este documento es el camino manual, para trabajar con un PostgreSQL instalado en la máquina.

## Atajo: ejecutar todo con PowerShell

Solo Windows, con PostgreSQL instalado localmente. Abre una ventana de PowerShell en la carpeta del proyecto y ejecuta:

```powershell
powershell -ExecutionPolicy Bypass -File .\db\setup.ps1
```

El script pide la contraseña de `postgres`, arranca el servicio si está detenido, crea `chinese_learn` si falta, ejecuta `schema.sql`, `seed_hsk1.sql` y `seed_cards.sql`, y verifica que haya 300 palabras y 300 tarjetas. Se puede volver a ejecutar: omite el esquema si ya existe y actualiza la semilla sin duplicar.

Si prefieres hacerlo a mano, sigue los pasos 1 a 4.

El atajo puede ejecutar solo una parte: `-Choose` muestra un menú numerado (todo, esquema, palabras, tarjetas, o una combinación como `3,4`), y `-Steps` acepta la selección en línea de comandos:

```powershell
powershell -ExecutionPolicy Bypass -File .\db\setup.ps1 -Steps cards
powershell -ExecutionPolicy Bypass -File .\db\setup.ps1 -Steps schema,words
powershell -ExecutionPolicy Bypass -File .\db\setup.ps1 -Choose
```

Valores de `-Steps`: `todo`, `schema`, `words`, `cards` (alias: `esquema`, `palabras`, `tarjetas`, `seed_hsk1`, `seed_cards`). Si pides solo las tarjetas y la base aún no tiene esquema o palabras, avisa y no ejecuta nada.

## 1. Crear la base

1. Abrir pgAdmin 4 y conectarse al servidor local.
2. Clic derecho en **Databases → Create → Database**.
3. Nombre: `chinese_learn`. Owner: `postgres`. Guardar.
4. Clic derecho en `chinese_learn` → **Query Tool**.

## 2. Ejecutar el esquema

En el Query Tool, abrir `db/schema.sql` con el botón de carpeta y ejecutar con **F5**. El script crea las tablas, los índices y la vista `v_due`.

## 3. Cargar las 300 palabras del HSK 1

Abrir `db/seed_hsk1.sql` en el Query Tool y ejecutar con **F5**. Son las 300 palabras del programa oficial del examen; las glosas quedan vacías hasta cerrar D5. El script es reejecutable: actualiza por `(hanzi, pinyin_toned)` en vez de duplicar.

Luego abrir `db/seed_cards.sql` y ejecutar con **F5**: crea la tarjeta de reconocimiento de cada palabra (D4, fase 1). También es reejecutable: no duplica gracias a `UNIQUE(word_id, direction)`.

Verificar:

```sql
select count(*) from word;  -- 300
select count(*) from card;  -- 300

select hanzi, pinyin_toned, pos
from word
order by freq_rank
limit 10;
```

## 4. Verificar el esquema

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
order by table_name;
```

Deben aparecer ocho tablas (`card`, `fsrs_preset`, `glyph`, `glyph_component`, `reading`, `reading_word`, `review`, `word`) y la vista `v_due`; la consulta devuelve nueve filas en total.

## 5. Conexión para la app

```
postgresql://postgres:***@localhost:5432/chinese_learn
```

La clave es la que definiste al instalar PostgreSQL. No la escribas en el repositorio: va en un archivo `.env` que no se versiona.

## 6. Consultas que importan

```sql
-- Qué toca repasar ahora
select * from v_due limit 20;

-- Retención de los últimos 30 días (Again = fallo; Hard, Good y Easy = recuerdo)
select round(avg(case when rating >= 3 then 1.0 else 0.0 end)::numeric, 3) as retencion
from review
where reviewed_at >= now() - interval '30 days';

-- Candidatas a «dominadas» según estabilidad FSRS (falta el criterio de producción de D8)
select count(*) as estables
from card
where stability >= 30 and not suspended;
```

## 7. Copia de seguridad

```bash
pg_dump -U postgres -d chinese_learn -Fc -f chinese_learn.dump
```

Con este volumen también sirve un export JSON de las tablas. El historial de `review` es lo que no se puede perder: es la fuente para reoptimizar FSRS.

## 8. Empezar de cero en desarrollo

Solo si no hay datos que conservar:

```sql
drop schema public cascade;
create schema public;
```

Después volver a ejecutar `db/schema.sql` y `db/seed_hsk1.sql`.
