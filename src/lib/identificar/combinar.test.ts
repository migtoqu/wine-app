import { describe, expect, it } from "vitest";
import { combinarCandidatos } from "./combinar";

const c = (vino_id: string, puntuacion = 1) => ({ vino_id, puntuacion });
const ids = (xs: { vino_id: string }[]) => xs.map((x) => x.vino_id);

describe("combinarCandidatos", () => {
  it("pone primero los vinos que salen por las dos vías", () => {
    const r = combinarCandidatos([c("a"), c("b"), c("c")], [c("x"), c("c"), c("y")]);
    expect(r[0]).toMatchObject({ vino_id: "c", via: "ambas" });
  });
  it("con texto poco claro intercala empezando por la imagen", () => {
    expect(ids(combinarCandidatos([c("a"), c("b")], [c("x"), c("y")]))).toEqual(["x", "a", "y", "b"]);
  });
  it("con texto claro intercala empezando por el texto", () => {
    expect(ids(combinarCandidatos([c("a", 3.2), c("b")], [c("x"), c("y")]))).toEqual(["a", "x", "b", "y"]);
  });
  it("no repite vinos y respeta el límite", () => {
    const r = combinarCandidatos([c("a"), c("b"), c("c")], [c("b"), c("d"), c("e")], 4);
    expect(ids(r)).toEqual(["b", "a", "d", "e"]);
    expect(new Set(ids(r)).size).toBe(r.length);
  });
  it("funciona con una sola vía", () => {
    expect(combinarCandidatos([], [c("x")]).map((r) => r.via)).toEqual(["imagen"]);
    expect(combinarCandidatos([c("a")], []).map((r) => r.via)).toEqual(["texto"]);
  });
});
