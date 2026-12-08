# Análisis competitivo: apps y webs del vino vs Wine·App

2026-12-08 · Copia del análisis original, sin cambios en el contenido.

> **Decisiones que se tomaron a partir de este análisis**: ver [ESTRATEGIA.md](../ESTRATEGIA.md). Donde este documento y ESTRATEGIA.md no coinciden (por ejemplo, abrir al público o monetizar ya), manda ESTRATEGIA.md.

## Resumen ejecutivo

**La idea es buena y el hueco existe.** Ningún actor reúne en un solo sitio, y en español, *dónde comprar un vino español y a qué precio + qué premios tiene + qué bodega visitar y cómo reservar*. Vivino es global y vende; Wine-Searcher compara precios pero es anglosajón y de pago; Bodeboca vende pero no compara; Guía Peñín puntúa pero no dice dónde comprar; Winedering/Winalist venden visitas pero no vino. Tu app ya tiene las cuatro piezas en la base de datos.

**Pero hoy la promesa principal no se cumple.** La portada promete "compara precios", y en tu base solo **103 vinos** tienen precio en 2 o más tiendas (19 en 3 o más). El 76 % de los vinos no tiene ningún precio. Sin liquidez de precios no hay comparador, y sin comparador no hay ingresos por afiliación.

**Las tres prioridades, en orden:**

1. **Liquidez de precios**: meter las 15–20 tiendas grandes de España (incluidos supermercados) y alertas de bajada de precio.
2. **Abrir la app al público y a Google**: fichas de vino y bodega indexables. Hoy todo está tras login y con `noindex`, así que no hay canal de adquisición.
3. **Monetizar desde el día 1 sin cobrar al usuario**: afiliación con tiendas y con plataformas de enoturismo. La suscripción premium y el plan para bodegas, después.

**Tu moat posible** no es la base de datos en sí (se puede scrapear), sino el *grafo España* limpio (entidades resueltas, EAN, premios, enoturismo con procedencia por campo) más lo que construyas encima: datos de usuarios españoles y bodegas que reclaman y mantienen su ficha.

## Tu app hoy (Wine·App)

**Qué promete:** vinos y bodegas de España en un solo sitio; dónde comprar y a qué precio (con historial), fichas de bodega con premios y enoturismo, y un espacio personal (favoritos, notas de cata, listas, vinoteca). Navegación: Inicio, Buscar, Escanear (cámara), Mapa, Vinoteca. Tema oscuro por defecto, foto de barricas, tono sobrio, verificación de edad y aviso de consumo responsable. ES/EN.

**Limitación de este análisis:** la app está en fase privada; no he podido entrar (no tengo cuenta), así que la UX interna no la he probado. Lo que sigue sale de la parte pública y de una lectura (solo consultas, sin cambios) de tu base de datos en Supabase.

| Dato | Valor | Lectura |
| --- | --- | --- |
| Vinos | 15.410 (12.097 de bodegas españolas) | Buen arranque para España |
| Bodegas | 4.278 (1.997 ES, 2.281 extranjeras) | Más de la mitad no son españolas: choca con "vinos de España" |
| Bodegas geolocalizadas | 1.764 (todas ES) | Suficiente para el mapa |
| Tiendas | 461 (tipos: bodega y especializada) | Faltan grandes superficies y supermercados |
| Ofertas disponibles | 4.191 sobre 3.728 vinos (24 %) | 76 % de vinos sin precio |
| Vinos con ≥2 tiendas | **103** (≥3 tiendas: **19**) | El comparador apenas compara |
| Historial de precios | desde 10-nov-2026 | Aún sin valor (menos de un mes) |
| Ofertas vistas en últimos 7 días | 3.766 | El scraper está vivo y fresco |
| Premios | 18.626 en 9.467 vinos, 16 certámenes (Peñín, Parker, Suckling, Decanter, Zarcillo…) | **Activo diferencial** |
| Reseñas externas | 2.060 en 467 vinos (Spanish Wine Lover, Wine Anorak) | Poco volumen |
| Enoturismo | 3.876 servicios en 588 bodegas; 2.364 con enlace de reserva, 1.482 con precio | **Activo diferencial**, sin monetizar |
| Reconocimiento de etiqueta | 4.658 embeddings SigLIP; 5.611 vinos con foto; 331 EAN | Base para escáner propio |
| Tiendas con programa de afiliación | **0** | Ingresos: cero |
| Vinos con descripción (tabla vinos) | 0 | Fichas pobres para SEO (salvo que uses la tabla de resúmenes) |
| Usuarios | 3 perfiles, 4 invitaciones, 0 notas, 0 listas, 0 valoraciones | Producto aún sin uso real |

