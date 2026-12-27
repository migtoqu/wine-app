# Escáner de etiquetas: ¿qué algoritmo reconoce mejor los vinos?

Banco de pruebas: `scripts/escaner-benchmark/` (cómo repetirlo, al final).
Fecha: diciembre de 2026. Catálogo: 14.852 vinos, 4.647 fotos de botella descargadas
(de 4.942 con enlace ok), que cubren 4.150 vinos (28 % del catálogo).

## Versión 4 (27 de diciembre de 2026)

**Por qué.** En la bodega Dominio Lubiano, el escáner no reconoció «Caminos
Blancos», que está en el catálogo con su foto. Había tres fallos, y solo uno
era de lectura:

1. **La búsqueda por texto se equivocaba con la etiqueta bien leída.** Con
   «CAMINOS BLANCOS / RIBERA DEL DUERO», la v3 daba por reconocida la bodega
   «Protos B. Ribera Duero de Peñafiel» y devolvía ocho Protos.
2. **La foto no estaba en el índice de imágenes.** Solo entraban las de enlace
   ya comprobado, y el comprobador va con retraso: faltaban 5.685 de 14.421
   fotos (39 %).
3. **Letras doradas con brillos**: una sola lectura de una sola foto se deja
   palabras.

**Qué hace ahora.**

- Al disparar toma tres fotos en medio segundo (los brillos cambian de sitio).
- Dos hilos a la vez: uno lee la etiqueta en varias pasadas (entera, con el
  contraste realzado, las otras fotos y tres franjas ampliadas) y otro calcula
  tres huellas de imagen (entera, centro y franja de la botella).
- `identificar_etiqueta_v4`: sin etapas; todos los vinos compiten por la
  evidencia leída. La D.O. no señala bodegas, pero confirma o descarta vinos.
- `identificar_por_imagenes`: dos huellas por foto del catálogo (botella y zona
  de la etiqueta), búsqueda exacta.
- `combinarCandidatos`: suma las puntuaciones de las dos vías en vez de
  intercalar las listas.

**Medidas.** 204 fotos de móvil simuladas, texto contra el catálogo entero
(20.999 vinos) e imagen contra 1.562 fotos (no las 14.421: las cifras de imagen
son optimistas, y sirven para comparar variantes, no como acierto real).

| | 1.º | En 3 | En 8 |
|---|---|---|---|
| Texto: v3, una lectura | 21,1 % | 32,4 % | 41,7 % |
| Texto: v4, una lectura | 25,0 % | 42,6 % | 52,9 % |
| **Texto: v4, todas las lecturas** | **27,9 %** | **45,1 %** | **54,4 %** |
| Imagen: una huella (antes) | 55,4 % | 65,2 % | 67,6 % |
| **Imagen: 3 encuadres × 2 huellas** | **70,1 %** | **76,5 %** | **79,4 %** |
| Juntas, antes (vino con foto) | 56,9 % | 72,1 % | 74,0 % |
| **Juntas, ahora (vino con foto)** | **66,7 %** | **76,5 %** | **78,9 %** |
| Juntas, antes (vino sin foto) | 6,9 % | 23,0 % | 35,3 % |
| **Juntas, ahora (vino sin foto)** | **24,0 %** | **40,7 %** | **53,4 %** |

En el navegador de un Mac, las dos vías tardan 3,5 s en total con una foto. En
un móvil, sin medir. No se muestra «estamos seguros»: con vinos sin foto, ni una
puntuación alta con ventaja pasa del 50 % de acierto.

### Fotos del catálogo con fondo (27 de diciembre de 2026)

Una de cada once fotos del catálogo no es una botella sola sobre blanco: está en
una mesa, en un viñedo, junto a una copa. La huella «etiqueta» de esas fotos era
sobre todo fondo, y «Dominio Lubiano» no salía ni entre los ocho primeros.
Ahora un detector (YOLOS tiny, Apache 2.0, solo en el cálculo del catálogo)
busca la botella y se recorta la zona de su etiqueta
(`scripts/embeddings-imagenes/etiqueta.mjs`).

