# Decisiones técnicas

Borrador de trabajo. No es evidencia: es el registro de las decisiones que faltan para construir. Cada una tiene opciones, recomendación y estado. Las que dependen de tu criterio quedan en «pendiente» hasta que las confirmes.

Estado: 2026-12-14. Documentos de apoyo: «evidencia-y-busquedas.md» y «plataformas-comparadas.md», ambos en `docs/`.

## D1. Qué lista HSK se usa (bloquea todo lo demás)

Hay dos documentos con cifras distintas y no son intercambiables:
- Estándar de competencia GF0025-2021: nivel 1 = 500 palabras y 300 caracteres. Es un documento de enseñanza, no el programa del examen.
- Programa del examen HSK 3.0: nivel 1 = 300 palabras, 246 caracteres de reconocimiento y 0 de escritura a mano. La lista de 100 caracteres para escribir es compartida entre los niveles 1 y 2 y se evalúa desde el nivel 2.

Verificado el 2026-12-14 contra el PDF oficial del programa (406 páginas, enlazado desde chinesetest.cn): la tabla de vocabulario del nivel 1 termina en la entrada 300 (做饭) y la de caracteres de reconocimiento en la 246 (做). El índice separa «HSK 词汇大纲» (nivel 1 en la página 77) y «HSK 汉字大纲» (nivel 1 en la página 353), y la lista de escritura aparece como «HSK（一级）~（二级）书写字» en la página 374, con 100 entradas.

Decisión: se usa la lista del examen HSK 3.0, porque el objetivo es la certificación. El nivel 1 son 300 palabras; los caracteres son de reconocimiento, no de escritura. Estado: cerrado. La lista está extraída en `db/seed_hsk1.sql` (300 palabras con pinyin y categoría gramatical; las glosas quedan pendientes de D5).

## D2. Contrato de datos de la palabra

Campos mínimos por entrada: id, hanzi simplificado, pinyin con marcas de tono, pinyin numérico, glosa (en el idioma que se decida), audio_url, nivel HSK, orden de frecuencia, descomposición en componentes, notas.

Decisiones asociadas:
- La unidad es la palabra, no el carácter (tu hipótesis 1). El carácter queda como campo derivado.
- Los politonos (多音字) y la arena tonal (不 bù/bú, 一 yī/yí/yì) se guardan con el tono de cita en pinyin y el audio refleja la pronunciación real. Sin esto, el audio y el texto se contradicen.
- El pinyin se guarda también en numérico para búsquedas y para el modo sin tonos.

Estado: cerrado. Se usan los campos del esquema `db/schema.sql`: hanzi, pinyin con tono, pinyin numérico, categoría, glosa, audio, nivel HSK, frecuencia y notas. La unidad es la palabra; el carácter queda como entidad derivada.

## D3. Orden de revelado de la tarjeta

Recomendación original: mostrar el carácter, dejar 5 segundos, y luego revelar pinyin, glosa y audio, con base en Chung 2002 y 2007, donde la presentación simultánea produjo atención dividida y el carácter primero mejoró la retención a dos semanas.

Estado: cerrado (2026-12-14). Dos pasos, sin reloj.

- Frente: solo el carácter. Nada más: si el pinyin está visible, se lee el pinyin y no la forma escrita.
- Revelado: a pedido, al tocar. Se descarta la cuenta atrás de 5 segundos: ese intervalo era el montaje fijo del experimento con el que Chung midió el orden, no el hallazgo que se replicó, y una tarjeta que revela sola interrumpe la recuperación justo cuando el usuario está por llegar.
- Reverso: el carácter sigue visible y aparecen juntos pinyin y glosa. No se escalona la respuesta: la evidencia compara carácter primero contra todo simultáneo, y nada sostiene partir el pinyin de la glosa.
- Audio: botón en el reverso, no en el frente. En el frente daría la respuesta, porque la lectura es lo que hay que recuperar, y quedaría como muleta durante el intento. Autoplay opcional en ajustes, apagado por defecto, disparado al revelar.
- Después del reverso vienen los cuatro botones de calificación, que son la interfaz de D7.

El audio y el orden no son la misma pregunta: Funk, Huettig e Hintz (2026) hallaron que el sonido antes que la escritura mejora el recuerdo de formas nuevas en mandarín, frente a audio al final y a presentación simultánea. Eso informa una futura tarjeta de escucha (sonido → significado), no el frente de la tarjeta de reconocimiento, donde sonar el audio regalaría la respuesta.

## D4. Cuántas direcciones y cuándo

