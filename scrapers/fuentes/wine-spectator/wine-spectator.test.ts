import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { edicionesWs } from "./index.ts";
import { leerCadenaJs, listasDeJs, nombreVinoWs, premioWs, quitarDenominacion, scriptPrincipal, tipoWs, trozosPorAnio } from "./parsear.ts";

const trozo = readFileSync(new URL("./fixtures/trozo-2025.chunk.js", import.meta.url), "utf8");
const DOS = ["Rioja", "Ribera del Duero", "Montilla-Moriles", "Rías Baixas", "Priorat"];

describe("Wine Spectator Top 100: lectura del JS", () => {
  it("cadenas JS con escapes", () => {
    expect(leerCadenaJs(String.raw`'Ch\xe2teau \'x\' ’ \\n'`, 0).valor).toBe("Château 'x' ’ \\n");
    expect(() => leerCadenaJs("'sin cerrar", 0)).toThrow();
  });

  it("listas de un trozo y del JS principal", () => {
    const [lista] = listasDeJs(trozo);
    expect(lista).toHaveLength(5);
    expect(lista![0]).toMatchObject({ winery_full: "Château Giscours", top100_year: 2025, top100_rank: 1 });
    expect(lista![1]!.winery_full).toBe("Bodegas y Viñedos Artuke");
    expect(listasDeJs(`x=JSON.parse('{"a":1}');y=JSON.parse('[{"top100_rank":1,"top100_year":2026}]')`)).toEqual([[{ top100_rank: 1, top100_year: 2026 }]]);
  });

  it("script principal y mapa de trozos por año", () => {
    expect(scriptPrincipal('<script defer="defer" src="/static/js/main.132df95b.js"></script>')).toBe(
      "https://top100-list.winespectator.com/static/js/main.132df95b.js",
    );
    const js = `var r={"./wines-1988.json":[9445,445],"./wines-2025.json":[264,264],"./wines-2026.json":[1381]};` +
      `n.u=e=>"static/js/"+e+"."+{264:"c5973d17",445:"c1afb545"}[e]+".chunk.js"`;
    const t = trozosPorAnio(js);
    expect(t.get(2025)).toBe("https://top100-list.winespectator.com/static/js/264.c5973d17.chunk.js");
    expect(t.get(1988)).toBe("https://top100-list.winespectator.com/static/js/445.c1afb545.chunk.js");
    expect(t.has(2026)).toBe(false);
  });

  it("ediciones", () => {
    expect(edicionesWs(undefined, new Date("2026-12-06"))).toEqual([2025, 2026]);
    expect(edicionesWs("2024-2026")).toEqual([2024, 2025, 2026]);
    expect(edicionesWs("todas", new Date("2026-12-06"))[0]).toBe(1988);
  });
});

describe("Wine Spectator Top 100: vino → premio", () => {
  it("quita la D.O. española aunque lleve guion o vaya en medio", () => {
    expect(quitarDenominacion("Rioja Pies Rotos", DOS)).toEqual({ resto: "Pies Rotos", denominacion: "Rioja" });
    expect(quitarDenominacion("Pedro Ximénez Montilla-Moriles Solera 1927", DOS)).toEqual({ resto: "Pedro Ximénez Solera 1927", denominacion: "Montilla-Moriles" });
    expect(quitarDenominacion("Albariño Rias Baixas Gran Selección", DOS)).toEqual({ resto: "Albariño Gran Selección", denominacion: "Rías Baixas" });
    expect(quitarDenominacion("Riojana Fina", DOS).denominacion).toBeNull();
  });

  it("nombre: marca delante si queda genérico (España) o si la bodega es una finca (fuera)", () => {
    expect(nombreVinoWs({ winery_full: "Bodegas Marqués de Murrieta", wine_full: "Rioja Reserva" }, "ES", DOS).nombre).toBe("Marqués de Murrieta Reserva");
    expect(nombreVinoWs({ winery_full: "Bodegas y Viñedos Alion", wine_full: "Ribera del Duero" }, "ES", DOS).nombre).toBe("Alion");
    expect(nombreVinoWs({ winery_full: "Bodegas Bhilar", wine_full: "Rioja White Bhilar" }, "ES", DOS).nombre).toBe("Blanco Bhilar");
    expect(nombreVinoWs({ winery_full: "Château Giscours", wine_full: "Margaux" }, "FR", DOS).nombre).toBe("Château Giscours Margaux");
    expect(nombreVinoWs({ winery_full: "Paul Hobbs", wine_full: "Cabernet Sauvignon Coombsville" }, "US", DOS).nombre).toBe("Cabernet Sauvignon Coombsville");
  });

  it("tipo por estilo y color", () => {
    expect(tipoWs({ wine_full: "Tawny Port 20 Year Old", color: "NA", wine_type: "dessert" })).toBe("generoso");
    expect(tipoWs({ wine_full: "Sauternes", color: "NA", wine_type: "dessert" })).toBe("dulce");
    expect(tipoWs({ wine_full: "Brut Champagne", color: "White", wine_type: "sparkling" })).toBe("espumoso");
    expect(tipoWs({ wine_full: "Bandol", color: "Rosé", wine_type: "still" })).toBe("rosado");
    expect(tipoWs({ wine_full: "Margaux", color: "Red", wine_type: "still" })).toBe("tinto");
  });

  it("premio: puntos, puesto, país, región y destacado; sin nota de cata", () => {
    const [lista] = listasDeJs(trozo);
    const [giscours, artuke, graham, , atlantis] = lista!.map((v) => premioWs(v, DOS));
    expect(giscours).toMatchObject({
      idExterno: "2025-1", nombre: "Château Giscours Margaux", anio: 2022, edicion: 2025, puntos: 95, medalla: null,
      distincion: "Top 100 · n.º 1", productor: "Château Giscours", pais: "FR", region: "Bordeaux", tipo: "tinto", destacado: true,
    });
    expect(artuke).toMatchObject({ nombre: "Pies Rotos", denominacion: "Rioja", pais: "ES", region: null });
    expect(graham).toMatchObject({ anio: null, tipo: "generoso", pais: "PT", region: null });
    expect(giscours!.crudo).not.toHaveProperty("note");
    expect(atlantis).toBeNull();
  });
});
