import { describe, expect, it } from "vitest";
import { conPrecio, normalizarLiquidez, porcentaje } from "./liquidez";

describe("liquidez", () => {
  it("normaliza datos vacíos o ausentes", () => {
    const r = normalizarLiquidez(null);
    expect(r.total).toBe(0);
    expect(r.reparto).toEqual({ cero: 0, una: 0, dos: 0, tres_o_mas: 0 });
    expect(r.mas_vistos).toEqual([]);
    expect(r.reparto_vistos.total).toBe(0);
  });

  it("conserva el reparto que llega de la RPC", () => {
    const r = normalizarLiquidez({
      total: 10,
      reparto: { cero: 6, una: 2, dos: 1, tres_o_mas: 1 },
      reparto_vistos: { total: 4, cero: 1, una: 1, dos: 1, tres_o_mas: 1 },
    });
    expect(r.reparto.cero).toBe(6);
    expect(r.reparto_vistos).toEqual({ total: 4, cero: 1, una: 1, dos: 1, tres_o_mas: 1 });
    expect(conPrecio(r.reparto)).toBe(4);
  });

  it("calcula porcentajes sin dividir por cero", () => {
    expect(porcentaje(1, 4)).toBe(25);
    expect(porcentaje(2, 3)).toBe(67);
    expect(porcentaje(5, 0)).toBe(0);
  });
});
