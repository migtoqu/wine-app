import { describe, expect, it } from "vitest";
import adaptador from "./umesu.wine.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador umesu.wine", () => {
  const prueba = {
    web: "https://www.umesu.wine/es/",
    paginas: {
      "https://www.umesu.wine/es/cavas/cygnus-sador/": fixture("umesu-cygnus-sador.html"),
      "https://www.umesu.wine/es/vinos/dahlia/": fixture("umesu-dahlia.html"),
      "https://www.umesu.wine/es/vinos/el-vol-de-nit/": fixture("umesu-el-vol-de-nit.html"),
    },
  };

  it("gama + h1, D.O. y añada de la cabecera, uvas de las barras de composición", async () => {
    const r = await rastrearCon(adaptador, prueba);
    const v = Object.fromEntries(r.vinos.map((x) => [x.nombre, x]));
    expect(Object.keys(v).sort()).toEqual(["Cygnus Sador", "Dahlia", "El Vol de Nit"]);
    expect(v["Cygnus Sador"]).toMatchObject({ tipo: "espumoso", anio: 2022, grado: 11.5 });
    expect(v["Cygnus Sador"]!.denominacion?.denominacion?.slug).toBe("cava");
    expect(v["Cygnus Sador"]!.variedades).toEqual([
      { nombre: "Xarello", porcentaje: 55 }, { nombre: "Macabeo", porcentaje: 30 }, { nombre: "Parellada", porcentaje: 15 },
    ]);
    // «DO PENEDÈS» en mayúsculas: ni la «P» se toma por «D.O.P.» ni la «È» corta el nombre.
    expect(v["Dahlia"]!.denominacion?.denominacion?.slug).toBe("penedes");
    expect(v["Dahlia"]).toMatchObject({ tipo: "rosado" });
    expect(v["El Vol de Nit"]).toMatchObject({ tipo: "tinto", anio: 2020 });
  });

  it("las páginas de gama y las de otros idiomas no son fichas", () => {
    const ex = adaptador.rutas!.excluir!;
    for (const u of ["https://www.umesu.wine/es/cavas/cygnus/", "https://www.umesu.wine/es/vinos/anais/", "https://www.umesu.wine/wines/dahlia/"]) expect(ex.test(u)).toBe(true);
    expect(ex.test("https://www.umesu.wine/es/vinos/anais-tinto/")).toBe(false);
  });
});
