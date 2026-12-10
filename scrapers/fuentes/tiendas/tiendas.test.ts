import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Contexto } from "../../lib/ejecucion.ts";
import type { ClienteHttp } from "../../lib/http.ts";
import { Log } from "../../lib/log.ts";
import { normalizarOferta } from "../../lib/ofertas.ts";
import { ofertaVinopremier } from "../vinopremier/guardar.ts";
import { IDEAVINOS, QUIEROVINOS, VINATIS, VINISSIMUS, VINOREA } from "./config.ts";
import { atributosFicha, disponibilidadRotulada, formatoTexto, gtinValido, parsearFichaEstructurada, tipoEnDescripcion } from "./estructurados.ts";
import { crearScraperTienda, ordenarPorAntiguedad, SCRAPERS_TIENDAS } from "./index.ts";
import { parsearListado, urlListado } from "./listados.ts";
import { denominacionDesde, idExternoDe, nombraCategoria, nombreTienda, normalizarFichaTienda } from "./normalizar.ts";
import type { CategoriaTienda, ConfigTienda } from "./tipos.ts";
import { partesNombre, productoElastic } from "./vinatis.ts";
import { DENOMINACIONES_VINISSIMUS, denominacionPorNombre, denominacionVinissimus, precioVinissimus } from "./vinissimus.ts";
import * as cheerio from "cheerio";

const fixture = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");
const fixtureVp = (f: string) => readFileSync(new URL(`../vinopremier/fixtures/${f}`, import.meta.url), "utf8");

const RIBERA: CategoriaTienda = { denominacion: "ribera-del-duero", nombre: "Ribera del Duero", ruta: "/categoria/ribera-del-duero/" };
const WOO: ConfigTienda = { ...VINOREA, slug: "ejemplo", base: "https://tienda.example", plataforma: "woocommerce", paramPagina: undefined, selectorBodega: undefined, categorias: [RIBERA] };
/** Vinorea antes de migrar a PrestaShop 8 (fixtures del 2026-11-10): PrestaShop 1.6 genérico. */
const PS16: ConfigTienda = {
  ...VINOREA,
  slug: "ps16",
  paramPagina: "p",
  selectorBodega: ".labodega",
  categorias: [{ denominacion: "ribera-del-duero", nombre: "Ribera del Duero", ruta: "/vino/espana/ribera-de-duero/" }],
};
const MAGENTO: ConfigTienda = {
  ...VINOREA,
  slug: "magento",
  base: "https://vinopremier.com",
  plataforma: "magento",
  paramPagina: undefined,
  selectorBodega: ".page-bodega",
  categorias: [{ denominacion: "ribera-del-duero", nombre: "Ribera del Duero", ruta: "/vinos/denominaciones/d-o-ribera-del-duero" }],
};

describe("configuración", () => {
  it("Vinatis, Vinorea, Vinissimus, Ideavinos y QuieroVinos, con ritmo ≥ 10 s y tope por ejecución", () => {
    expect(Object.keys(SCRAPERS_TIENDAS)).toEqual(["tienda-vinatis", "tienda-vinorea", "tienda-vinissimus", "tienda-ideavinos", "tienda-quierovinos"]);
    for (const t of [VINATIS, VINOREA, VINISSIMUS, IDEAVINOS, QUIEROVINOS]) {
      expect(t.pausaMs.minMs).toBeGreaterThanOrEqual(10_000);
      // Tope que cabe en el timeout del workflow (Ideavinos: 1000 × ~12 s ≈ 3,3 h de 4 h).
      expect(t.maxPeticiones).toBeLessThanOrEqual(1000);
    }
    expect(VINATIS.maxPeticiones).toBe(150);
  });
});

describe("URLs de listado por plataforma", () => {
  it("Magento ?p=N, WooCommerce /page/N/, PrestaShop con su parámetro", () => {
    expect(urlListado(MAGENTO, MAGENTO.categorias[0]!, 1)).toBe("https://vinopremier.com/vinos/denominaciones/d-o-ribera-del-duero");
    expect(urlListado(MAGENTO, MAGENTO.categorias[0]!, 3)).toBe("https://vinopremier.com/vinos/denominaciones/d-o-ribera-del-duero?p=3");
    expect(urlListado(WOO, RIBERA, 2)).toBe("https://tienda.example/categoria/ribera-del-duero/page/2/");
    expect(urlListado(PS16, PS16.categorias[0]!, 4)).toBe("https://www.vinorea.com/vino/espana/ribera-de-duero/?p=4");
    expect(urlListado(VINOREA, VINOREA.categorias[0]!, 2)).toBe("https://www.vinorea.com/do/ribera-del-duero/?page=2");
    expect(urlListado(VINATIS, VINATIS.categorias[1]!, 2)).toBe("https://www.vinatis.es/comprar-vino-rioja?page=2");
  });

  it("Vinissimus pagina por desplazamiento: ?cursor=36, 72…", () => {
    const tintos = VINISSIMUS.categorias.find((c) => c.tipo === "Tinto")!;
    expect(urlListado(VINISSIMUS, tintos, 1)).toBe("https://www.vinissimus.com/es/vinos/tinto/");
    expect(urlListado(VINISSIMUS, tintos, 2)).toBe("https://www.vinissimus.com/es/vinos/tinto/?cursor=36");
    expect(urlListado(VINISSIMUS, tintos, 4)).toBe("https://www.vinissimus.com/es/vinos/tinto/?cursor=108");
  });
});

