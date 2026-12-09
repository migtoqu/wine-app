import { describe, expect, it } from "vitest";
import alceno from "./alceno.com.ts";
import bastida from "./bodegasbastida.com.ts";
import { fixture, rastrearCon } from "./prueba.ts";
import { denominacionBastida, nombreBastida } from "./tema-bastida.ts";

describe("tema del grupo Bastida (alceno.com, bodegasbastida.com)", () => {
  it("nombre: la etiqueta distingue fichas con el mismo título, sin duplicar el estilo", () => {
    expect(nombreBastida("Romeo", "Blanco")).toBe("Romeo Blanco");
    expect(nombreBastida("Romeo", "Organic")).toBe("Romeo Organic");
    expect(nombreBastida("Romeo Selección", "Selección")).toBe("Romeo Selección");
    expect(nombreBastida("Alceño Blanco", "Fermentado en Barrica")).toBe("Alceño Blanco");
    expect(nombreBastida("Alceño", "150 Aniversario")).toBe("Alceño 150 Aniversario");
    expect(nombreBastida("Alceño 50 Barricas", "Tinto")).toBe("Alceño 50 Barricas");
  });

  it("origen → denominación tal como la escribe la ficha", () => {
    expect(denominacionBastida("Jumilla")).toBe("D.O. Jumilla");
    expect(denominacionBastida("D.O La Mancha")).toBe("D.O. La Mancha");
    expect(denominacionBastida("D.O La mancha")).toBe("D.O. La Mancha");
    expect(denominacionBastida("España")).toBe("Vino de España");
    expect(denominacionBastida("Varietal - Viñedos del Altiplano")).toBe("Vino de España");
    expect(denominacionBastida("Vino de la Tierra de Castilla")).toBe("Vino de la Tierra de Castilla");
  });

  it("Alceño: fichas /product/ con nombre, variedad y D.O. Jumilla; el genérico no sacaba ninguna", async () => {
    const prueba = {
      web: "https://alceno.com/",
      paginas: {
        "https://alceno.com/product/romeo-seleccion/": fixture("alceno-romeo-seleccion.html"),
        "https://alceno.com/product/romeo-3/": fixture("alceno-romeo-blanco.html"),
      },
    };
    const r = await rastrearCon(alceno, prueba);
    const porNombre = Object.fromEntries(r.vinos.map((v) => [v.nombre, v]));
    expect(Object.keys(porNombre).sort()).toEqual(["Romeo Blanco", "Romeo Selección"]);
    expect(porNombre["Romeo Selección"]).toMatchObject({ tipo: "tinto" });
    expect(porNombre["Romeo Selección"]!.variedades.map((x) => x.nombre)).toContain("Monastrell");
    expect(porNombre["Romeo Selección"]!.denominacion?.denominacion?.slug).toBe("jumilla");
    expect(porNombre["Romeo Blanco"]).toMatchObject({ tipo: "blanco" });
    const sin = await rastrearCon(alceno, { ...prueba, conAdaptador: false });
    expect(sin.vinos.length).toBeLessThan(2);
  });

  it("Bastida: un vino de la tierra conserva su IGP", async () => {
    const r = await rastrearCon(bastida, {
      web: "https://bodegasbastida.com/",
      paginas: { "https://bodegasbastida.com/product/churubito-2/": fixture("bastida-churubito-blanco.html") },
    });
    expect(r.vinos).toHaveLength(1);
    expect(r.vinos[0]).toMatchObject({ nombre: "Churubito Blanco", tipo: "blanco" });
    expect(r.vinos[0]!.denominacion?.clase).toBe("igp");
  });
});