**Errores registrados hoy** (tabla errores\_web): timeouts al cargar premios en las fichas de Matarromera, Emina, Nabal y Cruz de Alba (6 veces cada una), timeout del mapa de bodegas y un ChunkLoadError en /es/yo/listas.

## Mapa del mercado

Siete familias de competidores. Ninguno cubre a la vez precio + premios + enoturismo para España.

| Familia | Actores | Qué resuelven | Cómo cobran |
| --- | --- | --- | --- |
| Escáner + comunidad + marketplace | Vivino, Delectable, Sippd, Sommo | "¿Este vino es bueno y cuánto cuesta?" | Premium (≈5 €/mes), comisión de venta, publicidad a bodegas |
| Comparadores de precio | Wine-Searcher (y antes Uvinum/Drinks&Co, cerrado en 2023) | "¿Dónde está más barato?" | Suscripción Pro del usuario + tiendas pagan por clic |
| Gestión de bodega personal | CellarTracker, InVintory | "¿Qué tengo y cuándo beberlo?" | Suscripción por tamaño de bodega o por plan |
| Guías y contenido | Guía Peñín, Guía Vinos Gourmets, Verema, Wine Folly, Wine Spectator | "¿Qué dicen los expertos?" | Libro + acceso premium, apps de pago, suscripción |
| Venta online / club | Bodeboca, Vinissimus, Decántalo, Lavinia, clubs de bodega | "Cómpramelo y tráemelo" | Margen de venta, club mensual (19,90 €/mes The Box) |
| Enoturismo | Winedering, Winalist, WineTourism.com | "¿Qué bodega visito y cómo reservo?" | Comisión a la bodega por reserva (≈20 % en Winedering) |
| B2B hostelería / bodegas | Winerim, WineAdvisor, Commerce7, WineDirect, Raisin (para locales) | Carta digital, venta directa, visibilidad | SaaS mensual (Commerce7 desde 59 $/mes) |

**Dónde encaja Wine·App:** entre el comparador (Wine-Searcher) y la guía de bodegas/enoturismo (Winedering + Peñín), con foco 100 % España y en español. Es un hueco real: el último comparador español grande (Uvinum/Drinks&Co, de Pernod Ricard) cerró en mayo de 2023.

## Fichas de competidores

### Vivino (el líder global)

- **Qué hace:** foto de la etiqueta o de la carta del restaurante → puntuación de la comunidad, precio medio, notas de cata, maridajes y botón de compra.
- **Escala:** dice tener unos 78 millones de usuarios, 3.500 millones de etiquetas escaneadas y más de 20 millones de vinos. Vende vino en 18 mercados a través de tiendas asociadas (el comerciante es quien vende; Vivino cobra comisión). GMV estimado en torno a 490 M$ en 2025.
- **Servicios:** escáner (también "Quick Compare" de varias botellas a la vez), escáner de carta de restaurante, perfil de gusto, recomendaciones, bodega personal, social, marketplace, sumiller con IA en chat, publicidad y paneles para bodegas y tiendas.
- **Estilo:** consumo masivo, colorido, gamificado (estrellas 1–5), muy orientado a comprar.
- **Pricing:** gratis + Premium. En la App Store de la zona euro (Italia, Francia, Alemania) figura a 4,99 €/mes y 45–47,90 €/año. Incluye escáner de carta, sumiller IA ilimitado, "match" personal por vino y envío gratis con pedido mínimo menor. Unos 100.000 suscriptores de pago a mediados de 2024.
- **Moat:** efecto red de datos (cientos de millones de valoraciones + fotos de etiquetas) y la marca: "vivinear" un vino es ya un verbo.
- **Qué le falta:** la cobertura de bodegas pequeñas españolas es irregular y ya no deja añadir vinos fácilmente; los precios son "precio medio", no dónde está más barato hoy en España; no tiene enoturismo; usuarios molestos por pasar funciones antes gratis a Premium y por rediseños que esconden funciones; la puntuación popular sesga hacia vinos fáciles.

