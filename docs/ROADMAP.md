# wine-app — Roadmap y checklist

> Plan por fases derivado de [SCOPE.md](./SCOPE.md). Marca cada casilla al completarla.
> Cada fase termina en algo usable; no se empieza la siguiente sin cerrar los criterios de salida.
> Desde el 2026-12-08 la prioridad la marca [ESTRATEGIA.md](./ESTRATEGIA.md) (análisis competitivo): la fase en curso es la **Fase 3b**.

---

## Fase 0 — Fundaciones

Objetivo: proyecto listo para construir encima, sin funcionalidad de producto todavía.

- [x] Resolver las preguntas abiertas de SCOPE.md (§12)
- [x] Revisar `robots.txt` y términos de uso del C.R. D.O. Ribera del Duero y de Vinoselección
- [x] Hacer público el repositorio y comprobar que no hay secretos en el historial (público desde el 2026-11-26, #51: Actions gratis y sin límite de minutos; los emails personales siguen en el historial, no en el código)
- [x] Crear app Next.js (App Router, TypeScript) y desplegarla en Vercel
- [x] Configurar Supabase: extensiones `pg_trgm`, `unaccent`, `postgis`
- [x] Flujo de migraciones con Supabase CLI y tipos TypeScript generados
- [x] Migración inicial del esquema de catálogo (§6.1) con índices
- [x] Políticas RLS base: catálogo de solo lectura, escritura solo para admin
- [x] i18n con rutas `/es` y `/en`
- [x] Sistema de diseño base: tipografía, colores, claro/oscuro, componentes
- [x] PWA: manifest, iconos
- [x] CI en GitHub: lint, typecheck, tests en cada PR
- [x] Páginas legales (privacidad, cookies, aviso legal) y puerta +18

**Criterio de salida:** la app desplegada muestra una página con la puerta +18 en ambos idiomas y el esquema existe en Supabase.

## Fase 1 — MVP privado: catálogo, búsqueda y espacio personal (P0)

Objetivo: el grupo de invitados puede buscar vinos y bodegas reales y guardar favoritos y notas.

### Auth y usuarios
- [x] Registro email + contraseña con verificación, login, logout, recuperar contraseña
- [ ] SMTP propio configurado en Supabase Auth (aplazado: sin él, los emails usan las plantillas por defecto de Supabase)
- [x] Registro solo por invitación (tabla `invitaciones` + gestión en admin)
- [x] Perfil y ajustes: idioma, tema, preferencias de email
- [x] Preferencias de vino (tipos, uvas, D.O., rango de precio)
- [x] Tablas de usuario (§6.5) con RLS y tests de aislamiento entre usuarios

### Catálogo y búsqueda
- [x] Ficha de bodega: datos, contacto, imágenes, lista de sus vinos
- [x] Ficha de vino: datos, bodega, selector de añadas, otros vinos de la bodega
- [x] Buscador global con autocompletado, tolerante a tildes y erratas
- [x] Filtros: tipo, crianza, D.O., uva, añada, bodega · ordenación · paginación
- [x] Imágenes enlazadas con *placeholder* si fallan
- [x] Atribución de fuente y fecha de actualización en cada ficha

### Espacio personal
- [x] Favoritos de vinos y bodegas
- [x] Notas privadas en vinos, añadas y bodegas
- [x] Página `/yo` con favoritos y notas

### Datos
- [x] Infra de scrapers en GitHub Actions: estructura extraer → normalizar → emparejar → guardar
- [x] Utilidades comunes: rate limiting, robots.txt, User-Agent, reintentos, registro de ejecución
- [x] Scraper 1: Consejo Regulador D.O. Ribera del Duero (bodegas)
- [x] Scraper 2: Vinoselección (vinos, añadas, imagen)
- [x] Normalización y emparejamiento básico con tests
- [x] Consolidación entre fuentes: prioridad por campo, procedencia, supresiones, fusión en admin y resúmenes propios (es/en) con enlace
- [x] Scraper 3: C.R. DOCa Rioja (bodegas, vinos, experiencias)
- [x] Scraper 4: webs oficiales de bodegas (historia, vinos, enoturismo), con puerta legal por sitio
- [x] Scraper 5: Ruta del Vino Ribera del Duero (inactiva hasta tener permiso escrito)
- [x] Scraper 6: Vinopremier (EAN) — cron reactivado el 2026-11-12 tras el bloqueo de IP del 08-11 (10–14 s, tope 450)
- [x] Scrapers 7–12: consejos de Toro, Cigales, Bierzo, Priorat, Rueda y Navarra
- [x] Carga de semillas: D.O. y variedades de uva españolas
- [x] Comprobador de enlaces semanal con ocultación tras 2 fallos consecutivos

### Admin
- [x] Rol admin y protección de `/admin`
- [x] CRUD de bodegas, vinos, añadas, D.O., uvas
- [x] Vista de ejecuciones de scrapers (`/admin/ejecuciones`)
- [x] Vista de enlaces rotos con acciones (`/admin/enlaces`)

**Criterio de salida:** D.O. Ribera del Duero cubierta (~300 bodegas, ~2.000 vinos); los invitados usan la app en móvil sin errores graves.

> Estado (2026-11-12): 864 bodegas, 3.948 vinos / 4.453 añadas, 2.173 servicios de enoturismo y 3.589 imágenes enlazadas. Comparador: 2.033 ofertas de 199 tiendas (Vinoselección, Vinatis y tiendas online de bodegas) sobre 1.783 vinos. Fuentes: 7 consejos reguladores, Vinoselección, Vinopremier, Vinatis, Vinorea (en revisión: listados vacíos desde Actions) y webs oficiales (crawler genérico + adaptadores por bodega en curso). Ruta del Vino inactiva hasta tener permiso escrito.
>
> App privada para el usuario y amigos, **preparada para abrir** (decisión del 2026-12-08). Antes de una fase pública: avisar a los consejos reguladores y a Vinoselección, permiso escrito de la Ruta del Vino (info@riberate.com) y activar la protección de contraseñas filtradas.

## Fase 2 — Precios, premios y enoturismo (P1)

- [x] Tablas de tiendas, ofertas e historial de precios (§6.2)
- [x] Bloque "Dónde comprar" en la ficha de vino (75 cl por defecto + selector de formato)
- [x] Gráfica de historial de precios y mínimo histórico
- [x] Más tiendas (objetivo: 3–5) y emparejamiento por EAN — Vinoselección, Vinopremier, Vinatis, Vinorea + ~200 tiendas de bodega; descartadas por bloqueo o términos: ver SOURCES
- [x] Cola de duplicados/emparejamiento en admin (`/admin/revision`)
- [x] Premios y puntuaciones: tablas (§6.3), Concours Mondial, Decanter, Wine Spectator Top 100, Premios Zarcillo y puntos de guías citados por Vinatis y Vinopremier
- [x] Reseñas externas (Wine Anorak; solo hechos y enlace, sin la nota de cata)
- [x] Servicios de enoturismo en la ficha de bodega
- [x] Scraper de webs de bodegas (enoturismo; fotos pendientes)
- [x] Geocodificación de bodegas (OpenStreetMap: Nominatim + Overpass, mensual; precisión marcada)
- [x] Mapa de bodegas (MapLibre + OSM) con clustering (`/mapa`)
- [x] "Cerca de mí" y ubicación de referencia guardada del usuario (`/mapa` y Ajustes)
- [x] Filtros de precio, tienda, puntuación, premios y servicios (tienda, puntuación mínima en guías y medallas en vinos; servicios de enoturismo en bodegas)
- [x] Páginas de D.O. y de variedad de uva (`/denominaciones`, `/denominacion/[slug]`, `/uvas`, `/uva/[slug]`)

**Criterio de salida:** cada vino con oferta muestra precios de varias tiendas e historial; las bodegas tienen ubicación en el mapa y sus servicios.

## Fase 3 — Espacio personal completo y comunidad (P1)

- [x] Rating 1–5 y media comunitaria
- [x] Listas personalizadas (crear, ordenar, renombrar, borrar)
- [x] Compartir lista por enlace revocable (`/lista/[token]`)
- [x] Diario de catas con foto (Supabase Storage, privada, comprimida)
- [x] Mi cava: inventario (`/yo/cava`): cantidad, formato, compra, tienda, ubicación, ventana de consumo, «Abrir una»; vinos del catálogo o fuera de él. Desde una cata se descuenta una botella con «Descontar una botella»
- [x] Recomendaciones por reglas en `/yo`
- [x] Sugerir corrección y proponer vino/bodega nuevo
- [x] Moderación de sugerencias en admin; el usuario ve su estado
- [x] RGPD: exportar mis datos y borrar mi cuenta (Ajustes → Tus datos)

**Criterio de salida:** un usuario puede usar la app como su diario y cava de vinos de forma habitual.

### Feedback de uso (2026-11-16)

- [x] Botón Atrás en la cabecera (la PWA instalada no tiene barra del navegador)
- [x] La portada pedía «Iniciar sesión» aunque ya hubiera sesión (es el `start_url` de la PWA); la cabecera mostraba «Entrar» mientras leía la sesión
- [x] Lentitud: búsquedas con índices trigram (#41, #44), esqueletos al navegar a fichas, funciones en cdg1 junto a Supabase
- [x] Lentitud restante medida el 2026-12-08: Vercel 0,9–1,1 s en frío y 0,13–0,25 s en caliente; búsqueda rápida con 2 letras de ~750 a ~50 ms (#136). Queda medir en un móvil real con sesión
- [x] Bodegas que no aparecen por su marca (hecho con `bodega_nombres`, que busca por otros nombres y marcas): el catálogo usa la razón social del consejo (p. ej. «Velvety Wines» = Dominio Lubiano, ya renombrada). Renombrar en `/admin` (desde #47 el nombre del admin ya no lo pisan los scrapers) y valorar nombres alternativos en el buscador
- [ ] Cobertura de D.O.: hoy 29 con scraper (Toro con la web cerrada por contraseña desde el 2026-11-23) (Ribera, Rioja, Priorat, Rueda, Bierzo, Toro, Navarra, Cigales, Penedès, Jerez, Ribeiro, Cava, La Mancha, Jumilla, Somontano, Empordà, Ribera del Guadiana, Calatayud, Alicante, Costers del Segre, Monterrei, Bullas, Arlanza, León, Yecla, Binissalem, Cariñena, Montsant, Montilla-Moriles); faltan Rías Baixas (403 a nuestro UA), Valdepeñas y Utiel-Requena (sin directorio útil)…

## Fase 3b — Competitividad (análisis del 2026-12-08)

Objetivo: que la promesa «dónde comprarlo más barato, qué premios tiene y qué bodega visitar» se cumpla de verdad, sin dejar de ser privada. Detalle y orden en [ESTRATEGIA.md §5](./ESTRATEGIA.md#5-qué-haremos) y [TAREAS.md](./TAREAS.md).

### P0
- [ ] Liquidez de precios: más tiendas grandes y supermercados por scraping respetuoso (objetivo: 60–70 % de los vinos más buscados con ≥ 3 tiendas; hoy 19 vinos)
- [ ] «Mejor precio hoy» destacado en la ficha
- [ ] Alertas de precio por email y en la app (necesita el SMTP propio gratuito)
- [ ] Errores registrados: timeouts de premios en fichas de bodega, timeout del mapa, `ChunkLoadError`, selector de idioma pegado
- [ ] Descripción de las fichas con plantillas a partir de nuestros datos
- [ ] Portada: «dónde comprarlo» hasta que haya liquidez de precios
- [ ] Analítica de clics (tiendas, webs de bodega, reservas) y visitas a fichas, con panel general y por bodega

### P1
- [ ] Planificador de enoturismo y ruta visita → compra; enoturismo en la portada
- [ ] Escáner por código de barras (EAN)
- [ ] Valorar y anotar en un toque
- [ ] Filtros calidad-precio («> 90 puntos por < 15 €») y formato
- [ ] Compartir fichas (WhatsApp)
- [ ] Portugal y Francia: bodegas, enoturismo y tiendas
- [ ] SEO y fichas sin login preparados tras un interruptor apagado

**Criterio de salida:** los vinos más buscados tienen precio en 3 o más tiendas, las alertas avisan de bajadas reales y el enoturismo se planifica desde la app.

## Fase 4 — Apertura pública

> Sin fecha: se abre cuando se decida. Al abrir, pagar la infraestructura que exija el uso comercial (Vercel Pro) solo si hay ingresos, consultar a un abogado sobre premios y reseñas, y, como uno de los últimos pasos, activar la afiliación con tiendas (ver Fase 5 y [ESTRATEGIA.md E11](./ESTRATEGIA.md)).


- [ ] Decidir el nombre y la marca de la app
- [ ] Quitar el registro por invitación (o abrir lista de espera)
- [ ] Catálogo navegable sin login
- [ ] SEO: metadatos, datos estructurados schema.org, sitemap, slugs estables
- [x] Auditoría de rendimiento (Core Web Vitals) y accesibilidad (WCAG AA), 2026-12-08: login en móvil lento (Slow 4G, CPU ×4) LCP 1,86 s y CLS 0; Lighthouse accesibilidad y buenas prácticas 100. Todos los pares de color del tema claro y oscuro pasan AA. jsx-a11y estricto: solo falsos positivos (combobox ARIA, `autoFocus` deliberado). Arreglado el único fallo: los días de fuera del mes del calendario de catas (contraste 2,7:1 por la opacidad). Las páginas con sesión se revisaron por código, no en el navegador
- [x] Rate limiting en login, registro y sugerencias; protección anti-bots en registro (2026-12-08): límite propio por IP y por email (huellas sha-256, se borran al día) delante de Supabase Auth, que solo ve la IP de Vercel; sugerencias con tope de 30 pendientes; el registro exige invitación, que ya hace de anti-bots
- [x] Alertas de scrapers: el workflow diario «Salud de las fuentes» mantiene una issue con las fuentes en error, colgadas, sin ejecutarse según su frecuencia o parciales dos veces seguidas, y la cierra cuando se arreglan. Monitorización de errores de la web (2026-12-08): los errores de servidor (`instrumentation.ts`) y de las pantallas de error del navegador se guardan agrupados en `errores_web` (sin datos personales), se revisan en `/admin/errores` y los de las últimas 24 h salen en esa misma issue diaria
- [x] Revisión de límites del plan Free (2026-12-08): BD 237 MB de 500 (el 70 % en `registros_fuente`, `imagenes_embeddings`, `valores_fuente` y `procedencia_campos`; solo crece al añadir fuentes, las cargas periódicas actualizan filas), Storage 0 de 1 GB (fotos de Mi cava y catas, reducidas en el navegador), 3 usuarios de 50.000 MAU; los scrapers semanales evitan la pausa por inactividad. **Sin upgrade**: revisar si la BD pasa de 400 MB
- [x] Revisión legal final (privacidad, cookies, alcohol, uso de datos de terceros): textos al día con fotos, ubicación, escáner, valoraciones, listas compartidas y almacenamiento local (2026-12-08). Falta que el titular rellene sus datos (los `[TODO]` de nombre, NIF, domicilio y contacto).

**Criterio de salida:** web pública estable, indexada y dentro de los límites de coste.

## Fase 5 — Futuro (P2, sin compromiso)

- [ ] Búsqueda en lenguaje natural y recomendaciones con IA (embeddings)
- [x] ~~Alertas de precio por email~~ → pasan a la Fase 3b (2026-12-08)
- [ ] Traducción del contenido al inglés
- [ ] **Afiliación con tiendas (de los últimos pasos, con la app ya pública)**: alta del titular en redes de afiliación (Awin, TradeTracker, Daisycon, Amazon), ruta de salida que cuenta el clic y monta el enlace con `tiendas.afiliacion_plantilla`, carga de feeds de producto, aviso legal de enlaces de afiliado; las ofertas siguen ordenadas por precio
- [ ] Escáner de la carta de un restaurante con OCR local
- [ ] Panel para bodegas: reclamar y editar ficha, experiencias, sus estadísticas
- [ ] Contenido: guías de D.O. y uvas, «mejores compras del mes»
- [ ] Social ligero: listas públicas, seguir a amigos
- [ ] Negocio, solo con la app abierta y tráfico: plan para bodegas, patrocinio de tiendas, informes de datos (ver [ESTRATEGIA.md](./ESTRATEGIA.md))
- [x] Modo offline del espacio personal (2026-12-08): service worker propio (`public/sw.js`): páginas visitadas y, con sesión, Mi espacio, Mi cava, catas y listas se ven sin red; si no hay copia, `/offline.html`. Aviso «Sin conexión» y la copia se borra al cerrar sesión. Para guardar cambios hace falta red
- [x] Escaneo de etiqueta con la cámara para encontrar un vino (`/identificar`: PaddleOCR y parecido de imagen)
- [ ] App nativa