Opciones: solo reconocimiento (carácter → sonido y significado), solo producción (audio o significado → carácter), o ambas como tarjetas separadas con estado FSRS independiente.

La evidencia no decide: Rowland 2014 favorece el recuerdo sobre el reconocimiento en el subconjunto de alta exposición, pero Yang 2021 no encuentra diferencia en el aula. Duplicar direcciones duplica la carga diaria.

Recomendación original: arrancar con reconocimiento; añadir producción cuando la palabra lleve un mes estable.

Estado: cerrado (2026-12-14). Dos fases.

- Fase 1, solo reconocimiento: carácter → pinyin, glosa y audio. El importador crea una tarjeta por palabra (`direction = 'recognition'`).
- Fase 2, producción: empieza cuando se haya visto la primera pasada completa, es decir cuando las 300 palabras tengan al menos un repaso registrado. Dentro de la fase 2, cada palabra recibe su tarjeta de producción cuando su tarjeta de reconocimiento llega a estabilidad ≥ 30 días, no todas de golpe.

El esquema ya soporta las dos fases sin migración: `card.direction` con `UNIQUE(word_id, direction)` permite añadir después las filas de producción sin tocar las de reconocimiento. La pantalla de repaso de la fase 1 solo necesita un sentido.

## D5. Idioma de las glosas

Opciones:
- Inglés con CC-CEDICT desde el inicio, español después.
- Español desde el inicio, con CC-CEDICT como base traducida y revisada a mano.

Dato que cambia el cálculo: CC-CEDICT está bajo CC BY-SA 4.0. Permite uso comercial con atribución, pero lo derivado debe compartirse bajo la misma licencia. Una capa de glosas en español derivada de CC-CEDICT cae en esa obligación igual que la inglesa: traducir es crear material adaptado.

Para 300–500 entradas, traducir y revisar a mano es viable en pocos días, pero no reduce la obligación de licencia: solo añade trabajo.

Estado: cerrado (2026-12-14). Inglés como idioma principal (`gloss_en`), tomado de CC-CEDICT. El español queda descartado, no traducido. El esquema conserva `gloss_es` vacía por si algún día se retoma; la semilla no trae glosas: se llenan con `db/glosses_cc-cedict.sql` (ver D9).

## D6. Audio

No es el único punto técnico abierto, pero es el más caro. Opciones:
- TTS neuronal en la nube, con caché de un mp3 por palabra y por frase de ejemplo.
- Grabaciones humanas, que es lo que usan Du Chinese y Pleco; inviable a escala personal sin presupuesto.
- Audios de mazos ya existentes, con licencia incierta.

Recomendación: TTS con caché. Verificar antes los términos de uso del proveedor sobre almacenar y servir el audio generado. HanziHero usa TTS y lo declara; es suficiente para estudiar lectura.

Pendiente de verificar: licencia de salida del proveedor elegido (Azure, Google o ElevenLabs).

Verificado el 2026-12-14, porque es el punto que decide la viabilidad:

- Azure: los Product Terms conceden derechos de uso de la salida solo al plan pagado («For Customers of the paid tier TTS Service only, Customer may use the audio output of prebuilt neural voices... including for commercial purposes»). Es al revés de lo que sugiere la palabra «gratis»: en F0 puedes generar, pero no publicar ni distribuir el audio; pagar el consumo del plan S0 es precisamente lo que compra el derecho, sin atribución y sin restricción de uso comercial. Lo que no habilita es revender el servicio ni usar el audio para entrenar un TTS competidor. Para 300 palabras, el plan pagado cuesta centavos más impuestos.
- Google Cloud TTS: la documentación dice que los archivos de audio generados se pueden usar «in your applications or media». No separa gratuito de pagado. Es documentación y no el contrato, así que se usa con esa cautela.
- Piper (local, código MIT): sin costo, sin red, reproducible. Las voces en chino tienen licencia variable: una de ellas declara Apache-2.0 y otras declaran MIT en su model card, pero hay que leer la de la voz elegida. La salida de un modelo permisivo es la vía más limpia para un repo público.
- YouTube, o páginas como Forvo: descartado. Extraer el audio viola los términos de YouTube y los derechos de quien grabó; Forvo prohíbe la descarga masiva. El «uso personal» no autoriza la obtención.
- Datasets abiertos (AISHELL y similares): algunos son permisivos, pero son frases, no palabras sueltas: exigirían segmentar y alinear.