| 1.º / en 3 / en 8 | Antes | Ahora |
|---|---|---|
| Fotos con fondo, de cerca, solo imagen (75) | 52,0 / 61,3 / 66,7 % | **92,0 / 93,3 / 94,7 %** |
| Banco de 204, solo imagen | 70,1 / 76,5 / 79,4 % | 68,6 / 76,5 / 79,4 % |
| Banco de 204, texto e imagen | 66,7 / 76,5 / 78,9 % | 66,7 / 76,5 / 78,9 % |
| Banco de 204, vino sin foto | 24,0 / 40,7 / 53,4 % | 24,0 / 41,2 / 53,4 % |

Las 75 fotos de cerca salen de las del propio catálogo y del mismo detector
(recorte, giro, luz y desenfoque al azar): el 92 % es optimista. Contra el
catálogo entero, las cuatro botellas de Dominio Lubiano salen primeras. En 58 de
las 133 fotos con fondo no hay una botella clara: muchas son logotipos, banderas o
paisajes guardados como foto de botella, que hay que limpiar del catálogo.

## Resumen

Todo lo medido es **gratis y en local**: tesseract, modelos de visión abiertos
servidos con Ollama, PaddleOCR y embeddings con transformers.js. No se ha usado
ninguna API de pago.

- **Cambiar tesseract por PaddleOCR dobla el acierto sin servidor.** Con el
  modelo latino de PaddleOCR (12 MB, corre en el navegador) y la v3, se acierta
  el **29 %** a la primera y el **40 %** entre tres con fotos de móvil (tesseract:
  13 % y 21 %); con fotos limpias, el **34 % / 49 %**. Es lo mismo que Gemma (C),
  pero en 0,26 s por foto en un Mac en vez de 3,8 s y sin descargar 3 GB.
  Detalle en «B con PaddleOCR».

- **El OCR de tesseract es el cuello de botella, no la búsqueda.** Con el escáner
  actual (A) se acierta el vino a la primera en el **13 %** de las fotos limpias y
  en el **6 %** de las «de móvil». Si al buscador le llega el texto bueno (bodega y
  nombre), la misma función acierta el **82 %**. En las fotos limpias, solo en
  142 de 300 aparece en el texto leído alguna palabra distintiva del vino o de la
  bodega.
- **La búsqueda en tres etapas (B, `identificar_etiqueta_v3`) gana sobre todo con
  datos estructurados**: con bodega, nombre, tipo y D.O. perfectos acierta el
  **95,7 %** a la primera y el **99,3 %** entre los tres primeros. Con texto de
  OCR mejora algo a A (del 6 % al 13 % con móvil, del 13 % al 17 % con fotos
  limpias) y tarda el doble.
- **Un modelo de visión pequeño y gratuito (C) dobla al OCR, pero se queda lejos
  del techo.** Gemma 4 E2B (cuantizado, 4,6 B, en Ollama) acierta el **29 %** a
  la primera y el **43 %** entre tres con fotos de móvil (la bodega, el 59 %).
  Qwen 3.5 4B llega al **36 % / 49 %** en las 150 primeras, pero tarda el triple
  (11 s por foto en un M1 de 8 GB, frente a 3,8 s). Leen bien el nombre grande,
  pero confunden letras de fantasía y el tipo de vino, y no ven la palabra que
  separa Crianza de Reserva.
- **El parecido de imagen (D) es lo que más acierta, pero con trampa.** SigLIP
  acierta el 58 % con móvil simulado y el 46 % cuando la consulta es otra foto
  distinta del mismo vino. Encuentra la bodega en el 85-90 % de los casos, pero
  **3 de cada 4 fallos son otro vino de la misma bodega** (crianza frente a
  reserva, la misma etiqueta de otra gama). Además, solo puede encontrar el
  28 % del catálogo que tiene foto.
- **De paso, un error de la v3**: con algunos textos la puntuación salía NULL y
  esos candidatos se colocaban los primeros. Arreglado en la migración
  `20261207150000_identificar_etiqueta_v3_nulos.sql`, con su prueba. Subió B de
  10 % a 13 % (móvil) y C de 22 % a 29 %.

