import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EmparejadorPremios, type VinoPremiable } from "../../lib/premios.ts";
import { nombresDeCatalogo } from "../../lib/premios-catalogo.ts";
import { emparejarResena, nombrePropio } from "../../lib/resenas.ts";
import { resenaDe } from "./index.ts";
import { fechaDeTexto, parsearFicha, parsearListado } from "./parsear.ts";

// Recortes reales: la tabla del listado (con una fila repetida) y dos fichas sin la nota de cata ni el precio.
const fixture = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");

describe("Spanish Wine Lover: lectura", () => {
  it("lee la tabla del listado sin repetidas; sin añada ni tipo quedan null", () => {
    const filas = parsearListado(fixture("listado.html"));
    expect(filas).toHaveLength(6);
    expect(filas.find((f) => f.slug === "las-beatas-2012-tinto")).toEqual({
      slug: "las-beatas-2012-tinto", url: "https://spanishwinelover.com/notas-de-cata/las-beatas-2012-tinto",
      vino: "Las Beatas", anio: 2012, tipo: "Tinto", region: "Rioja", puntos: 96,
    });
    expect(filas.find((f) => f.slug === "alvear-px-solera-1830-dulce-")).toMatchObject({ anio: null, tipo: null, region: "Montilla-Moriles" });
  });

  it("de la ficha solo saca bodega, fecha de cata y catador", () => {
    expect(parsearFicha(fixture("ficha-las-beatas.html"))).toEqual({ bodega: "Cía. de Vinos Telmo Rodríguez", fecha: "2015-11-28", catador: "Amaya Cervera" });
    expect(parsearFicha(fixture("ficha-alvear-px.html"))).toMatchObject({ bodega: "Alvear", fecha: "2015-03-17" });
    expect(fechaDeTexto("5 de marzo de 2020")).toBe("2020-03-05");
    expect(fechaDeTexto("marzo de 2020")).toBeNull();
  });

  it("arma la reseña con la bodega aparte y sin título", () => {
    const [f] = parsearListado(fixture("listado.html")).filter((x) => x.slug === "las-beatas-2012-tinto");
    expect(resenaDe(f!, { bodega: "Cía. de Vinos Telmo Rodríguez", fecha: "2015-11-28", catador: "Amaya Cervera" })).toMatchObject({
      idExterno: "slug:las-beatas-2012-tinto", leido: "Las Beatas 2012 Tinto", nombre: "Las Beatas", productor: "Cía. de Vinos Telmo Rodríguez",
      puntos: 96, escala: 100, titulo: null, autor: "Amaya Cervera", medio: "Spanish Wine Lover",
    });
  });
});

