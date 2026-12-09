# Tareas pendientes

> Resumen operativo a 2026-11-27, sacado de las sesiones anteriores (orquestación del MVP, plan de trabajos, scope y diseño) y de [ROADMAP.md](./ROADMAP.md).
> El roadmap sigue siendo la lista completa por fases; aquí va solo lo siguiente que hay que hacer, en orden.
> Estado del repo: público desde el 2026-11-26 (#51), así GitHub Actions es gratis y sin límite de minutos.
> **Desde el 2026-12-08 el orden lo marca [ESTRATEGIA.md](./ESTRATEGIA.md)** (análisis competitivo en [research/](./research/analisis-competitivo-2026-12-08.md)). Antes de empezar una tarea, comprobar que refuerza el moat: más liquidez de precios, más premios o enoturismo enlazados, mejor resolución de entidades o más datos de uso propios.

## 🔴 Bloqueos (te tocan a ti)

- [ ] **Probar en el móvil con sesión iniciada**: Mi cava (`/yo/cava`), la portada nueva y el botón Atrás. Nadie lo ha recorrido aún con una cuenta real.

## 🔴 Prioridad — análisis competitivo (2026-12-08)

Decisiones: privada pero preparada para abrir, todo tras login, gratis hasta que haya ingresos, España y vecinos (Portugal y Francia), tiendas por scraping primero. Ver [ESTRATEGIA.md §2](./ESTRATEGIA.md#2-decisiones-del-2026-12-08).

### P0 — que la promesa se cumpla

- [x] **Errores de las fichas de bodega** (migración `20261208210000`): PostgREST filtraba por `vino.bodega.slug` recorriendo los ~18.600 premios (2–3 s en frío, límite de anon 3 s). Ahora `premios_de_bodega(slug)` y `premios_de_vino(slug)` parten de la bodega o del vino y bajan por índice (~10 ms); la RLS sigue ocultando lo que oculta el admin.
- [x] **Timeout del mapa de bodegas**: el cálculo pasa a la vista materializada `mapa_bodegas_mv`, que pg_cron refresca cada 15 minutos (`refrescar_mapa_bodegas()`, sin bloquear lecturas); `mapa_bodegas()` lee de ella (de >3 s a 0,25–0,6 s). Si otra migración cambia el cálculo, hay que tocar `mapa_bodegas_calculo()`.
- [x] **`ChunkLoadError` en `/yo/listas`**: las pantallas de error recargan solas la página (una vez por minuto como mucho) cuando falla la carga de un trozo de JS tras un despliegue.
- [x] **Selector de idioma pegado** («ENRead in English»): la etiqueta va en `aria-label` y `title` en lugar de un texto oculto.
- [x] **Ofertas caducadas y formatos grandes** (migración `20261208230000`): 93 ofertas sin ver desde hacía semanas seguían «disponibles» y salían como mejor precio (Matarromera Crianza 2019 a 139,90 €); `caducar_ofertas_no_vistas()` las pasa a no disponibles cada día con pg_cron (21 días sin verse). Los mágnum y jeroboam que la tienda rotula como 75 cl se leen del nombre o de la URL (8 corregidos).
- [ ] **Liquidez de precios — más tiendas**: revisar robots.txt y términos y, donde se permita, scraper de Bodeboca, Vinissimus, Decántalo, Lavinia, El Corte Inglés, Carrefour, Alcampo, Mercadona, Amazon y más tiendas de las propias bodegas. Objetivo: 60–70 % de los vinos más buscados con precio en ≥ 3 tiendas (hoy 96 vinos con ≥ 2 y 18 con ≥ 3; 77 % sin precio; se mide en `/admin/liquidez`). Sin eludir bloqueos; las descartadas, a SOURCES.
- [x] **Métrica de liquidez** en el admin (`/admin/liquidez`, migración `20261208230100`, RPC `liquidez_precios()` solo admin, ~0,8 s): vinos con 0, 1, 2 y ≥ 3 tiendas (todos y solo 75 cl), % sin precio, reparto por tienda y los 50 más vistos (30 días) sin precio o con una tienda; mientras no haya visitas, los más premiados sin precio. Medición 2026-12-08: 15.410 vinos; 11.940 sin precio (77 %), 3.374 con 1 tienda, 78 con 2 y 18 con ≥ 3.
- [x] **«Mejor precio hoy»** destacado en la cabecera de la ficha del vino: precio y tienda más baratos disponibles (75 cl, o el formato con más tiendas), cuántas tiendas lo venden y el ahorro frente a la tienda más cara (medido con el precio más bajo de cada tienda, para que lotes o estuches mal etiquetados no lo inflen); «Comprar en…» y «Comparar las N tiendas». En «Dónde comprar», la oferta más barata lleva la etiqueta «Mejor precio».
- [x] **Correo de invitación**: al crear una invitación en el admin, la persona invitada recibe un correo (es/en) con qué es la app, los pasos para registrarse y el enlace; botón «Reenviar correo» en las pendientes. SMTP gratuito por variables de entorno (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`…, p. ej. Gmail con contraseña de aplicación); sin ellas se sigue copiando el enlace a mano.
- [ ] **Dominio propio y correo remitente**: comprar el dominio, crear la dirección de correo (p. ej. hola@dominio) y usarla como remitente de los correos (volver a añadir `EMAIL_FROM` en `src/lib/email/send.ts`; hoy sale como `wine-app <SMTP_USER>`). Con dominio verificado se puede pasar a Resend.
- [ ] **SMTP propio gratuito** en Supabase Auth (las mismas credenciales del correo de invitación) (p. ej. plan gratis de Resend): lo piden las alertas.
- [ ] **Alertas de precio**: «avísame si baja de X €» en la ficha; aviso por email y en Mi espacio; se comprueban tras cada carga de ofertas.
- [x] **Descripción de las fichas** con plantillas (`src/lib/catalog/descripcion.ts`): ninguno de los 15.410 vinos tenía texto de la fuente. La ficha presenta tipo, crianza, bodega, municipio y D.O. (o región), uvas con porcentaje, meses de crianza, grado, el premio más destacado, temperatura de servicio y una orientación general de maridaje por tipo y crianza (si la añada no trae el suyo), en es/en, con la nota «Texto escrito a partir de los datos de la ficha». También es la meta descripción. Sin LLM.
- [x] **Portada honesta**: «Todo el vino que puedes comprar y visitar en España»; «Dónde comprarlo» y «Premios y visitas» en lugar de «Compara precios» y «Planea visitas» (es/en y manifiesto).
- [x] **Analítica de clics**: registrar clics a tiendas, webs de bodega y reservas de enoturismo, y visitas a fichas, sin datos personales (agregados por día). Panel en el admin (general) y por bodega, para contactar a las bodegas con sus números y ofrecer patrocinio o recomendaciones.
  - Hecho: migración `20261208220000_metricas_clics` (tabla `metricas_clics` de contadores por día, RLS solo admin; RPC `registrar_clic(tipo, id)` para anon, que resuelve bodega/tienda en servidor, ignora ids inexistentes y tiene tope de filas; RPC `analitica_resumen(dias, bodega)` solo admin). Cliente: `<Seguimiento>` en las fichas de vino y bodega (visita una vez por pestaña, clics por `data-clic`), solo en producción y sin bots. Panel en `/admin/analitica` y bloque en la edición de cada bodega.

- [x] **Calidad del dato: vinos en la bodega o la D.O. equivocada** (2026-12-09, aviso de Pablo: «Granbazán Etiqueta Verde» salía como Rioja de Baigorri y Rías Baixas tenía bodegas sin vinos). Causas: (1) el crawler de webs de bodegas daba por suyo todo lo que vende la tienda de una bodega y, sin D.O. en la ficha, le ponía la de la bodega; (2) Rías Baixas no tenía directorio (el consejo da 403), así que 21 de sus 29 bodegas venían solo de premios, sin D.O. ni web. Hecho: tiendas multimarca y marca de otra bodega → revisión; más filtros de «no es un vino» (páginas de catálogo, cerveza, gafas…); fuente **Ruta do Viño Rías Baixas** (46 bodegas con web); `derivar_denominacion_bodegas()` (D.O. de las bodegas sin ninguna cuando todos sus vinos están en una, semanal); limpieza de los vinos mal asignados ya cargados.
- [ ] **Calidad del dato — siguiente**: scrapers específicos para las webs de bodega que más vinos aportan (la propia bodega es la mejor fuente) con adaptadores en `webs-bodegas/adaptadores`; revisar en `/admin` la cola `reventa_sin_pista` y `marca_de_otra_bodega`; medir cuántos vinos tienen D.O. distinta de todas las de su bodega (hoy ~400 de Decanter, muchos legítimos: grupos con bodegas en varias D.O.).

### P1 — lo que nos hace preferibles a Vivino

- [x] **Tutorial en vídeo «El vino de papá»** (2026-12-09): 63 s en 9:16, hecho con código en `video/tutorial/` (`node video/tutorial/construir.mjs`; capturas con `capturar.js` sobre la cuenta de pruebas). Publicado en la portada, visible sin sesión.
  - [x] **Vídeo regenerado con la v2** (2026-12-09): narra Miguel con su voz, botella analógica, sin fechas, J-cut y efectos de earshot. Quedan como ideas las mejoras de [storytelling.md §12.2](./tutorial/storytelling.md#122-mejoras) (zoom al toque, subtítulos palabra a palabra, versiones 1:1 y 16:9…).
- [ ] **Planificador de enoturismo**: mapa + filtros (fecha, idioma, precio, tipo de experiencia) y «reservar» con el enlace de la bodega; el enoturismo, visible en la portada.
- [ ] **Ruta visita → compra**: desde una experiencia, los vinos de la bodega con su mejor precio; desde un vino, «visita la bodega».
- [ ] **Escáner por código de barras (EAN)** en el navegador, junto al de etiqueta.
- [ ] **Valorar y anotar en un toque** desde la ficha y desde el resultado del escáner.
- [ ] **Filtros calidad-precio**: «premiado con más de 90 puntos por menos de 15 €», formato (magnum…), uva autóctona.
- [ ] **Compartir fichas** (WhatsApp / hoja de compartir del móvil).
- [ ] **Portugal y Francia**: fuentes de bodegas, enoturismo y tiendas (revisar robots.txt y términos de cada una).
- [ ] **SEO tras interruptor apagado**: metadatos, schema.org (`Product`, `Winery`), sitemap y fichas sin login, todo desactivado mientras sea privada.
- [ ] **Premios y reseñas**: comprobar que en todas las fichas se ve solo cifra + medio + enlace, nunca texto copiado.

### P2 — después

- [ ] Escáner de la **carta de un restaurante** con OCR local.
- [ ] **Recomendaciones / perfil de gusto** sobre nuestros datos (modelos locales o embeddings propios).
- [ ] **Panel para bodegas**: reclamar ficha, editarla, subir experiencias, ver sus visitas y clics.
- [ ] **Contenido**: guías de D.O. y uvas, «mejores compras del mes».
- [ ] **Social ligero**: listas públicas, seguir a amigos.

### Largo plazo — solo con la app ya pública

Sin fecha: cuando se decida abrir ([ROADMAP Fase 4](./ROADMAP.md#fase-4--apertura-pública)). Pagar infraestructura (Vercel Pro) solo si hay ingresos.

- [ ] **Consulta legal antes de abrir**: abogado sobre premios, puntuaciones y reseñas (derechos de autor y derecho *sui generis* de bases de datos de la UE) y permisos de las fuentes que lo piden.
- [ ] **Plan para bodegas**: básico gratis (reclamar y editar la ficha) y plan de pago con ficha destacada, estadísticas de visitas y clics y aviso de premios nuevos.
- [ ] **Patrocinio de tiendas**: listan gratis y pagan por aparecer primero, siempre marcado como patrocinado.
- [ ] **Informes de datos** para bodegas, D.O. y distribuidores (precios por canal, demanda por zona).
- [ ] **Afiliación con tiendas** (de los últimos pasos): alta del titular en redes de afiliación, ruta de salida que cuenta el clic y monta el enlace con `tiendas.afiliacion_plantilla`, feeds de producto de las redes y aviso legal. Las ofertas siguen ordenadas por precio, nunca por comisión.

### No haremos

Cobrar al usuario desde el día 1, vender vino nosotros, club de cajas, reservas propias de enoturismo, APIs de pago, eludir bloqueos, copiar textos de guías. Tampoco Premium. La afiliación con tiendas entra al final, con la app ya pública (ROADMAP Fase 5). Ver [ESTRATEGIA.md §6](./ESTRATEGIA.md#6-qué-no-haremos).

## 🟠 Siguiente (datos)

- [ ] Ampliar **cobertura de D.O.**: 30 con scraper (**Ribeira Sacra** el 2026-12-08, desde el CSV que publica el propio consejo; carga real: 84 bodegas nuevas y 3 a revisión en /admin). **Costers del Segre y Cariñena** cargaron desde Actions el 2026-12-03 (32 y 16 bodegas nuevas): el listado vacío era pasajero. El 2026-12-07 se añadieron **Montsant** y **Montilla-Moriles** (carga real de Montilla: 47 bodegas nuevas, 3 a revisión; Montsant da 403 desde Actions y no se elude), que se leen por sus sitemaps (su directorio se pinta por script); el cliente HTTP respeta ya el `Crawl-delay` de robots.txt. **Toro** pide usuario y contraseña en toda la web (401) desde el 23 de noviembre: sus bodegas siguen en el catálogo, no se elude. Aplazadas: Valdepeñas, Utiel-Requena y Campo de Borja (sin datos en el HTML, solo nombres o logos). Manchuela perdió su dominio (hoy es spam). Rías Baixas sigue dando 403 a nuestro UA: sus bodegas entran por la **Ruta do Viño Rías Baixas** (2026-12-09). **Vinos de Madrid** (2026-12-08): su `/bodegas/` lista 40 bodegas con teléfono, email, dirección, web y marcas, pero `robots.txt` da 403 a nuestro UA (con otro UA responde): no se elude.
- [x] Nombres alternativos de bodega en el buscador (migración `20261204150000`): `bodega_nombres` guarda cómo publican la bodega las fuentes emparejadas (razón social, nombre en el consejo) y sus marcas; un trigger en `registros_fuente` la mantiene al día y sigue a las fusiones. Búsqueda rápida, listado de bodegas y de vinos buscan también ahí; la ficha muestra «También aparece como…». Carga inicial: 45 nombres y 606 marcas.

## ✅ Hecho el 2026-12-08

- **Rediseño «Maison»** (elegido entre 12 propuestas del artifact «wine-app · 12 rediseños»): marfil y tinta de día, casi negro de noche, burdeos para la acción y champán para el detalle; Cormorant Garamond en titulares y Jost en la interfaz; esquinas rectas, sin sombras, botones y etiquetas en versalitas espaciadas. Portada con la foto de una cava (generada en local) y las tres funciones numeradas. En el móvil, barra inferior con Inicio, Buscar, Escanear, Mapa y Mi cava (la cabecera se aligera). Ninguna función cambia.

- **Bodegas de prueba fuera**: borradas «My updated title», «Prueba» y «prueba2» (fichas de prueba de la web del Consejo de Ribera, sin vinos) como el admin, así quedan sus supresiones; desactivada la fuente `web-mibodega-com`.

## ✅ Hecho el 2026-12-04

- **Diario de catas y Mi cava**: «Descontar una botella» en los vinos de una cata que están en Mi cava; «Tus catas en esta bodega» y «Apuntar una cata» en la ficha de bodega.

- **RGPD**: en Ajustes, «Tus datos». «Descargar mis datos» (`/api/yo/exportar`) baja un JSON con perfil, preferencias, favoritos, notas, valoraciones, Mi cava y catas (con los nombres del catálogo). «Borrar mi cuenta» pide escribir BORRAR, borra las fotos de Mi cava en Storage y llama a `borrar_mi_cuenta()` (migración `20261204120000`, aplicada): en cascada se va todo lo suyo y la invitación con su email; no deja borrarse al último admin.

- **Valoraciones 1–5 y media de la comunidad**: tabla `valoraciones` (una por usuario y vino, RLS propia) y `valoracion_comunidad()` (solo agregados, con sesión). En la ficha del vino, cinco estrellas optimistas (pulsar la marcada la quita) y «Media de la comunidad: 4,0 de 5 · 3 valoraciones»; en `/yo`, «Mis valoraciones». Las fusiones de vinos las mueven al superviviente. Migración `20261204110000` aplicada.

- **Páginas de D.O. y de uva**: `/denominaciones` (las 149, por tipo; las que no tienen bodegas, en gris), `/denominacion/[slug]` (bodegas, vinos y premiados; vinos por tipo; uvas más usadas; muestra de bodegas y vinos con enlace al buscador), `/uvas` (por color) y `/uva/[slug]` (sinónimos, tipos de vino, D.O. donde más aparece y muestra de vinos). Las D.O. y uvas de las fichas enlazan a ellas, y el buscador ofrece «Explorar por D.O.» y «por uva». Migración `20261204100000` (cuatro funciones de lectura) aplicada.

## ✅ Hecho el 2026-11-30

- **Decanter World Wine Awards** (#93): fuente `decanter` con el JSON público de resultados de España por edición. Carga histórica 2018–2026: 17.361 premios leídos, **7.261 enlazados** (2.891 vinos creados en bodegas inequívocas), 102 a revisión y 9.998 pendientes. Mensual el día 16.
- **Puntos de guías citados por Vinatis** (#95): 284 citas leídas y **225 guardadas** con su vino (Parker 61, Suckling 49, Vinous 37, Wine Spectator 20, Peñín 17, Atkin 11, Jancis Robinson 11…), con «Según Vinatis» y enlace a la tienda. `premios.edicion` admite null. En las fichas, los puntos de guías van delante de las medallas (#97).

## ✅ Hecho el 2026-11-27

- **D.O. con dominio real** (#88): parsers de Costers del Segre, Monterrei, Bullas, Arlanza, León, Yecla, Binissalem y Cariñena. Cargas reales del 2026-11-28: Monterrei 29 nuevas, Bullas 13 (+1 a revisión), Arlanza 25 (+2), León 34 (+1 vinculada), Yecla 6 (+1), Binissalem 9; en total 116 bodegas nuevas y 4 a revisión (catálogo: 1.687). Costers del Segre y Cariñena fallan desde Actions (listado vacío).
- **Premios** (#80): tablas `certamenes` y `premios` (migración aplicada), scraper del Concours Mondial de Bruxelles (vinos españoles de 2019 a 2026, mensual) y bloques «Premios» en la ficha de vino y «Premios de sus vinos» en la de bodega. Carga real 2019–2026: 3.840 premios leídos, **468 enlazados** a 297 vinos de 138 bodegas, 3 a revisión y 3.369 pendientes (vino o bodega aún fuera del catálogo; se reintentan cada mes).
- **Premios que crean el vino** (#91): si la bodega es inequívoca (nombre igual, sin rival), el tipo se conoce (el CMB se recorre por color) y no hay un vino parecido, el premio da de alta el vino; nunca la bodega, ni desalcoholizados. Carga real: **1.598 premios enlazados** a 1.181 vinos de 343 bodegas, **804 vinos creados** en 247 bodegas, 37 a revisión y 2.205 pendientes (casi todos de bodegas fuera del catálogo). Quedan una docena de posibles duplicados por grafía («Cossetània Brut Reserva» / «Cossetània Cava Brut Reserva»): se funden desde el admin y los premios siguen al superviviente.

- Cooperativa de Cigales y Mazuela: no necesitaban navegador. Adaptadores nuevos (de 0 a 14 vinos en dry-run): en `bodegacigales.es` las fichas están por columnas en las dos páginas de gama Torondos (9 vinos; el «Torondos Verdejo Rueda» va a D.O. Rueda); en `bodegasmazuela.com` `/vinos/` redirige por JavaScript y el nombre solo está en el `<title>` con «Caja de 6» (5 vinos, con añada e imagen). Los adaptadores pueden dar ya la D.O. de una ficha que no trae la sigla. Se cargan en la próxima ejecución de webs.
- AJV sin 429: las ejecuciones del 26 de noviembre leyeron la web entera (7 vinos en la BD, 11 servicios).
- Vinorea confirmada tras el arreglo de PrestaShop 8: la ejecución del 15 de noviembre leyó 114 ofertas sin errores (la del 22 no arrancó por la facturación de Actions, antes de que el repo fuera público).
- **D.O. Penedès**: consejo nuevo (#65) a partir de la tabla de bodegas y del CSV que publica el propio consejo. Carga real: 133 bodegas nuevas (120 con web, 132 con teléfono, todas con CP) y 1 a revisión (Família Torres ~ Selección de Torres). El catálogo pasa a 1.000 bodegas. El crawler de webs del jueves sacará sus vinos.
- **D.O. Jerez**: consejo nuevo (#67) desde el listado único de sherry.wine. Carga real: 64 bodegas nuevas (todas con CP y email, 51 con web), 0 a revisión. El crawler de webs del jueves sacará sus vinos.
- **D.O. Ribeiro**: consejo nuevo (#70) desde el listado de bodegas y colleiteiros de ribeiro.wine y una ficha por bodega (sin razón social ni persona de contacto). Carga real: 88 bodegas nuevas (51 bodegas, 37 colleiteiros), 0 a revisión. El catálogo pasa a 1.152 bodegas.
- **D.O. Cava**: consejo nuevo (#72) desde el listado paginado de cava.wine y una ficha por bodega. Carga real: 71 bodegas nuevas, 62 ya existentes vinculadas a la D.O. Cava (casi todas del Penedès) y 9 a revisión en /admin (Ondarre, Jaume Serra y Marqués de la Concordia parecen la misma bodega). Su aviso legal es el más restrictivo: pedir permiso antes de una fase pública.
- **D.O. La Mancha**: consejo nuevo (#74, #75) desde el directorio de lamanchawines.com, leído por sus sitemaps porque robots.txt prohíbe URLs con «?». Carga real: 179 bodegas nuevas con marcas, 2 a revisión (García Carrión ~ Mayor de Castilla, J. Ramón Lozano ~ Bodegas Lozano) y 41 descartadas: 36 embotelladores de fuera de la región y 5 fichas retiradas. El catálogo pasa a unas 1.400 bodegas.
- **D.O. Jumilla** (#77): 36 bodegas nuevas desde jumilla.wine (Murcia y Albacete), 1 a revisión (García Carrión ~ Mayor de Castilla).
- **D.O. Somontano** (#78): 27 bodegas de dosomontano.com con web, email y visitas (carga real tras el merge).
- **D.O. pequeñas**: Empordà (#83, 35 nuevas), Ribera del Guadiana (#85, 18 nuevas, 118 vinos como marcas), Calatayud (#86, 10 nuevas) y Alicante (#87, nombre, web y comarca). Revisiones pendientes en /admin: Oliveda ~ Freixa Rigau (mismo dominio), Perelada ~ Perelada, López Morenas, Bodegas Ateca ~ El Nido.
- Tablero de tareas en vivo (artifact privado, fuente en `docs/tablero/tareas.html`): lo actualiza Claude al empezar y acabar cada tarea.

## ✅ Hecho el 2026-11-26

- Lector Shopify para webs de bodega (`/products.json`): en dry-run las 10 webs Shopify pasan de 63 a 233 vinos (Gran Clos, Trossos del Priorat y Bello Berganzo de 0 a 7, 12 y 4; Murrieta de 1 a 21; García Carrión de 2 a 90). Los vinos de webs de grupo (García Carrión, Marqués del Atrio) con otra D.O. van a revisión como siempre.
- Mi cava: foto de la botella con miniatura (#59).
- Revisión de los vinos de webs de grupo: 19 registros (los 38 ya habían bajado). 5 de Irache asociados a sus fichas; creadas las bodegas Bodegas Sierra Cantabria, Viñedos Sierra Cantabria y Señorío de San Vicente (sin web, para no compartir dominio con Páganos) con sus 12 vinos, y 2 vinos «Colección Privada» de Irache. La próxima carga de webs aplica las decisiones.

## 🟡 Producto — Fase 2

- [ ] Premios y puntuaciones: **hecho** tablas (§6.3), Concours Mondial (#80), **Decanter World Wine Awards** (#93) y **puntos de guías citados por Vinatis** (#95: Peñín, Parker, Suckling, Atkin, Vinous, Wine Spectator, Decanter, Jancis Robinson…). Peñín, Parker, Suckling y Atkin no se pueden leer en origen (de pago o con cuenta); IWSC, Mundus Vini, Berliner y Wine Enthusiast tienen antibots (SOURCES §9.2). **Hecho** también: **Wine Spectator Top 100** (#115, 1988–, crea bodega y vino de todos los países) y el Concours Mondial en los 14 países de Decanter (solo Gran Medalla de Oro fuera de España, que también crea bodegas). **Hecho**: **Premios Zarcillo** (#129, 2018–2025, lector de PDF; mensual el día 19). Carga real: 1.250 premios leídos, **728 enlazados** (328 vinos y 18 bodegas creados), 26 a revisión y 496 pendientes. **Hecho**: **puntos citados por Vinopremier** (bloque «Puntuaciones de Expertos» de las fichas que ya se leen cada semana; sin peticiones extra; ~1 de cada 12 fichas lo trae). Vinoselección y Vinorea no publican puntos; los listados filtrados de Vinopremier tienen desafío de Cloudflare y no se usan. **Falta**: el Bacchus (dominio a la venta). **Hecho**: ocultar o volver a mostrar premios desde la ficha del vino en el admin
- [x] Revisar los 2.891 vinos que creó Decanter (migración `20261206160000`): los 215 con nombre solo genérico («Brut Nature», «Fermentado en Barrica», «Edición Limitada»…) llevan delante la marca de la bodega («Campillo Fermentado en Barrica»); el nombre anterior queda en `vinos.alias`, que todos los emparejadores de scrapers usan para no recrear el vino, y la procedencia del nombre pasa a «admin». El slug no cambia. Los 34 genéricos cuyo nombre con marca ya existía en la bodega se fundieron con él (2026-12-06; dos superviviente tenían mal el tipo y se corrigió); el nombre genérico quedó como alias
- [x] **Vinos de renombre sin D.O. y de fuera de España** (migración `20261207100000`): `bodegas.pais` (ISO, ES por defecto) y `bodegas.region` (la del certamen). Decanter lee, además de España, Francia, Italia, Portugal, Alemania, Austria, Grecia, Hungría, Estados Unidos, Argentina, Chile, Australia, Nueva Zelanda y Sudáfrica (`--paises`). Las distinciones más altas (Platinum, Best in Show, trofeos) crean la bodega si no hay ninguna parecida del mismo país; fuera de España solo entran esos vinos y los premios de vinos ya del catálogo. Dos países distintos nunca emparejan, y a un vino extranjero no se le asigna una D.O. española homónima. Las fichas muestran región y país; el admin los edita
- [x] **Filtro por país en el buscador** (migración `20261207110000`): `listar_vinos` y `listar_bodegas` aceptan `pais` (ISO o `fuera`) y devuelven país y región; `opciones_filtro_vinos` da los países con su recuento. Selector «País de la bodega» en vinos (con «Fuera de España»), chips España / Fuera de España en bodegas, y las tarjetas muestran región y país cuando no hay D.O. o dirección
- [x] **Reseñas externas** (migración `20261207155544`): tabla `resenas_externas` (medio, autor, título y fecha del artículo, añada, puntos y enlace; nunca la nota de cata) y bloque «Reseñas» en la ficha del vino, con la añada elegida resaltada; en el admin del vino se ven todas (también cómo las nombra el medio) y se ocultan. Fuentes gratuitas: **Wine Anorak** (Jamie Goode, ~790 reseñas de vinos españoles con puntos, API pública de WordPress, mensual el día 18) y, en español, **Spanish Wine Lover** (~1.300 notas de cata con puntos de Amaya Cervera y su equipo; la bodega va aparte y se guarda en `resenas_externas.productor`; mensual el día 18). Carga real del 2026-12-07: 1.315 reseñas, **268 enlazadas**, 1.047 pendientes (545 de bodegas fuera del catálogo, como Recaredo, Altolandón, Artadi, Chivite o Envínate; 441 de vinos que faltan; 29 descartadas por ser de otro color). Una reseña nunca crea bodegas; desde el 2026-12-08 las de Spanish Wine Lover dan de alta el vino con la misma regla que los premios (bodega inequívoca, ningún vino suyo parecido, tipo conocido, nombre no solo genérico y que no abrevie otro vino del mismo tipo de la bodega: «Remírez de Ganuza» por «Remírez de Ganuza Blanco»); las demás quedan pendientes y se reintentan. Carga del 2026-12-08: 226 vinos creados y **507 reseñas enlazadas** (antes 268); 808 pendientes
- [x] Ubicación de referencia guardada del usuario (migración `20261206150000`): tras «Bodegas cerca de mí», «Guardar como mi ubicación de referencia» la guarda redondeada a ≈1 km con el municipio de la bodega más cercana como nombre (sin geocodificación externa); el mapa enseña al entrar las bodegas cercanas a ella, y en Ajustes se ve y se borra. Entra en la exportación RGPD
- [x] Filtros de tienda, puntuación, premios y servicios (migraciones `20261204140000` y `20261204140100`): en vinos, «Dónde comprar» (tiendas especializadas o la tienda online de la bodega), puntuación mínima en guías (normalizada a 100) y medallas (cualquiera u oro); en bodegas, chips de enoturismo. Arreglado de paso el desplegable de bodegas, que perdía las últimas por el límite de 1.000 filas de PostgREST.

## 🟡 Ideas sacadas de mapa.wine (2026-12-08)

[mapa.wine](https://mapa.wine/) es un directorio de bodegas españolas con D.O. sobre un mapa: filtros por tipo de vino, precio y D.O., una página por D.O. y por provincia, un censo con el % de bodegas de cada provincia, ficha con «Precio por botella: 7 € a 50 €» y un widget para incrustar el mapa.

- [x] **Filtros en el mapa** (migración `20261208100000`): D.O., provincia, tipo de vino, precio por botella (hasta 10, 20 o 50 €) y enoturismo, en la URL (`/mapa?do=rioja&tipo=tinto`) para compartirlos; el mapa se encuadra en la D.O. o provincia elegida y «Cerca de mí» respeta los filtros. El popup enseña el precio por botella. «Ver en el mapa» en la página de cada D.O. y de cada provincia. De paso: el mapa pide los puntos por páginas, porque PostgREST cortaba en 1.000 y ya hay 1.469
- [x] **Provincias y censo**: tabla `provincias` (código INE, comunidad y nombres alternativos) y `provincia_codigo()` (por CP o por nombre); las bodegas españolas sin provincia pero con CP la reciben. `/provincias` (bodegas por provincia y por comunidad con el % del total; enlazada desde `/denominaciones`) y `/provincia/[slug]` (peso en el censo, D.O., tipos de vino que llevan al mapa filtrado y la lista entera de bodegas). Quedan 150 bodegas españolas sin provincia conocida (sin CP ni provincia en su fuente)
- [x] **Precio por botella en la ficha de bodega**: «5 € – 45 €» con las ofertas disponibles de sus vinos en botella de 75 cl (447 bodegas del mapa tienen precio)
- Descartado: el widget para incrustar el mapa en otras webs y la versión en Markdown / `llms.txt` (la app es privada); usarlo como fuente de datos (no hace falta: solo se buscaban ideas, y su aviso legal prohíbe copiar el sitio sin permiso).

## 🟡 Producto — Fase 3

- [ ] Diario de catas: **hecha la primera versión** (`/yo/catas`, migraciones `20261130100000` y `20261130100100` aplicadas): fecha, lugar, nombre opcional, bodegas participantes, vinos con comentario y valoración 1–5 opcional, notas generales; lista por meses, calendario mensual en cuadrícula (`?vista=calendario`) y bloque «Notas de la cata» en la ficha del vino con botón «Apuntar en una cata». en cada vino de una cata que esté en Mi cava, «Descontar una botella» (del lote de la misma añada o el que más tenga); «Tus catas en esta bodega» en la ficha de bodega y botón «Apuntar una cata» (`/yo/catas/nueva?bodega=slug`). **Foto** (migración `20261206140000`): una por cata, reducida en el navegador, en la carpeta del usuario del bucket privado de Mi cava (se borra con la cata y con la cuenta)
- [x] Listas personalizadas (`/yo/listas`, migración `20261204130000`): crear, renombrar, describir, ordenar y borrar; «Añadir a lista» en la ficha del vino; compartir con un enlace revocable `/lista/[token]` que se ve sin cuenta (noindex). Entran en la exportación RGPD y se mueven al fusionar vinos.
- [x] Recomendaciones por reglas en `/yo` (migración `20261206120000`, aplicada): «Para ti» con hasta 8 vinos que el usuario no conoce, puntuados por D.O., uvas, bodegas y tipos de sus favoritos, valoraciones (las de 1–2 restan), Mi cava, catas y preferencias de Ajustes; dos por bodega como mucho, rotan cada día y cada uno dice por qué se sugiere
- [x] Sugerir correcciones / vino o bodega nuevos + moderación en admin (migración `20261206130000`, aplicada): «Sugerir una corrección» en cada ficha de vino y bodega (qué parte, explicación y enlace opcional), «Sugerir un vino / una bodega» en `/yo/sugerencias` y en el buscador sin resultados; el usuario ve el estado y la respuesta y puede retirar las pendientes (máximo 30 pendientes). `/admin/sugerencias` por estado: aceptar, rechazar o reabrir con respuesta, y enlaces a la ficha y a su edición. Entran en la exportación RGPD
- [x] **Reconocimiento de botellas**: hacer una foto con el móvil y que la app identifique la botella.
  1. **Hecho, OCR** (`/identificar`, migración `20261206170000`): la foto se reduce y se pasa a grises en el navegador, tesseract.js (worker, núcleo y modelo de español servidos desde `public/vendor/`, copiados en predev/prebuild; ~6 MB la primera vez) lee la etiqueta en el propio móvil y solo el texto va al servidor. `identificar_etiqueta` reconoce la bodega si su nombre (o uno alternativo, sin «Bodegas», «Celler», «S.L.»…) aparece casi entero y puntúa sus vinos por el nombre o alias; sin bodega solo sugiere vinos con nombre propio, nunca genéricos («Reserva», «Crianza»). ~0,2 s con nombres precalculados en columnas generadas. Texto leído editable, añada detectada, «Ver ficha» y «Añadir a Mi cava». Acceso desde el buscador y desde `/yo`
  2. Descartado (2026-12-07): leer la etiqueta con un LLM de visión, por ser de pago; todo tiene que ser gratis.
  3. **Hecho**: PaddleOCR en lugar de tesseract (#124) y búsqueda por parecido de imagen con SigLIP y pgvector (#125): el vino correcto sale primero el 57 % de las veces y entre las 6 primeras tarjetas el 83 %.

## ⚪ Rendimiento y menores

- [x] Medido el 2026-12-08 (`wine-app-delta-one.vercel.app`, sin sesión: las páginas con sesión se miden por sus consultas). **Vercel**: primera petición tras un rato en reposo 0,9–1,1 s; en caliente 0,13–0,25 s (HTML de ~60 KB). **Supabase** (`pg_stat_statements` y pruebas en caliente): `buscar_catalogo` con 2 letras tardaba 0,5–0,9 s en cada pulsación y baja a 50–100 ms (migración `20261208150000`: con menos de 3 letras, solo inicio de palabra y sin arrastrar los vinos de cada bodega; desde 3 letras no cambia). `listar_vinos` 0,1–0,3 s; `mapa_bodegas` 0,4 s, pero va con `"use cache"` y solo se paga al caducar. El escáner (`identificar_etiqueta_v3` ~2 s) es lo más lento que queda. Falta solo la medición en un móvil real con sesión
- [ ] SMTP propio en Supabase Auth → sube a P0 (lo piden las alertas de precio)

## Notas de funcionamiento

- Una sesión cada vez; archivarla al acabar.
- Las migraciones a Supabase las aplica una sola sesión cada vez.
- App privada para amigos, preparada para abrir (2026-12-08): todo tras login y `noindex` hasta que se decida abrir. El repo es público, la app no.
- No subir emails ni datos personales al código: los admins y las invitaciones viven solo en la BD (`/admin/usuarios`, `/admin/invitaciones`).