### Wine-Searcher (el comparador de referencia)

- **Qué hace:** buscador de precio y disponibilidad de vinos y destilados en tiendas de todo el mundo, con precio medio, críticas y alertas.
- **Estilo:** sobrio, tabla de precios ordenada, para comprador experto/coleccionista. Inglés primero.
- **Pricing:** gratis con resultados limitados; PRO desde unos 9,49–10,99 $/mes o 82,99 €/año. El usuario gratuito ve sobre todo tiendas patrocinadas; PRO ve todas. PRO permite hasta 250 alertas de precio durante un año (gratis: 5 alertas, 3 meses).
- **Modelo doble:** las tiendas listan gratis, pero pagan por clic para aparecer en la lista patrocinada (lo que ve el usuario gratuito).
- **Moat:** 25 años de feeds de precios de miles de tiendas, SEO dominante y la costumbre del comprador experto. Comprado por Flaviar en 2023.
- **Qué le falta:** quejas por tiendas poco fiables o fraudulentas sin verificación; no ayuda a descubrir; nada de enoturismo; cobertura de tiendas pequeñas españolas débil; resultados gratis capados.

### CellarTracker (gestión de bodega)

- **Qué hace:** inventario de tu bodega, ventanas de consumo, millones de notas de cata de la comunidad, valoración de la colección.
- **Estilo:** muy funcional, denso, para coleccionistas.
- **Pricing:** gratis lo básico; suscripción según tamaño de bodega (en App Store: de 4,99 $ hasta 100 botellas a 44,99 $ para más de 2.500). Integra precios de Wine-Searcher PRO.
- **Moat:** comunidad histórica de coleccionistas, millones de notas de cata y la inercia de mudar un inventario grande.
- **Qué le falta:** interfaz anticuada, poco para principiantes, nada de compra ni visitas.

### Delectable

- **Qué hace:** escáner de etiqueta + diario + seguir a sumilleres y profesionales.
- **Pricing:** Premium 5,99 $ (críticas de Vinous integradas, transcripción prioritaria, sin anuncios).
- **Moat:** comunidad de profesionales (sumilleres, enólogos).
- **Qué le falta:** solo iPhone, producto poco actualizado, foco en EE. UU.

### InVintory, Sippd, Sommo y las apps de "sumiller con IA"

- **Qué hacen:** perfil de gusto, "match" del 1 al 100 por vino, escanear una estantería o una carta entera y recomendar; InVintory añade bodega 3D y sumiller IA.
- **Pricing:** InVintory Premium 9,99 $/mes o 99,99–124,99 $/año; Elite 300 $/año. Sippd cobra en clubs de vino y ventas flash.
- **Moat:** débil, el algoritmo se copia; dependen de la base de datos que tengan detrás.
- **Qué les falta:** datos propios de precio y de vino español; casi todas en inglés.

### Raisin (nicho: vino natural)

- **Qué hace:** mapa de bares, restaurantes, tiendas y productores de vino natural (más de 8.300 lugares), escáner y eventos.
- **Pricing:** gratis con "propinas" mensuales del usuario (0,99–44,99 €) y **suscripción para locales y productores** que quieren destacar (prueba gratis 14 días).
- **Moat:** curación de una comunidad muy fiel.
- **Lección para ti:** un mapa curado + cobrar a los locales funciona incluso en un nicho.

### Wine Folly (educación)

- **Qué hace:** mapas, infografías, guías de maridaje y lecciones; lanzó su app en septiembre de 2026.
- **Pricing:** Wine Folly+ a 99 $/año.
- **Lección:** el contenido educativo visual es un gancho de captación y de suscripción. Tu mapa de DO y bodegas puede hacer ese papel para España.

### Guía Peñín, Guía Vinos Gourmets, Verema (referentes españoles)