**Recomendación:** la app ya usa la v3. El siguiente paso es **sustituir
tesseract por PaddleOCR en el navegador**: gratis, sin servidor, la foto no sale
del móvil y dobla el acierto. Un modelo de visión (Gemma, Qwen) en un servidor
propio queda para después: con Qwen se llega al 36 %, pero hay que mantener un
equipo encendido. Antes de decidir hacen falta 20-30 fotos reales de móvil: las
de este banco son packshots pequeños y castigan sobre todo al OCR. D (SigLIP)
sirve para proponer la bodega, no como vía principal. Detalle en
«Recomendación».

## Resultados

300 fotos de botella elegidas al azar con semilla fija (un vino por foto) en dos
versiones:

- **limpia**: el packshot de la tienda tal cual (fondo blanco).
- **móvil**: la misma foto como si la hiciera alguien encuadrando la etiqueta:
  fondo de mesa o pared, botella recortada de la mitad hacia abajo, giro de ±6°,
  otra luz, desenfoque, ruido de sensor y JPEG 60-80
  (`scripts/escaner-benchmark/movil.mjs`).

| Vía | Top-1 limpia | Top-3 limpia | Top-1 móvil | Top-3 móvil | Bodega acertada (móvil) | Latencia | Coste/foto | ¿Sale la foto del dispositivo? |
|---|---|---|---|---|---|---|---|---|
| A. Tesseract + `identificar_etiqueta` (actual) | 13,3 % | 17,7 % | 6,3 % | 11,7 % | 16,0 % | OCR 0,1-0,5 s en Mac¹ + SQL ~0,15 s | 0 | No (solo el texto) |
| B. Tesseract + `identificar_etiqueta_v3` | 17,0 % | 26,7 % | 13,0 % | 20,7 % | 27,7 % | OCR igual + SQL ~0,25 s | 0 | No (solo el texto) |
| B. **PaddleOCR** latino + `identificar_etiqueta_v3`⁶ | 33,7 % | 48,7 % | 29,0 % | 39,7 % | 52,0 % | OCR 0,26 s en Mac (p90 0,33 s)¹ + SQL ~0,3 s | 0 | No (solo el texto) |
| C. Gemma 4 E2B (Ollama, local) + v3 con pistas | 28,0 % | 44,3 % | 29,3 % | 42,7 % | 58,7 % | 3,8 s (p90 4,4 s) en M1 8 GB² + SQL ~0,4 s | 0 | No si corre en el móvil o en un servidor propio |
| C. Qwen 3.5 4B (Ollama, local) + v3, 150 fotos³ | — | — | 36,0 % | 49,3 % | 64,0 % | 11,3 s (p90 17,5 s)² | 0 | Igual |
| C, techo (pistas perfectas del catálogo) | 95,7 % | 99,3 % | = | = | 99,3 % | SQL ~0,46 s | — | — |
| D. SigLIP base (imagen) | —⁴ | —⁴ | 58,3 % | 74,0 % | 85-90 %⁵ | 0,17 s embedding + búsqueda | 0 | No si corre en el navegador |
| D. CLIP ViT-B/32 | —⁴ | —⁴ | 40,7 % | 58,0 % | 76 %⁵ | 0,05 s | 0 | Igual |
| D. DINOv2 small | —⁴ | —⁴ | 41,7 % | 56,0 % | 76 %⁵ | 0,08 s | 0 | Igual |
| D (SigLIP) reordenado con B | — | — | 59,3 % | 76,3 % | 82,7 % | suma de ambas | 0 | No |
| D (SigLIP) reordenado con C (Gemma) | — | — | 59,0 % | 76,0 % | 83,7 % | suma de ambas | 0 | No |

Más medidas, para separar la búsqueda del OCR (texto «bodega + nombre» del
catálogo, sin pistas): A acierta el **82,3 %** (95,7 % en el top-3) y B el
**82,0 %** (95,3 %). Con texto limpio y sin pistas, B no mejora a A: su ventaja
está en las pistas estructuradas y en aguantar mejor las erratas del OCR.

¹ OCR medido en un Mac con 3 workers. En un móvil de gama media, tesseract.js
tarda varias veces más (lo que ya se ve en la app: unos segundos).
² Una foto cada vez, imagen reducida a 896 px, sin «thinking», temperatura 0. En
un móvil sería más lento; en un servidor con GPU, bastante más rápido.
³ En las mismas 150 fotos, Gemma acierta el 30,0 % / 41,3 % y SigLIP el
56,0 % / 72,7 %. Qwen solo se midió en 150 por tiempo (~11 s por foto).
⁴ Con la foto limpia no se mide: es la misma imagen que está en el índice.
⁵ Prueba cruzada (abajo).
⁶ PP-OCRv5 mobile, detector + reconocedor latino (4,5 + 7,7 MB en ONNX), con
`ppu-paddle-ocr`, umbral de confianza 0,3 y lectura caja a caja. Detalle en
«B con PaddleOCR».

