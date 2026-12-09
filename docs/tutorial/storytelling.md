# Storytelling · Tutorial de wine-app «El vino de papá»

> **v2 · 2026-12-09.** Cuenta la historia **Miguel**, con su propia voz (la voz clonada «Mi voz» de Voicebox).
> La v1 (2026-12-08) tenía como protagonista a Marta, un personaje inventado. El vídeo publicado hoy en la portada
> ([#165](https://github.com/migtoqu/wine-app/pull/165), [#167](https://github.com/migtoqu/wine-app/pull/167))
> ya sigue esta v2 (regenerado el 2026-12-09). Lo que cambió respecto a la v1 y lo que queda como idea está en
> [§12](#12-incoherencias-mejoras-y-cambios-que-proponemos).
>
> Todos los datos de la app que salen aquí son **reales del catálogo** (consulta en [§8](#8-datos-reales-que-usa-la-historia)).
> El padre y el hermano son **personajes ficticios**.

---

## 1. La idea en una frase

**Una botella vacía con la etiqueta rota, cuatro días y un cumpleaños: Miguel encuentra el vino, lo compra a menos
de la mitad de lo que creía, y acaba regalando la visita a la bodega.** Cada problema de la historia se resuelve con
una función real de la app, así que el vídeo es a la vez una historia y un tutorial.

## 2. Los personajes

| | |
|---|---|
| **Miguel** (narra, primera persona) | No es experto en vino y no quiere fingir que lo es. Usa el móvil para todo. Cuenta lo que le pasó, no vende la app. |
| **Papá** (ficticio) | Cumple **70 años el sábado**. En una boda familiar probó un tinto que no deja de nombrar: «el de la etiqueta con el escudo». Guardó la botella vacía. |
| **Javi**, el hermano (ficticio) | Paga a medias el regalo. Opina mucho, mira poco. Recibe la lista compartida sin tener cuenta. |

Por qué funciona: no hace falta saber de vino para identificarse. Todo el mundo ha tenido que encontrar *ese*
regalo con poco tiempo y poca información. El vino es el pretexto y el problema es universal.

Los textos en pantalla evitan las formas que marcan el género de quien narra (el padre no le llama «hija» ni
«hijo»): el guion funciona igual con cualquier voz.

## 3. El arco (7 actos)

Sin fechas: el vídeo solo habla de «cuatro días» y «el sábado», y las capturas se hacen sin las fechas que pinta la app, para que no caduque con el calendario.

| # | Acto | Problema de Miguel | Lo resuelve en la app | Pantalla real |
|---|---|---|---|---|
| 1 | **Gancho** | Solo tiene una botella vacía con media etiqueta y 4 días | — | (botella + chat) |
| 2 | **¿Qué vino es?** | No sabe ni el nombre | **Escáner de etiqueta** | `/identificar` |
| 3 | **¿Es bueno de verdad?** | Teme regalar «cualquier cosa» | **Premios y puntuaciones** en la ficha | `/vino/carmelo-rodero-crianza` |
| 4 | **¿Dónde, y a cuánto?** | Lo ha visto a 56 € | **Dónde comprar**: la misma botella por 25,70 €, y ojo al formato (los 56 € eran la mágnum) | ficha del vino, «Dónde comprar» con 75 cl / 1,5 l |
| 5 | **El giro** | Una botella le parece poco para 70 años | **Ficha de la bodega → enoturismo**: cata desde 10 €, a un par de horas de casa; **mapa** | `/bodega/bodegas-rodero`, `/mapa` |
| 6 | **Ponerse de acuerdo** | Javi quiere opinar | **Lista compartida** «Los 70 de papá» por enlace, sin que Javi tenga cuenta | `/yo/listas/[id]`, `/lista/[token]` |
| 7 | **El sábado** | Que no se le olvide nada | **Diario de catas** de la visita y **Mi vinoteca** con las botellas para la cena | `/yo/catas/[id]`, `/yo/cava` |

Cierre: «Tú pon la ocasión. Del vino nos encargamos nosotros.»

## 4. El gancho (los primeros 3 segundos)

La regla: **empezar en el conflicto, no en la app.** Nada de logotipo ni «Bienvenido a…». Las tres primeras imágenes
plantean una pregunta que el espectador quiere ver respondida.

**Gancho principal (A) · «la botella vacía»**

| Tiempo | Imagen | Texto en pantalla | Voz |
|---|---|---|---|
| 0,0 s | Primer plano de una botella vacía, oscura, con la etiqueta medio arrancada: se ve un escudo y «…RO». El desenfoque se va abriendo. | **Esto es todo lo que tengo.** | «Esto es todo lo que tengo.» |
| 1,1 s | Burbuja de chat de Papá: «¿Te acuerdas del vino de la boda? 🍷» | — | — |
| 1,4 s | Sello de cuenta atrás que cae y se asienta: **SÁBADO · 70 AÑOS / FALTAN 4 DÍAS** | | «Y cuatro días para encontrarlo.» |

Por qué engancha: misterio (¿qué vino es?), reloj en marcha (4 días) y algo emocional (el padre). Tres ganchos
en tres segundos, sin explicar nada todavía.

Alternativas de gancho en [§12.3](#123-alternativas).

## 5. Guion del vídeo principal (≈ 60 s, vertical 9:16)

Formato vertical porque la app está pensada para móvil (barra inferior, cámara) y porque es el formato de reels,
historias y WhatsApp. La app real se captura a 390 × 844 y se monta dentro de un marco de móvil.

**Elementos interactivos que se repiten** (la «gramática» del vídeo; el espectador aprende a leerlos):

- **Toque**: círculo champán que se expande donde «pulsa» Miguel.
- **Foco**: el resto de la pantalla se oscurece y se recuadra en burdeos, con esquinas rectas, solo lo que importa.
- **Rótulo de función**: etiqueta burdeos arriba a la izquierda con el nombre de la función en palabras de la app
  («ESCÁNER DE ETIQUETA», «DÓNDE COMPRAR»). Es lo que el usuario debe recordar.
- **Barra de capítulos** arriba, fina, con 6 tramos: dice «esto avanza» y retiene hasta el final.
- **Chat**: burbujas de mensajería genéricas, sin marca, para Papá y Javi.
- **Cuenta atrás** arriba a la derecha: FALTAN 4 DÍAS → 3 → 2 → FALTA 1 DÍA → HOY · 70 AÑOS.
- **Insignias**: «11 premios», «95 puntos», «75 cl ≠ 1,5 l» salen del móvil como sellos.
- **Subtítulos** siempre (la mayoría lo verá sin sonido).

La columna «Voz» es el texto que llevará `video/tutorial/guion.json` en la v2. Las barras `|` del JSON marcan
pausas cortas y sirven para sincronizar eventos.

| # | Voz (Miguel, primera persona) | Pantalla e interacción | Cuenta atrás |
|---|---|---|---|
| 1 · Gancho | «Esto es todo lo que tengo. Y cuatro días para encontrarlo.» | Ver [§4](#4-el-gancho-los-primeros-3-segundos). | — |
| 2 · Contexto | «Mi padre cumple setenta. Y solo habla de un vino que probó en una boda. No sé ni cómo se llama.» | Foto de ambiente: mesa de cumpleaños preparándose, sin caras. Chat de Papá: «El de la etiqueta con el escudo.» | — |
| 3 · Escáner | «Así que abrí la app y le hice una foto a la botella. En dos segundos: Carmelo Rodero Crianza. Ribera del Duero.» | Toque en «Escanear» de la barra inferior → visor con el recuadro y **la botella** dentro → disparo (flash) → resultados. **Foco** en «Más probable: Carmelo Rodero Crianza». | FALTAN 4 DÍAS |
| 4 · Premios | «Y resulta que mi padre tiene buen ojo: once premios, y hasta noventa y cinco puntos.» | Ficha del vino, scroll a «Premios». Insignias **11 premios** y **95 puntos**. | FALTAN 4 DÍAS |
| 5 · Dónde comprar | «Yo lo había visto a cincuenta y seis euros. Aquí veo todas las tiendas a la vez: la misma botella, por veinticinco con setenta. Lo de cincuenta y seis era una mágnum. Fíjate siempre en el formato.» | «Dónde comprar» en 75 cl: foco en «Mejor precio ahora 25,70 €». Cambio a **1,5 l**: foco en 56,00 €. Insignia **75 cl ≠ 1,5 l**. | FALTAN 3 DÍAS |
| 6 · El giro | «Pero una botella me supo a poco para setenta años. Toqué en la bodega, y se puede visitar: una cata desde diez euros, a un par de horas de casa.» | Toque en «Bodegas Rodero» → ficha de la bodega → «Enoturismo», foco en la cata «Sabor y Tradición». El móvil se aparta: mapa filtrado por Ribera del Duero con enoturismo sobre la foto del viñedo; rótulo «Pedrosa de Duero · Ribera del Duero». | FALTAN 2 DÍAS |
| 7 · Lista | «Se lo pasé a mi hermano en una lista. No necesita cuenta: le llega un enlace y lo ve todo.» | Lista «Los 70 de papá» → toque en «Compartir» → entra un segundo móvil con la lista pública. Chat de Javi: «Vale. Vamos los tres 🙌». | FALTA 1 DÍA |
| 8 · Sábado | «El sábado hicimos la cata en la bodega. La apunté en mi diario de catas, y las botellas para la cena, a mi vinoteca.» | Foto de ambiente del brindis (manos y copas, sin caras). Diario: cata «Los 70 de papá», 5 estrellas. Mi vinoteca: foco en Carmelo Rodero Crianza, 2 botellas. | HOY · 70 AÑOS |
| 9 · Cierre | «Tú pon la ocasión. Del vino nos encargamos nosotros.» | Chat de Papá: «El mejor cumpleaños 🍷». Fundido a la marca sobre marfil: WINE·APP, lema y «Escanea · Compara · Visita · Guarda». | — |

Tono de voz: cercano, con humor contenido, frases cortas. Miguel no vende la app: cuenta lo que le pasó.

## 6. «¿Y si…?» · cómo resolver problemas con la app

Situaciones reales que hacen que alguien abandone. Cada una es un capítulo corto (15–25 s) con Miguel y la misma
gramática visual, para la ayuda de la app, historias o una lista de reproducción.

| # | Problema | Lo que enseña | Pantalla |
|---|---|---|---|
| S1 | **El escáner no reconoce la etiqueta** (foto oscura, etiqueta rota) | Usar el **buscador**: entiende tildes y erratas («carmelo rodrero» → Carmelo Rodero) y busca por bodega y marcas. También «Subir una foto» desde la galería | `/buscar`, `/identificar` |
| S2 | **La cámara no se abre** | Qué significa el aviso de permiso y cómo darlo en iPhone y Android | `/identificar` (captura `docs/capturas/escaner/6-sin-permiso.jpg`) |
| S3 | **El vino no está en la app** | **Proponer un vino o una bodega**; ver su estado en Mis sugerencias | `/sugerir`, `/yo/sugerencias` |
| S4 | **Un dato está mal** (precio, dirección, uva) | **Sugerir corrección** desde la propia ficha | ficha → «Sugerir corrección» |
| S5 | **Precios que no cuadran** | Formato (75 cl / mágnum), añada, «Mínimo histórico» frente a «Mejor precio ahora» y fecha de la última comprobación | «Dónde comprar» |
| S6 | **«Quiero una bodega cerca para el finde»** | **Mapa** con grupos que se separan al acercar, filtros por D.O. y «Solo con enoturismo» | `/mapa` |
| S7 | **«Ya no quiero compartir la lista»** | **Dejar de compartir**: el enlace deja de funcionar | `/yo/listas/[id]` |
| S8 | **«Me he bebido una botella»** | **Descontar una botella** de Mi vinoteca al apuntar la cata, o «Abrir una» | `/yo/catas/[id]`, `/yo/cava` |

## 7. Variantes

| Versión | Duración | Contenido |
|---|---|---|
| **Principal** | ≈ 60 s | Los 9 bloques de [§5](#5-guion-del-vídeo-principal--60-s-vertical-916) |
| **Media** | 30 s | Gancho A → escáner → premios → dónde comprar → visita → cierre (sin lista ni diario) |
| **Anuncio / reel** | 15 s | Gancho B («el precio», [§12.3](#123-alternativas)) → escáner → «Dónde comprar» → cierre |
| **Bienvenida en la app** | 45 s, sin voz obligatoria | Tras el primer login: escáner, buscador, ficha y Mi espacio, con los mismos rótulos como tarjetas que se pasan con el dedo |
| **Capítulos «¿Y si…?»** | 15–25 s cada uno | [§6](#6-y-si--cómo-resolver-problemas-con-la-app) |
| **Versión en inglés** | ≈ 60 s | Mismo montaje, voz en inglés y subtítulos `en`. La portada en inglés hoy muestra el vídeo en español |

Cuando existan, encajan en el arco: **alertas de precio** («avísame si baja de 22 €», acto 4) y **escáner de código
de barras** (alternativa en el acto 2). Hoy **no** se enseñan porque aún no existen (`docs/TAREAS.md`). «Mejor
precio hoy» en la cabecera de la ficha ya existe (#159) y sale en el acto 4.

## 8. Datos reales que usa la historia

Consulta a la base de datos de producción del 2026-12-08, comprobada en las capturas del 2026-12-09. **Repetir la
consulta antes de regenerar el vídeo**: los precios cambian.

| Dato | Valor |
|---|---|
| Vino | Carmelo Rodero Crianza (`carmelo-rodero-crianza`), tinto, crianza, D.O. Ribera del Duero |
| Bodega | Bodegas Rodero (`bodegas-rodero`), Pedrosa de Duero (Burgos) |
| Premios | 11, máximo 95 puntos |
| 75 cl | Mejor precio ahora: Vinoselección 25,70 € (2023) · Vinopremier 25,90 €. Mínimo histórico: 25,00 € (Vinoselección 2022, agotado) |
| 1,5 l | Tienda online de Bodegas Rodero 56,00 € · Vinoselección 56,00 € (2022) · Vinopremier 57,85 € |
| Enoturismo | Cata «Sabor y Tradición» desde 10 € (2 h, español, sábados con reserva) · visita «Sentidos» 50 € · «Viaje Enológico» 75 € |
| Mapa | Ribera del Duero con enoturismo: 73 de 1766 bodegas |

Se eligió este vino porque junta en una sola ficha las tres piezas del moat: precio en varias tiendas, premios y una
bodega que se puede visitar ([ESTRATEGIA.md §4](../ESTRATEGIA.md#4-el-moat)). El tutorial cuenta la promesa de la
app sin inventarse nada.

## 9. Cómo se produce

Todo local y gratis. Código en `video/tutorial/` y salida en `public/video/tutorial.{mp4,jpg,vtt}`.

| Paso | Herramienta |
|---|---|
| 1. Guion | `video/tutorial/guion.json`: voz por escena, pausas `|` y eventos `fN±x` para sincronizar toques, focos y rótulos |
| 2. Capturas de la app | `video/tutorial/capturar.js` con Playwright sobre el servidor local y la cuenta de pruebas `pruebas@wine-app.test`. La sesión la inicia una persona en la ventana del navegador; el script la copia a un móvil de 390 × 844 y guarda capturas y posiciones |
| 3. Imágenes de ambiente | **local-ai-studio** (mflux): mesa de cumpleaños, viñedo de la Ribera en invierno, brindis en la bodega. Sin caras, paleta marfil, burdeos y champán |
| 4. Voz | **local-ai-studio / Voicebox**: `bin/localai speak "…" --voice "Mi voz" --language es`, con semilla fija. Kokoro queda como alternativa (`"motor": "kokoro"`) |
| 5. Composición | **HyperFrames** (HTML + GSAP → MP4) en `video/tutorial/index.html`, con fuentes y colores Maison |
| 6. Música y mezcla | Música procedural sobre los tiempos del guion; ffmpeg con sidechain a −14 LUFS; subtítulos WebVTT |
| 7. Publicar | `node video/tutorial/construir.mjs` → `public/video/`; la portada (`/[lang]`) lo muestra sin sesión |

## 10. Qué se arregló antes de grabar (2026-12-08)

- **Experiencias basura**: 44 «visitas» que eran políticas, contacto o pantallas de carga, desactivadas en 33
  bodegas; el scraper ya las descarta (`noEsServicio`).
- **El precio de 56 € de la tienda de la bodega era la mágnum**: corregido en la base de datos y en el scraper, que
  ya no toma un formato sin botella suelta como 75 cl.
- **Fichas con muchos premios, timeout del mapa y `ChunkLoadError`**: resueltos en #158.

## 11. Reglas del relato

1. **Nada inventado sobre la app**: solo funciones que existen y datos reales del catálogo.
2. **Personajes secundarios ficticios, sin caras reales.** Ni marcas de mensajería: burbujas genéricas.
3. **Un problema por escena, una función por problema.** Si una escena enseña dos cosas, se parte.
4. **El rótulo nombra la función con las palabras de la app** («Mi vinoteca», «Dónde comprar»).
5. **Primero la emoción, luego el botón**: cada escena empieza en lo que le pasa a Miguel y termina en la pantalla.
6. **El precio manda, nunca la comisión**: el tutorial no recomienda tiendas, enseña a comparar.
7. **Lo que se dice, se ve**: si la voz dice un precio, ese precio está recuadrado en pantalla en ese momento.

## 12. Incoherencias, mejoras y cambios que proponemos

Revisión del vídeo v1 (con la voz de Miguel) frente a esta v2. **Aplicado el 2026-12-09**: I1–I5, I7 e I12 (botella analógica, sin «hija», 25,70 €, cata en la bodega, flash del escáner, capturas sin fechas), M1 (frases completas), J-cut de 0,35 s y efectos de sonido de earshot según la skill `video-enganche` de local-ai-studio. Cada punto dice qué pasa, qué proponemos y
dónde se cambia. 

### 12.1 Incoherencias

| # | Qué pasa ahora | Propuesta | Dónde |
|---|---|---|---|
| I1 | **Protagonista**: la historia era de Marta (inventada); ahora narra Miguel con su voz | Miguel en todo el documento; nombre visible «Miguel» en la cuenta de pruebas al capturar (la inicial del avatar ya es «M») | `storytelling.md` (hecho); `perfiles.nombre` al capturar |
| I2 | **«Hija»**: el chat de Papá dice «El de la etiqueta con el escudo, hija.» | Sin vocativo: «El de la etiqueta con el escudo.» | `index.html` (`#chatContexto`) |
| I3 | **¿Foto o botella?** El gancho enseña una foto borrosa («esto es todo lo que tengo») y la voz dice «le hice una foto a la botella» | Lo que tiene es **la botella vacía que Papá guardó de la boda**, con la etiqueta medio arrancada. Así el gancho y el escáner cuentan lo mismo | Imagen del gancho y del visor: foto de la botella generada con local-ai-studio en lugar de `etiqueta.jpg` |
| I4 | **«La misma botella, desde 25»**: 25,00 € es el mínimo histórico (añada 2022, agotada); hoy se compra por **25,70 €**, que es lo recuadrado | Voz: «la misma botella, por veinticinco con setenta» | `guion.json` (escena precio) |
| I5 | **«El sábado lo abrimos en la bodega»**: en una cata de bodega no se descorcha una botella comprada en otra tienda | «El sábado hicimos la cata en la bodega», y las botellas compradas van a la cena (Mi vinoteca). Así el diario y la vinoteca tienen sentido | `guion.json` (escena sábado) |
| I6 | **«A un par de horas de casa»**: no se dice dónde está casa | Se queda así: la app es global y no todo el mundo vive en Madrid (decidido el 2026-12-09) | — |
| I7 | **El flash del escáner sale antes que el visor**: con la voz nueva, el evento `disparo` (`f1-0.6`) cae antes que `camara` (`f0+1.7`) | `camara: "f0+1.0"` y `disparo: "f1-0.15"` | `guion.json` (escena escaner) |
| I8 | **Gancho B**: decía «treinta y un euros de diferencia»; hoy son 30,30 € | «Lo vi a 56 €. Era una mágnum. La botella, por 25,70.» | §12.3 |
| I9 | **El documento no coincidía con el vídeo**: decía 90 s y frases que no están en `guion.json` («La enfoco en el recuadro…», «Oros», «dos botellas de más») | La tabla de §5 es ya el texto que llevará el guion; dura ≈ 60 s | `storytelling.md` (hecho) |
| I10 | **Cuenta atrás**: el documento decía 4 → 3 → 1 → HOY; el vídeo hace 4 → 3 → 2 → 1 → HOY | Documento al día con el vídeo | `storytelling.md` (hecho) |
| I12 | **Fechas en pantalla** («Comprobado el 3 dic 2026», la fecha de la cata, «Comprado el…») harían caducar el vídeo | Capturas sin fechas (`capturar.js` las quita) y voz sin calendario | `capturar.js` |
| I11 | **Portada en inglés**: muestra el vídeo en español (con aviso) | Aceptable de momento; versión en inglés como variante | §7 |

### 12.2 Mejoras

| # | Propuesta | Por qué |
|---|---|---|
| M1 | **Entonación**: probar `--instruct` de `localai speak` («cálido, con una sonrisa, ritmo tranquilo») y generar por frase completa cuando no haga falta sincronizar dentro de ella | Los fragmentos sueltos («once premios,») salen con entonación de final de frase |
| M2 | **Ritmo**: 0,3–0,4 s más de pausa antes de los datos clave (25,70 €, mágnum, cata desde 10 €) | Son los momentos que hay que leer en pantalla |
| M3 | **Zoom de cámara hacia el toque** en escáner, bodega y compartir | Hoy el toque es solo un círculo; un zoom suave guía la mirada en pantallas pequeñas |
| M4 | **Subtítulos palabra a palabra**, con la palabra que suena en champán (tiempos de Whisper local) | Más retención sin sonido; hoy van por frase |
| M5 | **Póster con más gancho**: el sello «FALTAN 4 DÍAS» sobre la botella, con un play visible | Es lo único que ve quien aún no ha pulsado |
| M6 | **Versiones 1:1 y 16:9** además de 9:16 | Portada en escritorio y redes que no son verticales |
| M7 | **Datos de prueba reproducibles**: un script que cree la lista, la cata y la vinoteca de la historia en la cuenta de pruebas y otro que los borre | Hoy se crean y se borran a mano con SQL |
| M8 | **Capítulos «¿Y si…?»** con la misma composición | Ayuda dentro de la app con poco coste una vez hecho el principal |

### 12.3 Alternativas

**Ganchos**

| | Gancho | Voz | A favor / en contra |
|---|---|---|---|
| **A** (propuesto) | Botella vacía con la etiqueta rota + chat de Papá + sello FALTAN 4 DÍAS | «Esto es todo lo que tengo. Y cuatro días para encontrarlo.» | Misterio, prisa y emoción, y coherente con «le hice una foto a la botella» |
| **A′** | Igual, pero con la **foto borrosa** que Papá mandó por chat | «…le hice una foto a la foto» | Es la v1; descartada al preferir «a la botella» |
| **B** (anuncio) | Dos precios que caen sobre la botella: **56 €** … **25,70 €** | «Lo vi a 56 €. Era una mágnum. La botella, por 25,70.» | Directo al ahorro; mejor para reels de 15 s |
| **C** | Nota de voz de Papá (onda de audio en pantalla) | Papá: «¿Te acuerdas de aquel vino de la boda?» / Miguel: «Ni idea. Pero tengo cuatro días.» | Muy humano, pero necesita una segunda voz, con permiso de quien la preste |

**Finales**

| | Final | A favor / en contra |
|---|---|---|
| **1** (actual) | Chat «El mejor cumpleaños 🍷» → marca y lema | Cierra la emoción y deja la marca |
| **2** | Llamada a la acción: «Escanea tu primera botella» con el botón real | Mejor para la bienvenida dentro de la app; en la portada no, porque sin sesión el escáner lleva al login |
| **3** | Vuelve la botella vacía del gancho, ahora junto a dos llenas | Cierra el círculo visual; cuesta una imagen más |

### 12.4 Cómo aplicarlo (cuando se decida regenerar)

1. Pasar a `guion.json` las voces de §5 (I4, I5, I6) y los eventos de I7. Solo se rehacen las frases que cambian
   (alrededor de un minuto por fragmento con «Mi voz»).
2. Generar con local-ai-studio la imagen de la botella vacía (I3) y usarla en el gancho y en el visor.
3. Quitar «hija» del chat (I2).
4. Crear en la cuenta de pruebas los datos de la historia, con nombre visible «Miguel» (I1, M7); capturar con
   `capturar.js` (la sesión la inicia Miguel) y borrarlos al terminar.
5. `node video/tutorial/construir.mjs`, revisar fotogramas y audio, PR y merge.