describe("Spanish Wine Lover: emparejamiento con la bodega aparte", () => {
  const bodegas = [
    { id: "telmo", nombre: "Compañía de Vinos Telmo Rodríguez", pais: "ES" },
    { id: "alvear", nombre: "Alvear", pais: "ES" },
  ];
  const vinos: VinoPremiable[] = [
    { id: "beatas", bodegaId: "telmo", nombre: "Las Beatas", tipo: "tinto", crianza: null, denominacion: "Rioja" },
    { id: "lanzaga", bodegaId: "telmo", nombre: "Lanzaga", tipo: "tinto", crianza: null, denominacion: "Rioja" },
    { id: "px1830", bodegaId: "alvear", nombre: "PX Solera 1830", tipo: "generoso", crianza: null, denominacion: "Montilla-Moriles" },
  ];
  const emp = new EmparejadorPremios(bodegas, vinos);
  const nombres = nombresDeCatalogo(bodegas, vinos);
  const r = (nombre: string, productor: string | null, region: string | null) =>
    ({ idExterno: "x", url: "https://spanishwinelover.com/x", nombre, anio: 2012, region, productor });

  it("reconoce el vino por su nombre dentro de la bodega dada", () => {
    expect(emparejarResena(emp, nombres, r("Las Beatas", "Cía. de Vinos Telmo Rodríguez", "Rioja"))).toMatchObject({ vinoId: "beatas" });
    expect(emparejarResena(emp, nombres, r("Alvear PX Solera 1830", "Alvear", "Montilla-Moriles"))).toMatchObject({ vinoId: "px1830" });
  });

  it("el tipo del medio evita el vino del mismo nombre de otro color", () => {
    const b = [{ id: "murrieta", nombre: "Marqués de Murrieta", pais: "ES" }];
    const v: VinoPremiable[] = [{ id: "ygay-tinto", bodegaId: "murrieta", nombre: "Castillo Ygay", tipo: "tinto", crianza: "gran_reserva", denominacion: "Rioja" }];
    const e2 = new EmparejadorPremios(b, v);
    const n2 = nombresDeCatalogo(b, v);
    const base = { idExterno: "x", url: "u", nombre: "Castillo Ygay", anio: 1986, region: "Rioja", productor: "Marqués de Murrieta" };
    expect(emparejarResena(e2, n2, { ...base, categoria: "Tinto" }).vinoId).toBe("ygay-tinto");
    expect(emparejarResena(e2, n2, { ...base, categoria: "Blanco" }).vinoId).toBeNull();
  });

  it("sin el vino en el catálogo ni tipo conocido queda pendiente", () => {
    const e = emparejarResena(emp, nombres, r("Matallana", "Cía. de Vinos Telmo Rodríguez", "Ribera del Duero"));
    expect(e.vinoId).toBeNull();
    expect(e.crear).toBeUndefined();
  });

  it("propone dar de alta el vino que falta en una bodega inequívoca si el medio da el tipo", () => {
    const e = emparejarResena(emp, nombres, { ...r("Matallana", "Compañía de Vinos Telmo Rodríguez", "Ribera del Duero"), categoria: "Tinto" });
    expect(e).toMatchObject({ vinoId: null, motivo: "vino_creado", crear: { bodegaId: "telmo", nombre: "Matallana", tipo: "tinto", denominacion: "Ribera del Duero" } });
    // Con la bodega abreviada («Cía.») no es inequívoca: no se crea nada.
    expect(emparejarResena(emp, nombres, { ...r("Matallana", "Cía. de Vinos Telmo Rodríguez", "Ribera del Duero"), categoria: "Tinto" }).crear).toBeUndefined();
  });

  it("no da de alta vinos con nombre solo genérico ni de bodegas fuera del catálogo", () => {
    expect(emparejarResena(emp, nombres, { ...r("Crianza", "Compañía de Vinos Telmo Rodríguez", "Rioja"), categoria: "Tinto" }).crear).toBeUndefined();
    expect(emparejarResena(emp, nombres, { ...r("Viña Tondonia", "López de Heredia", "Rioja"), categoria: "Tinto" }).crear).toBeUndefined();
    expect(nombrePropio("Fino en Rama")).toBe(false);
    expect(nombrePropio("Brut Nature Gran Reserva 2015")).toBe(false);
    expect(nombrePropio("Tío Pepe en Rama")).toBe(true);
  });

  it("no da de alta un nombre abreviado de otro vino del mismo tipo de la bodega", () => {
    const b = [{ id: "ganuza", nombre: "Bodegas Remírez de Ganuza", pais: "ES" }, { id: "pintia", nombre: "Bodegas y Viñedos Pintia", pais: "ES" }];
    const v: VinoPremiable[] = [
      { id: "rg-blanco", bodegaId: "ganuza", nombre: "Remírez de Ganuza Blanco", tipo: "blanco", crianza: null, denominacion: "Rioja" },
      { id: "otro", bodegaId: "pintia", nombre: "Otro Vino", tipo: "tinto", crianza: null, denominacion: "Toro" },
    ];
    const e2 = new EmparejadorPremios(b, v);
    const n2 = nombresDeCatalogo(b, v);
    const base = { idExterno: "x", url: "u", anio: 2019, region: "Rioja" };
    const ganuza = emparejarResena(e2, n2, { ...base, nombre: "Remírez de Ganuza", productor: "Bodegas Remírez de Ganuza", categoria: "Blanco" });
    expect(ganuza.crear).toBeUndefined();
    // Un vino que se llama como su bodega sí se crea si no abrevia otro.
    const pintia = emparejarResena(e2, n2, { ...base, nombre: "Pintia", productor: "Bodegas y Viñedos Pintia", categoria: "Tinto", region: "Toro" });
    expect(pintia.crear).toMatchObject({ bodegaId: "pintia", nombre: "Pintia" });
    // Las palabras cortas distinguen vinos: «Remírez de Ganuza X» no abrevia «Remírez de Ganuza Blanco».
    expect(emparejarResena(e2, n2, { ...base, nombre: "Remírez de Ganuza X", productor: "Bodegas Remírez de Ganuza", categoria: "Blanco" }).crear)
      .toMatchObject({ nombre: "Remírez de Ganuza X" });
  });
});
