import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { edicionesDecanter, paisesDecanter } from "./index.ts";
import { denominacionDwwa, medallaDwwa, regionDwwa, nombreVino, parsearResultados, premioDwwa, tipoDwwa, urlResultados, type ResultadoDwwa } from "./parsear.ts";

const resultados = parsearResultados(readFileSync(new URL("./fixtures/dwwa-2025-spain.json", import.meta.url), "utf8"));
const buscar = (productor: string, nombre?: string) =>
  resultados.find((r) => r.producer === productor && (nombre === undefined || r.name === nombre))!;
const base: ResultadoDwwa = {
  id: 1, producer: "Bodega X", name: "Vino", award: 5, score: 95, country: "Spain", region: "Rioja",
  subRegion: "Not Applicable", vintage: "2020", color: "Red", style: "Still - Dry (below 5 g/L residual sugar)", competitionYear: 2025,
};

describe("Decanter World Wine Awards", () => {
  it("lee el JSON de resultados de una edición", () => {
    expect(resultados.length).toBeGreaterThan(30);
    expect(parsearResultados("{}")).toEqual([]);
    expect(urlResultados(2025)).toBe("https://decanterresultsapi.decanter.com/api/DWWA/2025/wines/search?country=Spain");
  });

  it("convierte un resultado en premio: medalla, puntos, añada, D.O. y enlace a la ficha pública", () => {
    expect(premioDwwa(buscar("Davowin"))).toMatchObject({
      idExterno: "2025-761473",
      url: "https://awards.decanter.com/DWWA/2025/wines/761473",
      nombre: "Costerduo", anio: 2020, edicion: 2025, medalla: "plata", puntos: 90,
      distincion: "Silver", mencion: null, productor: "Davowin", denominacion: "Priorat", tipo: "tinto",
    });
    // Best in Show y Platinum: por encima del oro, con la distinción exacta en la mención.
    expect(premioDwwa(buscar("Pago De Los Capellanes"))).toMatchObject({ medalla: "gran_oro", mencion: "Best in Show", puntos: 97 });
    expect(premioDwwa(buscar("Alvarez-Alfaro"))).toMatchObject({ medalla: "gran_oro", mencion: "Platinum" });
    // Sin añada (NV) y jerez.
    expect(premioDwwa(buscar("González Byass"))).toMatchObject({ anio: null, denominacion: "Jerez", tipo: "generoso", nombre: "Tío Pepe Cuatro Palmas" });
  });

  it("medallas: Commended sin medalla y sin premio fuera", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(medallaDwwa)).toEqual(["gran_oro", "gran_oro", "gran_oro", "gran_oro", "oro", "plata", "bronce", null]);
    expect(premioDwwa({ ...base, award: 8, score: 84 })).toMatchObject({ medalla: null, distincion: "Commended", puntos: 84 });
    expect(premioDwwa({ ...base, award: 9 })).toBeNull();
    expect(premioDwwa({ ...base, award: 0 })).toBeNull();
  });

  it("nombre: el del productor si Decanter no lo da y la crianza de subRegion si falta", () => {
    expect(nombreVino(buscar("Bodegas Ysios"))).toBe("Bodegas Ysios");
    expect(nombreVino({ ...base, name: "Beronia", subRegion: "Reserva" })).toBe("Beronia Reserva");
    expect(nombreVino({ ...base, name: "Beronia Reserva", subRegion: "Reserva" })).toBe("Beronia Reserva");
  });

  it("D.O.: islas por subRegion, Vino de España sin D.O. y crianza no es lugar", () => {
    expect(denominacionDwwa({ ...base, region: "The Islands", subRegion: "Mallorca" })).toBe("Mallorca");
    expect(denominacionDwwa({ ...base, region: "Vino de España" })).toBeNull();
    expect(denominacionDwwa({ ...base, region: "Rioja", subRegion: "Reserva" })).toBe("Rioja");
    expect(denominacionDwwa({ ...base, region: "Sherry", subRegion: "Amontillado" })).toBe("Jerez");
  });

  it("tipo por estilo y color", () => {
    expect(tipoDwwa({ ...base, style: "Sparkling - Brut", color: "White" })).toBe("espumoso");
    expect(tipoDwwa({ ...base, style: "Sweet - (from 45 g/L residual sugar)" })).toBe("dulce");
    expect(tipoDwwa({ ...base, color: "Rosé" })).toBe("rosado");
    expect(tipoDwwa({ ...base, color: "Orange" })).toBe("naranja");
  });

  it("ediciones", () => {
    const hoy = new Date("2026-11-30T00:00:00Z");
    expect(edicionesDecanter(undefined, hoy)).toEqual([2025, 2026]);
    expect(edicionesDecanter("todas", hoy)).toEqual([2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
    expect(() => edicionesDecanter("x", hoy)).toThrow();
  });
});

describe("Decanter: otros países", () => {
  it("país ISO y región; fuera de España sin D.O. del catálogo", () => {
    const fr = premioDwwa({ ...base, award: 4, country: "France", region: "Burgundy", subRegion: "Chablis Grand Cru" });
    expect(fr).toMatchObject({ pais: "FR", region: "Burgundy", denominacion: null, medalla: "gran_oro" });
    // «La Rioja» de Argentina no es la D.O.Ca. Rioja.
    expect(premioDwwa({ ...base, country: "Argentina", region: "La Rioja" })).toMatchObject({ pais: "AR", denominacion: null });
    expect(premioDwwa({ ...base })).toMatchObject({ pais: "ES", region: "Rioja", denominacion: "Rioja" });
    expect(premioDwwa({ ...base, country: null })).toMatchObject({ pais: "ES" });
  });

  it("un país fuera de la lista no se lee", () => {
    expect(premioDwwa({ ...base, country: "Moldova" })).toBeNull();
  });

  it("región: la de Decanter, o la subregión cuando la región no dice nada", () => {
    expect(regionDwwa({ ...base, region: "Vino de España", subRegion: "Madrid" })).toBe("Madrid");
    expect(regionDwwa({ ...base, region: "Not Applicable", subRegion: "Not Applicable" })).toBeNull();
    expect(regionDwwa({ ...base, region: "Mendoza", subRegion: "Uco Valley" })).toBe("Mendoza");
    expect(regionDwwa({ ...base, region: "Sherry" })).toBe("Jerez");
  });

  it("--paises: todos por defecto, lista o error", () => {
    expect(paisesDecanter(undefined)).toContain("France");
    expect(paisesDecanter("todos")[0]).toBe("Spain");
    expect(paisesDecanter("Spain, Italy")).toEqual(["Spain", "Italy"]);
    expect(() => paisesDecanter("USA")).toThrow(/USA/);
  });
});

