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
    // Todo lo español (2026-12-10): la D.O. sale de `appellation` de cada producto, entre todas las
    // del catálogo; Corpinnat y las que no están se descartan.
    { denominacion: "", nombre: "España", ruta: "/comprar-vino-espana" },
  ],
  denominacionesExtra: DENOMINACIONES_VINISSIMUS,
  paramPagina: "page",
  // Solo listados (35 productos por página con todos los datos): ~60 peticiones con España.
  maxPeticiones: 150,
  maxPaginas: 100,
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
    // Más D.O. de su menú (2026-12-10).
    { denominacion: "cava", nombre: "Cava", ruta: "/do/cava/" },
    { denominacion: "rias-baixas", nombre: "Rías Baixas", ruta: "/do/rias-baixas/" },
    { denominacion: "jumilla", nombre: "Jumilla", ruta: "/do/jumilla/" },
    { denominacion: "alicante", nombre: "Alicante", ruta: "/do/alicante/" },
    { denominacion: "montilla-moriles", nombre: "Montilla-Moriles", ruta: "/do/montilla-moriles/" },
    { denominacion: "castilla-y-leon", nombre: "Castilla y León", ruta: "/do/castilla-y-leon/" },
  ],
  denominacionesExtra: ["cava", "rias-baixas", "jumilla", "alicante", "montilla-moriles", "castilla-y-leon"],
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
  // Una petición por ficha: ~900 hoy (Ribera 193); ~3 h a 10–14 s. Si no da para todo, rota.
  rotarFichas: true,
  maxPeticiones: 1000,
  maxPaginas: 15,
  pausaMs: PAUSA,
};

/**
 * QuieroVinos (PrestaShop 8 con tema propio, auditada el 2026-12-10; SOURCES §4.8): listados
 * `/es/clasificacion-vinos/do/<d.o.>?page=N` (12 por página) y fichas con JSON-LD (marca = bodega)
 * y ficha técnica en mosaico (`li.detail`: D.O., productor, capacidad, añada). ~3.000 fichas
 * españolas: cada ejecución pide primero las nunca vistas o vistas hace más tiempo.
 */