describe("listados", () => {
  it("PrestaShop 8 / Hummingbird (Vinorea): miniaturas, paginador con botones data-ps-data y total", () => {
    const l = parsearListado(fixture("vinorea-listado-ribera.html"), VINOREA, VINOREA.categorias[0]!);
    expect(l.tarjetas).toHaveLength(3);
    expect(l.tarjetas[0]).toEqual({ url: "https://www.vinorea.com/tamiz-roble-vino-tinto-ribera-del-duero.html", nombre: "Tamiz Roble Añada 2025" });
    expect(l.tarjetas.some((t) => t.url.includes("destacado"))).toBe(false);
    expect(l.maxPagina).toBe(2);
    expect(l.total).toBe(63);
  });

  it("PrestaShop 1.6: solo la rejilla, paginador de la misma categoría y total", () => {
    const l = parsearListado(fixture("prestashop16-listado.html"), PS16, PS16.categorias[0]!);
    expect(l.tarjetas).toHaveLength(4);
    expect(l.tarjetas.every((t) => t.url.startsWith("https://www.vinorea.com/") && t.url.endsWith(".html"))).toBe(true);
    expect(l.tarjetas.some((t) => t.url.includes("destacado"))).toBe(false);
    expect(l.maxPagina).toBe(6);
    expect(l.total).toBe(140);
    expect(l.fichas).toEqual([]);
  });

  it("Magento (fixture de Vinopremier): rejilla principal y paginador", () => {
    const l = parsearListado(fixtureVp("listado-ribera.html"), MAGENTO, MAGENTO.categorias[0]!);
    expect(l.tarjetas.map((t) => idExternoDe(t.url))).toEqual([
      "vino-tinto-arzuaga-reserva",
      "vino-tinto-bosque-de-matasnos-crianza",
      "vino-tinto-carmelo-rodero-crianza",
      "vino-tinto-vetusta-carrascalon-alto",
    ]);
    expect(l.maxPagina).toBe(5);
    expect(l.total).toBe(369);
  });

  it("WooCommerce: URLs sin query, sin otros dominios, páginas /page/N/ de la categoría", () => {
    const l = parsearListado(fixture("woocommerce-listado.html"), WOO, RIBERA);
    expect(l.tarjetas).toEqual([
      { url: "https://tienda.example/producto/vino-tinto-ejemplo-crianza-2020/", nombre: "Vino Tinto Ejemplo Crianza 2020" },
      { url: "https://tienda.example/producto/ejemplo-blanco-2023/", nombre: "Ejemplo Blanco 2023" },
    ]);
    expect(l.maxPagina).toBe(3);
    expect(l.total).toBe(30);
  });

  it("Vinatis: fichas completas desde el JSON del listado", () => {
    const l = parsearListado(fixture("vinatis-listado-rioja.html"), VINATIS, VINATIS.categorias[1]!);
    expect(l.total).toBe(63);
    expect(l.maxPagina).toBe(2);
    expect(l.fichas).toHaveLength(5);
    expect(l.fichas[0]).toMatchObject({
      url: "https://www.vinatis.es/73988-palacio-del-burgo-tinto-2023-bodegas-burgo-viejo",
      nombre: "Palacio del Burgo Tinto 2023",
      bodega: "Bodegas Burgo Viejo",
      precio: 6.82,
      moneda: "EUR",
      disponibilidad: "InStock",
      tipoTexto: "Tinto",
      denominacionTexto: "DOCa Rioja",
      anio: 2023,
      formatoMl: 750,
      grado: 13.5,
      ean: null,
      descripcion: "",
    });
    expect(l.fichas[0]!.imagen).toBe("https://www.vinatis.es/96944-detail_default/palacio-del-burgo-tinto-2023-bodegas-burgo-viejo.png");
    expect(l.tarjetas.map((t) => t.url)).toEqual(l.fichas.map((f) => f.url));
  });

  it("Vinatis: un formato suelto al principio forma parte del nombre del vino", () => {
    expect(partesNombre("Magnum - Macán 2020 - Vega Sicilia")).toEqual({ vino: "Magnum Macán 2020", resto: ["Vega Sicilia"] });
    expect(partesNombre("El Espino 2021 - Áster - La Rioja Alta")).toEqual({ vino: "El Espino 2021", resto: ["Áster", "La Rioja Alta"] });
    expect(nombreTienda("Magnum Macán 2020")).toBe("Macán");
  });

  it("Vinatis: el JSON se corta bien aunque haya llaves dentro de cadenas", () => {
    const e = productoElastic('<script>var product_elastic={"a":"x}{y","products":[]};var otra={"b":1};</script>');
    expect(e).toEqual({ a: "x}{y", products: [] });
    expect(productoElastic("<html></html>")).toBeNull();
  });
});