Recomendación actualizada: Piper local para las 300 palabras, con el script en el repositorio y los archivos de audio fuera. Si la calidad no alcanza, Azure en plan pagado, que además concede el derecho explícito de distribución.

Volumen y precio, medidos el 2026-12-14: la semilla tiene 482 caracteres chinos en total (1,61 por palabra). A la tarifa de Azure de 15 USD por millón de caracteres, las 300 palabras cuestan 0,007 USD; con una frase de ejemplo por palabra, 4.082 caracteres, 0,06 USD. El HSK 3.0 completo (11.000 palabras, 17.673 caracteres) cuesta 0,27 USD, y con dos frases por palabra, 4,22 USD. El plan gratuito F0 incluye 500.000 caracteres al mes, mil veces el dataset, pero no concede derechos sobre la salida. El costo es único: los mp3 quedan en disco y el proveedor no participa en el repaso.

Estado: cerrado (2026-12-14). Azure Speech con recurso Standard S0 y voz `zh-CN-XiaoxiaoNeural`: es una voz neuronal estándar de chino simplificado, la misma tarifa de 15 USD por millón de caracteres que cualquier otra voz estándar, y ya es la voz por defecto de `scripts/generate_audio.py`, así que no hay que tocar el script. Las voces HD se cobran aparte y más caras, y para palabras sueltas no aportan nada. Los mp3 viven fuera del repositorio (`audio/` está en `.gitignore`) y el generador versionado es `scripts/generate_audio.py`.




## D7. Algoritmo de repaso

Recomendación original: FSRS con retención objetivo 0,90, usando py-fsrs en el backend o ts-fsrs en el frontend (MIT, mantenidos por el proyecto open-spaced-repetition). Alternativa mínima: SM-2, suficiente para 300 palabras.

Lo que la evidencia no justifica es inventar un algoritmo propio: no hay ensayo que compare FSRS con SM-2 en aprendizaje, y el benchmark mide predicción. Lo que sí importa es la longitud del intervalo (larga para retención diferida) y la personalización.

Revisión final (2026-12-14), ya con el stack de D12:

- La evidencia no cambió: sigue sin existir un ensayo aleatorizado que compare FSRS con SM-2 en resultados de aprendizaje. El benchmark público de FSRS (unos 350 millones de repasos de 10.000 colecciones, ejecutado por sus propios desarrolladores) mide predicción del recuerdo: log loss 0,346 para FSRS-6 (el que usa Anki) y 0,340 para FSRS-7, frente a 0,722 para SM-2. La cifra que suele citarse de «20–30 % menos repasos para la misma retención» sale de simulaciones, no de un estudio con estudiantes.
- Con el backend en Go, la librería es go-fsrs v4 (`github.com/open-spaced-repetition/go-fsrs/v4`, MIT, del mismo proyecto open-spaced-repetition, e implementa FSRS-6). Trae planificador, optimizador y simulador. py-fsrs y ts-fsrs quedan descartados porque el repaso se calcula en el servidor.
- SM-2 queda descartado: escribirlo a mano en Go costaría casi lo mismo que importar go-fsrs y predicaría peor.

Estado: cerrado (2026-12-14). FSRS-6 con retención objetivo 0,90, ejecutado en el backend Go con go-fsrs v4. La decisión se apoya en que FSRS predice mejor el recuerdo y en que la librería está mantenida, no en una ventaja de aprendizaje demostrada, que no existe en la literatura.

## D8. Qué significa «palabra dominada»

Sin definición operativa no hay progreso ni meta diaria. Opciones: tres aciertos consecutivos con intervalo de 21 días o más; o estabilidad FSRS de 30 días o más; o ambas más un acierto en producción.

Recomendación: estabilidad FSRS ≥ 30 días y al menos un acierto en producción. Mostrar dos contadores separados: reconocidas y dominadas.

Estado: cerrado (2026-12-14, ajustado a las dos fases de D4). En la fase 1, reconocida = estabilidad FSRS ≥ 30 días y el contador de dominadas no se muestra, porque exige producción. En la fase 2, dominada = estabilidad FSRS ≥ 30 días y al menos un acierto en producción. Los dos contadores, reconocidas y dominadas, se muestran separados desde que existen las dos direcciones.

## D9. Licencias y atribución

