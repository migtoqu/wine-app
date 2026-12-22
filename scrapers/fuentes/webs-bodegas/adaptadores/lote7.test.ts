import { describe, expect, it } from "vitest";
import castano from "./bodegascastano.com.ts";
import farina, { denominacionFarina, nombreFarina, tipoFarina } from "./bodegasfarina.com.ts";
import ego, { tipoEgo } from "./egobodegas.com.ts";
import { nombreFreixenet } from "./freixenet.com.ts";
import { adaptadorPara } from "./index.ts";

describe("lote 7: Ego, Fariña, Castaño y Freixenet", () => {
  it("están registrados", () => {
    expect(adaptadorPara("egobodegas.com")).toBe(ego);
    expect(adaptadorPara("tienda.bodegasfarina.com")).toBe(farina);
    expect(adaptadorPara("bodegascastano.com")).toBe(castano);
  });
  it("Ego: tipo por el nombre", () => {
    expect(["El Goru Rosado", "Goru Chardonnay", "Don Baffo Blanco", "Goru Gold"].map(tipoEgo)).toEqual(["rosado", "blanco", "blanco", "tinto"]);
  });
  it("Fariña: un solo nombre entre web y tienda", () => {
    expect(["Pr1mero", "Primero 2026", "Colegiata Tinto Tempranillo", "Val de Reyes Tinto Dulce", "Dama de Toro Tempranillo"].map(nombreFarina)).toEqual([
      "Primero", "Primero", "Colegiata Tinto", "Val de Reyes Tinto", "Dama de Toro Tempranillo",
    ]);
  });
  it("Fariña: D.O. y tipo por la ficha", () => {
    const w = "https://www.bodegasfarina.com/es/vinos/";
    expect(denominacionFarina(`${w}aguedas-v11`)).toContain("Castilla y León");
    expect(denominacionFarina(`${w}mascaradas-v12`)).toBe("D.O. Toro");
    expect(["aguedas-v11", "val-de-reyes-tinto-v4", "dama-de-toro-malvasia-v14", "colegiata-rosado-v5", "pr1mero-v1"].map((x) => tipoFarina(w + x))).toEqual([
      "blanco", "dulce", "blanco", "rosado", "tinto",
    ]);
  });
  it("Fariña: fuera obsequios, packs, visitas y mosto", () => {
    const t = "https://tienda.bodegasfarina.com/vino/";
    for (const x of ["colegiata-tinto-tempranillo-obsequio/", "pack-degustacion-2/", "visita-los-5-sentidos/", "3-sacacorchos-de-farina/", "farina-mosto-fresco-de-vendimia-2024/"])
      expect(farina.rutas!.excluir!.test(t + x)).toBe(true);
    expect(farina.rutas!.excluir!.test(`${t}farina-crianza/`)).toBe(false);
  });
  it("Castaño: las páginas de gama no son fichas", () => {
    const p = castano.rutas!.patronFicha!;
    expect(p.test("https://www.bodegascastano.com/es/vinos/castano-premium-/casa-cisca.html")).toBe(true);
    expect(p.test("https://www.bodegascastano.com/es/vinos/castano-co/vi%C3%B1a-al-lado-de-la-casa.html")).toBe(true);
    expect(p.test("https://www.bodegascastano.com/es/vinos/ecologicos/")).toBe(false);
    expect(p.test("https://www.bodegascastano.com/es/catalogo-de-vinos/")).toBe(false);
  });
  it("Freixenet: nombres con mayúsculas normales", () => {
    expect(nombreFreixenet("Reserva ReaL")).toBe("Reserva Real");
    expect(nombreFreixenet("Ice Rosé")).toBe("Ice Rosé");
  });
});
