import { describe, expect, it } from "vitest";
import principe from "./principedeviana.com.ts";
import pacolola from "./pacolola.com.ts";
import monjardin from "./monjardin.es.ts";
import caceres from "./marquesdecaceres.com.ts";

describe("adaptadores del lote 4", () => {
  it("príncipe de viana: fichas de /vinos/", () => {
    expect(principe.rutas!.patronFicha!.test("https://www.principedeviana.com/vinos/crianza/")).toBe(true);
    expect(principe.rutas!.patronFicha!.test("https://www.principedeviana.com/nuestros-vinos/")).toBe(false);
  });
  it("paco & lola: solo la tienda, sin «AGOTADO»", () => {
    expect(pacolola.rutas!.patronFicha!.test("https://pacolola.com/tienda-producto/lolo/")).toBe(true);
    expect(pacolola.rutas!.patronFicha!.test("https://pacolola.com/productos/lola/")).toBe(false);
    const f = { url: "x", vino: { nombre: "Concierto Maneiro AGOTADO" } } as unknown as Parameters<NonNullable<typeof pacolola.extraerVino>>[0];
    expect(pacolola.extraerVino!(f)).toEqual({ nombre: "Concierto Maneiro" });
  });
  it("monjardín: sin la página de barrica", () => {
    expect(monjardin.rutas!.excluir!.test("https://www.monjardin.es/producto/barrica/")).toBe(true);
    expect(monjardin.rutas!.excluir!.test("https://www.monjardin.es/producto/chardonnay-barrica/")).toBe(false);
  });
  it("marqués de cáceres: Antea es blanco", () => {
    const f = { url: "https://www.marquesdecaceres.com/vinos/antea/" } as unknown as Parameters<NonNullable<typeof caceres.extraerVino>>[0];
    expect(caceres.extraerVino!(f)).toEqual({ tipo: "blanco" });
  });
});
