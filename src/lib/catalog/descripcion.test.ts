import { describe, expect, it } from "vitest";
import { describirVino } from "./descripcion";
import type { Anada, Premio } from "./types";

function anada(a: Partial<Anada> = {}): Anada {
  return {
    id: "a",
    anio: 2020,
    grado: null,
    meses_crianza: null,
    notas_cata: null,
    maridaje: null,
    temp_servicio_min: null,
    temp_servicio_max: null,
    produccion_botellas: null,
    elaboracion: null,
    cata_vista: null,
    cata_nariz: null,
    cata_boca: null,
    updated_at: "2026-01-01",
    variedades: [],
    imagenes: [],
    procedencia: {},
    resumenes: [],
    ...a,
  } as Anada;
}

const base = {
  nombre: "Matarromera Crianza",
  tipo: "tinto" as const,
  crianza: "crianza" as const,
  bodega: { id: "b", slug: "b", nombre: "Bodega Matarromera", municipio: "Valbuena de Duero", provincia: "Valladolid", pais: "ES", region: null },
  denominacion: { slug: "ribera-del-duero", nombre: "Ribera del Duero", tipo: "do" as const },
};

const premio = (p: Partial<Premio>): Premio => ({
  id: Math.random().toString(),
  anio: 2018,
  edicion: 2021,
  medalla: null,
  puntos: null,
  distincion: null,
  mencion: null,
  url: null,
  certamen: { slug: "x", nombre: "Decanter", tipo: "concurso", escala_max: 100, orden: 1 },
  ...p,
});

describe("describirVino", () => {
  it("presenta el vino y suma uvas, barrica, grado, premios y maridaje general", () => {
    const texto = describirVino(
      "es",
      {
        ...base,
        anadas: [
          anada({
            grado: 14.5,
            meses_crianza: 12,
            variedades: [{ slug: "tempranillo", nombre: "Tempranillo", color: "tinta", porcentaje: null }],
          }),
        ],
      },
      [
        premio({ medalla: "plata" }),
        premio({ puntos: 91, certamen: { slug: "ws", nombre: "Wine Spectator", tipo: "guia", escala_max: 100, orden: 2 } }),
      ],
    );
    expect(texto).toBe(
      "Matarromera Crianza es un tinto crianza de Bodega Matarromera (Valbuena de Duero), en la D.O. Ribera del Duero. " +
        "Monovarietal de tempranillo. Tiene 12 meses de crianza. Tiene 14,5 % vol. " +
        "Suma 2 premios en concursos y guías; el más destacado, 91 puntos en Wine Spectator 2021. " +
        "Suele ir bien con carnes rojas, asados, caza y quesos curados.",
    );
  });

  it("en inglés, con coupage y porcentajes", () => {
    const texto = describirVino(
      "en",
      {
        ...base,
        crianza: null,
        anadas: [
          anada({
            variedades: [
              { slug: "t", nombre: "Tempranillo", color: "tinta", porcentaje: 85 },
              { slug: "g", nombre: "Garnacha", color: "tinta", porcentaje: 15 },
            ],
          }),
        ],
      },
      [],
    );
    expect(texto).toContain("Matarromera Crianza is a red wine from Bodega Matarromera (Valbuena de Duero), DO Ribera del Duero.");
    expect(texto).toContain("Made from tempranillo (85 %) and garnacha (15 %).");
    expect(texto).toContain("charcuterie");
  });

  it("no repite el maridaje si la ficha trae el suyo, y usa la región si no hay D.O.", () => {
    const texto = describirVino(
      "es",
      {
        ...base,
        denominacion: null,
        bodega: { ...base.bodega, municipio: null, region: "Burdeos", pais: "FR" },
        anadas: [anada({ maridaje: "Cordero", grado: 13 })],
      },
      [],
    );
    expect(texto).toBe("Matarromera Crianza es un tinto crianza de Bodega Matarromera, en Burdeos. Tiene 13 % vol.");
  });

  it("con una medalla sola", () => {
    const texto = describirVino("es", { ...base, anadas: [] }, [premio({ medalla: "oro", edicion: 2024 })]);
    expect(texto).toContain("Tiene Medalla de Oro en Decanter 2024.");
  });
});