- CC-CEDICT: CC BY-SA 4.0. Atribuir en una página de fuentes y compartir bajo la misma licencia cualquier añadido.
- La obligación no depende del idioma: usar las glosas en inglés tal cual evita traducir, no evita citar. Y por el artículo 4 (derechos sui generis sobre bases de datos), si una parte sustancial del contenido entra en nuestra base, la base de glosas pasa a ser material adaptado y debe llevar una licencia compatible. El código de la app no queda alcanzado: se puede licenciar aparte (MIT), siempre que el archivo de glosas conserve su nota CC BY-SA.
- Lista HSK: es un documento oficial; para uso personal el riesgo es bajo, pero si publicas, cita la fuente y no redistribuyas el PDF.
- TTS: revisar términos del proveedor.
- Fuentes de audio de terceros: no usar sin licencia explícita.

Estado: licencias definidas el 2026-12-14. Código bajo MIT (`LICENSE`), datos bajo CC BY-SA 4.0 (`LICENSE-DATA`), con las fuentes citadas en ese mismo archivo. Las glosas se importaron el 2026-12-14 desde CC-CEDICT (versión con fecha 2026-12-14T02:06:03Z); `LICENSE-DATA` ya lleva la versión usada y la nota de cambios.

## D10. Qué se registra para poder medir

Cada repaso debe guardar: id de tarjeta, dirección, calificación, latencia, marca de tiempo y si hubo audio. Sin esto no se puede calcular retención a 30 días ni saber si el sistema funciona.

Advertencia: con n=1 y 300 palabras, lo que vas a medir es adherencia y usabilidad, no eficacia del método. Sirve para iterar el producto, no para concluir sobre la teoría.

Para qué sirve: es la materia prima de las métricas del piloto. Sin esas columnas no se puede calcular retención a 30 días, adherencia, tiempo por repaso, si el audio se usa, ni reoptimizar los pesos de FSRS con el historial propio. No es una decisión entre alternativas: es el mínimo que debe guardar cada repaso, y el esquema ya lo implementa en la tabla `review` (la dirección está en `card.direction`).

Estado: cerrado (2026-12-14). La tabla `review` ya guarda los campos listados.

## D11. Tipo de base de datos y cómo se guarda el progreso

No depende de D1: el esquema es el mismo con 300 o 500 palabras. Depende de D2, D5 y D8 solo en los valores (qué campos se llenan, en qué idioma, cuándo se considera dominada), no en la estructura, que ya soporta las opciones.

Opciones:

- Relacional (PostgreSQL o SQLite): tablas de palabras, caracteres, tarjetas y repasos, con claves foráneas y SQL.
- Grafo (Neo4j y similares): nodos y aristas para palabras, caracteres y componentes.
- Documental (MongoDB, Firestore): un documento por palabra con sus tarjetas y repasos dentro.
- Solo local (IndexedDB o SQLite en el navegador), sin servidor.

Lo que muestra la comparación: los datos de repaso son tabulares y con relaciones fijas (una palabra tiene tarjetas, una tarjeta tiene repasos), y las preguntas que vas a hacer son agregaciones («cuántas tarjetas vencen hoy», «retención a 30 días», «cuántas dominadas»). Eso es el caso de uso relacional. Una base de grafos se justifica cuando el recorrido de relaciones es la consulta principal y la profundidad es variable; aquí la profundidad es de uno o dos saltos. Una base documental se justifica cuando cada registro se lee entero y cambia de forma; aquí el repaso se agrega por tarjeta y necesita una transacción entre dos tablas.

El único dato con forma de grafo es la descomposición de caracteres en componentes. Make Me a Hanzi la publica como árbol IDS para más de 9000 caracteres. Es un árbol pequeño —cientos de nodos para 300–500 palabras— y cabe como tabla de aristas (`glyph_component`) en la misma base relacional, recorrida con una consulta recursiva cuando haga falta. No justifica un motor aparte. Las otras familias (clave-valor, columna, vector) resuelven problemas que aquí no existen: caché, analítica a gran escala, búsqueda semántica.

Recomendación: PostgreSQL relacional. En local, con pgAdmin4; si más adelante se publica, el mismo esquema pasa a un Postgres gestionado (Supabase o Neon) sin cambios. SQLite queda descartado por ahora. Lo que no recomiendo es empezar con documento o grafo.

Esquema mínimo (nombres provisionales). El DDL ejecutable está en `db/schema.sql`:

