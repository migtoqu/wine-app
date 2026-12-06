# Escáner de etiquetas: ¿qué algoritmo reconoce mejor los vinos?

Banco de pruebas: `scripts/escaner-benchmark/` (cómo repetirlo, al final).
Fecha: diciembre de 2026. Catálogo: 14.852 vinos, 4.647 fotos de botella descargadas
(de 4.942 con enlace ok), que cubren 4.150 vinos (28 % del catálogo).

## Resumen

- **El OCR de tesseract es el cuello de botella, no la búsqueda.** Con el escáner
  actual (A) se acierta el vino a la primera en el **13 %** de las fotos limpias y
  en el **6 %** de las «de móvil». Si al buscador le llega el texto bueno (bodega y
  nombre), la misma función acierta el **82 %**. En las fotos limpias, solo en
  142 de 300 aparece en el texto leído alguna palabra distintiva del vino o de la
  bodega.
- **La búsqueda en tres etapas (B, `identificar_etiqueta_v3`) gana sobre todo con
  datos estructurados**: con bodega, nombre, tipo y D.O. por separado (lo que
  daría un modelo de visión) acierta el **93,7 %** a la primera y el **98,3 %**
  entre los tres primeros. Con texto de OCR mejora poco (de 6 % a 10 % con
  móvil, de 13 % a 14-16 % con fotos limpias) y tarda el doble.
- **El parecido de imagen (D) funciona mejor de lo esperado, pero con trampa.**
  SigLIP acierta el 58 % con móvil simulado y el 46 % cuando la consulta es
  otra foto distinta del mismo vino. Encuentra la bodega en el 85-90 % de los
  casos, pero **3 de cada 4 fallos son otro vino de la misma bodega** (crianza
  frente a reserva, la misma etiqueta de otra gama). Además, solo puede
  encontrar el 28 % del catálogo que tiene foto.
- **El LLM con visión (C) está preparado pero sin medir**: falta una clave de la
  API de Anthropic (ver «Pendiente»). Con su salida, el techo medido con el
  oráculo es el 93,7 % de B con pistas.

**Recomendación:** pasar a **C + B**: Claude Haiku 5.5 lee la foto y devuelve
JSON, y `identificar_etiqueta_v3` busca con esas pistas. Hay que avisar al usuario
de que la foto sale del dispositivo. Antes de cambiar la app hay que medir C de
verdad (unos 0,10 $ para las 300 fotos) y probar con 20-30 fotos reales de móvil.
Tesseract puede quedar como alternativa sin conexión o para quien no quiera
enviar la foto. D (SigLIP) es buen complemento para acertar la bodega, pero no
sirve como vía principal. Detalle en «Recomendación».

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
| A. Tesseract + `identificar_etiqueta` (actual) | 13,3 % | 17,7 % | 6,3 % | 11,7 % | 16,0 % | OCR 0,1-0,5 s en Mac¹ + SQL ~0,13 s | 0 | No (solo el texto) |
| B. Tesseract + `identificar_etiqueta_v3` | 14,0 % | 22,0 % | 10,0 % | 16,0 % | 24,0 % | OCR igual + SQL ~0,25 s | 0 | No (solo el texto) |
| C. Haiku 5.5 con visión + v3 con pistas | *pendiente* | | *pendiente* | | | ~1-3 s (estimado) | ~0,0003 $ (estimado²) | **Sí** (a la API de Anthropic) |
| C, techo (pistas perfectas del catálogo) | 93,7 % | 98,3 % | = | = | 97,7 % | SQL ~0,46 s | — | — |
| D. SigLIP base (imagen) | —³ | —³ | 58,3 % | 74,0 % | 85-90 %⁴ | 0,17 s embedding + búsqueda | 0 | No si corre en el navegador |
| D. CLIP ViT-B/32 | —³ | —³ | 40,7 % | 58,0 % | 76 %⁴ | 0,05 s | 0 | Igual |
| D. DINOv2 small | —³ | —³ | 41,7 % | 56,0 % | 76 %⁴ | 0,08 s | 0 | Igual |
| D (SigLIP) reordenado con B | — | — | 59,0 % | 75,7 % | 82,3 % | suma de ambas | 0 | No |

