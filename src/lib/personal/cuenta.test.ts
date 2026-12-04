import { describe, expect, it } from "vitest";
import { confirmaBorrado } from "./cuenta";

describe("confirmaBorrado", () => {
  it("acepta la palabra exacta en cualquiera de los dos idiomas", () => {
    expect(confirmaBorrado("BORRAR")).toBe(true);
    expect(confirmaBorrado(" DELETE ")).toBe(true);
  });
  it("rechaza minúsculas, vacío y otros tipos", () => {
    for (const v of ["borrar", "", "BORRA", null, undefined, 1]) expect(confirmaBorrado(v)).toBe(false);
  });
});
