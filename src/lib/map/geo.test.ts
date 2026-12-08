import { describe, expect, it } from "vitest";
import type { BodegaMapa } from "@/lib/catalog/types";
import { aGeoJson, cercanas, distanciaKm, nombreReferencia, puntoValido, redondearPunto } from "./geo";

const b = (slug: string, lat: number, lng: number, precision: BodegaMapa["precision"] = "exacta"): BodegaMapa => ({
  id: slug, slug, nombre: slug, municipio: "Peñafiel", provincia: "Valladolid", lat, lng, precision, origen: "oficial",
  denominaciones: [], provincia_slug: "valladolid", tipos: [], precio_min: null, precio_max: null, enoturismo: false,
});

describe("mapa: geo", () => {
  it("distancia Peñafiel–Aranda ≈ 37 km", () => {
    expect(distanciaKm({ lat: 41.598, lng: -4.118 }, { lat: 41.67, lng: -3.69 })).toBeCloseTo(36.5, 0);
  });

  it("cercanas: ordenadas, con radio y tope", () => {
    const lista = [b("lejos", 43, -8), b("aranda", 41.67, -3.69), b("penafiel", 41.6, -4.12)];
    const r = cercanas(lista, { lat: 41.598, lng: -4.118 }, 5, 100);
    expect(r.map((x) => x.slug)).toEqual(["penafiel", "aranda"]);
    expect(cercanas(lista, { lat: 41.598, lng: -4.118 }, 1)).toHaveLength(1);
  });

  it("GeoJSON en orden lng/lat y marca los centroides de municipio", () => {
    const g = aGeoJson([b("a", 41.6, -4.12, "municipio"), b("c", 41.6, -4.12, "calle")]);
    expect(g.features[0]!.geometry.coordinates).toEqual([-4.12, 41.6]);
    expect(g.features.map((f) => f.properties.aproximada)).toEqual([true, false]);
    expect(g.features[0]!.properties.lugar).toBe("Peñafiel, Valladolid");
  });
});

describe("ubicación de referencia", () => {
  const b = (id: string, lat: number, lng: number, municipio: string | null) =>
    ({ id, slug: id, nombre: id, municipio, provincia: null, lat, lng, precision: "exacta", origen: "oficial" }) as BodegaMapa;

  it("redondea a dos decimales", () => {
    expect(redondearPunto({ lat: 42.57689, lng: -2.84512 })).toEqual({ lat: 42.58, lng: -2.85 });
  });
  it("valida rangos y tipos", () => {
    expect(puntoValido({ lat: 40, lng: -3 })).toBe(true);
    expect(puntoValido({ lat: 91, lng: 0 })).toBe(false);
    expect(puntoValido({ lat: "40", lng: -3 })).toBe(false);
    expect(puntoValido({ lat: Number.NaN, lng: 0 })).toBe(false);
    expect(puntoValido(null)).toBe(false);
  });
  it("toma el municipio de la bodega más cercana con municipio", () => {
    const lista = [b("a", 42.57, -2.86, "Haro"), b("c", 42.575, -2.85, null), b("b", 41.6, -3.7, "Aranda de Duero")];
    expect(nombreReferencia(lista, { lat: 42.58, lng: -2.85 })).toBe("Haro");
    expect(nombreReferencia(lista, { lat: 36.5, lng: -6 })).toBeNull();
  });
});
