import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Contexto } from "../../lib/ejecucion.ts";
import { provinciaDeCodigoPostal } from "../../lib/geo.ts";
import { decodificarCuerpo } from "../../lib/http.ts";
import { Log } from "../../lib/log.ts";
import * as alicante from "./alicante.ts";
import * as arlanza from "./arlanza.ts";
import * as bierzo from "./bierzo.ts";
import * as binissalem from "./binissalem.ts";
import * as bullas from "./bullas.ts";
import * as calatayud from "./calatayud.ts";
import * as carinena from "./carinena.ts";
import * as cava from "./cava.ts";
import * as cigales from "./cigales.ts";
import { crearScraperConsejo, fichaDesdeListado } from "./comun/ejecutar.ts";
import { candidatosSlug, hechosConsejo, vinculoDudosoPorDominio } from "./comun/guardar.ts";
import { limpiarMarcas, municipioDe, normalizarBodega, provinciaDe, provinciaDeTexto, webPropia } from "./comun/normalizar.ts";
import type { DefinicionConsejo, EntradaListado } from "./comun/tipos.ts";
import { CONSEJOS } from "./index.ts";
import * as costersSegre from "./costers-segre.ts";
import * as emporda from "./emporda.ts";
import * as jerez from "./jerez.ts";
import * as jumilla from "./jumilla.ts";
import * as laMancha from "./la-mancha.ts";
import * as leon from "./leon.ts";
import * as monterrei from "./monterrei.ts";
import * as montillaMoriles from "./montilla-moriles.ts";
import * as montsant from "./montsant.ts";
import * as penedes from "./penedes.ts";
import * as priorat from "./priorat.ts";
import * as riberaGuadiana from "./ribera-guadiana.ts";
import * as ribeiro from "./ribeiro.ts";
import * as riasBaixas from "./rias-baixas.ts";
import * as ribeiraSacra from "./ribeira-sacra.ts";
import * as rueda from "./rueda.ts";
import * as somontano from "./somontano.ts";
import * as toro from "./toro.ts";
import * as yecla from "./yecla.ts";

const fixture = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");
const fixtureBytes = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url));

describe("provincia y municipio", () => {
  it("provincia por código postal", () => {
    expect(provinciaDeCodigoPostal("49882")).toBe("Zamora");
    expect(provinciaDeCodigoPostal("24401")).toBe("León");
    expect(provinciaDeCodigoPostal("43737")).toBe("Tarragona");
    expect(provinciaDeCodigoPostal("40450")).toBe("Segovia");
    expect(provinciaDeCodigoPostal("01300")).toBe("Álava");
    expect(provinciaDeCodigoPostal("52001")).toBe("Melilla");
    expect(provinciaDeCodigoPostal("53000")).toBeNull();
    expect(provinciaDeCodigoPostal("4988")).toBeNull();
    expect(provinciaDeCodigoPostal(null)).toBeNull();
  });

  it("provincia: CP, luego tabla de municipios, luego texto de la fuente; nunca por defecto", () => {
    const tabla = { nieva: "Segovia" };
    expect(provinciaDe("47490", "Nieva", null, tabla)).toBe("Valladolid");
    expect(provinciaDe(null, "Nieva", null, tabla)).toBe("Segovia");
    expect(provinciaDe(null, "Otro", "(Zamora)", tabla)).toBe("Zamora");
    expect(provinciaDe(null, "Otro", null, tabla)).toBeNull();
    expect(provinciaDeTexto("León, España")).toBe("León");
    expect(provinciaDeTexto("VALLADOLID")).toBe("Valladolid");
    expect(provinciaDeTexto("Spain")).toBeNull();
  });

  it("municipio con alias y capitalización", () => {
    expect(municipioDe("TORROJA", priorat.ALIAS_MUNICIPIO)).toBe("Torroja del Priorat");
    expect(municipioDe("Vilella Baixa", priorat.ALIAS_MUNICIPIO)).toBe("La Vilella Baixa");
    expect(municipioDe("SAN ROMÁN DE HORNIJA")).toBe("San Román de Hornija");
    expect(municipioDe("  ")).toBeNull();
  });

  it("web propia: ni redes sociales ni la web del consejo", () => {
    expect(webPropia("www.bodegajaviersanz.com")).toBe("http://www.bodegajaviersanz.com");
    expect(webPropia("https://es-es.facebook.com/BodegasClavidor")).toBeNull();
    expect(webPropia("https://www.dotoro.com/bodegas/x/")).toBeNull();
    expect(webPropia(null)).toBeNull();
  });

  it("marcas sin duplicados ni vacías", () => {
    expect(limpiarMarcas(["Termes", " termes.", "", "Numanthia"])).toEqual(["Termes", "Numanthia"]);
  });
});

describe("Toro", () => {
  it("listado: fichas únicas, relativas incluidas", () => {
    expect(toro.parsearListado(fixture("toro-listado.html")).map((e) => e.datos.id_externo)).toEqual([
      "slug:a-velasco-e-hijos-s-l",
      "slug:bodegas-numanthia",
      "slug:vina-zangarron-s-l",
    ]);
  });

  it("ficha: etiquetas, dirección partida, marcas y web", () => {
    const url = "https://www.dotoro.com/bodegas/bodegas-numanthia/";
    const f = toro.parsearFicha(fixture("toro-ficha-numanthia.html"), { url, datos: { id_externo: "slug:bodegas-numanthia" } });
    expect(f).toMatchObject({
      nombre: "BODEGA NUMANTHIA",
      direccion: "C/ Real S/N",
      codigo_postal: "49882",
      municipio: "Valdefinjas",
      provincia_texto: "Zamora",
      web: "https://www.numanthia.com",
      telefono: "980 699 147",
      email: "contact@numanthia.com",
      marcas: ["Numanthia", "Termes", "Termanthia"],
      extra: { anio_inscripcion: 2000 },
    });
    const n = normalizarBodega(f, toro.consejoToro);
    expect(n.campos).toMatchObject({ nombre: "Bodega Numanthia", provincia: "Zamora", comunidad: "Castilla y León", telefono: "+34 980 699 147" });
    expect(n.datos.claves_marcas).toEqual(["numanthia", "termes", "termanthia"]);
  });

  it("municipio limpio y provincia por tabla (Villafranca de Duero es Valladolid)", () => {
    expect(toro.limpiarMunicipio("Pedrosa del Rey: Pago de Villaester de Arriba")).toBe("Pedrosa del Rey");
    expect(toro.limpiarMunicipio("Toro, Toro")).toBe("Toro");
    const f = fichaDesdeListado({ url: "u", datos: { id_externo: "slug:x", nombre: "Campiña, S. Coop. CyL", municipio: "Villafranca de Duero", provincia_texto: "Zamora" } });
    expect(normalizarBodega(f, toro.consejoToro).campos).toMatchObject({ nombre: "Campiña", provincia: "Valladolid" });
  });

  it("partirMarcas", () => {
    expect(toro.partirMarcas("Vega Saúco, Wences / Adoremus y Selección")).toEqual(["Vega Saúco", "Wences", "Adoremus", "Selección"]);
    expect(toro.partirMarcas(null)).toEqual([]);
  });
});

describe("Cigales", () => {
  it("listado: municipio del encabezado anterior", () => {
    const es = cigales.parsearListado(fixture("cigales-listado.html"));
    expect(es.map((e) => [e.datos.nombre, e.datos.municipio])).toEqual([
      ["Bodegas Thesaurus", "Cigales"],
      ["Bodegas Protos", "Cubillas de Santa Marta"],
      ["Bodegas Sinforiano", "Trigueros"],
    ]);
  });

  it("ficha: marcas y contacto; la dirección de la sede (otro municipio) no se usa como dirección", () => {
    const url = "https://do-cigales.es/bodegas/bodegas-protos/";
    const f = cigales.parsearFicha(fixture("cigales-ficha-protos.html"), {
      url, datos: { id_externo: "slug:bodegas-protos", nombre: "Bodegas Protos", municipio: "Cubillas de Santa Marta" },
    });
    expect(f).toMatchObject({
      nombre: "Bodegas Protos",
      direccion: null,
      codigo_postal: null,
      municipio: "Cubillas de Santa Marta",
      web: "https://www.bodegasprotos.com/",
      telefono: "+34 983 878011",
      email: "contacto@bodegasprotos.com",
      marcas: ["Protos Clarete", "Aire de Protos", "Protos Rosé"],
      extra: { direccion_contacto: "Cam. Bodegas Protos, 24-28, 47300 Peñafiel, Valladolid" },
    });
    expect(JSON.stringify(f)).not.toContain("persona de contacto");
    expect(normalizarBodega(f, cigales.consejoCigales).campos.provincia).toBe("Valladolid");
  });

  it("alias de municipio y Dueñas en Palencia", () => {
    const base = fichaDesdeListado({ url: "u", datos: { id_externo: "slug:x", nombre: "X", municipio: "Trigueros" } });
    expect(normalizarBodega(base, cigales.consejoCigales).campos).toMatchObject({ municipio: "Trigueros del Valle", provincia: "Valladolid" });
    const duenas = { ...base, municipio: "Dueñas" };
    expect(normalizarBodega(duenas, cigales.consejoCigales).campos.provincia).toBe("Palencia");
  });

  it("partirDireccion", () => {
    expect(cigales.partirDireccion("Ctra. Cigales, s/n, 47270 Cigales, Valladolid")).toEqual({
      calle: "Ctra. Cigales, s/n", cp: "47270", municipio: "Cigales", provincia: "Valladolid",
    });
    expect(cigales.partirDireccion("Camino viejo")).toEqual({ calle: "Camino viejo", cp: null, municipio: null, provincia: null });
  });
});

