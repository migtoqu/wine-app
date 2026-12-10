import { describe, expect, it } from "vitest";
import adaptador from "./bodegasommos.com.ts";

describe("adaptador bodegasommos.com", () => {
  it("solo las fichas de /vinos/", () => {
    expect(adaptador.rutas!.patronFicha!.test("https://www.bodegasommos.com/vinos/sommos-roble/")).toBe(true);
    expect(adaptador.rutas!.patronFicha!.test("https://www.bodegasommos.com/maravilla-arquitectonica-del-mundo-del-vino/")).toBe(false);
  });
});
