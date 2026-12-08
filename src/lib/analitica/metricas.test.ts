import { describe, expect, it } from "vitest";
import {
  alturaBarra,
  datosDeClic,
  esBot,
  hoyMadrid,
  normalizarResumen,
  rangoDias,
  rellenarDias,
  totalesPorTipo,
} from "./metricas";

const ID = "3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b";

describe("datosDeClic", () => {
  it("lee tipo e id de los data-attributes", () => {
    expect(datosDeClic({ dataset: { clic: "tienda", clicId: ID } })).toEqual({ tipo: "tienda", id: ID });
  });
  it("rechaza tipos o ids inválidos", () => {
    expect(datosDeClic({ dataset: { clic: "otro", clicId: ID } })).toBeNull();
    expect(datosDeClic({ dataset: { clic: "reserva", clicId: "nope" } })).toBeNull();
    expect(datosDeClic({ dataset: {} })).toBeNull();
    expect(datosDeClic(null)).toBeNull();
  });
});

describe("esBot", () => {
  it("detecta rastreadores y webdriver", () => {
    expect(esBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(esBot("HeadlessChrome/120")).toBe(true);
    expect(esBot("Mozilla/5.0 Safari", true)).toBe(true);
    expect(esBot(undefined)).toBe(true);
  });
  it("deja pasar navegadores normales", () => {
    expect(esBot("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15")).toBe(false);
  });
});

describe("rellenarDias / totalesPorTipo", () => {
  const filas = [
    { dia: "2026-12-08", tipo: "tienda" as const, veces: 3 },
    { dia: "2026-12-08", tipo: "ficha_vino" as const, veces: 10 },
    { dia: "2026-12-06", tipo: "reserva" as const, veces: 1 },
    { dia: "2026-01-01", tipo: "tienda" as const, veces: 99 },
  ];
  const dias = rellenarDias(filas, 3, "2026-12-08");
  it("devuelve un día por posición, con ceros y en orden", () => {
    expect(dias.map((d) => d.dia)).toEqual(["2026-12-06", "2026-12-07", "2026-12-08"]);
    expect(dias[1].total).toBe(0);
    expect(dias[2]).toMatchObject({ tienda: 3, ficha_vino: 10, total: 13 });
  });
  it("ignora filas fuera de rango y suma por tipo", () => {
    expect(totalesPorTipo(dias)).toEqual({ tienda: 3, web_bodega: 0, reserva: 1, ficha_vino: 10, ficha_bodega: 0 });
  });
});

describe("hoyMadrid", () => {
  it("usa la fecha de Madrid, no la UTC", () => {
    expect(hoyMadrid(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
    expect(hoyMadrid(new Date("2026-12-08T12:00:00Z"))).toBe("2026-12-08");
  });
});

describe("normalizarResumen", () => {
  it("rellena lo que falta", () => {
    expect(normalizarResumen(null)).toEqual({ por_dia: [], top_tiendas: [], top_bodegas: [], top_vinos: [] });
    expect(normalizarResumen({ top_vinos: [{ id: "x", nombre: "V", slug: null, veces: 2 }] }).top_vinos).toHaveLength(1);
  });
});

describe("rangoDias / alturaBarra", () => {
  it("solo admite 30 o 90", () => {
    expect(rangoDias("90")).toBe(90);
    expect(rangoDias("7")).toBe(30);
    expect(rangoDias(undefined)).toBe(30);
  });
  it("calcula alturas con mínimo visible", () => {
    expect(alturaBarra(0, 10)).toBe(0);
    expect(alturaBarra(10, 10)).toBe(100);
    expect(alturaBarra(1, 1000)).toBe(4);
  });
});
