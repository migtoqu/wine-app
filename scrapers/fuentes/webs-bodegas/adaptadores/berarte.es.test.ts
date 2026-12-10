import { describe, expect, it } from "vitest";
import { nombreBerarte } from "./berarte.es.ts";

describe("adaptador berarte.es", () => {
  it("cada caja de la tienda es el vino del catálogo", () => {
    expect(nombreBerarte("https://berarte.es/comprar/cajas/cajas-6-bots/vinto-tinto-crianza-rioja-caja-6-bots/")).toBe("Crianza");
    expect(nombreBerarte("https://berarte.es/vino-crianza/")).toBe("Crianza");
    expect(nombreBerarte("https://berarte.es/comprar/cajas/cajas-6-bots/tinto-rioja-caja-6-bots/")).toBe("Joven");
    expect(nombreBerarte("https://berarte.es/comprar/cajas/cajas_madera/vendimia-seleccionada-3bot-mad/")).toBe("Berarte Vendimia Seleccionada");
    expect(nombreBerarte("https://berarte.es/comprar/")).toBeNull();
  });
});
