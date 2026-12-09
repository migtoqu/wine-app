import { describe, expect, it } from "vitest";
import { coherenciaTipoDo } from "./denominacion.ts";
import { tipoDe } from "./extraer.ts";

const delNombre = (n: string) => tipoDe(n, "", []);

describe("tipo según el nombre", () => {
  it.each([
    ["Pur Gran Reserva Brut Nature", "espumoso"],
    ["Cava Puerta Palma Brut Rosé", "espumoso"],
    ["Fino Granero en Rama", "generoso"],
    ["Amontillado Viejo", "generoso"],
    ["Pedro Ximénez Triana", "dulce"],
    ["La Mirona Rosado", "rosado"],
    // «Nature» no es espumoso; las uvas del nombre dicen el color.
    ["Canforrales Nature Tempranillo-Syrah", "tinto"],
    ["Anayón Garnacha Blanca", "blanco"],
    ["El Circo. Zancudo. Chardonnay", "blanco"],
  ])("«%s» → %s", (n, t) => expect(delNombre(n)).toBe(t));
});

describe("coherencia entre D.O. y tipo", () => {
  it("una D.O. de varios estilos no limita nada", () => {
    expect(coherenciaTipoDo("tinto", "rioja", null)).toEqual({ ok: true, tipo: "tinto" });
  });
  it("Cava en un blanco que el nombre dice espumoso: se corrige el tipo", () => {
    expect(coherenciaTipoDo("blanco", "cava", delNombre("Adernats Brut Nature Gran Reserva"))).toEqual({ ok: true, tipo: "espumoso" });
  });
  it("Cava en un tinto sin pista: revisión", () => {
    expect(coherenciaTipoDo("tinto", "cava", delNombre("Cabernet Sauvignon"))).toEqual({ ok: false, motivo: "do_incompatible_tipo" });
    expect(coherenciaTipoDo("tinto", "cava", delNombre("Valdovinos Crianza"))).toEqual({ ok: false, motivo: "do_incompatible_tipo" });
  });
  it("Cava sin tipo: espumoso", () => {
    expect(coherenciaTipoDo(null, "cava", null)).toEqual({ ok: true, tipo: "espumoso" });
  });
  it("Jerez en un tinto de mesa: revisión; en un fino, generoso", () => {
    expect(coherenciaTipoDo("tinto", "jerez-xeres-sherry", delNombre("Tinto de Mesa Mariño"))).toEqual({ ok: false, motivo: "do_incompatible_tipo" });
    expect(coherenciaTipoDo("blanco", "jerez-xeres-sherry", delNombre("Fino Granero en Rama"))).toEqual({ ok: true, tipo: "generoso" });
  });
});