Más medidas, para separar la búsqueda del OCR (texto «bodega + nombre» del
catálogo, sin pistas): A acierta el **82,3 %** (95,7 % en el top-3) y B el
**79,7 %** (93,7 %). Con texto limpio y sin pistas, B no mejora a A: su ventaja
está en las pistas estructuradas y en aguantar mejor las erratas del OCR.

¹ OCR medido en un Mac con 3 workers. En un móvil de gama media, tesseract.js
tarda varias veces más (lo que ya se ve en la app: unos segundos).
² Estimado: imagen reducida a 1.280 px (≈ 1.200-1.600 tokens de entrada a
0,10 $/M) + ~100-300 de salida a 0,50 $/M ≈ 0,0003 $, unos 0,30 $ por cada
1.000 fotos. El script mide el coste real por la `usage` de cada respuesta.
³ Con la foto limpia no se mide: es la misma imagen que está en el índice.
⁴ Prueba cruzada (abajo).

Con n = 300, el margen de error (95 %) es de unos ±4 puntos en torno al 15 % y
de ±5,5 en torno al 60 %: las diferencias de 1-2 puntos entre variantes de B son
ruido.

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

1. **Vía principal: C + B.** Haiku 5.5 con visión devuelve JSON y
   `identificar_etiqueta_v3` busca con pistas. Con pistas perfectas acierta el
   93,7 %. Haiku no las dará perfectas, pero suele leer bien la bodega y el
   nombre grande, que es justo lo que falla con tesseract. Cuesta unos 0,30 $
   cada 1.000 fotos.
   - **Privacidad**: la foto sale del dispositivo hacia la API de Anthropic.
     Hoy solo sale el texto. Hay que decirlo en la pantalla del escáner y en
     la política de privacidad. Conviene reducir la foto antes de enviarla
     (1.280 px) y no guardarla.
   - Necesita una clave de la API en el servidor (server action) y un límite de
     uso por usuario.
2. **Tesseract (A/B) como alternativa** sin conexión o para quien no quiera
   enviar la foto. Si se queda, la v3 aguanta algo mejor las erratas del OCR
   (+4 puntos con móvil, menos búsquedas vacías), a cambio del doble de tiempo
   de SQL.
3. **D (SigLIP), solo como complemento** y más adelante: acierta la bodega el
   85-90 % de las veces y el vino exacto alrededor del 50 %, pero solo para el
   28 % del catálogo con foto. Pide pgvector y un modelo de ~95 MB; si corre en
   el servidor, la foto también sale del dispositivo. Reordenar con texto apenas
   mejora (59,0 % frente a 58,3 %).
4. **Consolidar duplicados del catálogo**: son la mayoría de los fallos que
   quedan cuando el texto es bueno.

## Pendiente

- **Medir C**: falta `ANTHROPIC_API_KEY` en `.env.local`, o una sesión de
  `ant auth login`. Con la clave puesta: `node 05-llm.mjs fotos` y
  `node 05-llm.mjs movil` (unos 0,10 $ en total), luego `node 03-buscar.mjs c fotos`
  y `c movil`.
- **Fotos reales de móvil**: la versión «móvil» es simulada a partir del
  packshot. Con 20-30 fotos reales, añadidas como tercera versión (carpeta junto a
  `fotos/` y `movil/`, con su vino correcto), el resultado sería mucho más fiable, sobre todo para tesseract, que
  con una foto de cerca de la etiqueta debería leer bastante mejor que con un
  packshot pequeño.

## Cómo repetirlo

Requisitos: `supabase login` hecho (las consultas a producción son de solo
lectura, con `supabase db query --read-only`) y Node 22+.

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
node 05-llm.mjs movil                 # vía C (necesita ANTHROPIC_API_KEY)
node analizar.mjs b fotos 30          # fallos con texto leído y resultado
```

Las funciones SQL se prueban en una copia local del catálogo con PGlite
(Postgres en WASM con pg_trgm y unaccent, `db-local.mjs`): se cargan las tablas
de producción una vez, en solo lectura, y se aplican encima las migraciones
reales del reconocimiento. Así se puede probar la v3 sin tocar producción.