Con n = 300, el margen de error (95 %) es de unos ±4 puntos en torno al 15 % y
de ±5,5 en torno al 60 %: las diferencias de 1-2 puntos entre variantes de B son
ruido.

### B con PaddleOCR: mejor lector de texto, mismo buscador

Tesseract está hecho para documentos escaneados; PaddleOCR, para texto en fotos
(torcido, con brillos, con letras de fantasía). Se probó con
[`ppu-paddle-ocr`](https://www.npmjs.com/package/ppu-paddle-ocr), que corre el
mismo modelo ONNX en Node y en el navegador (`onnxruntime-web`, también con
WebGPU), así que lo medido es lo que haría la app. La foto se reduce a 1600 px
como hoy y el texto pasa por el mismo `limpiarTextoOcr()` y la misma v3.

| Variante (fotos de móvil) | Top-1 | Top-3 | Bodega | Sin resultado | OCR mediana (Mac) | Modelos |
|---|---|---|---|---|---|---|
| Tesseract (lo de ahora) | 12,7 % | 20,7 % | 27,7 % | 48,7 % | — | 2,1 MB (spa, gzip) |
| PP-OCRv6 tiny (multilingüe) | 24,0 % | 32,0 % | 40,3 % | 36,7 % | 0,19 s | ~6 MB |
| PP-OCRv6 small (multilingüe) | 22,0 % | 32,0 % | 39,0 % | 43,7 % | 0,40 s | ~30 MB |
| PP-OCRv5 latino | 27,0 % | 37,3 % | 50,0 % | 27,7 % | 0,26 s | 12 MB |
| latino, confianza ≥ 0,3 | 27,7 % | 38,3 % | 50,3 % | 27,0 % | 0,26 s | 12 MB |
| latino, caja a caja (`per-box`) | 28,7 % | 39,0 % | 51,0 % | 26,3 % | 0,26 s | 12 MB |
| **latino, confianza ≥ 0,3 y caja a caja** | **29,0 %** | **39,7 %** | **52,0 %** | 26,0 % | 0,26 s | 12 MB |
| ídem con el motor del navegador (`canvas-native`) | 28,0 % | 39,3 % | 50,3 % | 26,3 % | 0,29 s | 12 MB |
| ídem + recuperar espacios (`spaceRecovery`) | 25,0 % | 35,3 % | 45,0 % | 30,0 % | 0,32 s | 12 MB |

En el navegador, `ppu-paddle-ocr/web` usa siempre el motor `canvas-native` (sin
OpenCV); rinde igual que en Node (la diferencia es ruido). Recuperar los
espacios que se come el modelo parecía la solución a «GRANRESERVA», pero mete
espacios de más y empeora: se deja desactivado.

- **El modelo latino gana a los multilingües**: conoce las tildes y la ñ y no
  confunde letras con caracteres chinos (el small llegó a leer «中» en una
  etiqueta).
- **Lee mucho más**: tesseract no saca nada útil de casi la mitad de las fotos
  de móvil; PaddleOCR deja sin resultado a una de cada cuatro, casi siempre
  etiquetas desenfocadas o letras muy pequeñas que ningún OCR lee.
- **Fallos que quedan**: duplicados del catálogo (Macán y RyS Orange Wine están
  dos veces con bodegas distintas), y **palabras pegadas**: PaddleOCR a veces se
  come el espacio («GRANRESERVA», «VERDEJOROSE», «MontReaga»), y la v3, que
  busca palabra a palabra, no las reconoce. Partir esas palabras antes de buscar
  (o que la v3 pruebe prefijos y sufijos del vocabulario) es la siguiente mejora
  barata.
- **Combinarlo con la imagen (D)** no ayuda: reordenar SigLIP con este texto da
  57,3 % / 76,3 %, lo mismo que SigLIP solo.
- **En el móvil** será más lento que en el Mac (WASM, sin la CPU nativa), pero
  los modelos son pequeños: 12 MB de descarga una sola vez, cacheables, frente a
  los 2,1 MB del modelo español de tesseract. Con WebGPU debería quedar por debajo de
  un segundo; sin medir en un teléfono real.

### C a fondo: modelos de visión gratuitos

`05-llm.mjs` manda cada foto a Ollama (`/api/chat`, en local) y pide un JSON
`{bodega, nombre, variedades, denominacion, tipo, anada}`. Con Gemma se fija el
esquema con `format`. Ollama sirve Qwen 3.5 con MLX, que no acepta `format`
(responde 501), así que a Qwen se le pide el JSON en el prompt y se extrae del
texto. Ninguno dejó de dar JSON más de 2 veces en 300.

- **Lee mucho más que tesseract**: Gemma devuelve alguna palabra distintiva del
  vino o la bodega en 221 de 300 fotos de móvil, frente a menos de la mitad con
  OCR. Pero solo acierta el vino en 86 de esas 221.
- **Por qué falla cuando lee algo** (135 casos; en 39 el vino está en el top-3):
  - Duplicados del catálogo: «Macán» en dos bodegas, «RyS Orange Wine»,
    «Bordón d'Anglade», «Laudum», «Orchidea». No es culpa del escáner.
  - Gamas de una línea: «Trus» frente a «Trus Roble», «Viña Real Reserva»
    frente a «Gran Reserva Especial», «Osca Crianza» frente a «Osca Reserva».
    La palabra que las separa suele estar en letra pequeña, y el modelo no la
    copia.
  - Letras mal leídas: «MATARROMA» (Matarromera), «HARTIVILLI» (Martivillí),
    «Cuevas de Arcos» (Cuevas de Arom), «Lee», «M.V.A».
  - Tipo equivocado: Gemma acierta el tipo en 197 de 263 casos y llama «tinto» a
    un Chardonnay. Quitar el tipo de las pistas no cambia el resultado (29,0 %).
- **Modelo más grande, mejor**: Qwen 3.5 4B saca 6 puntos más que Gemma en las
  mismas fotos, pero tarda el triple. Con 8 GB de RAM no cabe nada mayor. Un
  modelo de 8-12 B en un servidor con GPU debería acercarse más al techo.
- **Coste y privacidad**: 0 € por foto. La foto no sale del equipo donde corre
  el modelo. Gemma 4 E2B está pensado para móviles (≈ 3 GB cuantizado), pero
  descargarlo en la app es demasiado para una primera versión. Lo realista es
  un servidor propio con Ollama, y entonces la foto sí sale del móvil, aunque
  no a un tercero.

### D a fondo: parecido de imagen

Embeddings calculados en local con transformers.js (`04-embeddings.mjs`) para
las 4.647 fotos del catálogo; búsqueda por coseno en memoria, con un resultado
por vino.

| Modelo | Móvil simulado top-1 / top-3 | Fallos con otro vino de la misma bodega | Prueba cruzada top-1 / top-3 (n) | Cruzada sin fotos casi idénticas | Bodega en cruzada | Tamaño (fp32) |
|---|---|---|---|---|---|---|
| SigLIP base 224 | 58,3 % / 74,0 % | 55 % | 57,2 % / 69,9 % (276) | 46,1 % / 60,6 % (193) | 89,5 % | 372 MB (≈ 95 MB en q8) |
| CLIP ViT-B/32 | 40,7 % / 58,0 % | 25 % | 49,6 % / 59,8 % (276) | 29,5 % / 39,9 % (173) | 76,1 % | 352 MB |
| DINOv2 small | 41,7 % / 56,0 % | 19 % | 45,7 % / 55,4 % (276) | 18,9 % / 29,3 % (164) | 75,7 % | 88 MB |

- **Prueba cruzada**: vinos con dos o más fotos en el índice, normalmente de
  tiendas distintas. Se consulta con una foto, se quita del índice y se mira si
  sale el vino por la otra. Se acerca más al uso real (foto del usuario frente a
  foto de tienda) que el «móvil simulado», que parte de la misma imagen que está
  en el índice y por eso es optimista. «Casi idénticas» son las parejas con
  coseno ≥ 0,97, que suelen ser la misma foto del fabricante en dos tiendas.
- **Confusión dentro de la bodega**: con SigLIP, 75 de los 104 fallos de la
  prueba cruzada sin casi idénticas son otro vino de la misma bodega. Las
  etiquetas de una gama se parecen mucho entre sí (Crianza/Reserva, blanco y
  rosado de la misma línea). La imagen sirve para la bodega y la familia; para
  el vino exacto hace falta leer el texto.
- **Cobertura**: D solo encuentra vinos con foto, que son el 28 % del catálogo.
  La muestra se sacó de vinos con foto, así que **las cifras de D están infladas
  para el uso real**: si el vino escaneado no tiene foto, D falla seguro.
- **Coste en la app**: el índice ocupa 14 MB (768 floats × 4.647) o unos 3,5 MB
  en int8. Para la búsqueda vale pgvector, que está disponible pero sin
  instalar. El modelo pesa unos 95 MB cuantizado, demasiado para descargarlo en
  el móvil a la primera. En el servidor la foto saldría del dispositivo, como
  en C.

### Texto + imagen: las dos vías a la vez (lo que usa la app)

Buscar por texto (PaddleOCR + v3) y por imagen (SigLIP) a la vez y enseñar los
candidatos de las dos suma mucho: fallan en fotos distintas. Para el móvil, la
versión **q4** de SigLIP (63 MB) pierde poco frente a fp32 (el índice del
catálogo se calcula en fp32 en el servidor):

| Modelo de la consulta | Top-1 | Top-3 | Tamaño |
|---|---|---|---|
| SigLIP fp32 | 58,3 % | 74,0 % | 372 MB |
| SigLIP fp16 | 58,3 % | 74,0 % | 186 MB |
| SigLIP q8 | 56,3 % | 70,3 % | 94 MB |
| **SigLIP q4** | **55,3 %** | **70,7 %** | **63 MB** |
| DINOv2 small q8 | 39,7 % | 54,3 % | 24 MB |

Cómo juntar las dos listas (300 fotos de móvil; «en 6» = el vino correcto
está entre las 6 primeras tarjetas):

| Orden | 1.º | En 3 | En 6 |
|---|---|---|---|
| Solo texto | 28,0 % | 39,3 % | 45,7 % |
| Intercalar empezando por el texto | 40,0 % | 73,7 % | 83,0 % |
| Intercalar empezando por la imagen | 55,3 % | 75,0 % | 82,7 % |
| **Primero los que salen por las dos; luego intercalar, empezando por el texto si su puntuación es ≥ 3 y por la imagen si no** | **56,7 %** | **75,7 %** | **83,0 %** |

Es lo que hace la app (`src/lib/identificar/combinar.ts`). Las cifras de la
imagen son optimistas (la foto de prueba sale de la del catálogo y solo el
28 % de los vinos tiene foto): por eso, con una lectura clara del texto,
manda el texto. La similitud de la imagen no separa bien aciertos de fallos
(mediana 0,79 frente a 0,76), así que no se usa como umbral.

Montaje:
- **Catálogo**: `scripts/embeddings-imagenes` calcula el embedding fp32 de cada
  foto de botella y lo guarda en `imagenes_embeddings` (pgvector, índice HNSW).
  Lo lanza un workflow semanal que solo calcula las fotos nuevas o con otra URL.
- **Móvil**: `src/lib/identificar/imagen.ts` corre SigLIP q4 con
  onnxruntime-web (el mismo núcleo WASM que PaddleOCR). El modelo se descarga
  de Hugging Face (revisión fija) y se guarda en Cache Storage. Comprobado: el
  embedding del navegador de una foto de prueba pone su vino el primero entre
  las 4.647 fotos del índice.
- **Servidor**: `identificar_por_imagen` (un resultado por vino, su foto más
  parecida) y la acción del escáner busca por las dos vías en paralelo; si
  una falla, sigue con la otra.

## Casos de fallo típicos

Del OCR (A y B), con diferencia los más frecuentes:

- **No lee nada o casi nada**: 42 de 300 fotos limpias y 47 de 300 «de móvil»
  dan menos de 3 letras útiles; muchas más dan solo trozos («Mo | rd | Nh»).
  Fallan las letras de fantasía, el texto curvo en la botella, los dorados sobre
  oscuro y las etiquetas pequeñas: el lado mayor de las fotos tiene una mediana
  de 1.000 px para la botella entera.
- **Palabras cortadas o pegadas**: «ONJARDI» (Monjardín), «UARENTA ENDIMIAS»
  (Cuarenta Vendimias), «VERDEJOROSE», «YGIGANTES». La v3 las corrige contra el
  vocabulario del catálogo por subcadena y trigramas, y así salen Castillo
  Monjardín y Cuarenta Vendimias.
- **Lee la contraetiqueta o la letra pequeña**: textos largos sin el nombre del
  vino («…Y LA PALABRA ES…»).
- **Bodega falsa por parecido**: «Bages Casto de ven» → Château Lynch Bages.

De la búsqueda, cuando el texto es bueno (lo que queda en el oráculo):

- **Duplicados del catálogo**: «Inurrieta Coral» e «Inurrieta Coral rosado»,
  «RyS Orange Wine» en dos bodegas («Rodriguez» y «Rodríguez y Sanzo»),
  «Garnacha» y «Eguren Ugarte Garnacha». Son la mayoría de los fallos que quedan
  con pistas perfectas. Se arreglan consolidando el catálogo, no en el escáner.
- **Nombres que son solo palabras genéricas**: «Crianza», «Reserva», «Selección»
  de una bodega frente a «Pago de Carraovejas» o «Bordón Gran Reserva» frente a
  «Rioja Bordón Gran Reserva».
- **Gamas casi iguales**: Crianza/Reserva/Gran Reserva de la misma línea. Si el
  OCR no lee la palabra, cualquiera vale. La v3 penaliza las contradicciones
  (dice «Verdejo» y la etiqueta «Sauvignon»).

## Cómo funciona `identificar_etiqueta_v3` (B)

Migración `supabase/migrations/20261207140000_identificar_etiqueta_v3.sql`, con
prueba en `supabase/tests/identificar_etiqueta_v3_check.sql`. La app no la usa
todavía: sigue con `identificar_etiqueta`.

0. **Palabras del texto corregidas contra el vocabulario del catálogo** (nombres
   de vinos y bodegas): exactas, por trigramas («sauvlgnon» → «sauvignon»), por
   subcadena si el OCR cortó la palabra («onjardi» → «monjardin») o si pegó dos
   («verdejorose» → «verdejo», «rose»). Cada palabra pesa según lo rara que es
   (idf).
1. **Top-5 bodegas**: cobertura ponderada de las palabras de su nombre o de sus
   nombres alternativos; parecido del nombre entero; la bodega que dé el modelo
   de visión; o su **marca**, la palabra que comparten buena parte de sus vinos
   y casi ningún otro («Yllera»).
2. **Vinos de esas bodegas**: cobertura en los dos sentidos (cuánto del nombre
   está en la etiqueta y cuánto de lo distintivo de la etiqueta explica el
   nombre, sin contar las palabras de la bodega), con penalización por
   contradicciones de variedad, color, crianza o azúcar.
3. **Búsqueda global por nombre** para cuando no sale la bodega: vinos de otras
   bodegas con alguna palabra rara de su nombre en el texto y casi todo el
   nombre cubierto.
4. **Fusión** de 2 y 3. Si hay pistas, suman también el tipo, la D.O. y el
   parecido del nombre propuesto con el del vino.

Coste: recorre el catálogo en cada llamada (vocabulario e idf al vuelo), unos
0,25-0,45 s en PGlite. En Postgres debería ir algo más rápido. Si hiciera falta,
el vocabulario puede ir a una vista materializada con índice de trigramas.

## Recomendación

Todo con modelos gratuitos.

1. **Hecho: la app ya usa la v3** con el texto de tesseract (gana 4-7 puntos en
   top-1 y 9 en top-3).
2. **Hecho: PaddleOCR en el navegador en lugar de tesseract.** Dobla el
   acierto (29 % frente a 13 % con móvil; 34 % frente a 17 % con fotos
   limpias), es gratis, no necesita servidor y la foto sigue sin salir del
   móvil. Solo cambia el lector: la v3 y la base de datos se quedan igual.
   Conviene medir el tiempo en un teléfono real y, si va lento, usar WebGPU.
   Mejora barata añadida: partir palabras pegadas antes de buscar.
3. **Después: un modelo de visión abierto + v3 con pistas (C).** Gemma 4 E2B
   dobla el acierto del OCR (29 % frente a 13 % con móvil) y Qwen 3.5 4B lo
   triplica (36 %), sin pagar nada. Opciones:
   - **Servidor propio con Ollama** (un Mac mini o una máquina con GPU): lo más
     sencillo. La foto sale del móvil, pero solo a un equipo nuestro. Con GPU,
     un modelo de 8-12 B debería pasar del 50 %.
   - **En el móvil**: Gemma E2B está hecho para eso, pero son unos 3 GB de
     descarga y varios segundos por foto. Para más adelante.
   - Hay que decir en la pantalla del escáner a dónde va la foto y no guardarla.
4. **Hecho: D (SigLIP q4) en paralelo con el texto**, con las tarjetas de las
   dos vías juntas (ver «Texto + imagen»). La primera vez descarga unos 90 MB
   en total.
5. **Consolidar duplicados del catálogo**: son buena parte de los fallos de C y
   la mayoría de los que quedan con pistas perfectas.
6. **Validar con fotos reales**: 20-30 fotos de móvil de cerca de la etiqueta.
   Con esas, tesseract debería leer bastante mejor que con estos packshots
   pequeños, y quizá cambie el orden.

## Pendiente

- **PaddleOCR ya está en la app** (`src/lib/identificar/lector.ts`, solo WASM, con
  modelos y núcleo servidos desde `/vendor`). Falta medir el tiempo en un móvil
  real y, si va lento, pasarlo a un Web Worker.
- **Búsqueda por imagen en la app**: medir en un móvil real cuánto tarda y
  cuánto acierta con fotos de verdad (y con vinos sin foto en el catálogo).
  Cuantos más vinos tengan foto, más ayuda.
- **Fotos reales de móvil**: la versión «móvil» es simulada a partir del
  packshot. Con 20-30 fotos reales, añadidas como tercera versión (carpeta junto
  a `fotos/` y `movil/`, con su vino correcto), el resultado sería mucho más
  fiable.
- **Qwen en las 300** y algún modelo mayor en un equipo con más memoria.

## Cómo repetirlo

Requisitos: `supabase login` hecho (las consultas a producción son de solo
lectura, con `supabase db query --read-only`) y Node 22+. Para la vía C,
[Ollama](https://ollama.com) con `ollama pull gemma4:e2b-it-qat` (o `qwen3.5:4b`)
y `ollama serve` en marcha.

```bash
cd scripts/escaner-benchmark && npm install
export BENCH_DIR=/ruta/a/datos        # por defecto scripts/escaner-benchmark/.datos (no se versiona)
node 01-muestra.mjs --n 300           # muestra, índice de fotos y versión «móvil»
node 02-ocr.mjs fotos && node 02-ocr.mjs movil
node 03-buscar.mjs a fotos            # a|b|c × fotos|movil|oraculo
node oraculo.mjs && node 03-buscar.mjs c oraculo
node 04-embeddings.mjs siglip         # clip|siglip|dinov2
node 06-embeddings-analisis.mjs siglip
node 07-fusion.mjs b-movil d-siglip-movil 0
node 05-llm.mjs movil --etiqueta gemma                      # vía C con Ollama (gratis, local)
node 05-llm.mjs movil --modelo qwen3.5:4b --n 150 --etiqueta qwen
node 03-buscar.mjs c movil gemma
node 08-paddle.mjs movil --modelo latin --conf 0.3 --estrategia per-box   # OCR con PaddleOCR
node 03-buscar.mjs b movil paddle-latin-c0.3-per-box
node 04-embeddings.mjs siglip --dtype q4    # consulta con el modelo del móvil
node analizar.mjs b fotos 30          # fallos con texto leído y resultado
```

Las funciones SQL se prueban en una copia local del catálogo con PGlite
(Postgres en WASM con pg_trgm y unaccent, `db-local.mjs`): se cargan las tablas
de producción una vez, en solo lectura, y se aplican encima las migraciones
reales del reconocimiento. Así se puede probar la v3 sin tocar producción.
