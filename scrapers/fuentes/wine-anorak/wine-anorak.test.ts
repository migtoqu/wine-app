import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EmparejadorPremios, type VinoPremiable } from "../../lib/premios.ts";
import { emparejarResena } from "../../lib/resenas.ts";
import { urlPagina } from "./index.ts";
import { partirCabecera, resenasDeArticulo, type ArticuloWp } from "./parsear.ts";

// Dos artículos reales recortados: sin las notas de cata (no se guardan) y con cabeceras de prueba añadidas.
const articulos = JSON.parse(
  readFileSync(new URL("./fixtures/articulos.json", import.meta.url), "utf8"),
) as ArticuloWp[];

describe("Wine Anorak: lectura", () => {
  it("parte la cabecera en vino, añada y región", () => {
    expect(partirCabecera("Torres Mas La Plana 2020 Penedès, Spain")).toEqual({ nombre: "Torres Mas La Plana", anio: 2020, region: "Penedès" });
    expect(partirCabecera("Torres Varietat Recuperada No 23 Forcada 2022 Penedès, Spain")).toMatchObject({ nombre: "Torres Varietat Recuperada No 23 Forcada", anio: 2022 });
    expect(partirCabecera("Son Antem Malva 2024 Vino de la Tierra Mallorca, Spain")).toMatchObject({ region: "Vino de la Tierra Mallorca" });
    expect(partirCabecera("Ripa Vino Rosado Cosecha 2017 Rioja, Spain (magnum)")).toMatchObject({ nombre: "Ripa Vino Rosado Cosecha", anio: 2017 });
    expect(partirCabecera("Tio Pepe Fino En Rama NV Spain (2026 release)")).toEqual({ nombre: "Tio Pepe Fino En Rama", anio: null, region: null });
    expect(partirCabecera("Son Antem Malva 2023 Mallorca")).toMatchObject({ nombre: "Son Antem Malva", region: "Mallorca" });
    // Otro país o sin añada: no es un vino español reseñado.
    expect(partirCabecera("Quinta do Crasto Reserva 2019 Douro, Portugal")).toBeNull();
    expect(partirCabecera("Visiting the cellar")).toBeNull();
  });

  it("saca las reseñas de un artículo con puntos, título, fecha y enlace, nunca la nota", () => {
    const torres = resenasDeArticulo(articulos[0]!);
    expect(torres.map((r) => r.nombre)).toEqual([
      "Torres Varietat Recuperada No 23 Forcada", "Torres Milmanda Chardonnay", "Torres Mas de la Rosa Vinyes Velles Porrera",
      "Torres Mas La Plana", "Torres Grans Muralles", "Ripa Vino Rosado Cosecha", "Tio Pepe Fino En Rama",
    ]);
    expect(torres[3]).toMatchObject({
      leido: "Torres Mas La Plana 2020 Penedès, Spain",
      anio: 2020,
      puntos: 96,
      url: "https://wineanorak.com/2026/11/10/tasting-five-of-the-best-from-torres-penedes-spain/",
      titulo: "Tasting five of the best from Torres, Penedès, Spain",
      fecha: "2026-11-10",
      idExterno: "36986-torres-mas-la-plana-2020-penedes-spain",
    });
    expect(JSON.stringify(torres)).not.toContain("omitida");

    const sonAntem = resenasDeArticulo(articulos[1]!);
    expect(sonAntem.length).toBeGreaterThan(10);
    // Ids únicos aunque se repita el vino (notas de varias catas en el mismo artículo).
    expect(new Set(sonAntem.map((r) => r.idExterno)).size).toBe(sonAntem.length);
  });

  it("pide la categoría Spain sin el resto de campos", () => {
    expect(urlPagina(2)).toBe(
      "https://wineanorak.com/wp-json/wp/v2/posts?categories=49&per_page=100&page=2&orderby=date&order=desc&_fields=id,date,link,title,content",
    );
  });
});

describe("Wine Anorak: emparejamiento", () => {
  const bodegas = [
    { id: "torres", nombre: "Familia Torres", pais: "ES" },
    { id: "antem", nombre: "Son Antem Alaró", pais: "ES" },
    { id: "otra", nombre: "Bodegas Ripa", pais: "ES" },
  ];
  const vinos: VinoPremiable[] = [
    { id: "plana", bodegaId: "torres", nombre: "Mas La Plana", tipo: "tinto", crianza: null, denominacion: "Penedès" },
    { id: "milmanda", bodegaId: "torres", nombre: "Milmanda", tipo: "blanco", crianza: null, denominacion: "Conca de Barberà" },
    { id: "aura", bodegaId: "antem", nombre: "Aura", tipo: "blanco", crianza: null, denominacion: null },
  ];
  const emp = new EmparejadorPremios(bodegas, vinos);
  const r = (nombre: string, region: string | null = null) => ({ idExterno: "x", url: "https://wineanorak.com/x", nombre, anio: 2020, region });

  it("reconoce el vino con el productor delante", () => {
    expect(emparejarResena(emp, r("Torres Mas La Plana", "Penedès"))).toMatchObject({ vinoId: "plana", productor: "Torres" });
    expect(emparejarResena(emp, r("Son Antem Aura", "Mallorca"))).toMatchObject({ vinoId: "aura" });
  });

  it("no inventa: vino que no está o bodega desconocida quedan pendientes", () => {
    expect(emparejarResena(emp, r("Torres Grans Muralles", "Conca de Barberà"))).toMatchObject({ vinoId: null });
    expect(emparejarResena(emp, r("Tio Pepe Fino En Rama"))).toMatchObject({ vinoId: null, motivo: "bodega fuera del catálogo" });
  });
});
