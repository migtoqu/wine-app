import { describe, expect, it } from "vitest";
import adaptador, { bodegaCvne, denominacionCvne } from "./cvne.com.ts";
import { fixture, rastrearCon } from "./prueba.ts";

describe("adaptador cvne.com (web del grupo)", () => {
  it("la bodega de la ficha técnica decide la dueña: las marcas de Haro son de Cvne", () => {
    expect(bodegaCvne("Imperial", "Rioja")).toBe("Cvne");
    expect(bodegaCvne("Viña Real", "Rioja Alavesa")).toBe("Viña Real");
    expect(bodegaCvne("Viñedos del Contino", "Rioja")).toBe("Viñedos del Contino");
    expect(bodegaCvne("", "D.O. Valdeorras")).toBe("Virgen del Galir");
    expect(bodegaCvne("Otra", "Rioja")).toBeNull();
    expect(denominacionCvne("Rioja Alavesa")).toBe("D.O. Rioja");
    expect(denominacionCvne("D.O. Rueda")).toBe("D.O. Rueda");
  });

  it("ficha técnica → nombre, añada, uvas y D.O.; las páginas de categoría no son vinos", async () => {
    const r = await rastrearCon(adaptador, {
      web: "https://cvne.com/",
      paginas: {
        "https://cvne.com/vinos/imperial-gran-reserva/": fixture("cvne-imperial-gran-reserva.html"),
        "https://cvne.com/vinos/contino-reserva/": fixture("cvne-contino-reserva.html"),
        "https://cvne.com/vinos/joven/": fixture("cvne-joven.html"),
      },
      bodegas: [{ id: "b1", nombre: "Cvne", municipio: "Haro" }, { id: "b2", nombre: "Viña Real", municipio: "Laguardia" }],
    });
    const v = Object.fromEntries(r.vinos.map((x) => [x.nombre, x]));
    expect(Object.keys(v).sort()).toEqual(["Contino Reserva", "Imperial Gran Reserva"]);
    expect(v["Imperial Gran Reserva"]).toMatchObject({ tipo: "tinto", anio: 2018, bodega_marca: { estado: "propia", bodega: "Cvne" } });
    expect(v["Imperial Gran Reserva"]!.variedades.map((x) => x.nombre)).toEqual(["Tempranillo", "Graciano", "Mazuela"]);
    expect(v["Imperial Gran Reserva"]!.denominacion?.denominacion?.slug).toBe("rioja");
    // Contino es otra bodega del grupo: nunca se asigna a Cvne.
    expect(v["Contino Reserva"]!.bodega_marca).toMatchObject({ estado: "otra", bodega: "Viñedos del Contino" });
  });
});
