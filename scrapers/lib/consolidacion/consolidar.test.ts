import { describe, expect, it } from "vitest";
import type { ClienteDb } from "../db.ts";
import { Consolidador } from "./consolidar.ts";

type Fila = Record<string, unknown>;

/** Lo justo de Supabase para el Consolidador: filtros `eq`/`in`, select, update, upsert y delete. */
function dbFalsa(tablas: Record<string, Fila[]>): ClienteDb {
  const from = (t: string) => {
    let op = "select";
    let datos: Fila = {};
    const filtros: ((f: Fila) => boolean)[] = [];
    const casa = (f: Fila) => filtros.every((x) => x(f));
    const correr = () => {
      const filas = (tablas[t] ??= []);
      if (op === "delete") tablas[t] = filas.filter((f) => !casa(f));
      if (op === "update") for (const f of filas.filter(casa)) Object.assign(f, datos);
      return filas.filter(casa);
    };
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filtros.push((f) => f[c] === v), q),
      in: (c: string, v: unknown[]) => (filtros.push((f) => v.includes(f[c])), q),
      delete: () => ((op = "delete"), q),
      update: (d: Fila) => ((op = "update"), (datos = d), q),
      upsert: async () => ({ data: null, error: null }),
      maybeSingle: async () => ({ data: correr()[0] ?? null, error: null }),
      then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: correr(), error: null }).then(ok),
    };
    return q;
  };
  return { from } as unknown as ClienteDb;
}

const valor = (registro_id: string, fuente_id: string, d: string): Fila => ({
  registro_id, fuente_id, origen: "bodega", url: null, campo: "denominacion_id", valor: d,
  observado_en: "2026-11-28T00:00:00Z", valor_desde: "2026-11-28T00:00:00Z", entidad_tipo: "vino", entidad_id: "v",
});
const tablas = (...valores: Fila[]) => ({
  vinos: [{ id: "v", denominacion_id: "penedes" }],
  valores_fuente: valores,
  procedencia_campos: [{ campo: "denominacion_id", origen: "bodega", fuente_id: "web", registro_id: "viejo", url: null, observado_en: "2026-11-28T00:00:00Z", entidad_tipo: "vino", entidad_id: "v" }],
});
const aporte = { registroId: "nuevo", fuenteId: "web", tipoFuente: "bodega" as const, url: null };

describe("Consolidador: retirar un campo", () => {
  it("sin `retira`, el valor de otra ficha de la misma web se mantiene", async () => {
    const t = tablas(valor("viejo", "web", "penedes"));
    await new Consolidador(dbFalsa(t)).consolidar("vino", "v", { denominacion_id: null }, aporte);
    expect(t.vinos[0]!.denominacion_id).toBe("penedes");
  });
  it("con `retira`, se quita también lo que dio otra ficha de la misma web", async () => {
    const t = tablas(valor("viejo", "web", "penedes"));
    await new Consolidador(dbFalsa(t)).consolidar("vino", "v", { denominacion_id: null }, { ...aporte, retira: ["denominacion_id"] });
    expect(t.vinos[0]!.denominacion_id).toBeNull();
    expect(t.valores_fuente).toEqual([]);
  });
  it("con `retira`, lo que dice otra fuente sigue contando", async () => {
    const t = tablas(valor("viejo", "web", "penedes"), valor("tienda", "otra", "cava"));
    await new Consolidador(dbFalsa(t)).consolidar("vino", "v", { denominacion_id: null }, { ...aporte, retira: ["denominacion_id"] });
    expect(t.vinos[0]!.denominacion_id).toBe("cava");
    expect(t.valores_fuente).toHaveLength(1);
  });
});
