import { describe, expect, it } from "vitest";
import adaptador, { bodegaFsa, denominacionFsa } from "./felixsolisavantis.com.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador felixsolisavantis.com (web del grupo)", () => {
  it("la zona de la miga decide la bodega del grupo y la D.O.", () => {
    expect(bodegaFsa("D.O. Rueda")).toBe("Pagos del Rey");
    expect(bodegaFsa("D.O.Ca. Rioja")).toBe("Pagos del Rey");
    expect(bodegaFsa("D.O. Valdepeñas")).toBe("Félix Solís");
    expect(bodegaFsa("Vino Varietal")).toBe("Félix Solís");
    expect(bodegaFsa("D.O. Monterrei")).toBe("Pagos del Rey");
    expect(bodegaFsa("Gama Paternina")).toBeNull();
    expect(denominacionFsa("Cuvée Especial")).toBe("Vino de España");
    expect(denominacionFsa("D.O.Ca. Rioja")).toBe("D.O.Ca. Rioja");
  });

  it("fichas: D.O. de la miga (no la «Castilla» de la descripción), tipo por la uva, Chile fuera", async () => {
    const r = await rastrearCon(adaptador, {
      web: "https://felixsolisavantis.com/",
      paginas: {
        "https://felixsolisavantis.com/wine/vina-albali-chardonnay/": fixture("fsa-vina-albali-chardonnay.html"),
        "https://felixsolisavantis.com/wine/penasol-merlot-litro/": fixture("fsa-penasol-merlot-litro.html"),
        "https://felixsolisavantis.com/wine/autentica-tempranillo-garnacha/": fixture("fsa-autentica-tempranillo-garnacha.html"),
        "https://felixsolisavantis.com/wine/casa-solis-merlot/": fixture("fsa-casa-solis-merlot.html"),
      },
      bodegas: [{ id: "b1", nombre: "Félix Solís", municipio: "La Puebla de Almoradiel" }],
    });
    const v = Object.fromEntries(r.vinos.map((x) => [x.nombre, x]));
    expect(Object.keys(v).sort()).toEqual(["Auténtica Tempranillo Garnacha", "Peñasol Merlot Litro", "Viña Albali Chardonnay"]);
    expect(v["Viña Albali Chardonnay"]).toMatchObject({ tipo: "blanco", grado: 12.5, bodega_marca: { estado: "propia", bodega: "Félix Solís" } });
    expect(v["Viña Albali Chardonnay"]!.denominacion?.denominacion?.slug).toBe("valdepenas");
    expect(v["Peñasol Merlot Litro"]).toMatchObject({ tipo: "tinto", grado: 13 });
    expect(v["Auténtica Tempranillo Garnacha"]).toMatchObject({ tipo: "tinto", bodega_marca: { estado: "otra", bodega: "Pagos del Rey" } });
  });
});
