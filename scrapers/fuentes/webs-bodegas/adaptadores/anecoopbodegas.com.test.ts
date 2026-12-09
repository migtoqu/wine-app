import { describe, expect, it } from "vitest";
import adaptador from "./anecoopbodegas.com.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador anecoopbodegas.com", () => {
  it("tipo de su categoría y D.O. de la caja de detalles", async () => {
    const r = await rastrearCon(adaptador, {
      web: "https://anecoopbodegas.com/",
      paginas: {
        "https://anecoopbodegas.com/portfolio-items/reymos-classic-2/": fixture("anecoop-reymos-vo.html"),
        "https://anecoopbodegas.com/portfolio-items/sol-de-reymos-2/": fixture("anecoop-sol-de-reymos.html"),
      },
      bodegas: [{ id: "b1", nombre: "Anecoop S. Coop.", municipio: "Valencia" }],
    });
    const vo = r.vinos.find((x) => /Reymos V\.?O/.test(x.nombre));
    expect(vo).toMatchObject({ tipo: "espumoso" });
    expect(vo!.denominacion?.denominacion?.slug).toBe("valencia");
    expect(r.vinos.find((x) => /Sol de Reymos/.test(x.nombre))).toMatchObject({ tipo: "dulce" });
  });
});
