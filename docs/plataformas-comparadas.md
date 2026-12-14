# Plataformas comparadas

Consulta: 2026-12-14. Fuentes: sitios y manuales oficiales (enlaces al final). Las plataformas no son evidencia: sus afirmaciones de respaldo científico son marketing. Se comparan solo para resolver decisiones prácticas que la investigación no responde. Donde no encontré dato verificable escribo «no verificado»; no completo huecos por inferencia.

## Resumen

| Plataforma | Función principal | Algoritmo | Audio | Precio |
|---|---|---|---|---|
| Anki + mazo HSK 1 | Tarjetas totalmente configurables | SM-2 por defecto; FSRS opcional | Según el mazo; TTS integrado como alternativa | Gratis; iOS US$24,99 único |
| Pleco | Diccionario con flashcards y lector | Propio (score), no SM-2 ni FSRS | Voz humana (34.000 palabras) + TTS | Gratis; bundles US$24,99 / 49,99 |
| Du Chinese | Lecturas graduadas con audio | Propio, no documentado | Voces nativas | Gratis limitado; US$14,99/mes |
| HanziHero | Caracteres por componentes y mnemotecnia | Propio (intervalos), no SM-2 ni FSRS | TTS | Gratis 90 caracteres; US$15/mes |
| Chinese XP | Lectura de textos propios + SRS | «SRS» sin especificar | Anunciado, no disponible | Prueba 7 días; precio no verificado |

## 1. ¿Qué muestra primero la tarjeta y cómo revela el resto?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | El mazo de ejemplo declara 300 palabras, 600 audios y una imagen en el reverso; la plantilla es editable, así que el orden lo decides tú: puedes poner el carácter primero y el resto tras un retardo, como sugiere Chung. |
| Pleco | Configurable. El perfil «Spaced Repetition» con test autocorregido muestra los caracteres y revela la definición; el modo «score-based» permite progresar de caracteres→definición a definición→caracteres. |
| Du Chinese | La tarjeta parte de la palabra guardada y se califica con swipe (Forgot / Almost / Got it). El orden exacto de revelado no está documentado. |
| HanziHero | La lección abre con el carácter y lo descompone en componentes y sonidos, luego la mnemotecnia, y cierra con preguntas de pronunciación y significado. El repaso pregunta lectura y significado. |
| Chinese XP | No verificado. |

## 2. ¿De dónde sale el audio y con qué licencia o costo?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | El mazo trae 600 audios, pero no declara si son humanos o sintéticos: no verificado. Alternativa verificada: TTS integrado con `{{tts zh_CN:...}}`, que usa las voces del sistema operativo (gratis; en Linux exige un add-on). |
| Pleco | Grabaciones de dos hablantes nativos para 34.000 palabras de mandarín, más sintetizador para frases; el bundle Professional añade una voz masculina. Incluido con la app o el add-on, no redistribuible. |
| Du Chinese | «Audio by native speakers», según su sitio. Uso dentro de la app. |
| HanziHero | Voz sintética. Su documentación dice que usan habla generada por computadora y que esperan reemplazarla por audio nativo. |
| Chinese XP | Anuncia reproducción de audio en la lista de funciones, pero su FAQ dice que «podrás escuchar el audio de los textos» como algo futuro: no verificado. |

## 3. ¿Qué algoritmo de repetición espaciada usa?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | SM-2 por defecto. FSRS viene integrado desde la versión 23.10 y se activa manualmente en Opciones de mazo; la retención objetivo por defecto es 90 %. |
| Pleco | Sistema propio: la tarjeta tiene un «score» y, por defecto, los días entre repeticiones equivalen al score dividido por 100; un segundo valor («easiness») modula la velocidad de subida. No es SM-2 ni FSRS. |
| Du Chinese | SRS propietario, sin algoritmo publicado: no verificado. |
| HanziHero | Algoritmo propio de intervalos: ~1,8× el intervalo anterior si acierta, mitad (o cuarto, u octavo) si falla, mínimo un día, etapa «Master» sin repasos. Su página de marketing lo llama «Leitner»; la documentación describe este cálculo propio. |
| Chinese XP | Dice usar «un algoritmo SRS» sin especificar cuál: no verificado. |

## 4. ¿Cómo presenta los componentes y las familias de caracteres?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | No es nativo; depende del mazo o de add-ons. No verifiqué un mazo HSK 1 que enseñe componentes. |
| Pleco | El diccionario muestra radicales, descomposición y orden de trazos animado; no es un currículo de familias. |
| Du Chinese | No ofrece enseñanza de componentes. |
| HanziHero | Es su núcleo: más de 500 componentes y 70 sonidos, cada uno con nombre y mnemotecnia, y una mnemotecnia por carácter que combina componentes, sonido y significado. |
| Chinese XP | No ofrece enseñanza de componentes. |

## 5. ¿Cómo marca las palabras nuevas y las conocidas en las lecturas?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | No tiene lector de lecturas. |
| Pleco | Lector de documentos con toque para diccionario; el resaltado según el estado de la tarjeta no lo pude verificar. |
| Du Chinese | Subrayado por nivel HSK, pinyin opcional (completo, solo palabras difíciles o Zhuyin), glosario y palabras guardadas. Un sistema de «palabras conocidas» separado no está verificado. |
| HanziHero | No tiene lecturas graduadas. |
| Chinese XP | Marca palabras como «learning» o «learned» y muestra el progreso del vocabulario; el texto lo aporta el usuario. |