- **Guía Peñín:** la guía de referencia del vino español (36.ª edición, unos 9.500 vinos catados). Libro (unos 30 €) que incluye código de acceso premium a guiapenin.wine. **Le falta:** no dice dónde comprar ni a qué precio, ni ayuda a visitar.
- **Guía Vinos Gourmets:** app de pago (3,99 $) con miles de vinos puntuados por un comité de cata y tiendas especializadas.
- **Verema:** la comunidad hispana de aficionados más antigua (desde 2000): foro, notas de cata con puntuación media y calidad-precio, eventos. **Le falta:** producto web antiguo, sin precios en tiempo real ni app moderna.
- **Lección:** la autoridad experta en España vale mucho; tus 18.626 premios son una versión agregada de esa autoridad.

### Bodeboca y las tiendas online españolas

- **Qué hace:** la tienda online líder en España (de Pernod Ricard desde 2019): ventas privadas, catálogo permanente, club Bodeboca Plus y caja mensual The Box (19,90 €/mes + envío). Contenidos y comunidad.
- **Otras:** Vinissimus, Decántalo (más de 10.000 referencias), Lavinia, Vinatis, Vinopremier, QuieroVinos.
- **Moat:** logística, surtido, base de clientes y relación con bodegas.
- **Qué les falta:** cada una solo enseña su precio. **Para ti son socios, no rivales:** casi todas tienen programa de afiliados (Bodeboca y Decántalo en TradeTracker/Daisycon).

### Enoturismo: Winedering, Winalist, WineTourism.com

- **Qué hacen:** marketplace de catas, visitas y estancias en bodegas con reserva y pago online. Winedering anuncia más de 6.800 experiencias; WineTourism.com más de 4.000 bodegas en 45 países; Winalist unas 2.000 bodegas en Francia, Italia, Portugal y España.
- **Pricing:** comisión a la bodega por reserva completada: Winedering cobra un 20 % estándar, sin cuota. A agencias y afiliados les pagan un 6–8 % por reserva.
- **Moat:** inventario de experiencias con disponibilidad real y reseñas verificadas.
- **Qué les falta:** no conectan la visita con el vino (dónde comprarlo luego, premios, precio). En España solo cubren una parte de las bodegas abiertas al turismo.
- **Mercado:** las Rutas del Vino de España recibieron unos 3 millones de visitantes en 2024, con un impacto directo de unos 112 M€; solo en la DOCa Rioja había 226 bodegas abiertas al turismo en 2025.

### B2B: Winerim, Commerce7, WineDirect

- **Winerim (España):** carta de vinos digital para restaurantes con filtros, maridajes, IA, control de stock y comparativa de precios con restaurantes similares. Cobra SaaS (no publica precio).
- **Commerce7:** plataforma de venta directa para bodegas (tienda, club, TPV, reservas, CRM). Lite 59 $/mes sin comisión, Basic 149 $/mes + 1,5 %, Pro 399 $/mes + 1 %. Solo EE. UU./Canadá en el plan Lite.
- **Lección:** las bodegas pagan por herramientas que les traen clientes y ventas directas; un plan de 30–60 €/mes es un precio que el sector ya conoce.

## Qué añadir a tu app

Ordenado por impacto. P0 = sin esto la propuesta no se sostiene.

### P0 — imprescindible antes de abrir

1. **Más tiendas y más grandes.** Objetivo: que el 60–70 % de los vinos más buscados tenga precio en 3 o más tiendas. Prioriza Bodeboca, Vinissimus, Decántalo, Lavinia, Vinatis, El Corte Inglés, Carrefour, Alcampo, Mercadona (si es viable), Amazon y las tiendas de las propias bodegas que ya tienes. Mejor por feeds de afiliación (CSV/XML de TradeTracker, Awin, Daisycon) que por scraping: es más estable y ya trae el enlace que paga.
2. **Enlaces de afiliación en cada oferta.** Tu tabla tiendas ya tiene campos para ello y ninguno está relleno.
3. **Alertas de precio** («avísame si baja de X €») y «mejor precio hoy» destacado en la ficha. Es la función que paga la gente en Wine-Searcher.
4. **Navegación pública + SEO.** Fichas de vino, bodega, DO y «enoturismo en \<zona>» abiertas e indexables; login solo para guardar. Hoy todo es `noindex` y pide sesión: ni Google ni un amigo al que le pases un enlace pueden ver nada.
5. **Texto en las fichas.** 0 vinos tienen descripción en la tabla de vinos. Genera una ficha breve (tipo, uva, crianza, DO, premios, maridaje) a partir de tus datos.

