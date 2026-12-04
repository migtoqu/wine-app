import { describe, expect, it } from "vitest";
import { isShareToken, LISTA_NOMBRE_MAX, moverEnLista, validateLista } from "./listas";

describe("validateLista", () => {
  it("limpia espacios y deja la descripción vacía en null", () => {
    expect(validateLista("  Para   Navidad ", "  ")).toEqual({
      ok: true,
      data: { nombre: "Para Navidad", descripcion: null },
    });
  });
  it("exige nombre y respeta los máximos", () => {
    expect(validateLista("", null)).toEqual({ ok: false, errors: { nombre: "required" } });
    expect(validateLista("x".repeat(LISTA_NOMBRE_MAX + 1), "d".repeat(1001))).toEqual({
      ok: false,
      errors: { nombre: "tooLong", descripcion: "tooLong" },
    });
  });
});

describe("isShareToken", () => {
  it("acepta base64url de 20 a 64", () => {
    expect(isShareToken("abcDEF0123456789_-xyzAB")).toBe(true);
    expect(isShareToken("corto")).toBe(false);
    expect(isShareToken("con espacio con espacio con")).toBe(false);
    expect(isShareToken(undefined)).toBe(false);
  });
});

describe("moverEnLista", () => {
  it("intercambia con el vecino", () => {
    expect(moverEnLista(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(moverEnLista(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
  });
  it("null en los extremos o si no está", () => {
    expect(moverEnLista(["a", "b"], "a", -1)).toBeNull();
    expect(moverEnLista(["a", "b"], "b", 1)).toBeNull();
    expect(moverEnLista(["a"], "z", 1)).toBeNull();
  });
});