- `word`: id, hanzi, pinyin_toned, pinyin_numeric, pos, gloss_es, gloss_en, audio_url, hsk_level, freq_rank, notes.
- `glyph`: hanzi (PK), radical, stroke_count, ids, gloss. El carácter como entidad derivada, no como unidad de estudio.
- `glyph_component`: parent, child, position (PK compuesta). La tabla de aristas de la descomposición.
- `card`: id, word_id, direction ('recognition' | 'production'), state, step, stability, difficulty, due, last_review, reps, lapses, suspended. `UNIQUE(word_id, direction)` para que reimportar la lista no duplique tarjetas; la columna `direction` se crea desde el día uno aunque D4 aún no esté cerrada.
- `review`: id, card_id, client_review_id UNIQUE, rating (1–4), reviewed_at, elapsed_days, scheduled_days, duration_ms, audio_played, prev_state, prev_stability, prev_difficulty.
- `reading` y `reading_word`: texto y posiciones de cada palabra; el estado se deriva de `card` al renderizar.
- `fsrs_preset`: parámetros y retención deseada, versionados.

Cómo se guarda un repaso (una transacción, dos escrituras):

1. El cliente envía tarjeta, calificación, hora y `client_review_id`.
2. El servidor lee la tarjeta, calcula los días transcurridos y llama al planificador FSRS; obtiene el estado nuevo y el registro del repaso.
3. En una sola transacción: inserta la fila en `review` y actualiza `card` con el estado nuevo.
4. Si el cliente reintenta por un corte de red, el `client_review_id` único hace que el reintento no duplique el repaso ni vuelva a mover el intervalo.

Reglas que evitan los errores caros:

- `review` es de solo agregado: no se edita ni se borra. Es la fuente para reoptimizar FSRS y para medir; `card` es el estado vigente, una caché que se puede reconstruir desde el historial.
- Nada de estadísticas derivadas guardadas (racha, retención, dominadas): se calculan por consulta. Si luego pesan, se materializan, pero no se mantienen a mano.
- Fechas en UTC; el corte del día se calcula en la zona del usuario. El error clásico de los SRS es mezclar fechas locales con UTC.
- El audio no va en la base: `audio_url` apunta a un archivo estático o a un bucket (Supabase Storage). La base guarda la ruta y el estado de generación.
- Copia de seguridad: `pg_dump` diario o export JSON. Con este volumen, un archivo de texto es suficiente.

Estado: decidido. PostgreSQL local en pgAdmin4. La base se llama `chinese_learn`; el esquema está en `db/schema.sql` y las instrucciones en `db/README.md`.

## D12. Stack de la aplicación

Decidido por el usuario el 2026-12-14: Angular en el frontend, Go en el backend y PostgreSQL local (el de D11) como base de datos.

Consecuencias:

- El planificador FSRS corre en el backend Go con go-fsrs v4 (D7). Angular no calcula intervalos: envía la calificación y la hora del repaso, y pinta lo que responde la API.
- La API es JSON sobre HTTP; el backend es el único que habla con PostgreSQL.
- El esquema y la semilla no cambian: el DDL de D11 ya sirve tal cual.

Estado: cerrado (2026-12-14).

## D13. Arquitectura de la aplicación

- Backend Go: hexagonal (puertos y adaptadores). `domain` y `services` no dependen de HTTP, PostgreSQL ni go-fsrs; esas tecnologías entran por `adapters/` y se inyectan en `cmd/api/main.go`.
- Frontend Angular: capas por feature con puertos para la API (`core/domain`, `core/ports`, `application`, `infrastructure`, `features`). Los componentes no llaman a `HttpClient` directo.

El detalle, las reglas de dependencia y por qué se recomienda así están en `docs/arquitectura.md`.

Estado: cerrado (2026-12-14). Confirmado por el usuario; la estructura ya existe en `backend/` y `frontend/`.

## Orden de construcción propuesto

1. Verificar la lista HSK oficial y fijar D1. Hecho.
2. Cerrar D2, D5, D8, D11 y el stack (D12). Hecho.
3. Semilla de 300 palabras (hecha en `db/seed_hsk1.sql`); faltan importar las glosas en inglés de CC-CEDICT y generar el audio TTS.
4. Rebanada vertical: una dirección, FSRS, audio, progreso guardado, con backend Go y frontend Angular. Una semana.
5. Piloto de cuatro semanas con registro completo.
6. Después: segunda dirección, lecturas cortas con palabras resaltadas y componentes.

## Lo que la investigación ya no puede resolver

- No hay evidencia sobre repaso bidireccional en chino: es decisión de diseño, no búsqueda.
- No hay evidencia sobre lectores graduados en chino para adultos con grupo de control: si los usas, es por analogía con el aprendizaje incidental en otras lenguas.
- No hay umbral de dominio validado: cualquier cifra que elijas es operativa, no empírica.
