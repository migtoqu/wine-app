import { describe, expect, it } from "vitest";
import { ofertaDeWoo } from "../ofertas.ts";
import arzuaga, { vinoArzuaga } from "./arzuaganavarro.com.ts";
import rodero, { vinoRodero } from "./bodegasrodero.com.ts";
import { vinoEmilioMoro } from "./emiliomoro.com.ts";
import enate, { vinoEnate } from "./enate.es.ts";
import { vinoJavierSanz } from "./bodegajaviersanz.com.ts";
import { vinoMendoza } from "./bodegasmendoza.com.ts";
import { vinoPortell } from "./cava-portell.com.ts";
import { vinoMasBlanch } from "./masblanchijove.com.ts";
import { adaptadorPara } from "./index.ts";
import pariente, { vinoPariente } from "./josepariente.com.ts";
import murrieta, { vinoMurrieta } from "./marquesdemurrieta.com.ts";
import vizcarra, { vinoVizcarra } from "./vizcarra.es.ts";

describe("lote 8: Arzuaga, Emilio Moro, Enate, Rodero, Vizcarra, José Pariente y Murrieta", () => {
  it("están registrados", () => {
    expect(adaptadorPara("tienda.arzuaganavarro.com")).toBe(arzuaga);
    for (const d of ["emiliomoro.com", "enate.es", "bodegasrodero.com", "vizcarra.es", "josepariente.com", "marquesdemurrieta.com"]) expect(adaptadorPara(d)?.dominios).toEqual([d]);
  });
  it("Arzuaga: D.O. por vino y fuera la reventa", () => {
    const t = "https://tienda.arzuaganavarro.com/producto/";
    expect(vinoArzuaga(`${t}pago-florentino/`, "Pago Florentino").denominacion).toBe("D.O. Pago Florentino");
    expect(vinoArzuaga(`${t}fan-doro/`, "Fan D´oro")).toMatchObject({ nombre: "Fan D'Oro", tipo: "blanco", denominacion: "Vino de España" });
    expect(vinoArzuaga(`${t}arzuaga-rosae/`, "Arzuaga Rosae")).toMatchObject({ tipo: "rosado", denominacion: "D.O. Ribera del Duero" });
    for (const x of ["taylors-fine-tawny/", "philipponnat-royale-reserve-brut/", "albarino-paloma/"]) expect(arzuaga.rutas!.excluir!.test(t + x)).toBe(true);
    expect(arzuaga.rutas!.excluir!.test(`${t}arzuaga-crianza/`)).toBe(false);
    expect(arzuaga.rutas!.patronFicha!.test("https://www.arzuaganavarro.com/vinos/arzuaga-crianza")).toBe(false);
  });
  it("Emilio Moro: solo «Nuestros Vinos», con D.O. y color", () => {
    const t = "https://www.emiliomoro.com/producto/";
    expect(vinoEmilioMoro(`${t}borgogno-barolo/`, "Borgogno Barolo", ["Vinos importados"]).nombre).toBe("");
    expect(vinoEmilioMoro(`${t}comprar-revelia/`, "La Revelía", ["El Bierzo", "Nuestros Vinos"])).toEqual({ nombre: "La Revelía", tipo: "blanco", denominacion: "D.O. Bierzo" });
    expect(vinoEmilioMoro(`${t}comprar-vendimia-seleccionada/`, "Vendimia Seleccionada", ["Nuestros Vinos"])).toMatchObject({ nombre: "Emilio Moro Vendimia Seleccionada", tipo: "tinto" });
  });
  it("«Combinaciones» es el formato: la caja de 3 no es una botella", () => {
    const p = (terms: string[]) => ({ name: "Latertius", permalink: "https://x.es/producto/latertius/", prices: { price: "33000", currency_minor_unit: 2 }, attributes: [{ name: "Combinaciones", terms: terms.map((name) => ({ name })) }] });
    expect(ofertaDeWoo(p(["Caja madera 3 bot. 75cl"]), null)).toMatchObject({ unidades: 3, formato_ml: 750 });
    expect(ofertaDeWoo(p(["Botella 75cl", "Caja 3 botellas 75cl"]), null)).toMatchObject({ unidades: 1 });
  });
  it("Enate: marca en el nombre y fuera lotes", () => {
    const t = "https://www.enate.es/tienda/";
    expect(vinoEnate(`${t}gewurztraminer-dulce/`, "Gewürztraminer dulce")).toMatchObject({ nombre: "Enate Gewürztraminer dulce", tipo: "dulce" });
    expect(vinoEnate(`${t}x/`, "ENATE Reserva Selección Rotary")).toMatchObject({ nombre: "Enate Reserva Selección Rotary", tipo: "tinto" });
    for (const x of ["enate-chardonnay-234-preventa-2026/", "maletin-enate-crianza-navidad-21/", "cabernets-de-enate/", "vinos/"]) expect(enate.rutas!.excluir!.test(t + x)).toBe(true);
    for (const x of ["reserva-especial-2006/", "crianza/", "uno-tinto/", "enate-seleccion-cabernet-arcomadrid/"]) expect(enate.rutas!.excluir!.test(t + x)).toBe(false);
  });
  it("Rodero: el mismo nombre en web y tienda", () => {
    const w = "https://bodegasrodero.com/";
    expect(vinoRodero(`${w}nuestros-vinos/tsm/`, "Tsm").nombre).toBe(vinoRodero(`${w}tienda/carmelo-rodero-tsm/`, "TSM").nombre);
    expect(rodero.rutas!.excluir!.test(`${w}tienda/origen-1991/`)).toBe(true);
  });
  it("Vizcarra: color y D.O.", () => {
    const w = "https://www.vizcarra.es/vino/";
    expect(vinoVizcarra(`${w}vizcarra-rosado/`, "Vizcarra")).toMatchObject({ nombre: "Vizcarra Rosado", tipo: "rosado" });
    expect(vinoVizcarra(`${w}vizcarra-alejandra/`, "Vizcarra Alejandra").tipo).toBe("blanco");
    expect(vinoVizcarra(`${w}vizcarra-merlot/`, "Vizcarra Merlot").denominacion).toContain("Castilla y León");
    expect(vizcarra.rutas!.patronFicha!.test(w)).toBe(false);
  });
  it("José Pariente: cada casa con su D.O.", () => {
    const t = "https://josepariente.com/producto/";
    expect(vinoPariente(`${t}vilerma-ribeiro-blanco/`, "A Vilerma Ribeiro")).toMatchObject({ nombre: "A Vilerma", bodega: "A Vilerma", denominacion: "D.O. Ribeiro" });
    expect(vinoPariente(`${t}el-origen-magnum-de-prieto-pariente/`, "x").nombre).toBe(vinoPariente(`${t}origen-de-prieto-pariente/`, "x").nombre);
    expect(vinoPariente(`${t}finca-la-medina/`, "Finca La Medina")).toMatchObject({ nombre: "José Pariente Finca La Medina", denominacion: "D.O. Rueda" });
    expect(pariente.rutas!.excluir!.test(`${t}rueda-ribeiro/`)).toBe(true);
  });
  it("Murrieta: tipo y bodega por el nombre", () => {
    const t = "https://marquesdemurrieta.com/products/";
    expect(vinoMurrieta(`${t}pazo-barrantes-copia`, "Marqués de Murrieta")).toMatchObject({ nombre: "Marqués de Murrieta Reserva", tipo: "tinto", bodega: "Marques de Murrieta" });
    expect(vinoMurrieta(`${t}la-comtesse-albarino`, "Gran Vino de Guarda La Comtesse")).toMatchObject({ bodega: "Pazo de Barrantes", tipo: "blanco" });
    expect(vinoMurrieta(`${t}capellania-reserva`, "Capellanía").tipo).toBe("blanco");
    expect(murrieta.rutas!.excluir!.test(`${t}gosset_grand_rose_brut`)).toBe(true);
    expect(murrieta.rutas!.excluir!.test(`${t}dalmau-reserva`)).toBe(false);
  });
  it("Portell: tipo por la categoría y sin precio de relleno", () => {
    expect(vinoPortell("Portell Rosat Trepat", ["Rosat Trepat", "Vins Rosats"])).toEqual({ nombre: "Portell Rosat Trepat", tipo: "rosado", sinOferta: true });
    expect(vinoPortell("Portell Rosat Trepat Ice", ["Caves Guarda"])).toMatchObject({ tipo: "espumoso", denominacion: "D.O. Cava" });
  });
  it("Mas Blanch i Jové: los de artista son mágnum y lo demás no es vino", () => {
    const t = "https://www.masblanchijove.com/producte/";
    expect(vinoMasBlanch(`${t}joan-brossa/`, "Joan Brossa", ["Màgnum, de La Vinya dels Artistes"])).toMatchObject({ nombre: "Saó Expressiu Joan Brossa", tipo: "tinto", formato: "Magnum" });
    expect(["petit-blanc-sao/", "sao-blanc/", "sao-rosat/", "petit-sao/"].map((x) => vinoMasBlanch(t + x, "x", ["Saó"]).tipo)).toEqual(["blanco", "blanco", "rosado", "tinto"]);
    expect(vinoMasBlanch(`${t}olim/`, "Olim eco", ["Olis"]).nombre).toBe("");
  });
  it("Javier Sanz y Enrique Mendoza: nombre, color y caja", () => {
    const j = "https://www.bodegajaviersanz.com/tienda/producto/";
    expect(vinoJavierSanz(`${j}vcolorado/`, "Javier Sanz Colorado añada")).toEqual({ nombre: "Javier Sanz Colorado", tipo: "tinto" });
    expect(vinoJavierSanz(`${j}paraje-la-encina-rosado/`, "x")).toEqual({ nombre: "Javier Sanz Paraje La Encina Rosado", tipo: "rosado" });
    expect(vinoJavierSanz(`${j}finca-saltamontes/`, "Javier Sanz Finca Saltamontes 2019. Viñedo Prefiloxérico").nombre).toBe("Javier Sanz Finca Saltamontes 2019");
    const m = "https://bodegasmendoza.com/producto/";
    expect(vinoMendoza(`${m}em-pinot-noir-caja-6x/`, "EM Pinot Noir – ECO")).toMatchObject({ nombre: "Enrique Mendoza Pinot Noir", formato: "Caja de 6 botellas" });
    expect(vinoMendoza(`${m}la-tremenda-monastrell/`, "EM La Tremenda Monastrell").formato).toBeUndefined();
    expect(vinoMendoza(`${m}dolc-de-mendoza/`, "EM Dolç de Mendoza").tipo).toBe("dulce");
  });
});
