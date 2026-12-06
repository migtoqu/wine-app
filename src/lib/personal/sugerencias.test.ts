import { describe, expect, it } from "vitest";
import { normalizarUrl, validateRespuesta, validateSugerencia } from "./sugerencias";

describe("normalizarUrl", () => {
  it("vacía es null", () => expect(normalizarUrl("  ")).toBeNull());
  it("añade https://", () => expect(normalizarUrl("bodega.com/vinos")).toBe("https://bodega.com/vinos"));
  it("respeta http", () => expect(normalizarUrl("http://a.es")).toBe("http://a.es/"));
  it("rechaza otros esquemas y hosts sin punto", () => {
    expect(normalizarUrl("javascript:alert(1)")).toBe(false);
    expect(normalizarUrl("ftp://a.es")).toBe(false);
    expect(normalizarUrl("localhost")).toBe(false);
  });
});

describe("validateSugerencia", () => {
  it("corrección de vino válida", () => {
    const r = validateSugerencia({ tipo: "correccion", campo: "denominacion", texto: " Es D.O. Toro " }, "vino");
    expect(r).toEqual({
      ok: true,
      data: { tipo: "correccion", campo: "denominacion", nombre: null, bodega_nombre: null, url: null, texto: "Es D.O. Toro" },
    });
  });
  it("corrección exige campo válido para la entidad", () => {
    expect(validateSugerencia({ tipo: "correccion", texto: "x" }, "vino")).toEqual({ ok: false, errors: { campo: "required" } });
    expect(validateSugerencia({ tipo: "correccion", campo: "precio", texto: "x" }, "bodega")).toEqual({
      ok: false,
      errors: { campo: "invalid" },
    });
    expect(validateSugerencia({ tipo: "correccion", campo: "contacto", texto: "x" }, "bodega").ok).toBe(true);
  });
  it("corrección sin ficha no vale", () => {
    expect(validateSugerencia({ tipo: "correccion", campo: "otro", texto: "x" }, null).ok).toBe(false);
  });
  it("vino nuevo exige nombre y bodega", () => {
    expect(validateSugerencia({ tipo: "vino_nuevo", nombre: "", texto: "" }, null)).toEqual({
      ok: false,
      errors: { nombre: "required", bodega_nombre: "required", texto: "required" },
    });
    const r = validateSugerencia(
      { tipo: "vino_nuevo", nombre: "  Viña  X ", bodega_nombre: "Bodegas Y", url: "y.es", texto: "Tinto de Toro" },
      null,
    );
    expect(r).toEqual({
      ok: true,
      data: { tipo: "vino_nuevo", campo: null, nombre: "Viña X", bodega_nombre: "Bodegas Y", url: "https://y.es/", texto: "Tinto de Toro" },
    });
  });
  it("bodega nueva no guarda bodega_nombre y valida la URL", () => {
    const r = validateSugerencia({ tipo: "bodega_nueva", nombre: "B", bodega_nombre: "zz", url: "nada", texto: "t" }, null);
    expect(r).toEqual({ ok: false, errors: { url: "invalid" } });
  });
  it("tipo desconocido y textos largos", () => {
    expect(validateSugerencia({ tipo: "otro", texto: "x" }, null).ok).toBe(false);
    expect(validateSugerencia({ tipo: "bodega_nueva", nombre: "B", texto: "x".repeat(2001) }, null)).toEqual({
      ok: false,
      errors: { texto: "tooLong" },
    });
  });
});

describe("validateRespuesta", () => {
  it("vacía es null y limita longitud", () => {
    expect(validateRespuesta("  ")).toEqual({ ok: true, data: null });
    expect(validateRespuesta("Hecho")).toEqual({ ok: true, data: "Hecho" });
    expect(validateRespuesta("x".repeat(1001))).toEqual({ ok: false });
  });
});
