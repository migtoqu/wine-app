# wine-app — Estrategia, moat y qué haremos y no haremos

> Decidido el 2026-12-08 a partir del [análisis competitivo](./research/analisis-competitivo-2026-12-08.md).
> Este documento manda sobre el análisis cuando no coinciden. El detalle de producto sigue en [SCOPE.md](./SCOPE.md), el plan por fases en [ROADMAP.md](./ROADMAP.md) y lo siguiente que hay que hacer en [TAREAS.md](./TAREAS.md).

---

## 1. En una frase

**Todo el vino que puedes comprar y visitar en España (y alrededores) en una app: dónde comprarlo más barato, qué premios tiene y qué bodega visitar.**

La frase de posicionamiento se adopta. El **nombre** de la app sigue sin decidir («Wine·App» es solo el nombre de trabajo del análisis).

## 2. Decisiones del 2026-12-08

| # | Tema | Decisión |
| --- | --- | --- |
| E1 | Objetivo | **Privada, pero preparada para abrir.** Sigue siendo una app para el titular y sus amigos, pero se construye ya lo que pide el análisis para poder abrir cuando se decida, sin rehacer nada. |
| E2 | Acceso | **Todo tras login y `noindex`** mientras sea privada. El SEO (metadatos, schema.org, sitemap, fichas sin login) se prepara detrás de un interruptor **apagado**. |
| E3 | Costes | **Gratis hasta que haya ingresos.** Se siguen usando solo planes gratuitos y nada de APIs de pago. Pagar infraestructura (Vercel Pro, que exige el uso comercial; Supabase Pro; dominio) solo cuando algo genere dinero. |
| E4 | Alcance geográfico | **España y vecinos.** España es el núcleo. Se amplía activamente a **Portugal y Francia** (bodegas, enoturismo, tiendas) por cercanía. Del resto del mundo, solo lo que llegue por premios o por tiendas que venden en España. Cuantos más datos (bodegas, vinos, enoturismo, tiendas), mejor. Las bodegas extranjeras que ya hay **se quedan y se muestran**. |
| E5 | Tiendas | **Scraping primero**, respetuoso como hasta ahora (robots.txt, términos, sin eludir bloqueos). Los feeds de afiliación (Awin, TradeTracker, Daisycon) piden web pública y un titular: se dejan para cuando se abra (ver E11). |
| E6 | Alertas de precio | **Sí, por email** («avísame si baja de X €»), con un SMTP gratuito, y aviso dentro de la app. Dejan de estar fuera de alcance. |
| E7 | Enoturismo | **Planificador + enlace**: mapa y filtros (fecha, idioma, precio, tipo), ruta «visita → prueba → compra al mejor precio», y la reserva se hace en la web de la bodega. Sin reservas propias. |
| E8 | Escáner | **Código de barras (EAN) ya** (P1, en el navegador, gratis). Escanear la **carta de un restaurante** con OCR local, más adelante (P2). |
| E9 | Analítica | **Contar clics** (a tiendas, a webs de bodega, a reservas de enoturismo) y visitas a fichas, sin datos personales, con panel en el admin general y por bodega. Sirve para contactar a las bodegas con sus números y ofrecerles patrocinio o recomendaciones. Se empieza a recoger **ya**, porque el valor está en el histórico. |
| E10 | Negocio (futuro) | Se apuntan en el roadmap, sin construir ahora: **plan para bodegas** (reclamar ficha gratis; plan de pago con estadísticas y destacados), **patrocinio de tiendas** (pagar por aparecer primero) e **informes de datos**. No se apunta: Premium para el usuario. |
| E11 | Afiliación (largo plazo) | **Sí, pero de los últimos pasos y solo con la app ya pública** (decidido el 2026-12-08). Enlaces de afiliado en las ofertas (los clics pasan por una ruta nuestra que cuenta el clic y monta el enlace con `tiendas.afiliacion_plantilla`) y feeds de producto de las redes (Awin, TradeTracker, Daisycon, Amazon) para sumar tiendas y precios. Requisitos previos: web pública, titular con NIF, Vercel Pro y aviso legal de enlaces de afiliado. El orden de las ofertas lo sigue marcando el precio, nunca la comisión. |

