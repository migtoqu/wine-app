import { describe, expect, it } from "vitest";
import { ecualizarZonas } from "./lienzo";

describe("ecualizarZonas", () => {
  it("separa más dos tonos casi iguales y respeta el orden", () => {
    // Letra dorada (150) sobre papel (165): solo 15 tonos de diferencia.
    const gris = new Uint8Array(100 * 100).fill(165);
    for (let i = 0; i < gris.length; i += 4) gris[i] = 150;
    const [tabla] = ecualizarZonas(gris, 100, 100, 1, 40);
    expect(tabla[165] - tabla[150]).toBeGreaterThan(15);
    expect(tabla[255]).toBe(255);
    for (let k = 1; k < 256; k++) expect(tabla[k]).toBeGreaterThanOrEqual(tabla[k - 1]);
  });
  it("da una tabla por zona", () => {
    expect(ecualizarZonas(new Uint8Array(60 * 60), 60, 60, 6, 3)).toHaveLength(36);
  });
});
