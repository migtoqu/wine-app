import { describe, expect, it } from "vitest";
import { conEquivalencias, detectarAnada, juntarLecturas, limpiarTextoOcr, TEXTO_MAX, textoBuscable } from "./etiqueta";

describe("limpiarTextoOcr", () => {
  it("quita líneas de basura y normaliza espacios", () => {
    expect(limpiarTextoOcr("MUGA\n|| ~ ;\n  RESERVA    2019 \r\n\n—\nHaro")).toBe("MUGA\nRESERVA 2019\nHaro");
  });
  it("conserva acentos, eñes y signos habituales", () => {
    expect(limpiarTextoOcr("Viña Pomal · Crianza 14,5% vol.")).toBe("Viña Pomal Crianza 14,5% vol.");
  });
  it("descarta líneas de un solo carácter", () => {
    expect(limpiarTextoOcr("a\n¡\nPesquera")).toBe("Pesquera");
  });
  it("separa la cifra pegada a una palabra", () => {
    expect(limpiarTextoOcr("6MESES\n75cl 2019")).toBe("6 MESES\n75cl 2019");
  });
  it("recorta textos muy largos", () => {
    expect(limpiarTextoOcr("palabra ".repeat(1000)).length).toBeLessThanOrEqual(TEXTO_MAX);
  });
});

describe("detectarAnada", () => {
  it("devuelve el año de cosecha", () => {
    expect(detectarAnada("RESERVA 2019 RIOJA", 2026)).toBe(2019);
  });
  it("prefiere el más reciente frente a un año de fundación", () => {
    expect(detectarAnada("Desde 1932 · Cosecha 2018", 2026)).toBe(2018);
  });
  it("ignora años futuros y números más largos", () => {
    expect(detectarAnada("Lote 20251234 · 2031", 2026)).toBeNull();
  });
  it("sin año, null", () => {
    expect(detectarAnada("Tinto Pesquera 75 cl", 2026)).toBeNull();
  });
});

describe("textoBuscable", () => {
  it("exige al menos tres letras o cifras", () => {
    expect(textoBuscable(" a-b ")).toBe(false);
    expect(textoBuscable("Muga")).toBe(true);
  });
});

describe("juntarLecturas", () => {
  it("junta lo que ve cada lectura sin repetir líneas", () => {
    expect(juntarLecturas(["CAM OS\nBLANCOS\nDOMINIO", "Caminos\nBlancos", "", "Lubiano\nDOMINIO."])).toBe(
      "CAM OS\nBLANCOS\nDOMINIO\nCaminos\nLubiano",
    );
  });
  it("recorta al máximo admitido", () => {
    expect(juntarLecturas([Array.from({ length: 900 }, (_, i) => `linea${i}`).join("\n")]).length).toBeLessThanOrEqual(TEXTO_MAX);
  });
});

describe("conEquivalencias", () => {
  it("añade la mención en español cuando la etiqueta la lleva en inglés", () => {
    expect(conEquivalencias("LIMITED EDITION 0.779\nubiano")).toBe("EDICIÓN LIMITADA\nLIMITED EDITION 0.779\nubiano");
    expect(conEquivalencias("LIMITE EDITIN\nubiano")).toContain("EDICIÓN LIMITADA");
  });
  it("y al revés", () => {
    expect(conEquivalencias("Edición Limitada")).toContain("LIMITED EDITION");
  });
  it("no toca un texto sin esas menciones o que ya lleva las dos", () => {
    expect(conEquivalencias("Muga\nReserva")).toBe("Muga\nReserva");
    const ambas = "Edición Limitada\nLimited Edition";
    expect(conEquivalencias(ambas)).toBe(ambas);
  });
});
