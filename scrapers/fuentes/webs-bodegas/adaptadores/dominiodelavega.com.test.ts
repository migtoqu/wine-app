import { describe, expect, it } from "vitest";
import adaptador, { nombreDominioVega } from "./dominiodelavega.com.ts";

describe("adaptador dominiodelavega.com", () => {
  it("nombres sin añada ni «ECO*»", () => {
    expect(nombreDominioVega("Cava DV Nº 29 Nature Reserva '21, . ECO*")).toBe("Cava DV Nº 29 Nature Reserva");
    expect(nombreDominioVega("Bobal En Calma, . ECO*")).toBe("Bobal En Calma");
    expect(nombreDominioVega("Cava Nº11 Brut Rose, . ECO")).toBe("Cava Nº11 Brut Rose");
    expect(nombreDominioVega("Flor de Godello")).toBe("Flor de Godello");
  });
  it("solo la tienda, sin mágnum", () => {
    const { patronFicha, excluir } = adaptador.rutas!;
    expect(patronFicha!.test("https://tienda.dominiodelavega.com/producto/vino-flor-de-godello/")).toBe(true);
    expect(patronFicha!.test("https://dominiodelavega.com/productos/tinto-de-abel/")).toBe(false);
    expect(excluir!.test("https://dominiodelavega.com/producto/cava-brut-reserva-expression_magnum/")).toBe(true);
  });
});
