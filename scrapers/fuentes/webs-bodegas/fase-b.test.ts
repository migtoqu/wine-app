import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ClienteHttp } from "../../lib/http.ts";
import { Log } from "../../lib/log.ts";
import { LimitadorPorHost } from "../../lib/rate-limit.ts";
import { decidirDenominacion, denominacionesDeSemillas, detectarDenominacion, ResolutorDenominaciones } from "./denominacion.ts";
import { descripcionServicio, extraerDetalle } from "./enoturismo.ts";
import { candidataPorEmail } from "./entrada.ts";
import { camposVino_, entradasOferta, sinNulos } from "./guardar.ts";
import { esNombreDeVino as esVino, extraerVariedades, nombreVino } from "./extraer.ts";
import { idiomaDeTexto, limpiarTitulo } from "./html.ts";
import { esNombreDeVino, extraerServicio } from "./extraer.ts";
import { cargar } from "./html.ts";
import { candidatasDePagina, elegirImagenBodega, esFoto, hostPermitido, imagenBotella, normalizarUrlImagen } from "./imagen.ts";
import { formatoMl, ofertaDeJsonLd, ofertaDeWoo, unidades } from "./ofertas.ts";
import { dominioBase, RastreadorSitio, verificarNombre, type EntradaSitio, type PaginaPrevia } from "./sitio.ts";

const fx = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");
const resolutor = new ResolutorDenominaciones(denominacionesDeSemillas());
const ribera = resolutor.porSlugDe("ribera-del-duero")!;
const rioja = resolutor.porSlugDe("rioja")!;

