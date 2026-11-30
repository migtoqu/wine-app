import { describe, expect, it } from "vitest";
import { groupByMonth, mediaValoracion, parseCatasParams, semanasDelMes, sumarMes, validateCata } from "./catas";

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

describe("calendario", () => {
  it("lee la vista y el mes de la URL", () => {
    expect(parseCatasParams({}, "2026-11")).toEqual({ vista: "lista", mes: "2026-11" });
    expect(parseCatasParams({ vista: "calendario", mes: "2025-02" }, "2026-11")).toEqual({
      vista: "calendario",
      mes: "2025-02",
    });
    expect(parseCatasParams({ vista: "calendario", mes: "2025-13" }, "2026-11").mes).toBe("2026-11");
    expect(parseCatasParams({ mes: ["0100-01"] }, "2026-11").mes).toBe("2026-11");
  });

  it("suma y resta meses cruzando el año", () => {
    expect(sumarMes("2026-01", -1)).toBe("2025-12");
    expect(sumarMes("2026-12", 1)).toBe("2027-01");
    expect(sumarMes("2026-05", 0)).toBe("2026-05");
  });

  it("cubre el mes en semanas de lunes a domingo", () => {
    // Noviembre de 2026 empieza en domingo y acaba en lunes.
    const s = semanasDelMes("2026-11");
    expect(s).toHaveLength(6);
    expect(s[0][0]).toEqual({ fecha: "2026-10-26", delMes: false });
    expect(s[0][6]).toEqual({ fecha: "2026-11-01", delMes: true });
    expect(s[5][0]).toEqual({ fecha: "2026-11-30", delMes: true });
    expect(s[5][6]).toEqual({ fecha: "2026-12-06", delMes: false });
    // Febrero de 2027 empieza en lunes y tiene 28 días: 4 semanas justas.
    expect(semanasDelMes("2027-02")).toHaveLength(4);
  });
});
