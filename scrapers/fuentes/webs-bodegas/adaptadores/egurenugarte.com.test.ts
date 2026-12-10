import { describe, expect, it } from "vitest";
import adaptador from "./egurenugarte.com.ts";

describe("adaptador egurenugarte.com", () => {
  const ficha = (u: string) => adaptador.rutas!.patronFicha!.test(u) && !adaptador.rutas!.excluir!.test(u);
  const vino = (nombre: string) => adaptador.extraerVino!({ vino: { nombre, variedades: [] } } as never);
  it("fuera formatos grandes y fichas de catálogo repetidas", () => {
    expect(ficha("https://egurenugarte.com/producto/eguren-ugarte-crianza/")).toBe(true);
    expect(ficha("https://egurenugarte.com/producto/eguren-ugarte-crianza-magnum/")).toBe(false);
    expect(ficha("https://egurenugarte.com/producto/reserva-magnum-1500ml/")).toBe(false);
    expect(ficha("https://egurenugarte.com/fichas-vinos/maturana/")).toBe(true);
    expect(ficha("https://egurenugarte.com/fichas-vinos/crianza-blanco/")).toBe(false);
  });
  it("los nombres de estilo llevan la marca; las marcas propias no", () => {
    expect(vino("Crianza")?.nombre).toBe("Eguren Ugarte Crianza");
    expect(vino("Rosado crianza")?.nombre).toBe("Eguren Ugarte Crianza Rosado");
    expect(vino("Maturana")?.variedades?.map((v) => v.nombre)).toEqual(["Maturana Tinta"]);
    expect(vino("Anastasio")?.nombre).toBe("Anastasio");
    expect(vino("Martín Cendoya, Reserva")?.nombre).toBe("Martín Cendoya, Reserva");
  });
});
