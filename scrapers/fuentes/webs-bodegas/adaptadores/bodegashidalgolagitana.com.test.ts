import { describe, expect, it } from "vitest";
import adaptador from "./bodegashidalgolagitana.com.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador bodegashidalgolagitana.com", () => {
  const prueba = {
    web: "https://bodegashidalgolagitana.com/",
    paginas: {
      "https://bodegashidalgolagitana.com/tienda/amontillado-napoleon/": fixture("hidalgo-amontillado-napoleon.html"),
      "https://bodegashidalgolagitana.com/tienda/wellington-vos-20/": fixture("hidalgo-wellington-vos-20.html"),
    },
  };

  it("fichas de la tienda sin uva citada: vino con su D.O. de Jerez; un VOS es generoso", async () => {
    const r = await rastrearCon(adaptador, prueba);
    expect(r.extractor).toMatch(/^adaptador:/);
    const porNombre = Object.fromEntries(r.vinos.map((v) => [v.nombre, v]));
    expect(Object.keys(porNombre).sort()).toEqual(["Amontillado Napoleón", "Wellington VOS 20"]);
    expect(porNombre["Amontillado Napoleón"]!.denominacion?.denominacion?.slug).toBe("jerez-xeres-sherry");
    expect(porNombre["Wellington VOS 20"]).toMatchObject({ tipo: "generoso" });
    // Sin D.O. en la ficha: un VOS solo puede ser de Jerez (la bodega también tiene Manzanilla).
    expect(porNombre["Wellington VOS 20"]!.denominacion?.denominacion?.slug).toBe("jerez-xeres-sherry");
  });

  it("brandis, estuches y packs quedan fuera", () => {
    for (const u of ["fabuloso-brandy-jerez", "estuche-la-gitana", "6-botellas-manzanilla-la-gitana", "vermut", "hidalgo-doscientos"]) {
      expect(adaptador.rutas!.excluir!.test(`https://bodegashidalgolagitana.com/tienda/${u}/`)).toBe(true);
    }
    expect(adaptador.rutas!.excluir!.test("https://bodegashidalgolagitana.com/tienda/manzanilla-la-gitana/")).toBe(false);
  });
});
