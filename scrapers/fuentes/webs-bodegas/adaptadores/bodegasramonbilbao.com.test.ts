import { describe, expect, it } from "vitest";
import adaptador from "./bodegasramonbilbao.com.ts";

describe("adaptador bodegasramonbilbao.com", () => {
  it("fichas en español, sin la portada de la carta ni el inglés", () => {
    const p = adaptador.rutas!.patronFicha!;
    expect(p.test("https://bodegasramonbilbao.com/carta-vinos/limite-sur/")).toBe(true);
    expect(p.test("https://bodegasramonbilbao.com/carta-vinos/")).toBe(false);
    expect(p.test("https://bodegasramonbilbao.com/en/wines/limite-sur/")).toBe(false);
  });
  it("Verdejo y Sauvignon de Rueda; el resto de Rioja", () => {
    const f = (url: string) => ({ url }) as unknown as Parameters<NonNullable<typeof adaptador.extraerVino>>[0];
    expect(adaptador.extraerVino!(f("https://bodegasramonbilbao.com/carta-vinos/verdejo-sobre-lias/"))).toEqual({ denominacion: "D.O. Rueda" });
    expect(adaptador.extraerVino!(f("https://bodegasramonbilbao.com/carta-vinos/limite-sur/"))).toEqual({ denominacion: "D.O.Ca. Rioja" });
  });
});