describe("denominación por vino", () => {
  it("las semillas traen las 106 DOP y las 43 IGP", () => {
    const todas = denominacionesDeSemillas();
    expect(todas.filter((d) => d.tipo === "igp")).toHaveLength(43);
    expect(todas.filter((d) => d.tipo !== "igp")).toHaveLength(106);
  });

  it.each([
    ["Emina Verdejo", "Vino blanco D.O. Rueda elaborado con verdejo.", [], "https://emina.es/vinos/emina-verdejo/", "rueda", "ficha"],
    ["Dehesa La Granja", "Vino de la Tierra de Castilla y León. 100% Tempranillo", [], "https://x.es/v/dehesa/", "castilla-y-leon", "ficha"],
    ["Viña Ardanza", "D.O.Ca. Rioja · Reserva", [], "https://x.es/v/ardanza/", "rioja", "ficha"],
    ["Pintia", "", ["Vinos de Toro"], "https://x.es/x/pintia/", "toro", "categoria"],
    ["Doble R Crianza", "", [], "https://www.bodegadobler.com/vino/doble-r-crianza-ribera-del-duero/", "ribera-del-duero", "ruta"],
    ["Blanco", "", [], "https://x.es/vinos-rueda/x-blanco/", "rueda", "ruta"],
  ])("%s → %s", (titulo, texto, categorias, url, slug, origen) => {
    const d = detectarDenominacion({ titulo, texto, categorias, url }, resolutor);
    expect(d?.denominacion?.slug).toBe(slug);
    expect(d?.origen).toBe(origen);
  });

  it("uvas del Penedès y de Jerez: Xarel·lo, Malvasía de Sitges, Garnatxa, Palomino Fino", () => {
    expect(extraerVariedades("XAREL·LO 100%")).toEqual([{ nombre: "Xarello", porcentaje: 100 }]);
    // «Cariñena» como D.O. o lugar no es la uva; como uva, sí.
    expect(extraerVariedades("Viñedos en la DOP Cariñena. Variedad: Viura").map((v) => v.nombre)).toEqual(["Macabeo"]);
    expect(extraerVariedades("Campo de Cariñena, Cariñena (Zaragoza). Garnacha").map((v) => v.nombre)).toEqual(["Garnacha Tinta"]);
    expect(extraerVariedades("Vino rosado con Denominación de Origen Protegida de Cariñena. Garnacha").map((v) => v.nombre)).toEqual(["Garnacha Tinta"]);
    expect(extraerVariedades("Vino tinto de Cariñena variedad Syrah").map((v) => v.nombre)).toEqual(["Syrah"]);
    expect(extraerVariedades("100% Cariñena de viñas viejas").map((v) => v.nombre)).toEqual(["Mazuela"]);
    expect(extraerVariedades("Malvasía de Sitges 100%").map((v) => v.nombre)).toEqual(["Malvasía Aromática"]);
    expect(extraerVariedades("Garnatxa negra 60%, Samsó 40%").map((v) => v.nombre)).toEqual(["Garnacha Tinta", "Mazuela"]);
    expect(extraerVariedades("uvas Palomino Fino de albariza").map((v) => v.nombre)).toEqual(["Palomino Fino"]);
  });

  it("D.O. con tilde abierta: «DO PENEDÈS», «D.O. Empordà», «DO Conca de Barberà» no se cortan en la vocal", () => {
    const d = (texto: string) => detectarDenominacion({ titulo: "De Llevant", texto, url: "https://x.es/x" }, resolutor)?.denominacion?.slug;
    expect(d("DE LLEVANT\nDO PENEDÈS\nOrgánico · 2025")).toBe("penedes");
    expect(d("Vino blanco D.O. Empordà, criado sobre lías")).toBe("emporda");
    expect(d("Tinto DO Conca de Barberà")).toBe("conca-de-barbera");
  });

  it("«Denominación de Origen: DOCa Rioja» (sin cruzar de línea), «I.G.P.: Vino de la Tierra de Castilla» y «Vino de España»", () => {
    expect(detectarDenominacion({ titulo: "Amador Diez", texto: "Denominación de Origen: Gran Vino DO Rueda", url: "https://x.es/x" }, resolutor)?.denominacion?.slug).toBe("rueda");
    expect(detectarDenominacion({ titulo: "Otoñal Crianza", texto: "Denominación de Origen: DOCa Rioja\nTipo: Tinto", url: "https://x.es/x" }, resolutor)?.denominacion?.slug).toBe("rioja");
    expect(detectarDenominacion({ titulo: "Zagal", texto: "I.G.P.: Vino de la Tierra de Castilla GRADO ALCOHÓLICO", url: "https://x.es/x" }, resolutor)?.denominacion?.slug).toBe("castilla");
    expect(detectarDenominacion({ titulo: "Fan D'Oro", texto: "Vino de España", url: "https://x.es/x" }, resolutor)).toMatchObject({ clase: "sin_do", declarada: true });
    expect(detectarDenominacion({ titulo: "X", texto: "El mejor vino de España según la crítica", url: "https://x.es/x" }, resolutor)?.declarada).toBeUndefined();
    expect(detectarDenominacion({ titulo: "Cueva", texto: "I.G.P.: Vino de España GRADO", url: "https://x.es/x" }, resolutor)?.clase).toBe("sin_do");
  });

  it("sin falsos positivos: «Toro Loco» en la ruta del vino no es D.O. Toro", () => {
    expect(detectarDenominacion({ titulo: "Toro Loco", texto: "", url: "https://x.es/vinos/toro-loco/" }, resolutor)).toBeNull();
  });

  it("decisión: ficha > bodega con una sola D.O.; varias D.O. sin pista o D.O. desconocida → revisión; VT fuera de tabla o Vino de España → sin D.O.", () => {
    const rueda = detectarDenominacion({ titulo: "X", texto: "D.O. Rueda", url: "https://x.es/x" }, resolutor);
    expect(decidirDenominacion(rueda, [ribera])).toMatchObject({ estado: "asignada", denominacion: { slug: "rueda" } });
    expect(decidirDenominacion(null, [ribera])).toMatchObject({ estado: "asignada", denominacion: { slug: "ribera-del-duero" }, deteccion: { origen: "bodega" } });
    expect(decidirDenominacion(null, [ribera, rioja])).toMatchObject({ estado: "revision", motivo: "do_ambigua" });
    // Bodega de Cariñena y Cava: un tinto sin D.O. en la ficha solo puede ser de Cariñena.
    const cava = { ...rioja, slug: "cava", nombre: "Cava" };
    expect(decidirDenominacion(null, [ribera, cava], undefined, { tipo: "tinto" })).toMatchObject({ estado: "asignada", denominacion: { slug: "ribera-del-duero" } });
    expect(decidirDenominacion(null, [ribera, cava], undefined, { tipo: "espumoso" })).toMatchObject({ estado: "revision", motivo: "do_ambigua" });
    const inventada = detectarDenominacion({ titulo: "X", texto: "D.O. Inventada", url: "https://x.es/x" }, resolutor);
    expect(decidirDenominacion(inventada, [ribera])).toMatchObject({ estado: "revision", motivo: "do_desconocida" });
    // Otra D.O. sin la marca de la bodega en el nombre: posible reventa → revisión; con la marca, se asigna.
    expect(decidirDenominacion(rueda, [ribera], { vino: "Albariño Pazo de Rubianes", bodega: "Bodegas Arzuaga Navarro" })).toMatchObject({ estado: "revision", motivo: "otra_do" });
    expect(decidirDenominacion(rueda, [ribera], { vino: "Arzuaga Verdejo", bodega: "Bodegas Arzuaga Navarro" })).toMatchObject({ estado: "asignada" });
    const espana = detectarDenominacion({ titulo: "X", texto: "Vino de España", url: "https://x.es/x" }, resolutor);
    expect(decidirDenominacion(espana, [ribera])).toMatchObject({ estado: "sin_do" });
  });
});