describe("fichas (datos estructurados)", () => {
  it("PrestaShop 8 (Vinorea): JSON-LD + ficha técnica `dl.vnr-sheet` con bodega y origen", () => {
    const url = "https://www.vinorea.com/tamiz-roble-vino-tinto-ribera-del-duero.html";
    const f = parsearFichaEstructurada(fixture("vinorea-ficha-tamiz-roble.html"), url, VINOREA);
    expect(f).toMatchObject({
      nombre: "Tamiz Roble",
      sku: "RB11",
      ean: null,
      precio: 6.95,
      moneda: "EUR",
      disponibilidad: "InStock",
      bodega: "Bodega Teófilo Reyes",
      tipoTexto: "Tinto",
      denominacionTexto: "Origen Ribera del Duero",
      uvasTexto: "Tempranillo",
      anio: 2025,
      formatoMl: 750,
      grado: 14.5,
      temperaturaTexto: "14-16 °C",
    });
    expect(f.imagen).toMatch(/^https:\/\/www\.vinorea\.com\/\d+-/);
  });

  it("PrestaShop 1.6: microdatos + tabla de atributos + selector de bodega", () => {
    const url = "https://www.vinorea.com/arzuaga-crianza.html";
    const f = parsearFichaEstructurada(fixture("prestashop16-ficha.html"), url, PS16);
    expect(f).toMatchObject({
      nombre: "ARZUAGA Crianza",
      sku: "AR0",
      ean: null,
      precio: 22,
      moneda: "EUR",
      disponibilidad: "InStock",
      imagen: "https://www.vinorea.com/2078-large_default/arzuaga-crianza.jpg",
      bodega: "Bodegas Arzuaga",
      tipoTexto: "TINTO",
      denominacionTexto: "D.O. Ribera del Duero",
      uvasTexto: "Tempranillo",
      anio: 2021,
      formatoMl: 750,
      grado: 14.5,
    });
  });

  it("PrestaShop 1.7: GTIN13 propio, sin mezclar el de productos relacionados", () => {
    const f = parsearFichaEstructurada(fixture("prestashop17-ficha.html"), "https://ps.example/es/vino-tinto/1-ejemplo-toro-2021", {});
    expect(f).toMatchObject({ nombre: "Ejemplo Toro 2021", ean: "8437008194349", precio: 23.5, bodega: "Bodegas Ejemplo Toro", anio: 2021, grado: 14.5 });
    expect(f.denominacionTexto).toBe("DO Toro");
  });

  it("WooCommerce: JSON-LD en @graph y atributos", () => {
    const f = parsearFichaEstructurada(fixture("woocommerce-ficha.html"), "https://tienda.example/producto/vino-tinto-ejemplo-crianza-2020/", {});
    expect(f).toMatchObject({
      nombre: "Vino Tinto Ejemplo Crianza 2020",
      sku: "EJ-CR-20",
      ean: "8437003104763",
      precio: 18.5,
      disponibilidad: "OutOfStock",
      bodega: "Bodegas Ejemplo",
      imagen: "https://tienda.example/wp-content/uploads/ejemplo.jpg",
      formatoMl: 750,
      grado: 14.5,
    });
  });

  it("Magento (fixture de Vinopremier): JSON-LD con fabricante y selector de bodega", () => {
    const f = parsearFichaEstructurada(fixtureVp("ficha-aalto.html"), "https://vinopremier.com/vino-tinto-aalto.html", MAGENTO);
    expect(f).toMatchObject({ nombre: "Vino Tinto Aalto", sku: "VT-AALTO", precio: 38.9, bodega: "Aalto" });
  });

  it("GTIN: dígito de control y GTIN-14 con cero inicial", () => {
    expect(gtinValido("8437003104763")).toBe("8437003104763");
    expect(gtinValido("08437003104763")).toBe("8437003104763");
    expect(gtinValido("8437003104764")).toBeNull();
    expect(gtinValido("12345")).toBeNull();
    expect(gtinValido(null)).toBeNull();
  });

  it("disponibilidad rotulada (PrestaShop 1.6 sin stock) y precio redondeado", () => {
    const sin = '<div itemscope itemtype="https://schema.org/Product"><h1 itemprop="name">X Roble</h1><span itemprop="price" content="10.750001">10,75 €</span></div><span id="availability_value" class="label label-danger">Sin stock, disponible pr&oacute;ximamente</span>';
    const f = parsearFichaEstructurada(sin, "https://ps.example/x-roble.html", {});
    expect(f.disponibilidad).toBe("OutOfStock");
    expect(f.precio).toBe(10.75);
    expect(disponibilidadRotulada(cheerio.load('<span id="availability_value" class="label label-success">En stock</span>'))).toBe("InStock");
    expect(disponibilidadRotulada(cheerio.load("<p>nada</p>"))).toBeNull();
  });

  it("formato y atributos", () => {
    expect(formatoTexto("Botella de 75cl")).toBe(750);
    expect(formatoTexto("Magnum 1,5 L")).toBe(1500);
    expect(formatoTexto("Botella")).toBeNull();
    const attrs = atributosFicha(cheerio.load('<table class="table-data-sheet"><tr><td>Añada:</td><td> 2019 </td></tr></table>'));
    expect(attrs.get("anada")).toBe("2019");
  });
});

