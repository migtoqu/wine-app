import { describe, expect, it } from "vitest";
import adaptador, { bodegaOlarra, deTituloOlarra } from "./grupobodegasolarra.com.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador grupobodegasolarra.com (web del grupo)", () => {
  it("la bodega sale de la URL y el tipo y la D.O. del título", () => {
    expect(bodegaOlarra("https://www.grupobodegasolarra.com/tienda/b-olarra/anares-crianza/")).toBe("Bodegas Olarra");
    expect(bodegaOlarra("https://www.grupobodegasolarra.com/tienda/ondarre/el-terco/")).toBe("Bodegas Ondarre");
    expect(bodegaOlarra("https://www.grupobodegasolarra.com/tienda/otra/x/")).toBeNull();
    expect(deTituloOlarra("Vino Tinto Añares Crianza DOCa Rioja de Bodegas Olarra")).toEqual({ tipo: "tinto", denominacion: "D.O. Rioja" });
    expect(deTituloOlarra("Vino Tinto Altos de Valdoso con DO Ribera del Duero")).toEqual({ tipo: "tinto", denominacion: "D.O. Ribera del Duero" });
    expect(deTituloOlarra("Cava Ondarre Brut Nature Do Cava de Bodegas Ondarre").tipo).toBe("espumoso");
    expect(deTituloOlarra("Vino Monovarietal Chardonnay de Hacienda Casa del Valle")).toEqual({});
  });

  it("uvas y grado de sus secciones, no de los premios", async () => {
    const r = await rastrearCon(adaptador, {
      web: "https://www.grupobodegasolarra.com/",
      paginas: {
        "https://www.grupobodegasolarra.com/tienda/b-olarra/anares-crianza/": fixture("olarra-anares-crianza.html"),
        "https://www.grupobodegasolarra.com/tienda/casa-del-valle/chardonnay/": fixture("olarra-casa-del-valle-chardonnay.html"),
      },
      bodegas: [{ id: "b1", nombre: "Bodegas Olarra", municipio: "Logroño" }, { id: "b2", nombre: "Bodegas Ondarre", municipio: "Viana" }],
    });
    const a = r.vinos.find((x) => /Añares Crianza/.test(x.nombre));
    expect(a).toMatchObject({ tipo: "tinto", grado: 14, bodega_marca: { estado: "propia", bodega: "Bodegas Olarra" } });
    expect(a!.variedades.map((x) => x.nombre)).toEqual(["Tempranillo", "Garnacha Tinta", "Graciano", "Mazuela"]);
    expect(a!.denominacion?.denominacion?.slug).toBe("rioja");
    const c = r.vinos.find((x) => /Chardonnay/.test(x.nombre));
    expect(c!.denominacion?.denominacion?.slug).toBe("castilla");
    expect(c).toMatchObject({ tipo: "blanco", bodega_marca: { estado: "otra", bodega: "Bodegas y viñedos Casa del Valle" } });
  });
});
