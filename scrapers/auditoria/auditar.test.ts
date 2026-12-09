import { describe, expect, it } from "vitest";
import { auditar, informe } from "./auditar.ts";

const bodegas = [
  { id: "rc", nombre: "Bodega Reina de Castilla", municipio: "La Seca" },
  { id: "jp", nombre: "Bodegas José Pariente", municipio: "La Seca" },
  { id: "av", nombre: "Avinyó", municipio: "Avinyonet del Penedès" },
  { id: "vd", nombre: "Bodegas Valdubón", municipio: "Milagros" },
  { id: "sv", nombre: "Bodegas Solar Viejo", municipio: "Laguardia" },
];
const v = (id: string, nombre: string, bodegaId: string, tipo = "tinto", denominacion: string | null = null) => ({ id, nombre, bodegaId, tipo, denominacion, fuente: "web-x" });

describe("auditoría del catálogo", () => {
  const h = auditar({
    bodegas,
    comunes: ["Rueda", "Verdejo", "Cava", "Penedès"],
    vinos: [
      v("1", "Blanco José Pariente", "rc", "blanco"),
      v("2", "José Pariente Verdejo", "jp", "blanco"),
      v("3", "Cabernet Sauvignon", "av", "tinto", "cava"),
      v("4", "Avinyó Brut Nature", "av", "espumoso", "cava"),
      v("5", "Valdubón Verdejo Roble", "vd", "blanco"),
      v("6", "Valdubón Verdejo Roble", "sv", "blanco"),
      v("7", "Crianza", "vd"),
      v("8", "Crianza", "sv"),
      v("9", "Verdejo Cava", "vd"),
      v("10", "Verdejo Cava", "sv"),
    ],
  });
  it("marca de otra bodega", () => {
    expect(h.filter((x) => x.tipo === "marca_ajena").map((x) => x.vinoId)).toContain("1");
    expect(h.find((x) => x.tipo === "marca_ajena" && x.vinoId === "2")).toBeUndefined();
  });
  it("D.O. incompatible con el tipo", () => {
    expect(h.filter((x) => x.tipo === "do_incompatible_tipo").map((x) => x.vinoId)).toEqual(["3"]);
  });
  it("mismo vino en varias bodegas, sin nombres genéricos", () => {
    expect(h.filter((x) => x.tipo === "duplicado_entre_bodegas").map((x) => x.vinoId).sort()).toEqual(["5", "6"]);
  });
  it("informe vacío si no hay nada", () => {
    expect(informe([])).toBe("");
    expect(informe(h)).toContain("## Vinos con la marca de otra bodega");
  });
});