describe("normalizar", () => {
  it("D.O. del foco, fuera del foco o sin dato", () => {
    expect(denominacionDesde("D.O. Ribera del Duero")).toEqual({ slug: "ribera-del-duero", nombre: "Ribera del Duero" });
    expect(denominacionDesde("DOCa Rioja")).toEqual({ slug: "rioja", nombre: "Rioja" });
    expect(denominacionDesde("DO Toro")).toEqual({ slug: "toro", nombre: "Toro" });
    expect(denominacionDesde("IGP Castilla y León")).toBe("fuera");
    expect(denominacionDesde("D.O. Rías Baixas")).toBe("fuera");
    expect(denominacionDesde(null)).toBeNull();
    expect(nombreTienda("Vino Tinto Ejemplo Crianza 2020")).toBe("Ejemplo Crianza");
    expect(nombreTienda("TRUS Reserva Magnum")).toBe("TRUS Reserva");
  });

  it("«Origen» fuera del foco se descarta; dentro del foco manda", () => {
    expect(denominacionDesde("Origen Ribera del Duero")).toEqual({ slug: "ribera-del-duero", nombre: "Ribera del Duero" });
    expect(denominacionDesde("Origen Castilla y León")).toBe("fuera");
  });

  it("Vinorea (PrestaShop 8): vino, añada, temperatura y oferta válida", () => {
    const url = "https://www.vinorea.com/tamiz-roble-vino-tinto-ribera-del-duero.html";
    const n = normalizarFichaTienda(parsearFichaEstructurada(fixture("vinorea-ficha-tamiz-roble.html"), url, VINOREA), VINOREA.categorias[0]!);
    expect(n).toMatchObject({
      idExterno: "tamiz-roble-vino-tinto-ribera-del-duero",
      denominacion: "ribera-del-duero",
      descarte: null,
      vino: { nombre: "Tamiz Roble", tipo: "tinto", crianza: "roble" },
      anada: { anio: 2025, grado: 14.5, temp_servicio_min: 14, temp_servicio_max: 16 },
      senales: { bodega: "Bodega Teófilo Reyes", grupo: [], vino: "Tamiz Roble" },
      datos: { precio: 6.95, formato_ml: 750 },
    });
    expect(normalizarOferta(ofertaVinopremier(n, "vino-1", "anada-1", null))).toMatchObject({ fila: { precio: 6.95, disponible: true, url } });
  });

  it("PrestaShop 1.6: vino, añada, uvas y oferta válida", () => {
    const url = "https://www.vinorea.com/arzuaga-crianza.html";
    const n = normalizarFichaTienda(parsearFichaEstructurada(fixture("prestashop16-ficha.html"), url, PS16), PS16.categorias[0]!);
    expect(n).toMatchObject({
      idExterno: "arzuaga-crianza",
      denominacion: "ribera-del-duero",
      descarte: null,
      vino: { nombre: "ARZUAGA Crianza", tipo: "tinto", crianza: "crianza" },
      anada: { anio: 2021, grado: 14.5 },
      variedades: [{ nombre: "Tempranillo", porcentaje: null }],
      senales: { bodega: "Bodegas Arzuaga", grupo: [], vino: "ARZUAGA Crianza" },
      datos: { precio: 22, formato_ml: 750, bodega_tienda: "Bodegas Arzuaga" },
    });
    const o = normalizarOferta(ofertaVinopremier(n, "vino-1", "anada-1", null));
    expect(o).toMatchObject({ fila: { precio: 22, moneda: "EUR", formato_ml: 750, disponible: true, url } });
  });

  it("Vinatis: temperatura y uvas del JSON; el pack se descarta", () => {
    const l = parsearListado(fixture("vinatis-listado-rioja.html"), VINATIS, VINATIS.categorias[1]!);
    const ns = l.fichas.map((f) => normalizarFichaTienda(f, VINATIS.categorias[1]!));
    expect(ns[0]).toMatchObject({
      idExterno: "73988-palacio-del-burgo-tinto-2023-bodegas-burgo-viejo",
      denominacion: "rioja",
      vino: { nombre: "Palacio del Burgo Tinto", tipo: "tinto" },
      anada: { anio: 2023, temp_servicio_min: 14, temp_servicio_max: 16, grado: 13.5 },
      variedades: [{ nombre: "Tempranillo", porcentaje: 100 }],
    });
    expect(ns.at(-1)!.descarte).toBe("pack o estuche");
  });

  it("producto de otra D.O. dentro de la categoría: descartado", () => {
    const f = parsearFichaEstructurada(fixture("prestashop17-ficha-igp.html"), "https://ps.example/es/1-ejemplo-tierra-2022", {});
    expect(normalizarFichaTienda(f, RIBERA).descarte).toMatch(/fuera de las D\.O\. del foco/);
  });

  it("la D.O. de la ficha manda sobre la de la categoría", () => {
    const f = parsearFichaEstructurada(fixture("prestashop17-ficha.html"), "https://ps.example/es/1-ejemplo-toro-2021", {});
    expect(normalizarFichaTienda(f, RIBERA).denominacion).toBe("toro");
  });
});