describe("falsos vinos vistos en el dry-run de fase B", () => {
  it.each(["¿Eres mayor de edad?", "Jabón Sólido de Albariño 100g", "AOVE Arzuaga Cornicabra 100%", "Taylor´s Tawny 40 Años", "Moët Champagne Brut"])("%s no es un vino", (n) => {
    expect(esNombreDeVino(n)).toBe(false);
  });
});

describe("imágenes", () => {
  const html = `<html><head><meta property="og:image" content="https://x.es/wp-content/uploads/vinedo-paraje.jpg"><meta property="og:image:width" content="1200"></head>
    <body><header><img class="custom-logo" src="/wp-content/uploads/logo.png"></header>
    <main><img src="/wp-content/uploads/sello-premio.png" width="900"><img src="/wp-content/uploads/foto-150x150.jpg"><img src="/wp-content/uploads/sala-barricas.jpg" width="1600" alt="Sala de barricas"></main>
    <footer><img src="/kit-digital.png"></footer></body></html>`;
  const delSitio = (h: string) => h === "x.es";

  it("og:image de la página de historia; nunca logos, sellos ni miniaturas", () => {
    const c = candidatasDePagina(cargar(html), "https://x.es/historia/");
    expect(c.map((x) => x.url)).not.toContain("https://x.es/wp-content/uploads/logo.png");
    expect(c.filter(esFoto).map((x) => x.url)).toEqual([
      "https://x.es/wp-content/uploads/vinedo-paraje.jpg",
      "https://x.es/wp-content/uploads/sala-barricas.jpg",
    ]);
    expect(elegirImagenBodega([{ url: "https://x.es/historia/", candidatas: c }], delSitio)).toMatchObject({
      url: "https://x.es/wp-content/uploads/vinedo-paraje.jpg", tipo: "vinedo",
    });
  });

  it("sin og:image válida, una foto grande del contenido que diga bodega o viñedo", () => {
    const sinOg = html.replace(/<meta property="og:image"[^>]+>/, "");
    const c = candidatasDePagina(cargar(sinOg), "https://x.es/historia/");
    expect(elegirImagenBodega([{ url: "https://x.es/historia/", candidatas: c }], delSitio)).toMatchObject({ url: "https://x.es/wp-content/uploads/sala-barricas.jpg", tipo: "bodega" });
  });

  it("la clase wp-custom-logo del body no convierte todas las imágenes en logos; héroes y fondos cuentan", () => {
    const wp = `<html><body class="home wp-custom-logo logo"><header class="site-header"><div class="site-logo"><a><img src="/wp-content/uploads/marca-bodega.png" width="900"></a></div>
      <div class="hero"><img src="/wp-content/uploads/hero-300x200.jpg" srcset="/wp-content/uploads/hero-300x200.jpg 300w, /wp-content/uploads/hero.jpg 1920w" width="300" height="200"></div></header>
      <section style="background-image: url('/wp-content/uploads/fondo-vinedos.jpg')"></section>
      <main><img src="/wp-content/uploads/crianza-2021-botella.jpg" width="1200" height="1200"></main></body></html>`;
    const c = candidatasDePagina(cargar(wp), "https://x.es/");
    expect(c.map((x) => x.url)).not.toContain("https://x.es/wp-content/uploads/marca-bodega.png");
    expect(c.find((x) => x.url.endsWith("/hero.jpg"))).toMatchObject({ ancho: 1920, alto: 1280, cabecera: true });
    expect(elegirImagenBodega([{ url: "https://x.es/", candidatas: c }], delSitio)).toMatchObject({ url: "https://x.es/wp-content/uploads/fondo-vinedos.jpg", tipo: "vinedo" });
    // Sin el fondo: el héroe de la cabecera (grande y apaisado); nunca la botella.
    const sinFondo = candidatasDePagina(cargar(wp.replace(/<section[^>]*><\/section>/, "")), "https://x.es/");
    expect(elegirImagenBodega([{ url: "https://x.es/", candidatas: sinFondo }], delSitio)).toMatchObject({ url: "https://x.es/wp-content/uploads/hero.jpg" });
  });

  it("URLs de imagen arregladas o descartadas: Shopify {width}, miniatura de Wix, dummy, páginas", () => {
    expect(normalizarUrlImagen("//tienda.x.es/cdn/shop/files/Bodega_{width}x.jpg?v=1", "https://x.es/")).toBe("https://tienda.x.es/cdn/shop/files/Bodega_1600x.jpg?v=1");
    expect(normalizarUrlImagen("https://static.wixstatic.com/media/99_ab~mv2.jpg/v1/fill/w_147,h_95,blur_2/99_ab~mv2.jpg", "https://x.es/")).toBe("https://static.wixstatic.com/media/99_ab~mv2.jpg");
    const foto = (url: string) => esFoto({ url, alt: null, origen: "contenido", ancho: null });
    expect(foto("https://x.es/wp-content/plugins/revslider/sr6/assets/assets/dummy.png")).toBe(false);
    expect(foto("https://x.es/grupo-la-rioja-alta/")).toBe(false);
    expect(foto("https://x.es/img/bodega")).toBe(false);
    expect(foto("https://irp.cdn-website.com/x/opt/LOGO+01-270w.png")).toBe(false);
    expect(foto("https://x.es/img/bodega-1.jpg")).toBe(true);
    expect(hostPermitido("https://sp-ao.shortpixel.ai/client/to_webp,w_900/https://x.es/wp-content/uploads/a.jpg", delSitio)).toBe(true);
    expect(hostPermitido("https://i0.wp.com/otra.com/a.jpg", delSitio)).toBe(false);
  });

  it("imágenes de terceros fuera; la CDN de la plataforma vale", () => {
    expect(imagenBotella("https://otra.com/botella.jpg", null, "https://x.es/v", delSitio)).toBeNull();
    expect(imagenBotella("https://i0.wp.com/x.es/botella.jpg", null, "https://x.es/v", delSitio)).toMatchObject({ tipo: "botella" });
    expect(imagenBotella("/wp-content/plugins/woocommerce/assets/images/woocommerce-placeholder.png", null, "https://x.es/v", delSitio)).toBeNull();
  });
});

