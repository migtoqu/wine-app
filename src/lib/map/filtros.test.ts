import { describe, expect, it } from "vitest";
import type { BodegaMapa } from "@/lib/catalog/types";
import { filtrar, filtrosAParams, hayFiltros, leerFiltros, rangoPrecio, SIN_FILTROS } from "./filtros";

const b = (slug: string, extra: Partial<BodegaMapa> = {}): BodegaMapa => ({
  id: slug, slug, nombre: slug, municipio: null, provincia: null, lat: 41, lng: -4, precision: "exacta",
  origen: "oficial", denominaciones: [], provincia_slug: null, tipos: [], precio_min: null, precio_max: null,
  enoturismo: false, ...extra,
});

const lista = [
  b("rioja-tinto", { denominaciones: ["rioja"], provincia_slug: "la-rioja", tipos: ["tinto"], precio_min: 8, precio_max: 40, enoturismo: true }),
  b("rueda-blanco", { denominaciones: ["rueda"], provincia_slug: "valladolid", tipos: ["blanco"], precio_min: 25 }),
  b("cava", { denominaciones: ["cava", "penedes"], provincia_slug: "barcelona", tipos: ["espumoso", "blanco"] }),
];

describe("mapa: filtros", () => {
  it("lee la URL e ignora lo que no vale", () => {
    expect(leerFiltros({ do: "rioja", tipo: "tinto", precio: "20", enoturismo: "1", provincia: "la-rioja" })).toEqual({
      do: "rioja", provincia: "la-rioja", tipo: "tinto", precio: 20, enoturismo: true,
    });
    expect(leerFiltros({ do: "<x>", tipo: "azul", precio: "13", enoturismo: "si" })).toEqual(SIN_FILTROS);
    expect(leerFiltros({ do: ["rueda", "rioja"] }).do).toBe("rueda");
  });

  it("ida y vuelta por la URL", () => {
    const f = { ...SIN_FILTROS, do: "rioja", precio: 50, enoturismo: true };
    expect(filtrosAParams(f).toString()).toBe("do=rioja&precio=50&enoturismo=1");
    expect(leerFiltros(Object.fromEntries(filtrosAParams(f)))).toEqual(f);
    expect(filtrosAParams(SIN_FILTROS).toString()).toBe("");
    expect(hayFiltros(SIN_FILTROS)).toBe(false);
  });

  it("filtra por D.O. (también las secundarias), provincia, tipo, precio y enoturismo", () => {
    const slugs = (f: Partial<typeof SIN_FILTROS>) => filtrar(lista, { ...SIN_FILTROS, ...f }).map((x) => x.slug);
    expect(slugs({})).toHaveLength(3);
    expect(slugs({ do: "penedes" })).toEqual(["cava"]);
    expect(slugs({ provincia: "valladolid" })).toEqual(["rueda-blanco"]);
    expect(slugs({ tipo: "blanco" })).toEqual(["rueda-blanco", "cava"]);
    // Sin precio conocido no entra en un filtro de precio.
    expect(slugs({ precio: 20 })).toEqual(["rioja-tinto"]);
    expect(slugs({ precio: 50 })).toEqual(["rioja-tinto", "rueda-blanco"]);
    expect(slugs({ enoturismo: true })).toEqual(["rioja-tinto"]);
    expect(slugs({ tipo: "blanco", do: "rioja" })).toEqual([]);
  });

  it("rango de precio legible", () => {
    expect(rangoPrecio("es", null, null)).toBeNull();
    const r = (a: number | null, b: number | null) => rangoPrecio("es", a, b)?.replace(/\s/g, " ");
    expect(r(7, 50)).toBe("7 € – 50 €");
    expect(r(12.5, 12.5)).toBe("12,50 €");
    expect(r(9.95, null)).toBe("9,95 €");
  });
});
