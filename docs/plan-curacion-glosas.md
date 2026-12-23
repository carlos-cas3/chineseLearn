# Plan: curación de la glosa principal (HSK 1)

Estado: propuesta (2026-12-23). No implementado. Depende de D5 (glosas en inglés desde CC-CEDICT).

## Problema

`word.gloss_en` une todas las acepciones de CC-CEDICT con «; ». La tarjeta muestra la primera como significado principal y hasta dos secundarias; el resto queda en el «Diccionario». CC-CEDICT ordena por criterio etimológico, no por frecuencia de uso en HSK 1: 点 encabeza con «to touch briefly» cuando en HSK 1 se usa como «point / a bit / o'clock»; 块 esconde el clasificador de dinero al final. De las 300 palabras, 116 tienen 4 o más acepciones y 38 tienen 8 o más.

## Decisión propuesta

La «glosa de tarjeta» se cura por selección y orden de acepciones que ya existen en CC-CEDICT; no se traduce ni se redacta una definición nueva. El diccionario desplegable conserva todas las acepciones. La licencia no cambia: sigue siendo material derivado de CC-CEDICT bajo CC BY-SA 4.0.

## Alcance

- 71 palabras con una sola acepción: sin trabajo.
- 184 con 3 o menos: revisión rápida.
- 116 con 4 o más; 38 con 8 o más: trabajo real.
- Un filtro mecánico exploratorio (pos de la semilla + marcas como «(bound form)» o «(literary)») deja unos 23 candidatos: falsas alarmas como 打电话 y aciertos como 点, 本, 号, 上, 日, 热 y 同学. Es el arranque, no el alcance total.

## Mecanismo

- Archivo `db/gloss_overrides.csv` con `hanzi`, `pinyin_toned` y las acepciones elegidas en orden, separadas por «|». Solo van las filas que se corrigen.
- `scripts/import_glosses.py` lee ese CSV, coloca las acepciones elegidas primero y el resto después, conserva el separador «; » y falla si una acepción citada no existe literalmente en la entrada de CC-CEDICT.
- Regenera `db/glosses_cc-cedict.sql`. Sin cambios de esquema, API, diagramas ni UI (`splitGloss` en la tarjeta ya separa por «; »).

## Procedimiento

1. Generar el CSV de triaje con las 300 palabras, su pos, las acepciones numeradas y una marca en los candidatos mecánicos.
2. Revisar esos candidatos contra el material del curso (libro, profesor o app): elegir la acepción que corresponde al uso HSK 1. Si ninguna coincide con lo estudiado, dejar la fila pendiente y consultarla con un docente o hablante.
3. Cargar los overrides y regenerar y aplicar el SQL.
4. Durante el piloto, corregir al paso la tarjeta cuya acepción principal no coincida con lo estudiado: la confusión del propio usuario es el detector.
5. Pasada externa opcional (docente o hablante) antes de cerrar la decisión.

## Criterios

- La acepción elegida debe existir literalmente en la entrada de CC-CEDICT (lo verifica el importador).
- Manda el uso del HSK 1 y el `pos` de la semilla; las acepciones raras, literarias, de Taiwán o «bound form» quedan para el diccionario.
- Inglés (D5); `gloss_es` no se abre.

## Verificación

- El importador falla ante un override inválido y la carga cubre 300/300 palabras.
- Pruebas de `splitGloss` con los casos 点, 块 y 多.
- Revisión visual de la tarjeta y el diccionario.
