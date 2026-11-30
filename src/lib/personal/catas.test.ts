import { describe, expect, it } from "vitest";
import { groupByMonth, mediaValoracion, validateCata } from "./catas";

const UUID = "123e4567-e89b-42d3-a456-426614174000";

function form(fields: Record<string, unknown>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, typeof v === "string" ? v : JSON.stringify(v));
  return f;
}

describe("validateCata", () => {
  it("acepta una cata mínima con solo la fecha", () => {
    const r = validateCata(form({ fecha: "2026-11-30" }));
    expect(r).toEqual({
      ok: true,
      data: { fecha: "2026-11-30", titulo: null, lugar: null, notas: null, bodegas: [], vinos: [] },
    });
  });

  it("exige una fecha válida", () => {
    expect(validateCata(form({})).ok).toBe(false);
    const r = validateCata(form({ fecha: "2026-02-30" }));
    expect(r.ok ? null : r.errors.fecha).toBe("date");
  });

  it("limpia bodegas vacías y duplicadas", () => {
    const r = validateCata(
      form({
        fecha: "2026-11-30",
        bodegas: [
          { bodega_id: UUID.toUpperCase(), nombre: " Vega Sicilia " },
          { bodega_id: UUID, nombre: "Vega Sicilia" },
          { bodega_id: null, nombre: "" },
          { bodega_id: "x", nombre: "Bodega libre" },
          { nombre: "bodega LIBRE" },
        ],
      }),
    );
    expect(r.ok && r.data.bodegas).toEqual([
      { bodega_id: UUID, nombre: "Vega Sicilia" },
      { bodega_id: null, nombre: "Bodega libre" },
    ]);
  });

  it("valida los vinos y su valoración opcional", () => {
    const r = validateCata(
      form({
        fecha: "2026-11-30",
        vinos: [
          { vino_id: UUID, nombre: "Único", bodega_nombre: "Vega Sicilia", anio: "2012", comentario: "Enorme", valoracion: 5 },
          { nombre: "", comentario: "", anio: "" },
          { nombre: "Sin nota", valoracion: 9 },
        ],
      }),
    );
    expect(r.ok && r.data.vinos).toEqual([
      { vino_id: UUID, bodega_id: null, nombre: "Único", bodega_nombre: "Vega Sicilia", anio: 2012, comentario: "Enorme", valoracion: 5 },
      { vino_id: null, bodega_id: null, nombre: "Sin nota", bodega_nombre: null, anio: null, comentario: null, valoracion: null },
    ]);
  });

  it("marca la fila de un vino con comentario pero sin nombre", () => {
    const r = validateCata(form({ fecha: "2026-11-30", vinos: [{ nombre: "Ok" }, { comentario: "rico", anio: "20" }] }));
    expect(r.ok ? null : r.errors.vinoRows).toEqual({ 1: { nombre: "required", anio: "invalid" } });
  });

  it("rechaza JSON roto", () => {
    const f = form({ fecha: "2026-11-30" });
    f.set("vinos", "{no");
    const r = validateCata(f);
    expect(r.ok ? null : r.errors.vinos).toBe("invalid");
  });
});

describe("groupByMonth", () => {
  it("agrupa por año y mes respetando el orden", () => {
    const g = groupByMonth([{ fecha: "2026-11-30" }, { fecha: "2026-11-02" }, { fecha: "2026-10-15" }]);
    expect(g.map((x) => [x.mes, x.catas.length])).toEqual([
      ["2026-11", 2],
      ["2026-10", 1],
    ]);
  });
});

describe("mediaValoracion", () => {
  it("ignora los vinos sin valorar", () => {
    expect(mediaValoracion([{ valoracion: 4 }, { valoracion: null }, { valoracion: 5 }])).toBe(4.5);
    expect(mediaValoracion([{ valoracion: null }])).toBeNull();
  });
});
