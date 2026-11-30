import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsearListadoVinatis } from "../fuentes/tiendas/vinatis.ts";
import { idCita, parsearCita } from "./puntos-citados.ts";

describe("Puntos de guías citados por tiendas", () => {
  it("reconoce las guías y su escala", () => {
    expect(parsearCita("94/100 Robert Parker")).toEqual({ certamen: "robert-parker", puntos: 94, texto: "94/100 Robert Parker" });
    expect(parsearCita("95+/100 Robert Parker")).toMatchObject({ certamen: "robert-parker", puntos: 95 });
    expect(parsearCita("93/100 James Suckling")).toMatchObject({ certamen: "james-suckling", puntos: 93 });
    expect(parsearCita("92/100 VINOUS")).toMatchObject({ certamen: "vinous" });
    expect(parsearCita("91/100 Guía Peñín")).toMatchObject({ certamen: "guia-penin", puntos: 91 });
    expect(parsearCita("94/100 Tim Atkin")).toMatchObject({ certamen: "tim-atkin" });
    expect(parsearCita("90/100 DECANTER")).toMatchObject({ certamen: "decanter" });
    expect(parsearCita("17.5/20 Jancis Robinson")).toMatchObject({ certamen: "jancis-robinson", puntos: 17.5 });
    expect(parsearCita("93/100 Falstaff :", "Falstaff :")).toMatchObject({ certamen: "falstaff" });
  });

  it("descarta medallas, guías desconocidas y escalas raras", () => {
    expect(parsearCita("Mejor valorados")).toBeNull();
    expect(parsearCita("Oro Mundus Vini  2025")).toBeNull();
    expect(parsearCita("16 De Grote Hamersma  2024")).toBeNull();
    expect(parsearCita("94/100 Desconocido")).toBeNull();
    expect(parsearCita("17/20 Robert Parker")).toBeNull();
    expect(parsearCita("104/100 Robert Parker")).toBeNull();
  });

  it("Vinatis: puntos de las recompensas del listado", () => {
    const html = readFileSync(new URL("../fuentes/tiendas/fixtures/vinatis-listado-puntos.html", import.meta.url), "utf8");
    const { fichas } = parsearListadoVinatis(html, "https://www.vinatis.es");
    expect(fichas.map((f) => f.puntuaciones?.map((p) => `${p.certamen} ${p.puntos}`))).toEqual([
      ["robert-parker 94", "james-suckling 93", "vinous 92"],
      ["james-suckling 90", "decanter 90"],
      ["robert-parker 91", "james-suckling 91", "vinous 91", "decanter 90"],
      [],
    ]);
    expect(fichas[0]).toMatchObject({ nombre: "Anza 2022", anio: 2022, sku: "78716" });
  });

  it("clave estable por tienda, producto y añada", () => {
    expect(idCita("vinatis", "78716", 2022)).toBe("vinatis-78716-2022");
    expect(idCita("vinatis", "78716", null)).toBe("vinatis-78716-sa");
  });
});