describe("Bierzo", () => {
  it("listado: URLs absolutas por <base>, sin el buscador ni duplicados", () => {
    const es = bierzo.parsearListado(fixture("bierzo-listado.html"));
    expect(es.map((e) => e.url)).toEqual([
      "https://www.crdobierzo.es/es/bodegas-y-vinos/13-vinas/108/",
      "https://www.crdobierzo.es/es/bodegas-y-vinos/bodegas-emilio-moro-sl/93/",
    ]);
    expect(es[1]!.datos).toEqual({ id_externo: "id:93", nombre: "BODEGAS EMILIO MORO, S.L." });
  });

  it("ficha: dirección en líneas, coordenadas y sin personas", () => {
    const url = "https://www.crdobierzo.es/es/bodegas-y-vinos/bodegas-emilio-moro-sl/93/";
    const f = bierzo.parsearFicha(fixture("bierzo-ficha-emilio-moro.html"), { url, datos: { id_externo: "id:93" } });
    expect(f).toMatchObject({
      nombre: "BODEGAS EMILIO MORO, S.L.",
      direccion: "Ctra. de Molinaseca, Km.2",
      codigo_postal: "24401",
      municipio: "Ponferrada",
      provincia_texto: "León, España",
      ubicacion: { lat: 42.598161, lng: -6.713569000000007 },
      web: "http://www.emiliomoro.com/el-bierzo",
    });
    const n = normalizarBodega(f, bierzo.consejoBierzo);
    expect(n.campos).toMatchObject({
      nombre: "Bodegas Emilio Moro", provincia: "León", telefono: "+34 983 878 400", email: "bodega@emiliomoro.com",
      ubicacion: "SRID=4326;POINT(-6.713569000000007 42.598161)",
    });
    expect(JSON.stringify(n)).not.toContain("[persona]");
  });
});