/** Cliente HTTP falso: sirve fixtures por URL y cuenta peticiones. */
function clienteFalso(paginas: Record<string, string>) {
  const pedidas: string[] = [];
  const http = {
    peticiones: 0,
    async comprobarRobots() {},
    async get(url: string) {
      http.peticiones++;
      pedidas.push(url);
      const texto = paginas[url];
      if (texto == null) throw new Error(`HTTP 404 en ${url}`);
      return { url, status: 200, texto };
    },
  };
  return { http, pedidas };
}

function contexto(http: unknown, limite: number | null = null): Contexto & { motivos: string[]; inesperados: string[] } {
  const motivos: string[] = [];
  const inesperados: string[] = [];
  return {
    fuenteSlug: "x",
    dryRun: true,
    limite,
    http: http as ClienteHttp,
    log: new Log(),
    db: null,
    fuenteId: null,
    contadores: { nuevos: 0, actualizados: 0, sinCambios: 0, descartados: 0, revision: 0, omitidas: 0, errores: 0 },
    rutaBodegas: null,
    salida: [],
    opciones: {},
    motivos,
    inesperados,
    marcarParcial: (m: string, o?: { esperado?: boolean }) => {
      motivos.push(m);
      if (!o?.esperado) inesperados.push(m);
    },
    esParcial: () => motivos.length > 0,
  };
}