describe("enoturismo: qué incluye, personas, horario y descripción propia", () => {
  it("vocabulario cerrado", () => {
    const t =
      "Visita a la bodega y paseo por el viñedo, sala de barricas y cata comentada de 3 vinos con aperitivo. " +
      "Grupos de 2 a 12 personas. De martes a domingo, con reserva previa. Disponible todo el año. Duración aproximada: 1 hora y media. En español e inglés.";
    const d = extraerDetalle(t);
    expect(d.incluye).toEqual(expect.arrayContaining(["visita_bodega", "visita_vinedo", "sala_barricas", "cata", "cata_comentada", "aperitivo"]));
    expect(d).toMatchObject({ vinos_cata: 3, personas_min: 2, personas_max: 12, horario: "de martes a domingo · con reserva previa", temporada: "todo el año" });
    const s = extraerServicio("Visita Premium", t, [], "x.es", "x.es");
    expect(s.descripcion).toBe(
      "Incluye visita al viñedo, visita a la bodega, sala de barricas, cata comentada de 3 vinos, aperitivo y paseo. " +
        "Unos 90 min, en español y inglés. Grupos de 2 a 12 personas. De martes a domingo, con reserva previa. Disponible todo el año.",
    );
  });

  it("sin datos → sin descripción", () => {
    expect(descripcionServicio({ duracion_minutos: null, idiomas: [], precio_desde: null, ...extraerDetalle("Ven a conocernos.") })).toBeNull();
  });
});

describe("ofertas de la tienda de la bodega", () => {
  it("Store API (importes en céntimos), formato y unidades", () => {
    const productos = JSON.parse(fx("41norte-store-products.json")) as Parameters<typeof ofertaDeWoo>[0][];
    const vs = productos.find((p) => p.name === "41N Vendimia Seleccionada")!;
    expect(ofertaDeWoo(vs, null)).toMatchObject({ precio: 12, moneda: "EUR", formato_ml: null, unidades: 1, precio_max: null });
    expect(formatoMl("Aalto 2021 Mágnum")).toBe(1500);
    expect(formatoMl("Crianza 0.5l")).toBe(500);
    expect(formatoMl("75 cl")).toBe(750);
    expect(unidades("Caja de 6 botellas")).toBe(6);
    expect(unidades("Vinto Tinto Crianza Rioja (Caja 6 Bots.)")).toBe(6);
    expect(unidades("Vendimia Seleccionada (Caja Madera 2 bots.)")).toBe(2);
    expect(unidades("Crianza 75 cl")).toBe(1);
  });

  it("a RegistroOfertas: una por formato y botellas; clave por SKU o ruta + formato + caja", () => {
    const base = { url: "https://x.es/p/crianza/", precio: 15, precio_regular: null, moneda: "EUR", disponible: true, unidades: 1, ean: null, sku: null, precio_max: null };
    const v = { ofertas: [
      { ...base, formato_ml: null },
      { ...base, url: "https://x.es/p/crianza-magnum/", formato_ml: 1500, sku: "CR-MG", precio: 35 },
      { ...base, url: "https://x.es/p/caja-crianza/", formato_ml: null, unidades: 6, precio: 80 },
      { ...base, precio: null, url: "https://x.es/p/sin-precio/", formato_ml: null },
    ] } as unknown as Parameters<typeof entradasOferta>[0];
    expect(entradasOferta(v, "v1", null, "r1").map((e) => [e.idExterno, e.precio, e.formatoMl, e.unidades])).toEqual([
      ["url:/p/crianza", 15, null, 1],
      ["sku:CR-MG@1500", 35, 1500, 1],
      ["url:/p/caja-crianzax6", 80, null, 6],
    ]);
  });

  it("JSON-LD Offer", () => {
    const o = ofertaDeJsonLd({ offers: { "@type": "Offer", price: "19.90", priceCurrency: "EUR", availability: "https://schema.org/InStock" }, sku: "A1" }, "https://x.es/v", "Crianza 75cl", "8410013000010");
    expect(o).toMatchObject({ precio: 19.9, moneda: "EUR", disponible: true, formato_ml: 750, ean: "8410013000010", sku: "A1" });
  });
});