describe("Priorat", () => {
  it("listado: fichas, última página y nada de otros hosts", () => {
    const p = priorat.parsearListado(fixture("priorat-listado.html"));
    expect(p.ultimaPagina).toBe(10);
    expect(p.entradas.map((e) => e.datos.id_externo)).toEqual(["slug:adrets-del-priorat", "slug:alvaro-palacios-sl"]);
    expect(priorat.urlPagina(1)).toBe("https://www.doqpriorat.org/cellers/");
    expect(priorat.urlPagina(3)).toBe("https://www.doqpriorat.org/cellers/page/3");
  });

  it("ficha en catalán: etiquetas, coordenadas, idiomas; visitas solo profesionales ≠ enoturismo", () => {
    const url = "https://www.doqpriorat.org/cellers/alvaro-palacios-sl/";
    const f = priorat.parsearFicha(fixture("priorat-ficha-alvaro-palacios.html"), { url, datos: { id_externo: "slug:alvaro-palacios-sl" } });
    expect(f).toMatchObject({
      nombre: "Alvaro Palacios",
      direccion: "Polígon 6, Parcel·la 26",
      codigo_postal: "43737",
      municipio: "Gratallops",
      ubicacion: { lat: 41.1897183, lng: 0.7794682 },
      web: "https://alvaropalacios.com/",
      email: "info@alvaropalacios.com",
      enoturismo: null,
      extra: { seccion_visitas: true, idiomas_visita: ["ca", "es", "en"] },
    });
    expect(JSON.stringify(f)).not.toMatch(/\[persona|descripci/);
    const n = normalizarBodega(f, priorat.consejoPriorat);
    expect(n.campos).toMatchObject({ provincia: "Tarragona", comunidad: "Cataluña", telefono: "+34 977 839 195" });
    expect(n.hechos.map((h) => h.clave)).not.toContain("bodega.enoturismo");
  });

  it("sin código postal, provincia por municipio (alias incluido)", () => {
    const f = fichaDesdeListado({ url: "u", datos: { id_externo: "slug:x", nombre: "Terra", municipio: "Torroja" } });
    expect(normalizarBodega(f, priorat.consejoPriorat).campos).toMatchObject({ municipio: "Torroja del Priorat", provincia: "Tarragona" });
  });

  it("visitasAbiertas", () => {
    expect(priorat.visitasAbiertas("Visites de dilluns a dissabte amb reserva prèvia")).toBe(true);
    expect(priorat.visitasAbiertas("No es fan visites")).toBe(false);
    expect(priorat.visitasAbiertas("Només professionals")).toBeNull();
    expect(priorat.visitasAbiertas("Professionals i públic en general")).toBe(true);
    expect(priorat.visitasAbiertas(null)).toBeNull();
  });
});

describe("Rueda", () => {
  it("la tabla es la ficha: localidad, web, visitable y tienda", () => {
    const es = rueda.parsearListado(fixture("rueda-listado.html"));
    expect(es.map((e) => [e.datos.id_externo, e.datos.municipio, e.datos.enoturismo])).toEqual([
      ["pdb:172", "La Seca", true],
      ["pdb:205", "Rubí de Bracamonte", true],
      ["pdb:164", "Rueda", false],
    ]);
    const n = normalizarBodega(fichaDesdeListado(es[0]!), rueda.consejoRueda);
    expect(n.campos).toMatchObject({ nombre: "Bodega Campo Eliseo", provincia: "Valladolid", web: "https://www.campoeliseo.es" });
    expect(n.datos.extra).toEqual({ visitable: "Ruta del Vino de Rueda", tienda_online: "https://www.bodeboca.com/search?term=campo%20eliseo" });
    expect(n.hechos).toContainEqual({ clave: "bodega.enoturismo", valor: true });
  });

  it("visitable", () => {
    expect(rueda.visitable("Ruta del Vino de Rueda")).toBe(true);
    expect(rueda.visitable("Sí")).toBe(true);
    expect(rueda.visitable("No")).toBe(false);
    expect(rueda.visitable("")).toBeNull();
  });

  it("municipios de Segovia y Ávila", () => {
    expect(provinciaDe(null, "Nieva", null, rueda.PROVINCIA_POR_MUNICIPIO)).toBe("Segovia");
    expect(provinciaDe(null, "Madrigal de las Altas Torres", null, rueda.PROVINCIA_POR_MUNICIPIO)).toBe("Ávila");
  });
});

describe("núcleo común", () => {
  it("hechos con origen consejo_regulador y D.O. de la definición", () => {
    const f = fichaDesdeListado({ url: "https://x/", datos: { id_externo: "slug:x", nombre: "BODEGAS X, S.L.", municipio: "Toro", enoturismo: true } });
    const n = normalizarBodega(f, toro.consejoToro);
    const hechos = hechosConsejo(n, "f1", "2026-11-09T00:00:00.000Z");
    expect(hechos.map((h) => [h.clave, h.valor])).toEqual([
      ["bodega.nombre", "Bodegas X"],
      ["bodega.municipio", "Toro"],
      ["bodega.provincia", "Zamora"],
      ["bodega.denominacion", "Toro"],
      ["bodega.enoturismo", true],
    ]);
    expect(hechos[0]!.fuente).toEqual({ fuente_id: "f1", registro_id: null, url: "https://x/", origen: "consejo_regulador" });
  });

  it("vínculo solo por dominio de grupo y nombres distintos → dudoso", () => {
    const emp = (nombre: string, motivo: "dominio" | "nombre" = "dominio") => ({
      estado: "vinculada" as const, bodegaId: "b1", supresionId: null, confianza: 0.97,
      candidatos: [{ id: "b1", nombre, puntuacion: 0.97, motivo }],
    });
    expect(vinculoDudosoPorDominio(emp("Viñedos de Paganos"), "Teso la Monja")).toBe(true);
    expect(vinculoDudosoPorDominio(emp("Bodegas Riojanas"), "Bodegas Torreduero")).toBe(true);
    expect(vinculoDudosoPorDominio(emp("Protos B. Ribera Duero de Peñafiel"), "Bodegas Protos")).toBe(false);
    expect(vinculoDudosoPorDominio(emp("Bodegas Ontañón, el Templo del Vino"), "Altos de Ontañon")).toBe(false);
    expect(vinculoDudosoPorDominio(emp("Otra", "nombre"), "Nada que ver")).toBe(false);
    expect(vinculoDudosoPorDominio({ ...emp("Otra"), estado: "nueva" }, "Nada que ver")).toBe(false);
  });

  it("candidatosSlug", () => {
    const n = normalizarBodega(fichaDesdeListado({ url: "u", datos: { id_externo: "id:1", nombre: "Viña Buena, S.A.", municipio: "Cigales" } }), cigales.consejoCigales);
    expect(candidatosSlug(n.campos, "id:1").slice(0, 3)).toEqual(["vina-buena", "vina-buena-cigales", "vina-buena-2"]);
  });

  it("fichaDesdeListado exige nombre e id", () => {
    expect(() => fichaDesdeListado({ url: "u", datos: { nombre: "X" } })).toThrow(/incompleta/);
  });

  it("todas las definiciones: slug cr-* (o ruta-vino-* si el consejo no es rastreable), D.O. y robots", () => {
    expect(Object.keys(CONSEJOS)).toEqual(["consejo-toro", "consejo-cigales", "consejo-bierzo", "consejo-priorat", "consejo-rueda", "consejo-penedes", "consejo-jerez", "consejo-ribeiro", "consejo-cava", "consejo-la-mancha", "consejo-jumilla", "consejo-somontano", "consejo-emporda", "consejo-ribera-guadiana", "consejo-calatayud", "consejo-alicante", "consejo-costers-segre", "consejo-monterrei", "consejo-bullas", "consejo-arlanza", "consejo-leon", "consejo-yecla", "consejo-binissalem", "consejo-carinena", "consejo-montsant", "consejo-montilla-moriles", "consejo-ribeira-sacra", "consejo-rias-baixas"]);
    for (const def of Object.values(CONSEJOS)) {
      expect(def.slug).toMatch(/^(?:cr|ruta-vino)-[a-z]+(?:-[a-z]+)*$/);
      expect(def.denominacion.slug).toMatch(/^[a-z]+(?:-[a-z]+)*$/);
      expect(def.urlsRobots.length).toBeGreaterThan(0);
    }
  });

  it("runner en dry-run: robots, listado, fichas; errores de ficha se cuentan sin parar", async () => {
    const pedidas: string[] = [];
    const robots: string[] = [];
    const def: DefinicionConsejo = {
      slug: "cr-prueba",
      denominacion: { slug: "toro", nombre: "Toro" },
      urlsRobots: ["https://p/listado"],
      async listar(ctx) {
        await ctx.http.get("https://p/listado");
        return [
          { url: "https://p/a", datos: { id_externo: "slug:a" } },
          { url: "https://p/rota", datos: { id_externo: "slug:rota" } },
          { url: "https://p/b", datos: { id_externo: "slug:b" } },
        ];
      },
      parsearFicha(html: string, e: EntradaListado) {
        if (html === "") throw new Error("vacía");
        return fichaDesdeListado({ url: e.url, datos: { ...e.datos, nombre: html, codigo_postal: "49800", municipio: "Toro" } });
      },
    };
    const ctx = {
      fuenteSlug: def.slug, dryRun: true, limite: 2, db: null, fuenteId: null, log: new Log({ verbose: false }),
      contadores: { nuevos: 0, actualizados: 0, sinCambios: 0, descartados: 0, revision: 0, omitidas: 0, errores: 0 },
      rutaBodegas: null, salida: [] as unknown[], opciones: {}, marcarParcial() {},
      http: {
        peticiones: 0,
        async comprobarRobots(u: string) { robots.push(u); },
        async get(u: string) { pedidas.push(u); return { url: u, status: 200, texto: u.endsWith("rota") ? "" : `Bodega ${u.slice(-1).toUpperCase()}` }; },
      },
    } as unknown as Contexto;
    await crearScraperConsejo(def)(ctx);
    expect(robots).toEqual(["https://p/listado"]);
    expect(pedidas).toEqual(["https://p/listado", "https://p/a", "https://p/rota"]);
    expect(ctx.contadores.errores).toBe(1);
    expect(ctx.salida).toHaveLength(1);
    expect((ctx.salida[0] as { campos: { provincia: string } }).campos.provincia).toBe("Zamora");
  });
});

describe("Penedès: tabla + CSV del consejo", () => {
  const tabla = penedes.parsearTabla(fixture("penedes-listado.html"));
  // El CSV se sirve en Latin-1: se decodifica como lo hace el cliente HTTP.
  const csv = penedes.parsearCsv(decodificarCuerpo(fixtureBytes("penedes-cellers.csv")));

  // La fixture del CSV tiene solo 4 filas (sin el contacto de las otras 130 bodegas en el repo).
  it("las 134 bodegas de la tabla; el contacto, de su fila del CSV", () => {
    expect(tabla).toHaveLength(134);
    expect(csv).toHaveLength(4);
    const es = penedes.combinar(tabla, csv);
    expect(es).toHaveLength(134);
    expect(es.filter((e) => e.datos.telefono || e.datos.web || e.datos.email)).toHaveLength(4);
    // Sin fila en el CSV, la bodega sale igual con lo que da la tabla.
    expect(es.find((e) => e.datos.nombre === "Vinya Escudé")?.datos).toMatchObject({ municipio: "Sant Quintí de Mediona", telefono: null });
    const albet = es.find((e) => e.datos.nombre === "Albet i Noya")!;
    expect(albet.url).toBe("https://dopenedes.cat/es/bodega/?id=77");
    expect(albet.datos).toMatchObject({
      id_externo: "id:77",
      municipio: "Sant Pau d'Ordal",
      codigo_postal: "08739",
      web: "www.albetinoya.cat",
      email: "info@albetinoya.cat",
    });
    expect(albet.datos.extra).toEqual({ venta_online: true, winebar: true });
    expect(es.find((e) => e.datos.nombre === "Agustí Torelló Mata")!.datos.extra).toEqual({});
  });

  it("CSV: comillas, Latin-1 y CP sin el cero de Excel", () => {
    expect(penedes.camposCsv('"Can ""Ràfols""";"A";;8770;"Sant Sadurní"')).toEqual(['Can "Ràfols"', "A", "", "8770", "Sant Sadurní"]);
    const [f] = penedes.parsearCsv('Celler;Carrer;Carrer2;"Codi Postal";Població;Tel;Web;Email\n"X";"C/ Major, 1";"Baixos";8770;"Sant Sadurní d\'Anoia";938911173;www.x.cat;INFO@X.CAT');
    expect(f).toEqual({ nombre: "X", direccion: "C/ Major, 1, Baixos", codigo_postal: "08770", municipio: "Sant Sadurní d'Anoia", telefono: "938911173", web: "www.x.cat", email: "info@x.cat" });
    expect(csv.find((c) => c.nombre === "Agricola de Llorenç")?.municipio).toBe("Llorenç del Penedès");
  });

  it("normaliza a la D.O. Penedès con provincia por CP (Barcelona y Tarragona)", () => {
    const es = penedes.combinar(tabla, csv);
    const llorenc = normalizarBodega(fichaDesdeListado(es.find((e) => e.datos.nombre === "Agricola de Llorenç")!), penedes.consejoPenedes);
    expect(llorenc.campos.provincia).toBe("Tarragona");
    const albet = normalizarBodega(fichaDesdeListado(es.find((e) => e.datos.nombre === "Albet i Noya")!), penedes.consejoPenedes);
    expect(albet.campos).toMatchObject({ nombre: "Albet i Noya", provincia: "Barcelona", codigo_postal: "08739", web: "http://www.albetinoya.cat" });
    expect(albet.hechos).toContainEqual({ clave: "bodega.denominacion", valor: "Penedès" });
  });
});

describe("Jerez: listado único de sherry.wine", () => {
  const es = jerez.parsearListado(fixture("jerez-listado.html"));

  it("una entrada por bodega con dirección en tres líneas, email y web", () => {
    expect(es.map((e) => e.datos.id_externo)).toContain("slug:albarizas");
    const albarizas = es.find((e) => e.datos.id_externo === "slug:albarizas")!;
    expect(albarizas.url).toBe("https://www.sherry.wine/sherry-wine/bodegas/albarizas");
    expect(albarizas.datos).toMatchObject({
      nombre: "Albarizas", direccion: "Avda. de Jerez s/n", codigo_postal: "11560", municipio: "Trebujena",
      provincia_texto: "Cádiz", web: "https://www.vinosdealbarizas.com",
    });
    expect(albarizas.datos.extra).toEqual({ razon_social: "S.C.A. Vitivinícola Albarizas" });
  });

  it("slugs con tildes codificadas y alias de municipio", () => {
    const n = (id: string) => normalizarBodega(fichaDesdeListado(es.find((e) => e.datos.id_externo === id)!), jerez.consejoJerez).campos;
    expect(n("slug:bodega-conde-peraleja")).toMatchObject({ municipio: "Jerez de la Frontera", provincia: "Cádiz", codigo_postal: "11591" });
    expect(es.every((e) => /^slug:[a-z0-9áéíóúüñ-]+$/.test(e.datos.id_externo!))).toBe(true);
    expect(jerez.partesDireccion(["C/ Olivo, 1", "Chiclana Cádiz", "11130 Spain"])).toEqual({ direccion: "C/ Olivo, 1", municipio: "Chiclana", provincia: "Cádiz", cp: "11130" });
    expect(municipioDe("Chiclana", jerez.ALIAS_MUNICIPIO)).toBe("Chiclana de la Frontera");
    expect(jerez.partesDireccion(["None", "None Sanlúcar de Barrameda", "11540 Spain"])).toEqual({ direccion: null, municipio: "Sanlúcar de Barrameda", provincia: null, cp: "11540" });
    expect(jerez.partesDireccion(["C/Bogotá, 19, B5, 3H", "Sevilla Sevilla", "41013 Spain"])).toMatchObject({ municipio: "Sevilla", provincia: "Sevilla" });
  });

  it("el tipo de registro sale de las pestañas", async () => {
    const pedidas: string[] = [];
    const html = fixture("jerez-listado.html");
    const soloAlbarizas = html.replace(/<div class="box-item is-flex(?:(?!<div class="box-item is-flex)[\s\S])*?bodega-conde-peraleja[\s\S]*?(?=<div class="box-item is-flex|<\/div><\/div><\/div><\/div><\/section>)/, "");
    const ctx = { http: { get: async (u: string) => { pedidas.push(u); return { url: u, status: 200, texto: u.endsWith("expedicion") ? soloAlbarizas : u.endsWith("almacenista") ? "<html></html>" : html }; } }, log: new Log() } as unknown as Contexto;
    const r = await jerez.consejoJerez.listar(ctx);
    expect(pedidas).toEqual([jerez.URL_LISTADO, jerez.URL_EXPEDICION, jerez.URL_ALMACENISTA]);
    expect(r.find((e) => e.datos.id_externo === "slug:albarizas")!.datos.extra).toMatchObject({ registro: "crianza_y_expedicion" });
    expect(r.find((e) => e.datos.id_externo === "slug:bodega-conde-peraleja")!.datos.extra).not.toHaveProperty("registro");
  });
});

describe("Ribeiro: listado + ficha con bloque de contacto", () => {
  const es = ribeiro.parsearListado(fixture("ribeiro-listado.html"));

  it("bodegas y colleiteiros por sección, sin el enlace del pie", () => {
    expect(es.map((e) => e.datos.id_externo)).toEqual([
      "slug:a-vilerma", "slug:adega-as-pegas", "slug:adegas-francisco-fernandez-sousa", "slug:adega-catro-ferrados", "slug:adegas-celme",
    ]);
    expect(es[0]!.url).toBe("https://www.ribeiro.wine/es/bodegas-y-colleiteiros/a-vilerma");
    expect(es[0]!.datos.extra).toEqual({ registro: "bodega" });
    expect(es[4]!.datos).toMatchObject({ nombre: "Adegas Celme, S.L.", extra: { registro: "colleiteiro" } });
  });

  it("ficha: CP y municipio del ayuntamiento, coordenadas, sin razón social ni persona", () => {
    const f = ribeiro.parsearFicha(fixture("ribeiro-a-vilerma.html"), es[0]!);
    expect(f).toMatchObject({
      nombre: "A Vilerma", direccion: "A Vilerma - Gomariz", codigo_postal: "32429", municipio: "Leiro",
      web: "https://vilerma.com/", email: "contacto@vilerma.com", telefono: "983 816 600",
      ubicacion: { lat: 42.3792262, lng: -8.104550600000039 }, extra: { registro: "bodega" },
    });
    expect(JSON.stringify(f)).not.toMatch(/Pariente S\.L|Prieto/);
  });

  it("ayuntamiento sin CP cae en Ourense; email en enlace mailto", () => {
    const entrada = { url: `${ribeiro.URL_LISTADO}/bodega-alanis`, datos: { id_externo: "slug:bodega-alanis", nombre: "Bodega Alanís" } };
    const alanis = ribeiro.parsearFicha(fixture("ribeiro-alanis.html"), entrada);
    expect(alanis).toMatchObject({ codigo_postal: null, municipio: "Cenlle", web: "http://www.bodegaalanis.com" });
    expect(normalizarBodega(alanis, ribeiro.consejoRibeiro).campos).toMatchObject({ provincia: "Ourense" });
    const pazo = ribeiro.parsearFicha(fixture("ribeiro-pazo-do-mar.html"), { url: "u", datos: { nombre: "Adegas Pazo do Mar" } });
    expect(pazo).toMatchObject({ email: "info@pazodomar.com", codigo_postal: "32940", municipio: "Toén", direccion: "Féa" });
  });

  it("fichas sin <p>, sin <br/> entre líneas y con instalaciones aparte de la sede", () => {
    const html = (lineas: string) => `<div><div><h3>CONTACTO</h3>\n${lineas}\n</div></div>`;
    const sinP = ribeiro.parsearFicha(html("Dirección: Crtra. Pena Corneira, 22<br/>\nAyuntamiento: Leiro<br/>\nE-mail: <a href=\"mailto:x@y.es\"></a>x@y.es<br/>"), { url: "u", datos: { nombre: "A" } });
    expect(sinP).toMatchObject({ direccion: "Crtra. Pena Corneira, 22", municipio: "Leiro", email: "x@y.es" });
    const inst = ribeiro.parsearFicha(html("<p>\nDirección: Av. Das caldas 24<br/>\nLocalización instalaciones: Esposende 5, Cenlle\nAyuntamiento: 32003 Ourense <br/>\nE-mail: <br/>"), { url: "u", datos: { nombre: "B" } });
    expect(inst).toMatchObject({ direccion: "Esposende 5, Cenlle", municipio: "Cenlle", codigo_postal: null, email: null });
    const mismo = ribeiro.parsearFicha(html("<p>Dirección: A Laixa, 35 <br/>\nLocalización instalaciones: A Ponte, 21<br/>\nAyuntamiento: 32417 Arnoia <br/>"), { url: "u", datos: { nombre: "C" } });
    expect(mismo).toMatchObject({ direccion: "A Ponte, 21", municipio: "Arnoia", codigo_postal: "32417" });
    expect(ribeiro.partirAyuntamiento("32420 - Leiro")).toEqual({ cp: "32420", municipio: "Leiro" });
    expect(municipioDe("Gomariz", ribeiro.ALIAS_MUNICIPIO)).toBe("Leiro");
  });
});

describe("Cava: listado paginado + ficha por columnas", () => {
  const { entradas, ultimaPagina } = cava.parsearListado(fixture("cava-listado.html"));

  it("nombre, municipio y zona del listado; última página", () => {
    expect(ultimaPagina).toBe(8);
    expect(entradas.map((e) => e.datos.id_externo)).toEqual(["slug:artcava", "slug:art-laieta-dalta-alella"]);
    expect(entradas[1]!.datos).toMatchObject({ nombre: "ART LAIETÀ d'Alta Alella", municipio: "Alella", extra: { zona: "Comtats de Barcelona" } });
    expect(entradas[0]!.url).toBe("https://www.cava.wine/es/bodegas/artcava/");
  });

  it("ficha: contacto, dirección en líneas, enoturismo, tienda y tipos", () => {
    const f = cava.parsearFicha(fixture("cava-artcava.html"), entradas[0]!);
    expect(f).toMatchObject({
      nombre: "ARTCAVA", direccion: "Masia Can Batlle", municipio: "Avinyonet del Penedès", codigo_postal: "08793",
      telefono: "+34647906742", email: "info@artcava.com", web: "https://www.artcava.com", enoturismo: true,
      extra: { zona: "Comtats de Barcelona", tipos_cava: ["Cava de Guarda", "Cava de Guarda Superior Reserva"], tienda_online: "https://artcava.com/ca/botiga-virtual/" },
    });
    expect(normalizarBodega(f, cava.consejoCava).campos).toMatchObject({ nombre: "Artcava", provincia: "Barcelona" });
    expect(cava.partirDireccion(["Ctra. EX-105, km 3", "06200"])).toEqual({ direccion: "Ctra. EX-105, km 3", municipio: null, cp: "06200" });
  });

  it("recorre todas las páginas", async () => {
    const pedidas: string[] = [];
    const html = fixture("cava-listado.html");
    const ctx = { http: { get: async (u: string) => (pedidas.push(u), { url: u, status: 200, texto: html }) }, log: new Log() } as unknown as Contexto;
    const r = await cava.consejoCava.listar(ctx);
    expect(pedidas).toHaveLength(8);
    expect(pedidas[7]).toBe("https://www.cava.wine/es/bodegas/?page=8");
    expect(r).toHaveLength(2);
  });
});

describe("La Mancha: fichas del sitemap del directorio", () => {
  it("sitemaps de fichas del índice y URLs sin duplicados ni papelera", () => {
    expect(laMancha.sitemapsDeFichas("<sitemap><loc>https://lamanchawines.com/post-sitemap.xml</loc></sitemap><sitemap><loc>https://lamanchawines.com/wpbdp_listing-sitemap.xml</loc></sitemap><sitemap><loc>https://lamanchawines.com/wpbdp_listing-sitemap2.xml</loc></sitemap>"))
      .toEqual(["https://lamanchawines.com/wpbdp_listing-sitemap.xml", "https://lamanchawines.com/wpbdp_listing-sitemap2.xml"]);
    expect(laMancha.fichasDeSitemap(fixture("la-mancha-sitemap.xml")).map((e) => e.url)).toEqual([
      "https://lamanchawines.com/enoturismo/bodegas-la-tercia/", "https://lamanchawines.com/enoturismo/altosa/",
    ]);
  });

  it("si el índice no trae los sitemaps del directorio, prueba los nombres conocidos hasta un 404", async () => {
    const { ErrorHttp } = await import("../../lib/http.ts");
    const pedidas: string[] = [];
    const sitemap = fixture("la-mancha-sitemap.xml");
    const ctx = {
      http: { get: async (u: string) => {
        pedidas.push(u);
        if (u.endsWith("/sitemap.xml")) return { url: u, status: 200, texto: "<sitemapindex></sitemapindex>" };
        if (u.endsWith("sitemap3.xml")) throw new ErrorHttp(u, 404);
        return { url: u, status: 200, texto: sitemap };
      } },
      log: new Log(),
    } as unknown as Contexto;
    const r = await laMancha.consejoLaMancha.listar(ctx);
    expect(pedidas.slice(1)).toEqual([
      "https://lamanchawines.com/wpbdp_listing-sitemap.xml", "https://lamanchawines.com/wpbdp_listing-sitemap2.xml", "https://lamanchawines.com/wpbdp_listing-sitemap3.xml",
    ]);
    expect(r).toHaveLength(2);
  });

  it("ficha: campos wpbdp, marcas partidas, enoturismo y tipo de bodega", () => {
    const f = laMancha.parsearFicha(fixture("la-mancha-tercia.html"), { url: "u", datos: { id_externo: "slug:bodegas-la-tercia" } });
    expect(f).toMatchObject({
      nombre: "Bodega La Tercia", direccion: "C/ Almagro, 6", codigo_postal: "13600", municipio: "Alcázar de San Juan",
      provincia_texto: "CIUDAD REAL", web: "http://www.bodegalatercia.com/", telefono: "926 55 01 04",
      marcas: ["YEMANUEVA", "YEMAVERDE", "YEMASERENA"], enoturismo: true,
      extra: { elaboracion: true, crianza: true, embotellado: true, categorias: ["Ciudad Real"] },
    });
    expect(JSON.stringify(f)).not.toMatch(/facebook|coraz/i);
    expect(normalizarBodega(f!, laMancha.consejoLaMancha).campos).toMatchObject({ provincia: "Ciudad Real", comunidad: "Castilla-La Mancha" });
    const fuera = fixture("la-mancha-tercia.html").replace(/<a href="[^"]*\/ciudad-real\/" rel="tag">Ciudad Real<\/a>/, '<a href="x" rel="tag">Otras (embotellado)</a>');
    expect(laMancha.parsearFicha(fuera, { url: "u", datos: {} })).toBeNull();
    expect(laMancha.partirMarcas("Viña Ojos; Gran Ojos / Reserva")).toEqual(["Viña Ojos", "Gran Ojos", "Reserva"]);
  });
});

describe("núcleo común: fichas descartadas y retiradas", () => {
  it("parsearFicha null y 404 cuentan como descartadas, no como errores", async () => {
    const { ErrorHttp } = await import("../../lib/http.ts");
    const def: DefinicionConsejo = {
      slug: "cr-prueba", denominacion: { slug: "prueba", nombre: "Prueba" }, urlsRobots: [],
      listar: async () => [{ url: "https://x/a", datos: {} }, { url: "https://x/b", datos: {} }],
      parsearFicha: () => null,
    };
    const contadores = { nuevos: 0, actualizados: 0, sinCambios: 0, descartados: 0, revision: 0, omitidas: 0, errores: 0 };
    const ctx = {
      http: { comprobarRobots: async () => {}, get: async (u: string) => { if (u.endsWith("b")) throw new ErrorHttp(u, 404); return { url: u, status: 200, texto: "" }; } },
      log: new Log(), contadores, salida: [], marcarParcial: () => {},
    } as unknown as Contexto;
    await crearScraperConsejo(def)(ctx);
    expect(contadores).toMatchObject({ descartados: 2, errores: 0 });
  });
});

describe("Jumilla: bloques de texto de la ficha", () => {
  it("listado sin duplicados ni la página de bodegas", () => {
    expect(jumilla.parsearListado(fixture("jumilla-listado.html")).map((e) => e.url)).toEqual([
      "https://jumilla.wine/bodegas_cpt/bodegas-alceno/", "https://jumilla.wine/bodegas_cpt/bodegas-bleda/",
    ]);
  });

  it("ficha: dirección, teléfono, web, tienda y email, sin el contacto del consejo del pie", () => {
    const f = jumilla.parsearFicha(fixture("jumilla-alceno.html"), { url: "u", datos: { id_externo: "slug:bodegas-alceno" } });
    expect(f).toMatchObject({
      nombre: "Bodegas Alceño", direccion: "C/ Del Duque, nº 34", codigo_postal: "30520", municipio: "Jumilla",
      provincia_texto: "Murcia", telefono: "(+34) 968 78 01 42", web: "https://alceno.com/", email: "info@alceno.com",
      extra: { tienda_online: "http://www.grupofamiliabastida.com/" },
    });
    expect(JSON.stringify(f)).not.toMatch(/vinosdejumilla|San Roque|1870/);
    expect(normalizarBodega(f, jumilla.consejoJumilla).campos).toMatchObject({ provincia: "Murcia", comunidad: "Región de Murcia" });
  });

  it("dirección en varias líneas, sin apartado de correos", () => {
    expect(jumilla.partirDireccion(["Ctra. Jumilla-Ontur km 2", "Apartado de correos nº62", "30520 Jumilla (Murcia)"]))
      .toEqual({ direccion: "Ctra. Jumilla-Ontur km 2", cp: "30520", municipio: "Jumilla", provincia: "Murcia" });
    expect(jumilla.partirDireccion(["Av. de Murcia, S/N,", "30520 Jumilla, Murcia"])).toEqual({ direccion: "Av. de Murcia, S/N", cp: "30520", municipio: "Jumilla", provincia: "Murcia" });
    expect(municipioDe("Fuenteálamo", jumilla.ALIAS_MUNICIPIO)).toBe("Fuente-Álamo");
    expect(provinciaDe(null, "Ontur", null, jumilla.PROVINCIA_POR_MUNICIPIO)).toBe("Albacete");
    expect(jumilla.partirDireccion(["C/ Rosario, nº 6-bis", "02652 Ontur (Albacete)"])).toMatchObject({ cp: "02652", municipio: "Ontur", provincia: "Albacete" });
  });
});

describe("Somontano: ficha con bloque de dirección y lista de datos", () => {
  it("listado de logos sin duplicados", () => {
    expect(somontano.parsearListado(fixture("somontano-listado.html")).map((e) => e.url)).toEqual([
      "https://dosomontano.com/bodega/aldahara/", "https://dosomontano.com/bodega/abinasa/",
    ]);
  });

  it("ficha: dirección, web, email, teléfono sin la persona, visitas y viñedo", () => {
    const f = somontano.parsearFicha(fixture("somontano-abinasa.html"), { url: "u", datos: { id_externo: "slug:abinasa" } });
    expect(f).toMatchObject({
      nombre: "Abinasa", direccion: "Ctra. N-240, km. 180", codigo_postal: "22124", municipio: "LASCELLAS", provincia_texto: "Huesca",
      web: "http://www.bodegasabinasa.com", email: "info@bodegasabinasa.com", telefono: "974 31 91 56", enoturismo: true,
      extra: { vinedo_propio_ha: 10, capacidad_elaboracion: 95000 },
    });
    expect(JSON.stringify(f)).not.toMatch(/omitida|1912/);
    expect(somontano.partirDireccion(["Castillo San Marcos", "Ctra. A-1232 (Barbastro a Alquézar), km. 3.800 22300 BARBASTRO (Huesca)"]))
      .toEqual({ direccion: "Castillo San Marcos, Ctra. A-1232 (Barbastro a Alquézar), km. 3.800", cp: "22300", municipio: "BARBASTRO", provincia: "Huesca" });
    expect(somontano.primerTelefono(["Pedro", "Visitas: 974 26 97 08 Restaurante: 607 11 77 66"])).toBe("974 26 97 08");
    expect(somontano.primerTelefono(["974 31 31 12 - 974 31 06 89"])).toBe("974 31 31 12");
    expect(normalizarBodega(f, somontano.consejoSomontano).campos).toMatchObject({ municipio: "Lascellas", provincia: "Huesca", comunidad: "Aragón" });
  });
});

describe("Empordà: ficha con bloque de datos y etiquetas", () => {
  it("listado por id sin duplicados", () => {
    expect(emporda.parsearListado(fixture("emporda-listado.html")).map((e) => e.datos.id_externo)).toEqual(["id:60", "id:62"]);
  });

  it("ficha: dirección, CP, municipio, teléfono, coordenadas, marcas y viñedo", () => {
    const f = emporda.parsearFicha(fixture("emporda-aldea.html"), { url: "u", datos: { id_externo: "id:60" } });
    expect(f).toMatchObject({
      nombre: "Aldea de Buscarós", direccion: "Carretera de Darnius, km. 2,5", codigo_postal: "17750", municipio: "Capmany",
      telefono: "+ 34 972 53 17 65", web: null, ubicacion: { lat: 42.365839, lng: 2.880506 }, marcas: ["Aldea de Buscarós"],
      extra: { vinedo_propio_ha: 2, variedades: ["chardonnay", "merlot", "cabernet sauvignon", "lledoner negre"], tipos_vino: ["blanc", "rosat", "negre"] },
    });
    expect(JSON.stringify(f)).not.toMatch(/omesa|Petit celler/);
    expect(normalizarBodega(f, emporda.consejoEmporda).campos).toMatchObject({ provincia: "Girona", comunidad: "Cataluña" });
  });
});

describe("Ribera del Guadiana: lista con iconos y tarjetas de vinos", () => {
  it("listado con rel=next", () => {
    const { entradas, ultimaPagina } = riberaGuadiana.parsearListado(fixture("ribera-guadiana-listado.html"));
    expect(entradas.map((e) => e.datos.id_externo)).toEqual(["slug:bodegas-canalva", "slug:bodegas-oran"]);
    expect(ultimaPagina).toBe(2);
  });

  it("ficha: dirección con C.P., teléfono, email, web y vinos como marcas", () => {
    const f = riberaGuadiana.parsearFicha(fixture("ribera-guadiana-canalva.html"), { url: "u", datos: { id_externo: "slug:bodegas-canalva" } });
    expect(f).toMatchObject({
      nombre: "Cañalva bodegas y viñedos", direccion: "C/Coto Nº 54", codigo_postal: "10136", telefono: "+34 927 369 405",
      email: "info@bodegascanalva.com", web: "https://www.bodegascanalva.com/es/",
      marcas: ["Cañalva blanco", "Cañalva Tinto", "Cañalva Roble"],
    });
    expect(normalizarBodega(f, riberaGuadiana.consejoRiberaGuadiana).campos).toMatchObject({ provincia: "Cáceres", comunidad: "Extremadura" });
  });

  it("direcciones con y sin CP", () => {
    expect(riberaGuadiana.partirDireccion("Ctra. Badajoz, s/n 06200 Almendralejo")).toMatchObject({ direccion: "Ctra. Badajoz, s/n", cp: "06200", municipio: "Almendralejo" });
    expect(riberaGuadiana.partirDireccion("Carretera de Palomas, Km. 1,8, Villafranca de los Barros, Badajoz"))
      .toEqual({ direccion: "Carretera de Palomas, Km. 1,8", cp: null, municipio: "Villafranca de los Barros", provincia: "Badajoz" });
  });

  it("se para cuando una página no trae fichas nuevas", async () => {
    const pedidas: string[] = [];
    const html = fixture("ribera-guadiana-listado.html");
    const ctx = { http: { get: async (u: string) => (pedidas.push(u), { url: u, status: 200, texto: html }) }, log: new Log() } as unknown as Contexto;
    expect(await riberaGuadiana.consejoRiberaGuadiana.listar(ctx)).toHaveLength(2);
    expect(pedidas).toEqual(["https://riberadelguadiana.eu/bodegas/", "https://riberadelguadiana.eu/bodegas/page/2/"]);
  });
});

describe("Calatayud: secciones «Dirección» y «Vinos»", () => {
  it("listado sin la página de bodegas", () => {
    expect(calatayud.parsearListado(fixture("calatayud-listado.html")).map((e) => e.datos.id_externo)).toEqual(["slug:bodegas-ateca", "slug:bodegas-esteban-castejon"]);
  });

  it("ficha: dirección, CP, municipio, teléfono, web y marcas sin las variedades", () => {
    const f = calatayud.parsearFicha(fixture("calatayud-esteban.html"), { url: "u", datos: {} });
    expect(f).toMatchObject({
      nombre: "Bodegas Esteban Castejón", direccion: "C. Portada 13", codigo_postal: "50236", municipio: "Ibdes", provincia_texto: "Zaragoza",
      telefono: "(+34) 976 848 031", web: "http://www.bodegasesteban.es", marcas: ["Tranquera", "180 Noches", "Sargas de Idues"],
    });
    expect(normalizarBodega(f, calatayud.consejoCalatayud).campos).toMatchObject({ provincia: "Zaragoza", comunidad: "Aragón" });
  });
});

describe("Alicante: tarjetas por comarca, sin fichas", () => {
  const es = alicante.parsearListado(fixture("alicante-listado.html"));

  it("nombre, web y comarca; sin duplicados", () => {
    expect(es.map((e) => e.datos.nombre)).toEqual(["Bodegas Sierras de Cabrera", "Finca la Lagunilla", "Sierra Salinas", "Vivanza", "Bodegas Monovar"]);
    expect(es[0]!.datos).toMatchObject({ web: "https://www.carabibas.com/", extra: { comarca: "Vinalopó Alto" } });
    expect(es[4]!.datos.extra).toMatchObject({ comarca: "Vinalopó Medio" });
  });

  it("una web de grupo compartida no se asigna a ninguna bodega", () => {
    for (const i of [1, 2, 4]) {
      expect(es[i]!.datos.web).toBeNull();
      expect(es[i]!.datos.extra).toHaveProperty("web_grupo");
    }
    expect(normalizarBodega(fichaDesdeListado(es[0]!), alicante.consejoAlicante).campos).toMatchObject({ provincia: "Alicante", comunidad: "Comunitat Valenciana" });
  });
});

describe("Costers del Segre: bloques con icono y vinos", () => {
  it("listado: fichas /ca/cellers/<slug> sin las letras ni «Show More»", () => {
    const es = costersSegre.parsearListado(fixture("costers-segre-listado.html"));
    expect(es.map((e) => e.datos.id_externo)).toEqual(["slug:analec", "slug:antoni-giribet", "slug:batlliu-de-sort", "slug:cal-cabo-celler", "slug:carviresa", "slug:castell-dencus"]);
  });

  it("ficha: «Calle, Municipio, CP - (Provincia)», contacto, visitas y marcas", () => {
    const f = costersSegre.parsearFicha(fixture("costers-segre-carviresa.html"), { url: "u", datos: {} });
    expect(f).toMatchObject({
      nombre: "Carviresa", direccion: "Av. Tarragona s/n", codigo_postal: "25300", municipio: "Tàrrega", provincia_texto: "Lleida",
      web: "http://www.carviresa.com", telefono: "973 310 732", email: "carviresa@carviresa.com", enoturismo: true, marcas: ["POCA PENA"],
    });
    expect(normalizarBodega(f, costersSegre.consejoCostersSegre).campos).toMatchObject({ provincia: "Lleida", comunidad: "Cataluña" });
  });

  it("dirección y teléfono con variantes", () => {
    expect(costersSegre.partirDireccion("C/ Vallbona, 15-18, Omells de Na Gaia, 43449 - ()")).toEqual({ direccion: "C/ Vallbona, 15-18", cp: "43449", municipio: "Omells de Na Gaia", provincia: null });
    expect(costersSegre.primerTelefono("Telèfon: (+34) 973 580 200 Fax: 973 718 312")).toBe("(+34) 973 580 200");
  });
});

describe("Monterrei: «Datos de Interés» etiquetados", () => {
  it("listado de fichas /bodegas/<slug>/", () => {
    const es = monterrei.parsearListado(fixture("monterrei-listado.html"));
    expect(es.length).toBe(29);
    expect(es[0]!.url).toBe("https://www.domonterrei.wine/bodegas/abeledos/");
  });

  it("ficha: dirección con aldea, contacto, variedades y marcas; nunca la persona", () => {
    const f = monterrei.parsearFicha(fixture("monterrei-abeledos.html"), { url: "u", datos: {} });
    expect(f).toMatchObject({
      nombre: "Abeledos", direccion: "C/ Principal, 7, Tamagos", codigo_postal: "32697", municipio: "Verín",
      telefono: "+34 616571938", email: "adegaabeledos@gmail.com", marcas: ["Abeledos Blanco", "Abeledos Tinto", "Tirabeque Godello", "Tirabeque Mencía"],
    });
    expect(f.extra.variedades).toContain("Treixadura");
    expect(JSON.stringify(f)).not.toMatch(/Fernando/);
  });

  it("dirección: municipio tras «-» y aldeas por alias", () => {
    expect(monterrei.partirDireccion("Rúa da Igrexa,1, 32627, Villamayor del Valle - Verín (Ourense)")).toMatchObject({ cp: "32627", municipio: "Verín" });
    expect(monterrei.partirDireccion("Calle del Castillo, 59, 32619 Pazos, Verín (Ourense)")).toMatchObject({ direccion: "Calle del Castillo, 59, Pazos", municipio: "Verín" });
    expect(normalizarBodega(monterrei.parsearFicha(fixture("monterrei-abeledos.html"), { url: "u", datos: {} }), monterrei.consejoMonterrei).campos).toMatchObject({ provincia: "Ourense", comunidad: "Galicia" });
    expect(monterrei.partirMarcas("Quinta Soutullo (Godello, Treixadura) y Quinta Soutullo (Mencía)")).toEqual(["Quinta Soutullo"]);
  });
});

describe("Bullas: una página con todas las bodegas", () => {
  const es = bullas.parsearListado(fixture("bullas-listado.html"));

  it("nombre, dirección, teléfono, web y tienda; sin responsable ni email ofuscado", () => {
    expect(es.length).toBe(14);
    expect(es[2]!.datos).toMatchObject({ nombre: "Bodegas Carreño", direccion: "C/ Ginés de Paco, 22", codigo_postal: "30430", municipio: "Cehegín", telefono: "968 740 004", web: "http://bodegascarreno.com", email: null });
    expect(JSON.stringify(es)).not.toMatch(/Responsable|Pepa/);
  });

  it("coordenadas del texto y web de grupo apartada", () => {
    expect(es[0]!.datos.ubicacion).toEqual({ lat: 37.97931, lng: -1.71829 });
    const lavia = es.find((e) => e.datos.nombre!.startsWith("Bodegas Lavia"))!;
    expect(lavia.datos.web).toBeNull();
    expect(lavia.datos.extra).toMatchObject({ web_grupo: "http://mgwinesgroup.com/bodegas-lavia" });
  });

  it("variantes de dirección", () => {
    expect(bullas.partirDireccion('C12 - Polígono Industrial "EL ARREAQUE" Mula, 30.193 (Murcia)')).toEqual({ direccion: 'C12 - Polígono Industrial "EL ARREAQUE"', cp: "30193", municipio: "Mula" });
    expect(bullas.partirDireccion("Paraje Casa Enrique. Caravaca de la Cruz, (Murcia)")).toEqual({ direccion: "Paraje Casa Enrique", cp: null, municipio: "Caravaca de la Cruz" });
    expect(normalizarBodega(fichaDesdeListado(es[0]!), bullas.consejoBullas).campos).toMatchObject({ provincia: "Murcia", comunidad: "Región de Murcia" });
  });
});

describe("Arlanza: municipio del listado y sede aparte", () => {
  const es = arlanza.parsearListado(fixture("arlanza-listado.html"));
  const de = (slug: string) => es.find((e) => e.datos.id_externo === `slug:${slug}`)!;

  it("listado: razón social y municipio entre paréntesis", () => {
    expect(es.length).toBe(27);
    expect(de("bodegas-monte-aman").datos).toMatchObject({ nombre: "Monte Amán S.L.", municipio: "Castrillo de Solarana" });
  });

  it("ficha: dirección con CP, email y web; la persona de contacto no se lee", () => {
    const f = arlanza.parsearFicha(fixture("arlanza-atancaba.html"), de("atancaba"));
    expect(f).toMatchObject({ nombre: "Atancaba", direccion: "C/ Tordomar s/n", codigo_postal: "09341", municipio: "Ruyales del Agua", web: "http://bodegasatancaba.es" });
    const m = arlanza.parsearFicha(fixture("arlanza-monte-aman.html"), de("bodegas-monte-aman"));
    expect(m).toMatchObject({ codigo_postal: "09348", municipio: "Castrillo de Solarana", email: "bodegas@monteaman.com", web: "http://www.monteaman.com" });
    expect(normalizarBodega(m, arlanza.consejoArlanza).campos).toMatchObject({ provincia: "Burgos", comunidad: "Castilla y León" });
  });

  it("una ubicación en otra ciudad es la sede: va a direccion_contacto", () => {
    expect(arlanza.partirUbicacion("Avda. Casado del Alisal, 26. 34001 Palencia.", "Palenzuela").nombraMunicipio).toBe(false);
    expect(arlanza.partirUbicacion("C/Mayor 14, Castrillo de Solarana 09348 Burgos, España", "Castrillo de Solarana")).toMatchObject({ direccion: "C/Mayor 14", cp: "09348", nombraMunicipio: true });
  });
});

describe("León: entradas de la categoría «Bodegas DO León»", () => {
  it("listado sin las noticias", () => {
    const es = leon.parsearListado(fixture("leon-listado.html"));
    expect(es.length).toBe(35);
    expect(es.map((e) => e.url)).not.toContain("https://doleon.es/nota-blancomantico-2026/");
  });

  it("ficha: dirección con pedanía, teléfono en un <li> mal cerrado, web y marcas", () => {
    const f = leon.parsearFicha(fixture("leon-julio-crespo.html"), { url: "u", datos: {} });
    expect(f).toMatchObject({
      nombre: "Julio Crespo", direccion: "Finca Villazán, Ctra. Sahagún-Renedo Km 6", codigo_postal: "24326", municipio: "Sahagún", provincia_texto: "León",
      telefono: "987 13 00 10", email: "luisaguado@bodegasjuliocrespo.com", web: "http://www.bodegasjuliocrespo.com", marcas: ["JULIO", "FINCA VILLAZÁN"],
    });
  });

  it("variantes de dirección", () => {
    expect(leon.partirDireccion("Avenida Palanquinos 20, Valencia de Don Juan, León")).toEqual({ direccion: "Avenida Palanquinos 20", cp: null, municipio: "Valencia de Don Juan", provincia: "León" });
    expect(leon.partirDireccion("C/ La Iglesia, s/n. Ardoncino. 24392, LEÓN, ESPAÑA")).toMatchObject({ direccion: "C/ La Iglesia, s/n", cp: "24392", municipio: "Ardoncino" });
    expect(leon.partirDireccion("Calle Palmera nº 15, 47673 Roales de Campos, Valladolid, España.")).toMatchObject({ cp: "47673", municipio: "Roales de Campos", provincia: "Valladolid" });
    expect(leon.partirDireccion("Ctra. Leon S/N, Valdevimbre, LEÓN, ESPAÑA")).toMatchObject({ direccion: "Ctra. Leon S/N", municipio: "Valdevimbre" });
  });
});

describe("Yecla: lista con iconos, sin el teléfono de plantilla", () => {
  it("listado y ficha", () => {
    expect(yecla.parsearListado(fixture("yecla-listado.html")).length).toBe(7);
    const f = yecla.parsearFicha(fixture("yecla-barahonda.html"), { url: "u", datos: {} });
    expect(f).toMatchObject({ nombre: "Barahonda", direccion: "Carretera Pinoso, Km 3", codigo_postal: "30510", municipio: "Yecla", web: "https://www.barahonda.com/", email: "info@barahonda.com", telefono: null });
  });

  it("la dirección sin el nombre de la bodega", () => {
    expect(yecla.partirDireccion("Bodegas Castaño - Avenida de Fuenteálamo nº 3 - 30510 - España - Murcia - Yecla")).toEqual({ direccion: "Avenida de Fuenteálamo nº 3", cp: "30510" });
    expect(yecla.partirDireccion("Viñavista, Ctra. Pinoso, km. 14,5 30510 Yecla (Murcia)")).toEqual({ direccion: "Ctra. Pinoso, km. 14,5", cp: "30510" });
  });
});

describe("Binissalem: municipio por sección y «Contacto bodega»", () => {
  const es = binissalem.parsearListado(fixture("binissalem-listado.html"));

  it("listado: nombre y municipio de cada ficha", () => {
    expect(es.length).toBe(9);
    expect(es[0]!.datos).toMatchObject({ nombre: "Bodega Biniagual", municipio: "Binissalem" });
    expect(es.find((e) => e.datos.nombre === "Vinya Taujana")!.datos.municipio).toBe("Santa Eugènia");
  });

  it("ficha: sin el apartado de correos", () => {
    const f = binissalem.parsearFicha(fixture("binissalem-biniagual.html"), es[0]!);
    expect(f).toMatchObject({ direccion: "Llogaret de Biniagual", codigo_postal: "07350", municipio: "Binissalem", telefono: "+34 689 18 39 54", email: "info@bodegabiniagual.com", web: "https://finca-biniagual.com/" });
    expect(normalizarBodega(f, binissalem.consejoBinissalem).campos).toMatchObject({ provincia: "Illes Balears" });
  });
});

describe("Cariñena: cabecera con municipio y botón de enoturismo", () => {
  it("listado y ficha", () => {
    expect(carinena.parsearListado(fixture("carinena-listado.html")).length).toBe(17);
    const f = carinena.parsearFicha(fixture("carinena-care.html"), { url: "u", datos: {} });
    expect(f).toMatchObject({
      nombre: "CARE", direccion: "Ctra. Aguarón, km. 47.100", codigo_postal: "50400", municipio: "Cariñena",
      telefono: "+34 976 793 016", email: "bodega@bodegascare.com", web: "https://www.carewines.com", enoturismo: true,
    });
  });

  it("dirección sin el municipio repetido", () => {
    expect(carinena.partirDireccion("Ctra. Valencia km 45,700 Cariñena 50400 (Zaragoza)", "Cariñena")).toEqual({ direccion: "Ctra. Valencia km 45,700", cp: "50400" });
  });
});

describe("Montsant: fichas en catalán del sitemap", () => {
  it("solo las URLs /celler/<slug>/ sin las copias /es/ y /en/ ni el archivo", () => {
    const xml = ["/celler/", "/en/celler/acustic-celler-3/", "/es/celler/acustic-celler-3/", "/celler/acustic-celler/", "/celler/acustic-celler/"]
      .map((r) => `<url><loc>https://www.domontsant.com${r}</loc></url>`).join("");
    expect(montsant.fichasDeSitemap(xml)).toEqual([{ url: "https://www.domontsant.com/celler/acustic-celler/", datos: { id_externo: "slug:acustic-celler" } }]);
  });

  it("dirección con CP, email del título del enlace, teléfono y web", () => {
    const f = montsant.parsearFicha(fixture("montsant-el-molar.html"), { url: "https://www.domontsant.com/celler/celler-cooperatiu-el-molar/", datos: {} });
    expect(f).toMatchObject({
      nombre: "Celler Cooperatiu El Molar", id_externo: "slug:celler-cooperatiu-el-molar", direccion: "C/Afores s/n", codigo_postal: "43736",
      municipio: "El Molar", telefono: "625220789", email: "coopelmolar@gmail.com", web: "https://cooperativaelmolar.com/",
    });
    expect(normalizarBodega(f, montsant.consejoMontsant).campos).toMatchObject({ provincia: "Tarragona" });
  });

  it("partir direcciones", () => {
    expect(montsant.partirDireccion("Pl. Major 1, 43730 Falset")).toEqual({ direccion: "Pl. Major 1", cp: "43730", municipio: "Falset" });
    expect(montsant.partirDireccion("Ctra. T-710, km 2, 43737 Gratallops (Tarragona)")).toEqual({ direccion: "Ctra. T-710, km 2", cp: "43737", municipio: "Gratallops" });
    expect(montsant.partirDireccion("Mas de l'Hereu")).toEqual({ direccion: "Mas de l'Hereu", cp: null, municipio: null });
  });
});

describe("Montilla-Moriles: fichas del sitemap del directorio", () => {
  it("solo las fichas en español", () => {
    const xml = ["/en/wineries/listing/bodegas-listado/robles-wineries/", "/bodegas/listado/bodegas-listado/bodegas-robles/"]
      .map((r) => `<url><loc>https://www.montillamoriles.es${r}</loc></url>`).join("");
    expect(montillaMoriles.fichasDeSitemap(xml).map((e) => e.url)).toEqual(["https://www.montillamoriles.es/bodegas/listado/bodegas-listado/bodegas-robles/"]);
  });

  it("campos, coordenadas y visitas", () => {
    const f = montillaMoriles.parsearFicha(fixture("montilla-moriles-perez-barquero.html"), { url: "https://www.montillamoriles.es/bodegas/listado/bodegas-listado/bodegas-perez-barquero/", datos: {} });
    expect(f).toMatchObject({
      nombre: "Bodegas Perez Barquero", direccion: "Avda. Andalucía, 27", codigo_postal: "14550", municipio: "Montilla",
      telefono: "957650500", email: "info@perezbarquero.com", enoturismo: true, ubicacion: { lat: 37.580048, lng: -4.649333 },
    });
    expect(normalizarBodega(f!, montillaMoriles.consejoMontillaMoriles).campos).toMatchObject({ provincia: "Córdoba" });
    const vinagre = fixture("montilla-moriles-perez-barquero.html").replace(/Bodegas Perez Barquero/g, "Unico Vinagres y Salsas");
    expect(montillaMoriles.parsearFicha(vinagre, { url: "u", datos: {} })).toBeNull();
  });

  it("partir direcciones: municipio pegado a la calle, CP erróneo y apartados", () => {
    expect(montillaMoriles.partirDireccion("Ctra. Córdoba-Málaga, N-331 km 47'5 Montilla 14550 Córdoba"))
      .toEqual({ direccion: "Ctra. Córdoba-Málaga, N-331 km 47'5", cp: "14550", municipio: "Montilla", provincia: "Córdoba" });
    expect(montillaMoriles.partirDireccion("Avda. Antonio Sánchez, 4 Aguilar de la Frontera 14920 Córdoba"))
      .toMatchObject({ direccion: "Avda. Antonio Sánchez, 4", cp: "14920", municipio: "Aguilar de la Frontera" });
    expect(montillaMoriles.partirDireccion("Ctra. Moriles-Aguilar de la Frontera Moriles 15510 Córdoba"))
      .toMatchObject({ direccion: "Ctra. Moriles-Aguilar de la Frontera", cp: null, municipio: "Moriles" });
    expect(montillaMoriles.partirDireccion("Baena, 25 DOÑA MENCIA 14860 Córdoba")).toMatchObject({ direccion: "Baena, 25", municipio: "Doña Mencía" });
    expect(montillaMoriles.partirDireccion("Apartado, 148 Lucena 14900 Córdoba")).toMatchObject({ direccion: null, cp: "14900", municipio: "Lucena" });
    expect(montillaMoriles.partirDireccion("Calvario, 6 Montalbán")).toEqual({ direccion: "Calvario, 6", cp: null, municipio: "Montalbán de Córdoba", provincia: "Córdoba" });
    expect(montillaMoriles.partirDireccion("A-92 KM 132 FINCA VISTA HERMOSA Fuente Piedra 29520 Málaga"))
      .toMatchObject({ cp: "29520", municipio: null, provincia: "Málaga" });
  });
});

describe("Ribeira Sacra: CSV del consejo", () => {
  const es = ribeiraSacra.parsearCsv(fixture("ribeira-sacra-listado.csv"));
  const por = (n: string) => es.find((e) => e.datos.nombre === n)!;

  it("una entrada por bodega, con la ficha en el listado", () => {
    expect(es.length).toBeGreaterThanOrEqual(10);
    expect(por("Aborixe").url).toBe("http://ribeirasacra.org/listado-bodegas/es#aborixe");
  });

  it("dirección, CP, municipio, coordenadas, contacto, marcas y extra", () => {
    const g = por("Adega Algueira S.L.").datos;
    expect(g).toMatchObject({
      id_externo: "slug:adega-algueira-s-l", direccion: "Francos - Doade", codigo_postal: "27424", municipio: "Sober", provincia_texto: "Lugo",
      telefono: "629 208 917", email: "info@adegaalgueira.com", web: "http://www.algueira.com",
    });
    expect(g.ubicacion).toEqual({ lat: 42.417766, lng: -7.474619 });
    expect(g.marcas).toContain("Algueira Amaral");
    expect(g.extra).toMatchObject({ subzona: "Amandi", superficie: "14 Hectáreas" });
  });

  it("partir direcciones raras", () => {
    expect(ribeiraSacra.partirDireccion("Bolmente s/n.  27425 Sober (Lugo)")).toEqual({ direccion: "Bolmente s/n", cp: "27425", municipio: "Sober", provincia: "Lugo" });
    expect(ribeiraSacra.partirDireccion("27528.  Carballedo  (Lugo)")).toMatchObject({ direccion: null, cp: "27528", municipio: "Carballedo", provincia: "Lugo" });
    expect(ribeiraSacra.partirDireccion("Corvelle, Proendos.   Sober (Lugo)")).toEqual({ direccion: "Corvelle, Proendos", cp: null, municipio: "Sober", provincia: "Lugo" });
    expect(ribeiraSacra.partirDireccion("Siós de Abaixo s/n.  27450 Pantón ()")).toEqual({ direccion: "Siós de Abaixo s/n", cp: "27450", municipio: "Pantón", provincia: null });
  });

  it("marcas con «,,» y cabecera cambiada", () => {
    expect(ribeiraSacra.partirMarcas("Antergo,, Don Bernardino,, El Otro DB,")).toEqual(["Antergo", "Don Bernardino", "El Otro DB"]);
    expect(() => ribeiraSacra.parsearCsv("otra;cosa\nx;y")).toThrow(/NOMBRE BODEGA/);
  });

  it("normaliza con provincia de Galicia", () => {
    const f = fichaDesdeListado(por("Dominio do Bibei S.L."));
    expect(normalizarBodega(f, ribeiraSacra.consejoRibeiraSacra).campos).toMatchObject({ provincia: "Ourense", comunidad: "Galicia" });
  });
});

describe("D.O. Rías Baixas (Ruta do Viño Rías Baixas)", () => {
  const concellos = new Map([["vilanova-de-arousa", "Vilanova de Arousa"], ["o-rosal", "O Rosal"], ["meano", "Meaño"]]);
  const entradas = riasBaixas.parsearSocios(JSON.parse(fixture("rias-baixas-socios.json")), concellos);
  it("solo los socios de tipo bodega, con su concello y subzona de la taxonomía", () => {
    expect(entradas.map((e) => e.datos.nombre)).toEqual(["Paco & Lola Adega E Viñedos", "Bodegas Terras Gauda", "Bodegas Granbazan"]);
    expect(entradas.find((e) => e.datos.nombre === "Bodegas Terras Gauda")?.datos).toMatchObject({ id_externo: "id:1404", municipio: "O Rosal", extra: { subzona: "o-rosal" } });
  });
  it("ficha: dirección, CP, teléfono, web y email de la bodega (no el de la Ruta)", () => {
    const f = riasBaixas.parsearFicha(fixture("rias-baixas-granbazan.html"), entradas.find((e) => e.url.includes("granbazan"))!);
    expect(f).toMatchObject({
      nombre: "Bodegas Granbazan", direccion: "Lugar de tremoedo,46", codigo_postal: "36328", municipio: "Vilanova de Arousa",
      telefono: "986 555 562", web: "https://www.bodegasgranbazan.com/", email: "enoturismo@agrodebazan.com", enoturismo: true,
    });
  });
});
