import { describe, expect, it } from "vitest";
import adaptador from "./grandesvinos.com.ts";

describe("adaptador grandesvinos.com", () => {
  it("fichas de catálogo y tienda; fuera páginas comerciales y sangría", () => {
    const ficha = (u: string) => adaptador.rutas!.patronFicha!.test(u) && !adaptador.rutas!.excluir!.test(u);
    expect(ficha("https://www.grandesvinos.com/vino/anayon-garnacha-blanca/")).toBe(true);
    expect(ficha("https://www.grandesvinos.com/producto/idrias-coleccion-chardonnay/")).toBe(true);
    expect(ficha("https://www.grandesvinos.com/vino/hoy-sangria/")).toBe(false);
    expect(ficha("https://www.grandesvinos.com/proveedor-de-vino-ecologico/")).toBe(false);
    expect(ficha("https://www.grandesvinos.com/comprar-vino-directamente-bodega/")).toBe(false);
  });
});
