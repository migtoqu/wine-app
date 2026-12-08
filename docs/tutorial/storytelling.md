# Storytelling · Tutorial de wine-app «El vino de papá»

> Borrador v1 · 2026-12-08. Primer paso del tutorial en vídeo: historia y guion. Después se graba la app con la
> cuenta de pruebas, se monta con HyperFrames y se le pone la voz (ver [§9](#9-cómo-se-va-a-producir)).
> Todos los datos de la app que salen aquí son **reales del catálogo** a 2026-12-08 (consulta en [§8](#8-datos-reales-que-usa-la-historia)).
> La protagonista y su familia son **ficticias**.

---

## 1. La idea en una frase

**Una foto borrosa de una etiqueta, cuatro días y un cumpleaños: Marta encuentra el vino, lo compra a menos de la
mitad, y acaba regalando la visita a la bodega.** Cada problema de la historia se resuelve con una función real de la
app, así que el vídeo es a la vez una historia y un tutorial.

## 2. La protagonista

| | |
|---|---|
| **Marta Gil** (ficticia) | 34 años, enfermera en Madrid. No sabe de vino y no quiere fingir que sabe. Usa el móvil para todo. |
| **Andrés**, su padre | Cumple **70 años el sábado**. En la boda de una prima probó un tinto que no deja de nombrar: «el de la etiqueta con el escudo». |
| **Javi**, su hermano | Paga a medias el regalo. Opina mucho, mira poco. Es quien recibe la lista compartida. |

Por qué funciona: el espectador no tiene que saber de vino para identificarse. Todo el mundo ha tenido que
encontrar *ese* regalo con poco tiempo y poca información. El vino es el pretexto; el problema es universal.

## 3. El arco (7 actos)

| # | Acto | Problema de Marta | Lo resuelve en la app | Pantalla real |
|---|---|---|---|---|
| 1 | **Gancho** | Solo tiene media foto de una etiqueta y 4 días | — | (foto + chat) |
| 2 | **¿Qué vino es?** | No sabe ni el nombre | **Escáner de etiqueta** | `/identificar` |
| 3 | **¿Es bueno de verdad?** | Teme regalar «cualquier cosa» | **Premios y puntuaciones** en la ficha | `/vino/carmelo-rodero-crianza` |
| 4 | **¿Dónde, y a cuánto?** | Lo ha visto a 56 € | **Dónde comprar**: misma botella desde 25 €, y ojo al formato | ficha del vino, tabla de ofertas |
| 5 | **El giro** | Una botella le parece poco para 70 años | **Ficha de la bodega → enoturismo**: cata desde 10 € a unas 2 h de Madrid; **mapa** | `/bodega/bodegas-rodero`, `/mapa` |
| 6 | **Ponerse de acuerdo** | Javi quiere opinar | **Lista compartida** «Los 70 de papá» por enlace, sin que Javi tenga cuenta | `/yo/listas`, `/lista/[token]` |
| 7 | **El sábado** | Que no se le olvide nada | **Diario de catas** con la foto del brindis y **Mi vinoteca** con las botellas que sobran | `/yo/catas/nueva`, `/yo/cava` |

Cierre: «Tú pon la ocasión. Del vino nos encargamos nosotros.»

## 4. El gancho (los primeros 3 segundos)

La regla: **empezar en el conflicto, no en la app.** Nada de logotipo ni «Bienvenido a…». Las tres primeras imágenes
tienen que plantear una pregunta que el espectador quiera ver respondida.

**Gancho principal (A) · «la foto borrosa»**

| Tiempo | Imagen | Texto en pantalla | Voz |
|---|---|---|---|
| 0,0 s | Primerísimo plano de un móvil: una foto torcida y oscura de media etiqueta (se ve «…RO» y un escudo). Un dedo hace zoom y la foto se pixela. | **Esto es todo lo que tengo.** | «Esto es todo lo que tengo.» |
| 1,2 s | Corte seco: burbuja de chat de Andrés: «¿Te acuerdas del vino de la boda? 🍷» | — | — |
| 2,0 s | Etiqueta de cuenta atrás tipo sello: **SÁBADO · 70 AÑOS · FALTAN 4 DÍAS** | | «Y cuatro días para encontrarlo.» |

Por qué engancha: misterio (¿qué vino es?), reloj en marcha (4 días), y algo emocional (el padre). Tres
ganchos en tres segundos, sin explicar nada todavía.

**Gancho alternativo (B) · «el precio»** (para la versión corta y para anuncios)

> Sobre una botella, dos etiquetas de precio que caen una tras otra: **56 €** … **25 €**. Texto: **«La misma
> botella.»** Voz: «Misma botella, misma añada. Treinta y un euros de diferencia.»

Comprobado (ver [§10](#10-qué-hay-que-arreglar-antes-de-grabar)): los 56 € eran la mágnum. B se cuenta así: «Lo vi a 56 €. Era una mágnum. La botella, desde 25.»

## 5. Guion del vídeo principal (90 s, vertical 9:16)

Formato vertical porque la app está pensada para móvil (barra inferior, cámara) y porque es el formato de reels,
historias y WhatsApp. Se graba la app real a 390 × 844 y se monta dentro de un marco de móvil.

**Elementos interactivos que se repiten** (son la «gramática» del vídeo, el espectador aprende a leerlos):

- **Toque**: círculo color champán que se expande donde «pulsa» Marta, con un leve zoom de cámara hacia ahí.
- **Foco**: el resto de la pantalla se oscurece y se ilumina solo el elemento que importa (un recuadro de esquinas
  rectas, burdeos, como el estilo Maison).
- **Etiqueta-pista**: rótulo corto en versalitas espaciadas que nombra la función («ESCÁNER DE ETIQUETA», «DÓNDE
  COMPRAR»). Es lo que el usuario debe recordar.
- **Barra de capítulos** arriba, fina, con 7 tramos: dice «esto avanza» y retiene hasta el final.
- **Chat**: burbujas de mensajería genéricas (sin marca) para que hablen Andrés y Javi.
- **Contador del sábado** en una esquina: «FALTAN 4 DÍAS» → 3 → 1 → «HOY».
- **Subtítulos** palabra a palabra (la mayoría lo verá sin sonido).

| # | Tiempo | Voz (Marta, primera persona) | Pantalla e interacción |
|---|---|---|---|
| 1 · Gancho | 0–4 s | «Esto es todo lo que tengo. Y cuatro días para encontrarlo.» | Ver [§4](#4-el-gancho-los-primeros-3-segundos). |
| 2 · Contexto | 4–10 s | «Mi padre cumple setenta. Y solo habla de un vino que probó en una boda. No sé ni cómo se llama.» | Foto ambiente (cumpleaños preparándose, sin caras). Chat: «el de la etiqueta con el escudo, hija». Barra de capítulos aparece. |
| 3 · Escáner | 10–22 s | «Así que abrí la app y le hice una foto a la foto. La enfoco en el recuadro… y en dos segundos: Carmelo Rodero Crianza. Ribera del Duero.» | Toque en el icono de cámara de la cabecera → `/identificar`, cámara con el recuadro, «Leyendo la etiqueta…», resultados. **Foco** en el primer resultado. Etiqueta-pista: ESCÁNER DE ETIQUETA. |
| 4 · Premios | 22–32 s | «Y resulta que mi padre tiene buen ojo: once premios. Oros, y hasta noventa y cinco puntos.» | Ficha del vino. Scroll suave a premios. Los números «11» y «95» se encienden y cuentan hacia arriba. Etiqueta-pista: PREMIOS. |
| 5 · Dónde comprar | 32–47 s | «Yo lo había visto a cincuenta y seis euros. Aquí veo todas las tiendas a la vez: la misma botella, desde veinticinco. Y lo de cincuenta y seis… era una mágnum. Fíjate siempre en el formato.» | Tabla de ofertas. Barras de precio que crecen ordenadas. Foco en «75 cl» y luego en «1,5 l». Contador: FALTAN 3 DÍAS. Etiqueta-pista: DÓNDE COMPRAR. |
| 6 · El giro | 47–60 s | «Pero una botella me supo a poco para setenta años. Toqué en la bodega… y se puede visitar. Una cata, desde diez euros, a un par de horas de casa.» | Toque en el nombre de la bodega → ficha de Bodegas Rodero → bloque de enoturismo. Transición al **mapa**: pin que late en Pedrosa de Duero, línea punteada desde Madrid. Etiqueta-pista: ENOTURISMO. |
| 7 · Lista | 60–72 s | «Se lo pasé a mi hermano en una lista. No necesita cuenta: le llega un enlace y lo ve todo.» | Añadir a lista → «Los 70 de papá» → Compartir → «Crear enlace para compartir». Burbuja de Javi: «Vale. Vamos los tres 🙌». Se abre la lista compartida en otro marco de móvil. Etiqueta-pista: LISTAS COMPARTIDAS. |
| 8 · Sábado | 72–84 s | «El sábado lo abrimos en la bodega. Lo apunté todo en mi diario de catas. Y las dos botellas que compramos de más, a mi vinoteca, para no olvidar cuándo abrirlas.» | Contador: HOY. Foto ambiente del brindis (manos y copas, sin caras). Formulario de cata con foto y valoración. Mi vinoteca: «2 botellas». Etiqueta-pista: DIARIO · MI VINOTECA. |
| 9 · Cierre | 84–90 s | «Tú pon la ocasión. Del vino nos encargamos nosotros.» | Mensaje de Andrés: «El mejor cumpleaños 🍷». Fundido a la marca de la app sobre marfil. |

Tono de voz: cercano, con humor contenido, frases cortas, primera persona. Marta no vende la app: cuenta lo que le pasó.

## 6. «¿Y si…?» · cómo resolver problemas con la app

Son las situaciones reales que hacen que alguien abandone. Cada una es un capítulo corto (15–25 s) con la
misma Marta y los mismos elementos interactivos, para la ayuda de la app, historias o una lista de reproducción.

| # | Problema | Lo que enseña | Pantalla |
|---|---|---|---|
| S1 | **El escáner no reconoce la etiqueta** (foto oscura, etiqueta rara) | Usar el **buscador**: entiende tildes y erratas («carmelo rodrero» → Carmelo Rodero), y busca también por la razón social y las marcas | `/buscar` |
| S2 | **La cámara no se abre** | Qué significa el aviso de permiso y cómo darlo en el iPhone / Android | `/identificar` (captura `docs/capturas/escaner/6-sin-permiso.jpg`) |
| S3 | **El vino no está en la app** | **Proponer un vino o una bodega nuevos**; ver su estado en Mis sugerencias | `/sugerir`, `/yo/sugerencias` |
| S4 | **Un dato está mal** (precio, dirección, uva) | **Sugerir corrección** desde la propia ficha | ficha → «Sugerir corrección» |
| S5 | **Precios que no cuadran** | Formato (75 cl / mágnum), añada y fecha de la última comprobación | tabla de ofertas |
| S6 | **«Quiero una bodega cerca para el finde»** | **Mapa** con grupos que se separan al acercar, y filtros de enoturismo | `/mapa` |
| S7 | **«Ya no quiero compartir la lista»** | **Dejar de compartir**: el enlace deja de funcionar | `/yo/listas/[id]` |
| S8 | **«Me he bebido una botella»** | **Descontar una botella** de Mi vinoteca al apuntar la cata | `/yo/catas/nueva` |

## 7. Variantes

| Versión | Duración | Contenido |
|---|---|---|
| **Principal** | 90 s | Los 9 bloques de [§5](#5-guion-del-vídeo-principal-90-s-vertical-916) |
| **Media** | 30 s | Gancho A → escáner → premios → dónde comprar → visita → cierre (sin lista ni diario) |
| **Anuncio / reel** | 15 s | Gancho B («misma botella») → escáner → tabla de precios → cierre |
| **Bienvenida en la app** | 45 s, sin voz obligatoria | Tras el primer login: escáner, buscador, ficha, Mi espacio; los mismos rótulos como tarjetas que se pasan con el dedo |
| **Capítulos «¿Y si…?»** | 15–25 s cada uno | [§6](#6-y-si--cómo-resolver-problemas-con-la-app) |

Cuando estén hechas, se añaden escenas a la historia (ya encajan en el arco): **alertas de precio** («avísame si
baja de 22 €» en el acto 4), **escáner de código de barras** (alternativa en el acto 2) y **«mejor precio hoy»**.
Hoy **no** se enseñan porque aún no existen (ver `docs/TAREAS.md`).

## 8. Datos reales que usa la historia

Consulta a la base de datos de producción del 2026-12-08:

| Dato | Valor |
|---|---|
| Vino | Carmelo Rodero Crianza (`carmelo-rodero-crianza`), tinto, crianza, D.O. Ribera del Duero |
| Bodega | Bodegas Rodero (`bodegas-rodero`), Pedrosa de Duero (Burgos) |
| Premios | 11, máximo 95 puntos, medallas de oro, plata y bronce |
| Ofertas 75 cl | Vinoselección 25,00 € (2022) y 25,70 € (2023) · Vinopremier 25,90 € · Tienda online de Bodegas Rodero 56,00 € |
| Ofertas 1,5 l | Vinoselección 56,00 € (2022) · Vinopremier 57,85 € |
| Enoturismo | Cata «Sabor y Tradición» desde 10 € (120 min, español) · visita «Sentidos» 50 € · «Viaje Enológico» 75 € |

Se eligió este vino porque es el que mejor junta las tres piezas del moat en una sola ficha: precio en varias
tiendas + premios + bodega que se puede visitar ([ESTRATEGIA.md §4](../ESTRATEGIA.md#4-el-moat)). El tutorial
cuenta la promesa de la app sin inventarse nada.

## 9. Cómo se va a producir

Todo local y gratis, con lo que ya está instalado y con el flujo que funciona en `horse-website-template`
(vídeo de Equus Nova: `guion.json` → `construir.mjs` → voz, tiempos, música y render).

| Paso | Herramienta |
|---|---|
| 1. Guion | Este documento → `docs/tutorial/guion.json` (texto de la voz, escenas, eventos `fN±x` para sincronizar toques y rótulos) |
| 2. Grabar la app | Cuenta de pruebas `pruebas@wine-app.test` (la sesión la inicia el usuario en el navegador), servidor local, viewport 390 × 844. Grabación con Playwright / Chrome DevTools (`screencast`) o capturas por escena; un clip por acto |
| 3. Imágenes de ambiente | **local-ai-studio** (`local_generate_image`, Z-Image Turbo): mesa de cumpleaños, manos con copas, viñedo de la Ribera en invierno, sala de barricas. Sin caras reconocibles, paleta marfil / burdeos / champán |
| 4. Composición | **HyperFrames** (HTML + GSAP → MP4), con las fuentes y colores Maison: marco de móvil, toques, focos, rótulos, chat, contador y barra de capítulos |
| 5. Voz | **local-ai-studio / Voicebox** (Qwen3-TTS en español, voz diseñada para Marta) o Kokoro `ef_dora` como en Equus Nova. Subtítulos palabra a palabra con `local_transcribe` |
| 6. Música y mezcla | Música procedural sobre los tiempos del guion, mezcla con ffmpeg (sidechain, −14 LUFS), exportes 9:16 y 1:1 |

## 10. Qué hay que arreglar antes de grabar

Hecho el 2026-12-08:

- **Experiencias basura**: el scraper guardaba como «visitas» páginas de políticas, condiciones, contacto,
  preguntas frecuentes y pantallas de carga («Un momento…»). Se desactivaron 44 en 33 bodegas (5 de Bodegas
  Rodero) y el scraper ya las descarta (`noEsServicio`).
- **Precio de 56 € en la tienda de la bodega**: era la **mágnum**. La ficha de WooCommerce no vende botella
  suelta (estuche de 3, caja de 6, mágnum, 3 l y 5 l) y el scraper tomaba el «desde» como si fuera de 75 cl.
  Corregidas la oferta de Carmelo Rodero Crianza y la de Raza (mágnum) y ocultada la de 9 Meses (estuche de 3);
  el scraper ya no da oferta en ese caso. El gancho B queda así: «Lo vi a 56 €… y era una mágnum».
- **Fichas de bodega con muchos premios**: la consulta pasa de 1,7 s a 0,15 s. El **mapa** ya iba por vista
  materializada (10 ms).
- **`ChunkLoadError`**: la página se recarga sola una vez.

Pendiente: la cuenta de pruebas empieza vacía; la lista, la cata y las botellas se crean al grabar.

## 11. Reglas del relato

1. **Nada inventado sobre la app**: solo funciones que existen y datos reales del catálogo. Si algo aún no existe,
   no sale.
2. **Personas ficticias, sin caras de personas reales.** Ni marcas de mensajería: burbujas de chat genéricas.
3. **Un problema por escena, una función por problema.** Si una escena enseña dos cosas, se parte.
4. **El rótulo nombra la función con las palabras de la app** («Mi vinoteca», «Dónde comprar»), para que el
   usuario la reconozca luego.
5. **Primero la emoción, luego el botón**: cada escena empieza en lo que le pasa a Marta y termina en la pantalla.
6. **El precio manda, nunca la comisión**: el tutorial no recomienda tiendas, enseña a comparar.