## 6. ¿Permite repasar en las dos direcciones?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | Sí, con tipos de nota y plantillas: reconocimiento (carácter→significado) y producción (significado→carácter). Hay que crearlas. |
| Pleco | Sí: «Show» y «Prompt for» permiten probar caracteres→definición, definición→caracteres escritos a mano, tonos y orden de trazos. |
| Du Chinese | No verificado; el repaso documentado es palabra→significado y pinyin. |
| HanziHero | Parcial: pregunta lectura y significado por separado, pero no producción escrita. |
| Chinese XP | No verificado. |

## 7. ¿Qué elementos de gamificación usa y cuáles se pueden desactivar?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | Ninguna nativa. Todo lo lúdico viene de add-ons (barras de progreso, mascotas). |
| Pleco | Ninguna; solo estadísticas de estudio. |
| Du Chinese | Meta diaria de tarjetas, meta semanal de lectura, recordatorios y gráficos de avance. No verifiqué rankings ni insignias. |
| HanziHero | No verificado; su documentación no menciona puntos, rachas ni rankings. |
| Chinese XP | Progreso y estadísticas (páginas, caracteres, palabras leídas). No declara premios ni rankings. |

## 8. ¿De dónde saca el diccionario y las listas HSK, y con qué licencia?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | No incluye diccionario. Las listas HSK las pone el autor del mazo: el de ejemplo dice «New HSK 3.0 (2025 syllabus)» y 300 palabras, sin declarar licencia: no verificado. |
| Pleco | Diccionarios licenciados de editoriales (Oxford, ABC, New Century, Tuttle, Guifan) y listas HSK preinstalables desde la app. |
| Du Chinese | Diccionario propio con explicaciones de gramática; fuente y licencia no verificadas. Las etiquetas HSK 3.0 aparecen en la app, pero no pude confirmar la fuente de la lista. |
| HanziHero | Diccionario integrado; fuente y licencia no verificadas. La alineación con HSK no está verificada. |
| Chinese XP | Diccionario emergente propio; fuente y licencia no verificadas. Recomienda haber estudiado hasta HSK 2, pero no declara usar listas HSK. |

## 9. ¿Qué es gratis y qué es de pago?

| Plataforma | Respuesta |
|---|---|
| Anki + mazo HSK 1 | Gratis en escritorio, Android y AnkiWeb; AnkiMobile (iOS) US$24,99 pago único. El mazo de ejemplo es gratis; otros mazos HSK cobran el completo aparte. |
| Pleco | Diccionario gratis; el sistema de flashcards es add-on de pago. Basic Bundle US$24,99 en la web (US$29,99 in-app); Professional US$49,99 (US$59,99 in-app); add-ons individuales desde US$9,99. |
| Du Chinese | Gratis con lecciones limitadas; US$14,99 al mes, US$79,99 a 6 meses, US$119,99 al año. |
| HanziHero | Gratis los primeros 90 caracteres con sus componentes, sonidos y palabras; US$15/mes, US$10/mes pagando anual (US$120) o US$349 de por vida. |
| Chinese XP | Prueba gratis de 7 días; el precio de la suscripción no está publicado en las páginas que consulté: no verificado. |

## Lectura para tu diseño

- Solo Anki y Pleco permiten cumplir el orden que respalda Chung (carácter primero, pinyin y significado después). Du Chinese, HanziHero y Chinese XP imponen su propio orden.
- Solo HanziHero enseña por componentes de forma sistemática, pero con voz sintética y sin lecturas; Du Chinese cubre lectura con audio nativo, pero sin componentes. Ninguna plataforma cubre las dos cosas que tu plan quiere juntar.
- El repaso en dos direcciones está documentado en Anki y Pleco; en el resto no pude verificarlo. Si es un requisito, la decisión se reduce a esas dos.
- Ninguna plataforma documenta un sistema de «palabras conocidas» en las lecturas, que es justo lo que tu punto 6 necesita. Du Chinese se acerca con el subrayado por nivel HSK.
- Sobre gamificación: las que más elementos tienen (Du Chinese con metas y rachas) no publican evidencia de que esos elementos mejoren el aprendizaje, y la evidencia disponible dice que los efectos motivacionales se desvanecen. Tu diseño sin premios no pierde nada que esté demostrado.

## Fuentes

Consultadas el 2026-12-14.

- Anki, manual de Opciones de mazo (FSRS, retención 90 %): https://docs.ankiweb.net/deck-options.html
- Anki, manual de plantillas y TTS: https://docs.ankiweb.net/templates/fields.html
- Anki, descargas y precios: https://apps.ankiweb.net/
- Mazo HSK 1 (300 palabras, 600 audios): https://ankiweb.net/shared/info/515889232
- Mazo HSK 1 con audio humano declarado (parcial): https://ankiweb.net/shared/info/364591273
- Pleco, funciones y audio: https://pleco.com/
- Pleco, manual de flashcards (SRS, tipos de test, listas HSK): https://iphone.pleco.com/manual/30200/flash.html
- Pleco, precios y bundles: https://www.pleco.com/products/pleco-for-iphone-ipad/pricing-bundles/
- Pleco, tienda web: https://store.pleco.com/products.php
- Du Chinese, sitio y funciones: https://duchinese.net/
- Du Chinese, precios: https://duchinese.net/pricing
- Du Chinese, guía de flashcards y SRS: https://duchinese.net/blog/2024/09/30/the-best-way-to-use-flashcards-to-study-chinese/
- HanziHero, método: https://hanzihero.com/ y https://hanzihero.com/docs/what-is-hanzihero
- HanziHero, repetición espaciada: https://hanzihero.com/docs/spaced-repetition
- HanziHero, sonidos y TTS: https://hanzihero.com/docs/sound-pronunciations/
- HanziHero, precios: https://hanzihero.com/pricing
- Chinese XP, sitio y FAQ: https://chinesexp.com/
