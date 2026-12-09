// Tiendas dadas de alta (auditadas el 2026-11-10; ver docs/SOURCES.md §4.6).
// Descartadas en el audit: Vila Viniteca (aviso legal prohíbe extraer datos), Mariskal (no vende
// vino) y Coalla Gourmet (robots.txt veta por nombre a Scrapy y a bots de IA).
import type { ConfigTienda } from "./tipos.ts";
import { DENOMINACIONES_VINISSIMUS, POR_PAGINA_VINISSIMUS } from "./vinissimus.ts";

/** ≥ 10 s entre peticiones: Vinopremier nos bloqueó la IP pidiendo cada 3–7 s. */
const PAUSA = { minMs: 10_000, maxMs: 14_000 };

export const VINATIS: ConfigTienda = {
  slug: "vinatis",
  nombre: "Vinatis",
  base: "https://www.vinatis.es",
  plataforma: "vinatis",
  // Vinatis solo tiene categoría propia para estas D.O. del foco (sitemap de categorías, 2026-11-10).
  categorias: [
    { denominacion: "ribera-del-duero", nombre: "Ribera del Duero", ruta: "/comprar-vino-ribera-del-duero" },
    { denominacion: "rioja", nombre: "Rioja", ruta: "/comprar-vino-rioja" },
    { denominacion: "bierzo", nombre: "Bierzo", ruta: "/comprar-vino-denominacion-bierzo" },
  ],
  paramPagina: "page",
  // Solo listados (35 productos por página con todos los datos): ~10 peticiones hoy.
  maxPeticiones: 60,
  maxPaginas: 10,
  pausaMs: PAUSA,
};

export const VINOREA: ConfigTienda = {
  slug: "vinorea",
  nombre: "Vinorea",
  base: "https://www.vinorea.com",
  plataforma: "prestashop",
  // PrestaShop 8 (tema Hummingbird) desde ~2026-11-11: categorías `/do/<d.o.>/` (antes
  // `/vino/espana/<d.o.>/`, que ahora redirige con 301). Son las D.O. del foco que enlaza su menú.
  categorias: [
    { denominacion: "ribera-del-duero", nombre: "Ribera del Duero", ruta: "/do/ribera-del-duero/" },
    { denominacion: "rioja", nombre: "Rioja", ruta: "/do/rioja/" },
    { denominacion: "rueda", nombre: "Rueda", ruta: "/do/rueda/" },
    { denominacion: "bierzo", nombre: "Bierzo", ruta: "/do/bierzo/" },
  ],
  // `?page=N`, 36 por página. La bodega y la D.O. salen de la ficha técnica (`dl.vnr-sheet`).
  paramPagina: "page",
  // ~200 fichas + ~10 listados hoy.
  maxPeticiones: 700,
  maxPaginas: 30,
  pausaMs: PAUSA,
};

/**
 * Vinissimus (auditada el 2026-12-09; SOURCES §4.2): listados por color de toda la tienda y la
 * D.O. de cada tarjeta (las de otros países se descartan). Solo listados, sin fichas.
 */
export const VINISSIMUS: ConfigTienda = {
  slug: "vinissimus",
  nombre: "Vinissimus",
  base: "https://www.vinissimus.com",
  plataforma: "vinissimus",
  // Del más concreto al más general: un producto que sale en dos listados se queda con el primero.
  categorias: [
    { denominacion: "", nombre: "Espumosos", ruta: "/es/vinos/espumoso/", tipo: "Espumoso" },
    { denominacion: "", nombre: "Generosos", ruta: "/es/vinos/generoso/", tipo: "Generoso" },
    { denominacion: "", nombre: "Dulces", ruta: "/es/vinos/dulce/", tipo: "Dulce" },
    { denominacion: "", nombre: "Rosados", ruta: "/es/vinos/rosado/", tipo: "Rosado" },
    { denominacion: "", nombre: "Blancos", ruta: "/es/vinos/blanco/", tipo: "Blanco" },
    { denominacion: "", nombre: "Tintos", ruta: "/es/vinos/tinto/", tipo: "Tinto" },
  ],
  paramPagina: "cursor",
  porPagina: POR_PAGINA_VINISSIMUS,
  denominacionesExtra: DENOMINACIONES_VINISSIMUS,
  // ~4.800 vinos / 36 por página ≈ 140 listados hoy; ~30 min a 10–14 s.
  maxPeticiones: 260,
  maxPaginas: 120,
  pausaMs: PAUSA,
};

/**
 * Ideavinos (Magento 2 tras Cloudflare, auditada el 2026-12-09): listados `/denominacion/<d.o.>`
 * con `?p=N` (60 por página) y fichas con JSON-LD y ficha técnica.
 */
export const IDEAVINOS: ConfigTienda = {
  slug: "ideavinos",
  nombre: "Ideavinos",
  base: "https://www.ideavinos.com",
  plataforma: "magento",
  categorias: [
    { denominacion: "ribera-del-duero", nombre: "Ribera del Duero", ruta: "/denominacion/ribera-del-duero" },
    { denominacion: "rioja", nombre: "Rioja", ruta: "/denominacion/rioja" },
    { denominacion: "rueda", nombre: "Rueda", ruta: "/denominacion/rueda" },
    { denominacion: "toro", nombre: "Toro", ruta: "/denominacion/toro" },
    { denominacion: "bierzo", nombre: "Bierzo", ruta: "/denominacion/bierzo" },
    { denominacion: "priorat", nombre: "Priorat", ruta: "/denominacion/priorat" },
    { denominacion: "navarra", nombre: "Navarra", ruta: "/denominacion/navarra" },
    { denominacion: "cigales", nombre: "Cigales", ruta: "/denominacion/cigales" },
    // Fuera del foco, pero con mucho catálogo nuestro (vinos por D.O., 2026-12-09).
    { denominacion: "cava", nombre: "Cava", ruta: "/denominacion/cava" },
    { denominacion: "penedes", nombre: "Penedès", ruta: "/denominacion/penedes" },
    { denominacion: "rias-baixas", nombre: "Rías Baixas", ruta: "/denominacion/rias-baixas" },
    { denominacion: "somontano", nombre: "Somontano", ruta: "/denominacion/somontano" },
    { denominacion: "jumilla", nombre: "Jumilla", ruta: "/denominacion/jumilla" },
    { denominacion: "la-mancha", nombre: "La Mancha", ruta: "/denominacion/la-mancha" },
    { denominacion: "montsant", nombre: "Montsant", ruta: "/denominacion/montsant" },
    { denominacion: "valdeorras", nombre: "Valdeorras", ruta: "/denominacion/valdeorras" },
  ],
  denominacionesExtra: ["cava", "penedes", "rias-baixas", "somontano", "jumilla", "la-mancha", "montsant", "valdeorras"],
  // La ficha no trae el color en sus datos: sale de «… es un vino tinto de…».
  tipoEnDescripcion: true,
  // Una petición por ficha: ~900 hoy (Ribera 193); ~3 h a 10–14 s.
  maxPeticiones: 1000,
  maxPaginas: 15,
  pausaMs: PAUSA,
};

export const TIENDAS: ConfigTienda[] = [VINATIS, VINOREA, VINISSIMUS, IDEAVINOS];