describe("Vinissimus", () => {
  const tintos = VINISSIMUS.categorias.find((c) => c.tipo === "Tinto")!;
  const listado = () => parsearListado(fixture("vinissimus-listado-ribera.html"), VINISSIMUS, tintos);

  it("lee cada tarjeta del listado sin pedir fichas: precio rebajado, bodega, D.O. y uvas", () => {
    const l = listado();
    expect(l.total).toBe(259);
    expect(l.maxPagina).toBe(8);
    expect(l.fichas.map((f) => f.nombre)).toEqual(["Protos 27 2023", "Trus Crianza 2022", "Sembro 2024"]);
    const [protos, trus] = l.fichas;
    expect(protos).toMatchObject({
      url: "https://www.vinissimus.com/es/vino/protos-27/",
      sku: "protos-27",
      // Rebajado de 26,90 a 24,21: cuenta el precio que se paga.
      precio: 24.21,
      bodega: "Bodegas Protos",
      tipoTexto: "Tinto",
      anio: 2023,
      formatoMl: null,
      disponibilidad: "InStock",
      denominacion: { slug: "ribera-del-duero", nombre: "Ribera del Duero" },
    });
    expect(trus!.precio).toBe(15.9);
    expect(l.tarjetas).toHaveLength(3);
  });

  it("normaliza con el tipo del listado y la D.O. de la tarjeta", () => {
    const n = normalizarFichaTienda(listado().fichas[1]!, tintos);
    expect(n.descarte).toBeNull();
    expect(n.denominacion).toBe("ribera-del-duero");
    expect(n.vino).toMatchObject({ nombre: "Trus Crianza", tipo: "tinto", crianza: "crianza" });
    expect(n.anada.anio).toBe(2022);
    expect(n.idExterno).toBe("es/vino/trus-crianza");
  });

  it("región de otro país o sin D.O. del catálogo: fuera", () => {
    expect(denominacionVinissimus("Borgoña (Francia)")).toBe("fuera");
    expect(denominacionVinissimus("Corpinnat (España)")).toBe("fuera");
    // Español sin D.O.: se empareja, pero sin D.O.
    expect(denominacionVinissimus("Sin indicación geográfica (España)")).toEqual({ slug: "", nombre: "Sin indicación geográfica" });
    expect(denominacionVinissimus("Sin indicación geográfica (Italia)")).toBe("fuera");
    expect(denominacionVinissimus("Jerez-Manzanilla (España)")).toEqual({ slug: "jerez-xeres-sherry", nombre: "Jerez-Manzanilla" });
    expect(denominacionVinissimus("Cava (España)")).toEqual({ slug: "cava", nombre: "Cava" });
    expect(denominacionVinissimus(null)).toBeNull();
    const f = { ...listado().fichas[0]!, denominacionTexto: "Borgoña (Francia)", denominacion: denominacionVinissimus("Borgoña (Francia)") };
    expect(normalizarFichaTienda(f, tintos).descarte).toMatch(/fuera de las D.O. del catálogo/);
    const sinDo = { ...f, denominacion: denominacionVinissimus("Sin indicación geográfica (España)") };
    const n = normalizarFichaTienda(sinDo, tintos);
    expect(n.descarte).toBeNull();
    expect(n.denominacion).toBe("");
    const nada = { ...f, denominacionTexto: null, denominacion: null };
    expect(normalizarFichaTienda(nada, tintos).descarte).toMatch(/sin D.O. reconocida/);
  });

  it("precios con miles y sin céntimos raros", () => {
    expect(precioVinissimus("1.024,50 €")).toBe(1024.5);
    expect(precioVinissimus("39,95 ")).toBe(39.95);
    expect(precioVinissimus("")).toBeNull();
  });

  it("todas sus D.O. son slugs del catálogo (sin repetidos)", () => {
    expect(new Set(DENOMINACIONES_VINISSIMUS).size).toBe(DENOMINACIONES_VINISSIMUS.length);
    for (const s of DENOMINACIONES_VINISSIMUS) expect(s).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
});

describe("Ideavinos (Magento sin tipo en los datos)", () => {
  it("toma el tipo de la primera frase de la descripción", () => {
    const f = parsearFichaEstructurada(fixture("ideavinos-ficha.html"), "https://www.ideavinos.com/protos-roble.html", IDEAVINOS);
    expect(f).toMatchObject({ nombre: "Protos Roble 2025", precio: 9.5, bodega: "Protos", tipoTexto: "tinto", disponibilidad: "InStock" });
    const n = normalizarFichaTienda(f, IDEAVINOS.categorias[0]!);
    expect(n.descarte).toBeNull();
    expect(n.vino).toMatchObject({ nombre: "Protos Roble", tipo: "tinto", crianza: "roble" });
    expect(n.anada.anio).toBe(2025);
    // Sin la opción, la misma ficha no tiene tipo.
    expect(parsearFichaEstructurada(fixture("ideavinos-ficha.html"), "https://www.ideavinos.com/protos-roble.html", {}).tipoTexto).toBeNull();
  });

  it("solo la primera frase y solo la palabra del tipo", () => {
    expect(tipoEnDescripcion("Pruno es un vino tinto de Ribera.")).toBe("tinto");
    expect(tipoEnDescripcion("Leda es un gran vino blanco. Marida con vino tinto.")).toBe("blanco");
    expect(tipoEnDescripcion("Un clásico. Es un vino tinto.")).toBeNull();
    expect(tipoEnDescripcion(undefined)).toBeNull();
  });
});

describe("scraper (dry-run con HTTP falso)", () => {
  it("Vinissimus: solo listados, con ?cursor=N, y para al repetir productos", async () => {
    const pagina = fixture("vinissimus-listado-ribera.html");
    const tintos = VINISSIMUS.categorias.find((c) => c.tipo === "Tinto")!;
    const config: ConfigTienda = { ...VINISSIMUS, categorias: [tintos] };
    const { http, pedidas } = clienteFalso({
      "https://www.vinissimus.com/es/vinos/tinto/": pagina,
      "https://www.vinissimus.com/es/vinos/tinto/?cursor=36": pagina,
    });
    const ctx = contexto(http);
    await crearScraperTienda(config)(ctx);
    expect(pedidas).toEqual(["https://www.vinissimus.com/es/vinos/tinto/", "https://www.vinissimus.com/es/vinos/tinto/?cursor=36"]);
    expect(ctx.salida).toHaveLength(3);
  });

  it("Vinatis: solo pide listados y se para si ?page=N no pagina", async () => {
    const rioja = fixture("vinatis-listado-rioja.html");
    const config: ConfigTienda = { ...VINATIS, categorias: [VINATIS.categorias[1]!] };
    // La página 2 devuelve otra vez la 1 (page_number 1): no se adivina.
    const { http, pedidas } = clienteFalso({
      "https://www.vinatis.es/comprar-vino-rioja": rioja,
      "https://www.vinatis.es/comprar-vino-rioja?page=2": rioja,
    });
    const ctx = contexto(http);
    await crearScraperTienda(config)(ctx);
    expect(pedidas).toEqual(["https://www.vinatis.es/comprar-vino-rioja", "https://www.vinatis.es/comprar-vino-rioja?page=2"]);
    expect(ctx.salida).toHaveLength(5);
    expect(ctx.contadores.descartados).toBe(1);
    expect(ctx.motivos[0]).toMatch(/no pagina/);
  });

  it("PrestaShop: respeta el tope de peticiones y marca la ejecución parcial", async () => {
    const config: ConfigTienda = { ...VINOREA, categorias: [VINOREA.categorias[0]!], maxPeticiones: 3, maxPaginas: 1 };
    const listado = fixture("vinorea-listado-ribera.html");
    const ficha = fixture("vinorea-ficha-tamiz-roble.html");
    const urls = parsearListado(listado, config, config.categorias[0]!).tarjetas.map((t) => t.url);
    const { http, pedidas } = clienteFalso({
      "https://www.vinorea.com/do/ribera-del-duero/": listado,
      ...Object.fromEntries(urls.map((u) => [u, ficha])),
    });
    const ctx = contexto(http);
    await crearScraperTienda(config)(ctx);
    expect(pedidas).toHaveLength(3);
    expect(ctx.salida).toHaveLength(2);
    expect(ctx.motivos.some((m) => /Tope de 3 peticiones/.test(m))).toBe(true);
    // El tope es un corte previsto: no pone la ejecución en rojo (el paginador sí, por maxPaginas: 1).
    expect(ctx.inesperados.some((m) => /Tope/.test(m))).toBe(false);
  });

  it("página 1 sin productos (web cambiada, como Vinorea el 2026-11-12): parcial no esperado", async () => {
    const config: ConfigTienda = { ...VINOREA, categorias: [VINOREA.categorias[0]!, VINOREA.categorias[1]!] };
    // HTML de la web antigua (PrestaShop 1.6) servido en la ruta nueva: los selectores de la
    // configuración no encuentran ningún producto.
    const viejo = fixture("prestashop16-listado.html").replace(/ul class="product_list[^"]*"/, 'ul class="otra-cosa"');
    const { http } = clienteFalso({
      "https://www.vinorea.com/do/ribera-del-duero/": viejo,
      "https://www.vinorea.com/do/rioja/": viejo,
    });
    const ctx = contexto(http);
    await crearScraperTienda(config)(ctx);
    expect(ctx.salida).toEqual([]);
    expect(ctx.inesperados).toHaveLength(2);
    expect(ctx.inesperados[0]).toMatch(/página 1 de Ribera del Duero no tiene productos/);
  });
});

describe("QuieroVinos (PrestaShop 8, tema propio)", () => {
  const rioja = QUIEROVINOS.categorias.find((c) => c.ruta.endsWith("/do/rioja"))!;

  it("lee las tarjetas por el título (no por el enlace de la imagen) y el paginador", () => {
    const l = parsearListado(fixture("quierovinos-listado-rioja.html"), QUIEROVINOS, rioja);
    expect(l.tarjetas).toEqual([
      { url: "https://www.quierovinos.com/es/comprar-vinos-online/tinto/lan-d-12-crianza-magnum.html", nombre: "Lan D-12 Crianza Magnum 2023" },
      { url: "https://www.quierovinos.com/es/comprar-vinos-online/tinto/cune-crianza.html", nombre: "Cune Crianza 2020" },
    ]);
    expect(l.maxPagina).toBe(42);
  });

  it("lee la ficha técnica en mosaico (`li.detail`): tipo, D.O., productor, capacidad y añada", () => {
    const url = "https://www.quierovinos.com/es/comprar-vinos-online/tinto/abel-mendoza-graciano-grano-a-grano.html";
    const f = parsearFichaEstructurada(fixture("quierovinos-ficha.html"), url, QUIEROVINOS);
    expect(f).toMatchObject({ bodega: "Abel Mendoza", precio: 51.45, tipoTexto: "Vino Tinto", denominacionTexto: "D.O. Rioja", anio: 2023, formatoMl: 750, grado: 13 });
    const n = normalizarFichaTienda(f, rioja);
    expect(n.descarte).toBeNull();
    expect(n.vino).toMatchObject({ nombre: "Abel Mendoza Graciano Grano a Grano", tipo: "tinto" });
    expect(n.denominacion).toBe("rioja");
  });

  it("todas sus D.O. existen entre las que guarda la tienda", () => {
    for (const c of QUIEROVINOS.categorias) {
      expect([...(QUIEROVINOS.denominacionesExtra ?? []), "ribera-del-duero", "rioja", "rueda", "toro", "bierzo", "priorat", "navarra", "cigales"]).toContain(c.denominacion);
    }
  });
});

describe("D.O. de la ficha frente a la categoría", () => {
  const montsant: CategoriaTienda = { denominacion: "montsant", nombre: "Montsant", ruta: "/do/montsant" };

  it("«D.O. Montsant» en el listado de Montsant es la D.O. de la categoría, no «fuera del foco»", () => {
    expect(nombraCategoria("D.O. Montsant", montsant)).toBe(true);
    expect(nombraCategoria("D.O. Priorat", montsant)).toBe(false);
    expect(nombraCategoria("D.O. Jerez-Xérès-Sherry", { denominacion: "jerez-xeres-sherry", nombre: "Jerez", ruta: "/" })).toBe(true);
    const f = parsearFichaEstructurada(fixture("quierovinos-ficha.html"), "https://www.quierovinos.com/es/x.html", QUIEROVINOS);
    expect(normalizarFichaTienda({ ...f, denominacionTexto: "D.O. Montsant" }, montsant)).toMatchObject({ descarte: null, denominacion: "montsant" });
    expect(normalizarFichaTienda({ ...f, denominacionTexto: "D.O. Terra Alta" }, montsant).descarte).toMatch(/fuera/);
  });

  it("en un listado general (Vinatis «España») la D.O. sale del producto, entre todas las del catálogo", () => {
    expect(denominacionPorNombre("DO Valle de la Orotava")).toEqual({ slug: "valle-de-la-orotava", nombre: "DO Valle de la Orotava" });
    expect(denominacionPorNombre("DOCa Rioja")).toMatchObject({ slug: "rioja" });
    expect(denominacionPorNombre("DO Vino de la Tierra de Castilla y León")).toMatchObject({ slug: "castilla-y-leon" });
    expect(denominacionPorNombre("IGP Mallorca")).toMatchObject({ slug: "mallorca" });
    expect(denominacionPorNombre("DO Corpinnat")).toBe("fuera");
    expect(denominacionPorNombre(null)).toBeNull();
    const espana = VINATIS.categorias.find((c) => c.nombre === "España")!;
    const f = parsearFichaEstructurada(fixture("quierovinos-ficha.html"), "https://www.vinatis.es/x", {});
    expect(normalizarFichaTienda({ ...f, denominacionTexto: "DO Manchuela" }, espana)).toMatchObject({ descarte: null, denominacion: "manchuela" });
    expect(normalizarFichaTienda({ ...f, denominacionTexto: "DO Corpinnat" }, espana).descarte).toMatch(/fuera/);
  });
});

describe("rotación de fichas", () => {
  it("primero las nunca vistas (en su orden), después las vistas hace más tiempo", () => {
    const e = (p: string) => ({ url: `https://t.example/${p}.html` });
    const vistos = new Map([["b", "2026-12-01T00:00:00Z"], ["c", "2026-11-01T00:00:00Z"]]);
    expect(ordenarPorAntiguedad([e("b"), e("a"), e("c"), e("d")], vistos).map((x) => x.url)).toEqual(
      ["a", "d", "c", "b"].map((p) => `https://t.example/${p}.html`),
    );
  });
});