describe("webs para bodegas sin web", () => {
  it("dominio del email, nunca proveedores de correo", () => {
    expect(candidataPorEmail("info@bodegasx.com")).toEqual({ dominio: "bodegasx.com", url: "https://bodegasx.com/" });
    expect(candidataPorEmail("bodega@gmail.com")).toBeNull();
    expect(candidataPorEmail("x@telefonica.net")).toBeNull();
    expect(candidataPorEmail("no-es-un-email")).toBeNull();
  });

  it("la portada tiene que nombrar a la bodega", () => {
    const $ = cargar('<html><head><title>Bodegas Pérez Pascuas | Viña Pedrosa</title></head><body><h1>Inicio</h1></body></html>');
    expect(verificarNombre($, "perezpascuas.com", "Hermanos Pérez Pascuas").estado).toBe("verificada");
    expect(verificarNombre(cargar("<title>Talleres Gómez</title>"), "gomez.es", "Bodega Gómez Cruzado").estado).not.toBe("verificada");
    expect(verificarNombre(cargar("<title>Inicio</title>"), "otra.es", "Viña Sastre").estado).toBe("no_verificada");
  });

  it("dominio base para subdominios", () => {
    expect(dominioBase("tienda.matarromera.es")).toBe("matarromera.es");
    expect(dominioBase("www.bodega.com.es")).toBe("bodega.com.es");
  });
});

// ---------------------------------------------------------------------------
// Rastreo: subdominios, incremental y verificación
// ---------------------------------------------------------------------------