### P1 — lo que te hace preferible a Vivino en España

6. **Planificador de enoturismo:** mapa + filtros (fecha, idioma, precio, tipo de experiencia) + «reservar» con enlace (después, reserva propia). Es tu activo más diferencial (3.876 experiencias en 588 bodegas) y hoy no se ve en la portada.
7. **Ruta completa:** «visita la bodega → prueba → compra luego el vino al mejor precio». Nadie une las dos cosas.
8. **Escáner que funcione también con código de barras (EAN)** y con la carta de un restaurante: Vivino cobra por el escáner de carta.
9. **Valoraciones y notas rápidas** (1 toque) para empezar a generar datos propios. El cuaderno de cata existe pero tiene 0 usos.
10. **Filtros que en España importan:** DO, uva autóctona, crianza (joven, crianza, reserva, gran reserva), formato (magnum), «premiado con más de 90 puntos por menos de 15 €».
11. **App instalable (PWA) y compartir** fichas por WhatsApp.

### P2 — cuando haya usuarios

12. **Perfil de gusto y recomendaciones / sumiller con IA** sobre tus propios datos (Vivino ya lo tiene en Premium).
13. **Panel para bodegas:** reclamar la ficha, editarla, subir experiencias, ver visitas y clics.
14. **Contenido:** guías de DO y uvas al estilo Wine Folly, «mejores compras del mes» con tus premios + precios.
15. **Social ligero:** listas públicas, seguir a amigos o a sumilleres.

## Qué corregir

1. **Timeouts en fichas de bodega.** La carga de premios de una bodega (Matarromera, Emina, Nabal, Cruz de Alba…) supera el tiempo de espera de la base de datos. Son bodegas con muchos vinos premiados, justo las que más se visitan. Revisa índices en premios (por vino) y en vinos (por bodega), o precalcula un resumen de premios por bodega en una vista materializada.
2. **Timeout del mapa de bodegas.** Igual: precalcula el GeoJSON o pagínalo por zona visible.
3. **ChunkLoadError en /es/yo/listas.** Suele pasar cuando alguien tiene la app abierta durante un despliegue nuevo. Añade recarga automática al fallar la carga de un chunk.
4. **La promesa de la portada no coincide con los datos.** «Compara precios» con 103 vinos comparables genera decepción. O amplías tiendas antes de abrir, o cambias el mensaje a «dónde comprarlo».
5. **Alcance confuso:** el producto dice «vinos de España» pero el 53 % de las bodegas son extranjeras (llegan con los premios). Decide: ocúltalas, o di «vinos que se venden en España».
6. **Historial de precios corto** (desde el 10 de noviembre de 2026). No lo destaques hasta tener 3–6 meses; mientras, sigue guardándolo.
7. **Todo tras login y con `noindex`.** Ver arriba: abre la parte de consulta.
8. **Detalle visual:** el selector de idioma aparece pegado («ENRead in English»).
9. **Riesgo legal a revisar (no soy abogado):** puntuaciones de guías y críticos y extractos de reseñas. El dato de que un vino tiene 92 puntos es difícil de proteger, pero copiar textos o extraer de forma sistemática bases como las de las guías puede chocar con derechos de autor y con el derecho sui generis de bases de datos de la UE. Muestra cifra + medio + enlace, nunca el texto, y consulta a un abogado antes de lanzar. Lo mismo para el scraping de tiendas: con los feeds de afiliación desaparece el problema.

## Tu moat

**Lo que ya tienes y es difícil de copiar:**