## 3. El hueco

Nadie reúne en un sitio, y en español, **dónde comprar un vino y a qué precio + qué premios tiene + qué bodega visitar y cómo reservar**:

| Actor | Tiene | Le falta |
| --- | --- | --- |
| Vivino | Escáner, comunidad, marketplace | Precio «medio», no dónde está más barato hoy; nada de enoturismo; mala cobertura de bodegas pequeñas españolas |
| Wine-Searcher | Comparador de precios | En inglés, de pago, nada de enoturismo ni descubrimiento |
| Guía Peñín, Verema | Autoridad experta | No dicen dónde comprar ni ayudan a visitar |
| Bodeboca, Decántalo, Vinissimus… | Venta | Cada una solo enseña su precio (son socios, no rivales) |
| Winedering, Winalist | Reserva de visitas | No conectan la visita con el vino (precio, premios, dónde comprarlo) |

El último comparador español grande (Uvinum / Drinks&Co) cerró en 2023.

## 4. El moat

### Lo que ya tenemos y es difícil de copiar

1. **El grafo resuelto.** Bodegas, vinos, añadas, EAN, D.O., uvas, premios de 16 certámenes, reseñas, tiendas y enoturismo unidos, con nombres alternativos de bodega y **procedencia por campo**. Lo caro no es scrapear, es **reconciliar entidades** (que «Bodegas Matarromera» y «Matarromera S.L.» sean la misma). Esa limpieza es la ventaja técnica: hay que cuidarla en cada fuente nueva (emparejamiento, cola de revisión, fusiones).
2. **La combinación precio + premio + visita.** Poder responder «¿qué Ribera con más de 92 puntos por menos de 20 € puedo comprar hoy y qué bodega de esa D.O. visito este sábado?». Ningún competidor tiene las tres piezas.
3. **Reconocimiento de etiqueta propio** (PaddleOCR + embeddings SigLIP) con fotos de vino español, gratis y sin APIs de pago.

### Lo que aún no es moat y hay que construir

Los datos públicos se pueden volver a recoger. El foso de verdad llega con lo que solo nosotros tendremos:

- **Datos de uso propios**: valoraciones, notas, búsquedas y **clics a tiendas, webs y reservas** (E9). Permiten recomendar y, más adelante, ofrecer estadísticas a bodegas y tiendas.
- **Relación con bodegas**: cuando una bodega reclama y mantiene su ficha y sus experiencias, su dato es el mejor y le cuesta irse.
- **Marca local**: «el comparador español con enoturismo», en español, con criterio local (D.O., crianzas, premios españoles).

**Regla práctica:** cada tarea nueva debería reforzar al menos una de estas piezas (más liquidez de precios, más premios o enoturismo enlazados, mejor resolución de entidades, o más datos de uso propios).

## 5. Qué haremos

En orden. El detalle y el estado de cada tarea están en [TAREAS.md](./TAREAS.md).

### P0 — Que la promesa se cumpla

1. **Liquidez de precios.** Hoy solo 96 vinos tienen precio en 2 o más tiendas (18 en 3 o más) y el 77 % no tiene ninguno (medido en `/admin/liquidez`). Objetivo: que el **60–70 % de los vinos más buscados tenga precio en 3 o más tiendas**. Ampliar por scraping (E5) a las tiendas grandes y supermercados que lo permitan.
2. **«Mejor precio hoy»** destacado en la ficha y **alertas de precio por email** (E6).
3. **Arreglar los errores registrados**: timeouts de premios en fichas de bodegas con muchos vinos (Matarromera, Emina, Nabal, Cruz de Alba), timeout del mapa, `ChunkLoadError` en `/yo/listas` y el selector de idioma pegado («ENRead in English»).
4. **Texto en las fichas** generado a partir de nuestros datos (tipo, uva, crianza, D.O., premios, maridaje), con plantillas propias y sin LLM de pago.
5. **Mensaje honesto en la portada**: «dónde comprarlo» en lugar de «compara precios» hasta que haya liquidez.
6. **Analítica de clics** (E9) desde ya.