export const QUIEROVINOS: ConfigTienda = {
  slug: "quierovinos",
  nombre: "QuieroVinos",
  base: "https://www.quierovinos.com",
  plataforma: "prestashop",
  categorias: [
    { denominacion: "ribera-del-duero", nombre: "Ribera del Duero", ruta: "/es/clasificacion-vinos/do/ribera-del-duero" },
    { denominacion: "rioja", nombre: "Rioja", ruta: "/es/clasificacion-vinos/do/rioja" },
    { denominacion: "rioja", nombre: "Rioja", ruta: "/es/clasificacion-vinos/do/rioja-alavesa" },
    { denominacion: "rioja", nombre: "Rioja", ruta: "/es/clasificacion-vinos/do/calificada-rioja" },
    { denominacion: "rueda", nombre: "Rueda", ruta: "/es/clasificacion-vinos/do/rueda" },
    { denominacion: "toro", nombre: "Toro", ruta: "/es/clasificacion-vinos/do/toro" },
    { denominacion: "bierzo", nombre: "Bierzo", ruta: "/es/clasificacion-vinos/do/bierzo" },
    { denominacion: "priorat", nombre: "Priorat", ruta: "/es/clasificacion-vinos/do/priorat" },
    { denominacion: "navarra", nombre: "Navarra", ruta: "/es/clasificacion-vinos/do/do-navarra" },
    { denominacion: "cigales", nombre: "Cigales", ruta: "/es/clasificacion-vinos/do/cigales" },
    { denominacion: "cava", nombre: "Cava", ruta: "/es/clasificacion-vinos/do/denominacion-cava" },
    { denominacion: "penedes", nombre: "Penedès", ruta: "/es/clasificacion-vinos/do/penedes" },
    { denominacion: "penedes", nombre: "Penedès", ruta: "/es/clasificacion-vinos/do/classic-penedes" },
    { denominacion: "rias-baixas", nombre: "Rías Baixas", ruta: "/es/clasificacion-vinos/do/rias-baixas" },
    { denominacion: "ribeira-sacra", nombre: "Ribeira Sacra", ruta: "/es/clasificacion-vinos/do/ribeira-sacra" },
    { denominacion: "ribeiro", nombre: "Ribeiro", ruta: "/es/clasificacion-vinos/do/ribeiro" },
    { denominacion: "valdeorras", nombre: "Valdeorras", ruta: "/es/clasificacion-vinos/do/valdeorras" },
    { denominacion: "monterrei", nombre: "Monterrei", ruta: "/es/clasificacion-vinos/do/monterrei" },
    { denominacion: "montsant", nombre: "Montsant", ruta: "/es/clasificacion-vinos/do/montsant" },
    { denominacion: "terra-alta", nombre: "Terra Alta", ruta: "/es/clasificacion-vinos/do/terra-alta" },
    { denominacion: "emporda", nombre: "Empordà", ruta: "/es/clasificacion-vinos/do/emporda" },
    { denominacion: "costers-del-segre", nombre: "Costers del Segre", ruta: "/es/clasificacion-vinos/do/costers-del-segre" },
    { denominacion: "conca-de-barbera", nombre: "Conca de Barberà", ruta: "/es/clasificacion-vinos/do/conca-de-barbera" },
    { denominacion: "pla-de-bages", nombre: "Pla de Bages", ruta: "/es/clasificacion-vinos/do/pla-de-bages" },
    { denominacion: "alella", nombre: "Alella", ruta: "/es/clasificacion-vinos/do/alella" },
    { denominacion: "cataluna", nombre: "Cataluña", ruta: "/es/clasificacion-vinos/do/do-cataluna" },
    { denominacion: "tarragona", nombre: "Tarragona", ruta: "/es/clasificacion-vinos/do/do-tarragona" },
    { denominacion: "somontano", nombre: "Somontano", ruta: "/es/clasificacion-vinos/do/somontano" },
    { denominacion: "campo-de-borja", nombre: "Campo de Borja", ruta: "/es/clasificacion-vinos/do/campo-de-borja" },
    { denominacion: "carinena", nombre: "Cariñena", ruta: "/es/clasificacion-vinos/do/carinena" },
    { denominacion: "calatayud", nombre: "Calatayud", ruta: "/es/clasificacion-vinos/do/calatayud" },
    { denominacion: "jumilla", nombre: "Jumilla", ruta: "/es/clasificacion-vinos/do/jumilla" },
    { denominacion: "yecla", nombre: "Yecla", ruta: "/es/clasificacion-vinos/do/yecla" },
    { denominacion: "bullas", nombre: "Bullas", ruta: "/es/clasificacion-vinos/do/bullas" },
    { denominacion: "alicante", nombre: "Alicante", ruta: "/es/clasificacion-vinos/do/do-alicante" },
    { denominacion: "valencia", nombre: "Valencia", ruta: "/es/clasificacion-vinos/do/do-valencia" },
    { denominacion: "utiel-requena", nombre: "Utiel-Requena", ruta: "/es/clasificacion-vinos/do/utiel-requena" },
    { denominacion: "manchuela", nombre: "Manchuela", ruta: "/es/clasificacion-vinos/do/manchuela" },
    { denominacion: "almansa", nombre: "Almansa", ruta: "/es/clasificacion-vinos/do/almansa" },
    { denominacion: "la-mancha", nombre: "La Mancha", ruta: "/es/clasificacion-vinos/do/la-mancha" },
    { denominacion: "valdepenas", nombre: "Valdepeñas", ruta: "/es/clasificacion-vinos/do/valdepenas" },
    { denominacion: "mentrida", nombre: "Méntrida", ruta: "/es/clasificacion-vinos/do/mentrida" },
    { denominacion: "vinos-de-madrid", nombre: "Vinos de Madrid", ruta: "/es/clasificacion-vinos/do/vinos-de-madrid" },
    { denominacion: "cebreros", nombre: "Cebreros", ruta: "/es/clasificacion-vinos/do/dop-cebreros" },
    { denominacion: "arlanza", nombre: "Arlanza", ruta: "/es/clasificacion-vinos/do/arlanza" },
    { denominacion: "arribes", nombre: "Arribes", ruta: "/es/clasificacion-vinos/do/arribes" },
    { denominacion: "sierra-de-salamanca", nombre: "Sierra de Salamanca", ruta: "/es/clasificacion-vinos/do/sierra-de-salamanca" },
    { denominacion: "tierra-del-vino-de-zamora", nombre: "Tierra del Vino de Zamora", ruta: "/es/clasificacion-vinos/do/tierra-del-vino-de-zamora" },
    { denominacion: "jerez-xeres-sherry", nombre: "Jerez", ruta: "/es/clasificacion-vinos/do/jerez-xeres-sherry-y-manzanilla-sanlucar-de-barrameda" },
    { denominacion: "montilla-moriles", nombre: "Montilla-Moriles", ruta: "/es/clasificacion-vinos/do/montilla-moriles" },
    { denominacion: "condado-de-huelva", nombre: "Condado de Huelva", ruta: "/es/clasificacion-vinos/do/condado-de-huelva" },
    { denominacion: "malaga", nombre: "Málaga", ruta: "/es/clasificacion-vinos/do/malaga-sierras-de-malaga-y-pasas-de-malaga" },
    { denominacion: "sierras-de-malaga", nombre: "Sierras de Málaga", ruta: "/es/clasificacion-vinos/do/sierras-de-malaga" },
    { denominacion: "getariako-txakolina", nombre: "Getariako Txakolina", ruta: "/es/clasificacion-vinos/do/getariako-txakolina" },
    { denominacion: "arabako-txakolina", nombre: "Arabako Txakolina", ruta: "/es/clasificacion-vinos/do/arabako-txakolina" },
    { denominacion: "binissalem", nombre: "Binissalem", ruta: "/es/clasificacion-vinos/do/binissalem-mallorca" },
    { denominacion: "mallorca", nombre: "Mallorca", ruta: "/es/clasificacion-vinos/do/tierra-de-mallorca" },
    { denominacion: "formentera", nombre: "Formentera", ruta: "/es/clasificacion-vinos/do/formentera" },
    { denominacion: "el-hierro", nombre: "El Hierro", ruta: "/es/clasificacion-vinos/do/do-el-hierro" },
    { denominacion: "tacoronte-acentejo", nombre: "Tacoronte-Acentejo", ruta: "/es/clasificacion-vinos/do/do-tacoronte-acentejo" },
    { denominacion: "ycoden-daute-isora", nombre: "Ycoden-Daute-Isora", ruta: "/es/clasificacion-vinos/do/ycoden-daute-isora" },
    { denominacion: "el-terrerazo", nombre: "El Terrerazo", ruta: "/es/clasificacion-vinos/do/el-terrerazo" },
    { denominacion: "pago-de-arinzano", nombre: "Pago de Arínzano", ruta: "/es/clasificacion-vinos/do/do-pago-de-arinzano" },
    { denominacion: "pago-de-otazu", nombre: "Pago de Otazu", ruta: "/es/clasificacion-vinos/do/dop-pago-de-otazu" },
    { denominacion: "ayles", nombre: "Aylés", ruta: "/es/clasificacion-vinos/do/pago-de-ayles" },
    { denominacion: "3-riberas", nombre: "3 Riberas", ruta: "/es/clasificacion-vinos/do/3-riberas" },
    { denominacion: "castilla", nombre: "Castilla", ruta: "/es/clasificacion-vinos/do/vinos-de-la-tierra-de-castilla" },
    { denominacion: "castilla-y-leon", nombre: "Castilla y León", ruta: "/es/clasificacion-vinos/do/vinos-de-la-tierra-de-castilla-y-leon" },
    { denominacion: "cadiz", nombre: "Cádiz", ruta: "/es/clasificacion-vinos/do/vt-cadiz" },
    { denominacion: "extremadura", nombre: "Extremadura", ruta: "/es/clasificacion-vinos/do/vt-extremadura" },
    { denominacion: "isla-de-menorca", nombre: "Isla de Menorca", ruta: "/es/clasificacion-vinos/do/vt-illa-de-menorca" },
    { denominacion: "valles-de-sadacia", nombre: "Valles de Sadacia", ruta: "/es/clasificacion-vinos/do/igp-valles-de-sadacia" },
    { denominacion: "valdejalon", nombre: "Valdejalón", ruta: "/es/clasificacion-vinos/do/igp-valdejalon" },
    { denominacion: "valle-del-cinca", nombre: "Valle del Cinca", ruta: "/es/clasificacion-vinos/do/valle-del-cinca" },
  ],
  denominacionesExtra: ["3-riberas", "alella", "alicante", "almansa", "arabako-txakolina", "arlanza", "arribes", "ayles", "binissalem", "bullas", "cadiz", "calatayud", "campo-de-borja", "carinena", "castilla", "castilla-y-leon", "cataluna", "cava", "cebreros", "conca-de-barbera", "condado-de-huelva", "costers-del-segre", "el-hierro", "el-terrerazo", "emporda", "extremadura", "formentera", "getariako-txakolina", "isla-de-menorca", "jerez-xeres-sherry", "jumilla", "la-mancha", "malaga", "mallorca", "manchuela", "mentrida", "monterrei", "montilla-moriles", "montsant", "pago-de-arinzano", "pago-de-otazu", "penedes", "pla-de-bages", "rias-baixas", "ribeira-sacra", "ribeiro", "sierra-de-salamanca", "sierras-de-malaga", "somontano", "tacoronte-acentejo", "tarragona", "terra-alta", "tierra-del-vino-de-zamora", "utiel-requena", "valdejalon", "valdeorras", "valdepenas", "valencia", "valle-del-cinca", "valles-de-sadacia", "vinos-de-madrid", "ycoden-daute-isora", "yecla"],
  paramPagina: "page",
  rotarFichas: true,
  // ~300 listados + fichas hasta el tope: ~3,5 h a 10–14 s.
  maxPeticiones: 1000,
  maxPaginas: 60,
  pausaMs: PAUSA,
};

export const TIENDAS: ConfigTienda[] = [VINATIS, VINOREA, VINISSIMUS, IDEAVINOS, QUIEROVINOS];