- **El grafo de España resuelto.** Has unido bodegas, vinos, añadas, EAN, DO, uvas, premios de 16 certámenes, reseñas, tiendas y enoturismo, con alias de bodegas y procedencia por campo. Lo caro no es scrapear, es reconciliar entidades (que «Bodegas Matarromera» y «Matarromera S.L.» sean la misma). Esa limpieza es tu ventaja técnica.
- **La combinación precio + premio + visita.** Vivino no tiene enoturismo; Winedering no tiene precios; Peñín no tiene tiendas. Tú puedes responder «¿qué Ribera con más de 92 puntos por menos de 20 € puedo comprar hoy y qué bodega de esa DO visito este sábado?».
- **Reconocimiento de etiqueta propio** (embeddings) entrenado con fotos de vino español.

**Lo que aún no es moat (y hay que construir):**

- Los datos públicos se pueden volver a recoger. El foso real llega con lo que solo tú tendrás:
  - **Datos de usuarios españoles** (valoraciones, notas, búsquedas, clics a tienda): permite recomendar y vender datos de demanda.
  - **Relación con bodegas:** cuando una bodega reclama y mantiene su ficha y sus experiencias en tu app, el dato es mejor que el de nadie y les cuesta irse.
  - **Marca local:** ser «el Wine-Searcher español con enoturismo», en español, con criterio local (DO, crianzas, premios españoles).

**Frase de posicionamiento propuesta:** «Todo el vino español en una app: dónde comprarlo más barato, qué premios tiene y qué bodega visitar.»

## Precios y modelo de negocio

**Principio:** el usuario no paga por buscar (Wine-Searcher recibe quejas justo por capar resultados). Cobra primero a quien gana dinero con el usuario (tiendas y bodegas) y después ofrece un Premium para el usuario intenso.

### Referencias del mercado

| Producto | Precio |
| --- | --- |
| Vivino Premium | 4,99 €/mes · 45–47,90 €/año |
| Wine-Searcher PRO | ≈ 9,49–10,99 $/mes · 82,99 €/año |
| CellarTracker | 4,99–44,99 $ según tamaño de bodega |
| Delectable Premium | 5,99 $ |
| InVintory Premium | 9,99 $/mes · 99,99–124,99 $/año |
| Wine Folly+ | 99 $/año |
| Wine Spectator WineRatings+ | 2,99 $/mes |
| Bodeboca The Box | 19,90 €/mes + envío |
| Winedering (a bodegas) | 20 % por reserva completada |
| Commerce7 (a bodegas) | 59–399 $/mes (+0–1,5 %) |

### Modelo propuesto, por fases

**Fase 1 (lanzamiento): gratis para el usuario + afiliación.**

- Comisión por venta de tiendas vía redes de afiliación. Las tasas en vino suelen ser de un dígito (Wine.com paga un 4 % por cliente nuevo); confírmalas con cada tienda.
- Comisión por reserva de enoturismo como afiliado de Winedering, Winalist o WineTourism.com (un 6–8 % en Winedering). Rentabiliza ya tus 2.364 enlaces de reserva.

**Fase 2 (con tráfico): Premium para el usuario.**

- **Gratis:** buscar, fichas, mejor precio, mapa, escáner (p. ej. 10 escaneos al mes), 3 alertas, favoritos.
- **Wine·App Plus: 2,99 €/mes o 24,99 €/año** (por debajo de Vivino a propósito, porque eres nuevo y local). Alertas ilimitadas, historial de precios completo, escáner ilimitado + escáner de carta de restaurante, vinoteca sin límite con valor de la colección y ventanas de consumo, planificador de rutas guardadas, sin anuncios.
- Prueba gratis de 14 días; precio anual destacado; precio de fundador para los primeros usuarios.

**Fase 3 (con bodegas activas): plan para bodegas.**

- **Básico gratis:** reclamar y editar la ficha (así consigues datos buenos).
- **Bodega Pro: 29–49 €/mes** (o unos 290–490 €/año): ficha destacada, experiencias de enoturismo con reservas, enlaces directos a su tienda, estadísticas de visitas y clics, aviso de premios nuevos, contacto con usuarios interesados.
- **Reserva propia de enoturismo:** cuando gestiones tú las reservas, cobra un 10–15 % (por debajo del 20 % de Winedering, para atraer bodegas).

**Fase 4: tiendas y datos.**

- **Listado patrocinado de tiendas por clic** (como Wine-Searcher): las tiendas siguen listando gratis, pero pagan por aparecer primero.
- **Informes de datos** para bodegas, DO y distribuidores: precios por canal, demanda por zona y búsquedas. Solo cuando tengas volumen.

