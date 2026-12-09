import { describe, expect, it } from "vitest";
import adaptador, { nombreManzanos } from "./bodegasmanzanos.com.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador bodegasmanzanos.com", () => {
  it("marca + subtítulo, sin repetir", () => {
    expect(nombreManzanos("Finca Manzanos", "Blanco")).toBe("Finca Manzanos Blanco");
    expect(nombreManzanos("Siglo Crianza", "Crianza")).toBe("Siglo Crianza");
    expect(nombreManzanos("Voché", "Voché Brut Reserva Especial")).toBe("Voché Brut Reserva Especial");
  });

  it("D.O. del primer párrafo (sin los premios pegados), uvas, tipo y grado", async () => {
    const r = await rastrearCon(adaptador, {
      web: "https://bodegasmanzanos.com/",
      paginas: {
        "https://bodegasmanzanos.com/project/finca-manzanos-blanco/": fixture("manzanos-finca-manzanos-blanco.html"),
        "https://bodegasmanzanos.com/project/las-campanas-crianza/": fixture("manzanos-las-campanas-crianza.html"),
      },
    });
    const v = Object.fromEntries(r.vinos.map((x) => [x.nombre, x]));
    expect(v["Finca Manzanos Blanco"]).toMatchObject({ tipo: "blanco", grado: 12.5 });
    expect(v["Finca Manzanos Blanco"]!.variedades.map((x) => x.nombre)).toEqual(["Macabeo", "Chardonnay"]);
    expect(v["Finca Manzanos Blanco"]!.denominacion?.denominacion?.slug).toBe("rioja");
    expect(v["Las Campanas Crianza"]!.denominacion?.denominacion?.slug).toBe("navarra");
    expect(v["Las Campanas Crianza"]!.tipo).toBe("tinto");
  });
});
