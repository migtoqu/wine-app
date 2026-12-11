import { describe, expect, it } from "vitest";
import adaptador, { tipoBocopa } from "./bocopa.com.ts";

describe("adaptador bocopa.com", () => {
  const { patronFicha, excluir } = adaptador.rutas!;
  it("fichas y productos, sin packs ni categorías", () => {
    expect(patronFicha!.test("https://www.bocopa.com/producto/marina-alta-botellas/")).toBe(true);
    expect(patronFicha!.test("https://www.bocopa.com/vinos/alcanta-rosado/")).toBe(true);
    expect(patronFicha!.test("https://www.bocopa.com/vinos-alicante/laudum/")).toBe(false);
    expect(excluir!.test("https://www.bocopa.com/producto/pack-12-laudum-emblematicos/")).toBe(true);
  });
  it("Fondillón, vinos de licor y Dolç dulces; Marina Espumante espumoso", () => {
    expect(tipoBocopa("https://www.bocopa.com/vinos/laudum-fondillon/ Laudum Fondillón")).toEqual({ tipo: "dulce" });
    expect(tipoBocopa("https://www.bocopa.com/producto/x/ Moscatel vino de licor")).toEqual({ tipo: "dulce" });
    expect(tipoBocopa("https://www.bocopa.com/vinos/dolc-de-monastrell/ Dolç De Monastrell")).toEqual({ tipo: "dulce" });
    expect(tipoBocopa("https://www.bocopa.com/vinos/marina-espumante-rosado/ Marina Espumante Rosado")).toEqual({ tipo: "espumoso" });
    expect(tipoBocopa("https://www.bocopa.com/vinos/laudum-crianza/ Laudum Crianza")).toBeNull();
  });
});
