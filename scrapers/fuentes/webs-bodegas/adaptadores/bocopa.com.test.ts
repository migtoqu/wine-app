import { describe, expect, it } from "vitest";
import adaptador from "./bocopa.com.ts";

describe("adaptador bocopa.com", () => {
  const { patronFicha, excluir } = adaptador.rutas!;
  it("fichas y productos, sin packs ni categorías", () => {
    expect(patronFicha!.test("https://www.bocopa.com/producto/marina-alta-botellas/")).toBe(true);
    expect(patronFicha!.test("https://www.bocopa.com/vinos/alcanta-rosado/")).toBe(true);
    expect(patronFicha!.test("https://www.bocopa.com/vinos-alicante/laudum/")).toBe(false);
    expect(excluir!.test("https://www.bocopa.com/producto/pack-12-laudum-emblematicos/")).toBe(true);
  });
});
