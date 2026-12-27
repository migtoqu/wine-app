import { describe, expect, it } from "vitest";
import { combinarCandidatos, PESO_IMAGEN } from "./combinar";

const c = (vino_id: string, puntuacion: number) => ({ vino_id, puntuacion });
const ids = (xs: { vino_id: string }[]) => xs.map((x) => x.vino_id);

describe("combinarCandidatos", () => {
  it("suma las dos vías: gana el vino al que apuntan las dos", () => {
    const r = combinarCandidatos([c("a", 10), c("b", 9)], [c("x", 0.12), c("b", 0.1)]);
    expect(ids(r)).toEqual(["b", "a", "x"]);
    expect(r[0]).toMatchObject({ via: "ambas", puntuacion: 9 + PESO_IMAGEN * 0.1 });
  });
  it("un nombre leído entero gana a un parecido de imagen a otra botella", () => {
    // Caminos Blancos sin foto en el índice: la imagen señala a otra bodega.
    expect(ids(combinarCandidatos([c("caminos", 19.9)], [c("otro", 0.18)]))[0]).toBe("caminos");
  });
  it("con la etiqueta ilegible decide la imagen", () => {
    expect(ids(combinarCandidatos([c("ruido", 2)], [c("x", 0.2), c("y", 0.05)]))).toEqual(["x", "y", "ruido"]);
  });
  it("no repite vinos y respeta el límite", () => {
    const r = combinarCandidatos([c("a", 3), c("b", 2)], [c("b", 0.1), c("d", 0.09), c("e", 0.01)], 3);
    expect(ids(r)).toEqual(["b", "d", "a"]);
  });
  it("funciona con una sola vía", () => {
    expect(combinarCandidatos([], [c("x", 0.1)]).map((r) => r.via)).toEqual(["imagen"]);
    expect(combinarCandidatos([c("a", 1)], []).map((r) => r.via)).toEqual(["texto"]);
  });
});