function rastreador(rutas: Record<string, string | { status?: number; cuerpo?: string; tipo?: string }>, previas = new Map<string, PaginaPrevia>()) {
  const pedidas: string[] = [];
  const fetchFalso = vi.fn<typeof fetch>(async (entrada) => {
    const url = String(entrada);
    pedidas.push(url);
    const r = rutas[url] ?? rutas[url.replace(/\?.*$/, "")];
    const o = r === undefined ? { status: 404, cuerpo: "no" } : typeof r === "string" ? { cuerpo: r } : r;
    const tipo = o.tipo ?? (/^\s*[[{]/.test(o.cuerpo ?? "") ? "application/json" : "text/html");
    const res = new Response(o.cuerpo ?? "", { status: o.status ?? 200, headers: { "content-type": tipo } });
    Object.defineProperty(res, "url", { value: url });
    return res;
  });
  const log = new Log();
  const limitador = new LimitadorPorHost({ minMs: 0, maxMs: 0 });
  const r = new RastreadorSitio(() => new ClienteHttp({ log, fetch: fetchFalso, limitador, dormir: async () => {}, backoffMs: [] }), {
    log, exclusiones: { excluidos: [], permitidos: [] }, municipios: [], denominaciones: resolutor, previas: () => previas,
    ahora: () => new Date("2026-11-09T10:00:00Z"),
  });
  return { r, pedidas };
}

const AVISO = `<html><body><main><p>${"Contenidos propiedad del titular; reproducción prohibida sin autorización. ".repeat(8)}</p></main></body></html>`;
const sitio = (url: string, extra: Partial<EntradaSitio> = {}): EntradaSitio => ({ dominio: new URL(url).host.replace(/^www\./, ""), url, bodegas: [{ id: "b1", nombre: "Bodega Ejemplo", municipio: null }], ...extra });
const ficha = (nombre: string) => `<html><head><title>${nombre}</title></head><body><main><h1>${nombre}</h1><p>D.O. Rueda. 100% Verdejo. 13% vol. Notas de cata: nariz con fruta blanca.</p></main></body></html>`;

describe("RastreadorSitio fase B", () => {
  it("subdominio de tienda enlazado desde la portada: entra; un 403 en el subdominio no detiene el sitio", async () => {
    const { r } = rastreador({
      "https://ejemplo.es/robots.txt": "User-agent: *\nAllow: /\n",
      "https://ejemplo.es/": '<html><body><a href="/aviso-legal/">Aviso legal</a><a href="https://tienda.ejemplo.es/">Tienda</a><a href="https://enoturismo.ejemplo.es/">Visitas</a><main><p>Hola</p></main></body></html>',
      "https://ejemplo.es/aviso-legal/": AVISO,
      "https://tienda.ejemplo.es/robots.txt": "User-agent: *\nAllow: /\nSitemap: https://tienda.ejemplo.es/sitemap.xml\n",
      "https://tienda.ejemplo.es/sitemap.xml": `<?xml version="1.0"?><urlset><url><loc>https://tienda.ejemplo.es/vinos/ejemplo-verdejo/</loc><lastmod>2026-10-01</lastmod></url></urlset>`,
      "https://tienda.ejemplo.es/vinos/ejemplo-verdejo/": ficha("Ejemplo Verdejo"),
      "https://enoturismo.ejemplo.es/robots.txt": "User-agent: *\nAllow: /\n",
      "https://enoturismo.ejemplo.es/wp-json/wc/store/v1/products": { status: 403 },
    });
    const out = await r.rastrear(sitio("https://ejemplo.es/"));
    expect(out.puerta.apta).toBe(true);
    expect(out.vinos.map((v) => [v.nombre, v.denominacion?.denominacion?.slug])).toEqual([["Ejemplo Verdejo", "rueda"]]);
    expect(out.hosts).toContain("tienda.ejemplo.es");
    expect(out.avisos.some((a) => a.startsWith("enoturismo.ejemplo.es: HTTP 403"))).toBe(true);
  });

  it("incremental: una ficha con el mismo lastmod que la vez anterior no se pide", async () => {
    const rutas = {
      "https://ejemplo.es/robots.txt": "User-agent: *\nAllow: /\nSitemap: https://ejemplo.es/sitemap.xml\n",
      "https://ejemplo.es/": '<html><body><a href="/aviso-legal/">Aviso legal</a><main><p>Hola</p></main></body></html>',
      "https://ejemplo.es/aviso-legal/": AVISO,
      "https://ejemplo.es/sitemap.xml": `<?xml version="1.0"?><urlset><url><loc>https://ejemplo.es/vinos/a-verdejo/</loc><lastmod>2026-10-01</lastmod></url><url><loc>https://ejemplo.es/vinos/b-verdejo/</loc><lastmod>2026-11-05</lastmod></url></urlset>`,
      "https://ejemplo.es/vinos/a-verdejo/": ficha("A Verdejo"),
      "https://ejemplo.es/vinos/b-verdejo/": ficha("B Verdejo"),
    };
    const previa = (vista: string, oferta = false): PaginaPrevia => ({ modificada: "2026-10-01", vista, oferta });
    const previas = new Map([["https://ejemplo.es/vinos/a-verdejo", previa("2026-11-08T00:00:00Z")], ["https://ejemplo.es/vinos/b-verdejo", previa("2026-11-08T00:00:00Z")]]);
    const { r, pedidas } = rastreador(rutas, previas);
    const out = await r.rastrear(sitio("https://ejemplo.es/"));
    expect(out.sinCambios).toEqual(["https://ejemplo.es/vinos/a-verdejo/"]);
    expect(pedidas).not.toContain("https://ejemplo.es/vinos/a-verdejo/");
    expect(out.vinos.map((v) => v.nombre)).toEqual(["B Verdejo"]);
    expect(out.paginas.find((p) => p.url.endsWith("/b-verdejo/"))?.vista).toBe("2026-11-09T10:00:00.000Z");
  });

  it("incremental: una ficha con oferta que no se lee desde hace más de 7 días se vuelve a pedir aunque no cambie", async () => {
    const rutas = {
      "https://ejemplo.es/robots.txt": "User-agent: *\nAllow: /\nSitemap: https://ejemplo.es/sitemap.xml\n",
      "https://ejemplo.es/": '<html><body><a href="/aviso-legal/">Aviso legal</a><main><p>Hola</p></main></body></html>',
      "https://ejemplo.es/aviso-legal/": AVISO,
      "https://ejemplo.es/sitemap.xml": `<?xml version="1.0"?><urlset><url><loc>https://ejemplo.es/vinos/a-verdejo/</loc><lastmod>2026-10-01</lastmod></url><url><loc>https://ejemplo.es/vinos/b-verdejo/</loc><lastmod>2026-10-01</lastmod></url></urlset>`,
      "https://ejemplo.es/vinos/a-verdejo/": ficha("A Verdejo"),
      "https://ejemplo.es/vinos/b-verdejo/": ficha("B Verdejo"),
    };
    const previas = new Map<string, PaginaPrevia>([
      ["https://ejemplo.es/vinos/a-verdejo", { modificada: "2026-10-01", vista: "2026-10-20T00:00:00Z", oferta: true }], // caducada
      ["https://ejemplo.es/vinos/b-verdejo", { modificada: "2026-10-01", vista: "2026-11-05T00:00:00Z", oferta: true }], // reciente
    ]);
    const { r, pedidas } = rastreador(rutas, previas);
    const out = await r.rastrear(sitio("https://ejemplo.es/"));
    expect(pedidas).toContain("https://ejemplo.es/vinos/a-verdejo/");
    expect(out.sinCambios).toEqual(["https://ejemplo.es/vinos/b-verdejo/"]);
  });

  it("web candidata: si la portada no nombra a la bodega se salta sin pedir nada más", async () => {
    const { r, pedidas } = rastreador({
      "https://bodegasx.com/robots.txt": "User-agent: *\nAllow: /\n",
      "https://bodegasx.com/": "<html><head><title>Inmobiliaria Sol</title></head><body><main><p>Pisos</p></main></body></html>",
    });
    const out = await r.rastrear(sitio("https://bodegasx.com/", { candidata: { origen: "email", detalle: "info@bodegasx.com" }, bodegas: [{ id: "b1", nombre: "Viña Sastre", municipio: null }] }));
    expect(out.puerta).toMatchObject({ apta: false, motivo: "no_verificada" });
    expect(pedidas).toEqual(["https://bodegasx.com/robots.txt", "https://bodegasx.com/"]);
  });
});

describe("fallos de la carga completa de fase B (run 42591481017, lote 2)", () => {
  it("nunca se envía null al vino: «tipo» es NOT NULL (herascordon.com, carlosserres.com)", () => {
    expect(camposVino_({ tipo: null, crianza: null, nombre: "X" }, false, null)).toEqual({});
    expect(camposVino_({ tipo: "tinto", crianza: null, nombre: "X" }, true, "do-1")).toEqual({ tipo: "tinto", nombre: "X", denominacion_id: "do-1" });
    // Decisión de D.O. dudosa (undefined): esta fuente no opina sobre la D.O.
    // «Vino de España» declarado: retira la D.O. que esta web había dado.
    expect(camposVino_({ tipo: "tinto", crianza: null, nombre: "X" }, false, null, true)).toEqual({ tipo: "tinto", denominacion_id: null });
    expect(camposVino_({ tipo: "blanco", crianza: "joven", nombre: "X" }, false, undefined)).toEqual({ tipo: "blanco", crianza: "joven" });
    // Lo mismo para bodega, añada y servicio: un dato que no llega no vacía el de otra pasada.
    expect(sinNulos({ anio_fundacion: null, hectareas: 12, redes: undefined })).toEqual({ hectareas: 12 });
  });

  it("títulos genéricos («Ficha Producto», etiquetado nutricional) no son nombres de vino", () => {
    expect(limpiarTitulo("Ficha Producto - Viña Pedrosa Crianza")).toBe("Viña Pedrosa Crianza");
    expect(limpiarTitulo("Etiquetado nutricional | Bodegas X")).toBe("Bodegas X");
    expect(nombreVino("Ficha producto: Hacienda Monasterio Reserva 2019")).toBe("Hacienda Monasterio Reserva");
    expect(nombreVino("Pago de Carraovejas – Ficha técnica")).toBe("Pago de Carraovejas");
    expect(nombreVino("Viña Sastre Roble (etiquetado nutricional)")).toBe("Viña Sastre Roble");
    // Solo plantilla: no queda un nombre de vino.
    for (const n of ["Ficha Producto", "Etiquetado nutricional", "Info nutricional", "Ficha técnica", "Fichas de producto"]) {
      expect(esVino(nombreVino(n))).toBe(false);
    }
    // Plantilla + nombre: se queda el nombre (prefijo «Ficha »/«Info nutricional», sufijo «+ Ficha Técnica»).
    expect(nombreVino("Información nutricional Crianza")).toBe("Crianza");
    expect(nombreVino("Ficha Rivendel Roble")).toBe("Rivendel Roble");
    expect(nombreVino("Viña Pedrosa Reserva + Ficha Técnica")).toBe("Viña Pedrosa Reserva");
    expect(nombreVino("TresMatas Reserva 22- Etiquetado nutricional")).toBe("TresMatas Reserva");
  });
});

describe("Bodegas el Inicio: fichas inglesas «Sheet X» sin prefijo /en/ (los-vinos-3/sheet-…)", () => {
  // Arranques reales (recortados) de /los-vinos-2/ficha-vastago/ y /los-vinos-3/sheet-vastago/.
  const ES = "Dicen que la vida está hecha de momentos y así ha sido la mía. He disfrutado de mi trabajo y de cada instante. El vino me ha permitido recorrer España entera donde he encontrado cientos de amigos. Cada copa ha sido una experiencia, cada sorbo una oportunidad de descubrir sensaciones nuevas. Vástago llega a nuestras manos tras una vendimia manual en viñedos situados en los pagos de La Guinda.";
  const EN = "More than 40 years all and around Spain, enjoying my work with hundreds of friends and sharing thousands of glasses of wine, have encouraged me to look back and analyse the path I have covered. Tinta de Toro is the native grape of this area. It is a Tempranillo variety that stands out from it thanks to the characteristics of nature that have surrounded it for hundreds of years.";

  it("idioma por el texto", () => {
    expect(idiomaDeTexto(ES)).toBe("es");
    expect(idiomaDeTexto(EN)).toBe("en");
    expect(idiomaDeTexto("Vástago 2021. Tinta de Toro.")).toBeNull(); // corto: no se decide
  });

  it("«Sheet/Technical sheet/Data sheet/Nutritional information» son plantilla", () => {
    expect(nombreVino("Sheet Vástago")).toBe("Vástago");
    expect(nombreVino("Technical sheet Pluma Rosé")).toBe("Pluma Rosé");
    expect(nombreVino("Rivendel Roble – Nutritional information")).toBe("Rivendel Roble");
    expect(limpiarTitulo("Data sheet | Bodegas el Inicio")).toBe("Bodegas el Inicio");
    for (const n of ["Sheet", "Technical sheet", "Data sheet", "Nutritional information", "Nutrition facts"]) expect(esVino(nombreVino(n))).toBe(false);
  });

  const ficha = (t: string, texto: string) => `<html><head><title>${t}</title></head><body><main><h1>${t}</h1><p>${texto}</p><p>Tinta de Toro 100%. 14,5% vol. 12 meses en barrica.</p></main></body></html>`;
  const base = (extra: Record<string, string>) => ({
    "https://bodegaselinicio.com/robots.txt": "User-agent: *\nAllow: /\nSitemap: https://bodegaselinicio.com/sitemap.xml\n",
    "https://bodegaselinicio.com/": '<html><body><a href="/aviso-legal/">Aviso legal</a><main><p>Hola</p></main></body></html>',
    "https://bodegaselinicio.com/aviso-legal/": AVISO,
    "https://bodegaselinicio.com/vinos/ficha-vastago/": ficha("Ficha Vástago", ES),
    ...extra,
  });
  const urlset = (...urls: string[]) => `<?xml version="1.0"?><urlset>${urls.map((u) => `<url><loc>https://bodegaselinicio.com${u}</loc></url>`).join("")}</urlset>`;

  it("una ficha cuyo slug ya dice «sheet» ni se pide", async () => {
    const { r, pedidas } = rastreador(base({
      "https://bodegaselinicio.com/sitemap.xml": urlset("/vinos/ficha-vastago/", "/vinos/sheet-vastago/"),
      "https://bodegaselinicio.com/vinos/sheet-vastago/": ficha("Sheet Vástago", EN),
    }));
    const out = await r.rastrear(sitio("https://bodegaselinicio.com/"));
    expect(out.vinos.map((v) => [v.nombre, v.url])).toEqual([["Vástago", "https://bodegaselinicio.com/vinos/ficha-vastago/"]]);
    expect(pedidas).not.toContain("https://bodegaselinicio.com/vinos/sheet-vastago/");
  });

  it("una ficha en inglés con slug neutro (sin /en/) se descarta por su texto", async () => {
    const { r, pedidas } = rastreador(base({
      "https://bodegaselinicio.com/sitemap.xml": urlset("/vinos/ficha-vastago/", "/vinos-3/vastago-organic/"),
      "https://bodegaselinicio.com/vinos-3/vastago-organic/": ficha("Vástago Organic", EN),
    }));
    const out = await r.rastrear(sitio("https://bodegaselinicio.com/"));
    expect(pedidas).toContain("https://bodegaselinicio.com/vinos-3/vastago-organic/");
    expect(out.vinos.map((v) => v.nombre)).toEqual(["Vástago"]);
    expect(out.avisos.some((a) => a.startsWith("1 páginas en inglés"))).toBe(true);
  });
});

describe("nombre de los vinos de la propia web", () => {
  it("se envía si el vino lo creó esta web (o se acaba de crear); si no, no", () => {
    expect(camposVino_({ tipo: "blanco", crianza: null, nombre: "Concierto Maneiro" }, true, undefined)).toEqual({ tipo: "blanco", nombre: "Concierto Maneiro" });
    expect(camposVino_({ tipo: "blanco", crianza: null, nombre: "Concierto Maneiro" }, false, undefined)).toEqual({ tipo: "blanco" });
  });
});