### P1 — Lo que nos hace preferibles a Vivino

7. **Planificador de enoturismo** y **ruta visita → compra** (E7); el enoturismo, visible en la portada.
8. **Escáner por código de barras (EAN)** (E8).
9. **Valorar y anotar en un toque** para generar datos propios.
10. **Filtros que importan en España**: D.O., uva autóctona, crianza, formato (magnum), «premiado con más de 90 puntos por menos de 15 €».
11. **Compartir** fichas (WhatsApp) con los amigos que tienen cuenta.
12. **Ampliar a Portugal y Francia** (E4): bodegas, enoturismo y tiendas.
13. **SEO preparado tras interruptor apagado** (E2).

### P2 — Después

14. Escáner de **carta de restaurante** con OCR local.
15. **Perfil de gusto y recomendaciones** sobre nuestros datos (con modelos locales o embeddings propios, nunca APIs de pago).
16. **Panel para bodegas**: reclamar la ficha, editarla, subir experiencias, ver sus visitas y clics.
17. **Contenido**: guías de D.O. y uvas, «mejores compras del mes» con premios + precios.
18. **Social ligero**: listas públicas, seguir a amigos.

### Fases de negocio (solo cuando se abra y haya tráfico)

- **Plan para bodegas**: básico gratis (reclamar y editar la ficha); plan de pago (referencia del análisis: 29–49 €/mes) con ficha destacada, estadísticas de visitas y clics, aviso de premios nuevos.
- **Patrocinio de tiendas**: listan gratis, pagan por aparecer primero.
- **Informes de datos** para bodegas, D.O. y distribuidores (precios por canal, demanda por zona).
- **Afiliación con tiendas** (E11), de los últimos pasos: enlaces de afiliado en las ofertas y feeds de producto de las redes. Se activa tienda a tienda desde `/admin/tiendas`, sin cambiar el orden por precio.

## 6. Qué no haremos

- **Cobrar al usuario desde el día 1** (ni capar resultados de búsqueda, que es justo de lo que se quejan en Wine-Searcher).
- **Vender vino nosotros** (logística, licencias, márgenes bajos).
- **Un club de cajas** al estilo Bodeboca The Box.
- **Reservas propias de enoturismo** por ahora: se enlaza a la web de la bodega.
- **APIs o servicios de pago** mientras no haya ingresos (E3): nada de LLMs de pago ni feeds de datos de pago.
- **Eludir bloqueos**: si una tienda o fuente bloquea o sus términos lo prohíben, no se scrapea.
- **Copiar textos de guías y críticos**: se muestra cifra + medio + enlace, nunca la nota de cata. Antes de abrir al público, consultar a un abogado (derechos de autor y derecho *sui generis* de bases de datos de la UE).
- **Premium para el usuario** (ver E10).
- **Afiliación mientras la app sea privada**: solo al final, con la app ya pública (E11).
- **Ordenar ofertas por comisión**: siempre por precio; lo patrocinado, marcado como tal.
- **Destacar el historial de precios** hasta tener 3–6 meses de datos (empezó el 2026-11-10); se sigue guardando.

## 7. Métricas para saber si vamos bien

| Métrica | 2026-12-08 | Objetivo |
| --- | --- | --- |
| Vinos con precio en ≥ 3 tiendas | 19 | 60–70 % de los más buscados |
| Vinos con precio en ≥ 2 tiendas | 96 (18 en ≥ 3) | — |
| Vinos sin ningún precio | 77 % | < 40 % |
| Tiendas | 461 (bodegas y especializadas) | + grandes superficies y supermercados |
| Experiencias de enoturismo | 3.876 en 588 bodegas | + Portugal y Francia |
| Premios | 18.626 en 9.467 vinos | seguir creciendo |
| Clics registrados a tiendas / bodegas / reservas | 0 (no se miden) | medirlos |
| Notas, listas, valoraciones de usuarios | 0 | uso real entre amigos |