**Lo que no recomiendo ahora:** cobrar al usuario desde el día 1, vender vino tú mismo (logística, licencias, márgenes bajos) o hacer un club de cajas (Bodeboca ya domina ese terreno).

## Fuentes

- Tu app: [wine-app-delta-one.vercel.app](https://wine-app-delta-one.vercel.app/es) y lectura de la base de datos de Supabase (proyecto wine-app), 8-dic-2026.
- Vivino: [App Store](https://apps.apple.com/it/app/vivino/id414461255), [Premium](https://www.vivino.com/pt-BR/premium), [About](https://www.vivino.com/en/about?lang=ur-PK), [Términos de venta](https://www.vivino.com/da/legal/terms-of-sale), [ECDB](https://ecdb.com/resources/sample-data/retailer/vivino), [perfil de empresa](https://siliconvalleyinvestclub.com/ar/companies/vivino/)
- Wine-Searcher: [App Store](https://apps.apple.com/nz/app/wine-searcher/id599836194), [CellarTracker sobre PRO](https://support.cellartracker.com/article/77-integration-with-wine-searcher), [Circle of Wine Writers](https://www.circleofwinewriters.org/?p=50956), [Wine Berserkers](https://www.wineberserkers.com/t/flaviar-acquires-wine-searcher/307809?page=3)
- CellarTracker: [soporte](https://support.cellartracker.com/article/25-voluntary-payment), [precios App Store](https://apppricinglab.com/iap/apple/6446102275)
- Delectable: [App Store](https://apps.apple.com/US/app/id512106648)
- InVintory: [App Store](https://apps.apple.com/py/app/invintory-wine-rating-tracker/id1434754695) · Sippd: [Wine Industry Advisor](https://wineindustryadvisor.com/?p=49649)
- Raisin: [App Store](https://apps.apple.com/app/id1096504117), [web](https://www.raisin.digital/en/natural-wine-app/)
- Wine Folly: [suscripción](https://winefolly.com/subscribe/), [lanzamiento de la app](https://wineindustryadvisor.com/2026/09/03/wine-folly-launches-its-first-mobile-app-putting-32-interactive-wine-maps-in-your-pocket/)
- Guía Peñín: [Casa del Libro](https://latam.casadellibro.com/libro-guia-penin-vinos-de-espana-2026/9788412752069/17551904) · Guía Vinos Gourmets: [App Store](https://apps.apple.com/us/app/id6738064841) · Verema: [Vinetur](https://www.vinetur.com/es/pdf/111773/cmb-verema-experience.pdf)
- Bodeboca: [nota de prensa The Box](https://www.bodeboca.fr/sites/default/files/press-pdf/np-bodeboca_lanza_su_nueva_box_para_aprender_de_vino.pdf), [caso TradeTracker](https://tradetracker.com/wp-content/uploads/2025/03/TTES_casestudy_Bodeboca.pdf) · Drinks&Co/Uvinum: [Marketing4eCommerce](https://marketing4ecommerce.net/uvinum-opiniones-analisis-valoracion/)
- Enoturismo: [Winedering bodegas](https://www.winedering.com/es/partners/suppliers), [Winedering agencias](https://www.winedering.com/es/partners/travel-agencies), [WineTourism.com](https://www.winetourism.com/es/sobre-nosotros/), [Winalist](https://uptec.up.pt/en/community/companies/winalist), [ACEVIN 2024](https://www.vinetur.com/2025100291824/el-enoturismo-en-espana-crece-en-2024-y-supera-los-tres-millones-de-visitantes.html), [Rioja 2025](https://www.vinetur.com/20260512100573/rioja-wine-tourism-tops-116-million-visits.html)
- B2B: [Winerim](https://www.moncloa.com/2022/12/28/winerim-el-sommelier-digital-que-ha-revolucionado-el-sector-de-la-hosteleria-1776327/), [Commerce7](https://salessite-v3.commerce7.com/pricing/)
- Afiliación: [Wine.com](https://www.creator-hero.com/es/blog/wine-com-affiliate-program-in-depth-review-pros-and-cons)
